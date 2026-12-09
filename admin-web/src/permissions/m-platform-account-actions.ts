import { getAuthenticatedEmail, setAuthenticated } from '../auth/login';
import * as accounts from './enterprise-staff-account-store';
import { M_PERMISSION_STORAGE, readMState, requireMAction, saveMState } from './m-platform-store';
import { PROVIDER_ACCESS_EVENT, PROVIDER_ACCESS_KEY, readProviderState, saveProviderState } from './provider-access-store';
import { mIsAdministrator, type MState } from './m-platform-domain';
type AccountPatch = { employeeId?: string; employeeName?: string; loginEmail?: string; password?: string; enabled?: boolean; openingMethod?: "invite" | "password"; invitation?: accounts.StaffLoginAccount["invitation"] };
export function saveMAccountChange(state: MState, source: accounts.StaffLoginAccount | undefined, patch: AccountPatch): void {
  requireMAction('staff', 'account');
  const emailChanged=!!source&&patch.loginEmail!==undefined&&patch.loginEmail!==source.loginEmail;
  if(source){
    const latest=accounts.getStaffLoginAccountById(source.id);
    if(!latest||latest.updatedAt!==source.updatedAt)throw Error('账号资料已变化，请重新打开后编辑');
    if(emailChanged&&(!latest.invitation||latest.invitation.revoked||Date.parse(latest.invitation.expiresAt)<=Date.now()||!patch.invitation||patch.invitation.sentAt===latest.invitation.sentAt)){
      throw Error('只有待接受邀请的账号可以更正登录邮箱并重发邀请');
    }
  }
  if (source && patch.enabled === false && mIsAdministrator(state, source.employeeId) && !accounts.listStaffLoginAccounts().some(other => other.id !== source.id && other.enabled && mIsAdministrator(state, other.employeeId))) throw Error('不能停用最后一名管理员');
  const oldRaw = localStorage.getItem(M_PERMISSION_STORAGE);
  const safe = (a: AccountPatch & {openedVia?: "email" | "password"}) => ({ employeeId: a.employeeId, employeeName: a.employeeName, loginEmail: a.loginEmail, enabled: a.openingMethod === "invite" ? false : a.enabled, openedVia: a.openingMethod === "invite" ? "email" : a.openingMethod === "password" ? "password" : a.openedVia, invitation: a.invitation });
  // Write audit first; a failed account write restores only this transaction's permissions snapshot.
  const action=emailChanged?'更正邮箱并重发邀请':source&&patch.password&&!source.invitation?'重置密码':patch.openingMethod==='invite'&&!source?'创建邀请':Object.prototype.hasOwnProperty.call(patch,'invitation')?(patch.invitation?.revoked?'撤销邀请':patch.invitation?'重发邀请':'接受邀请'):undefined;
  saveMState(state, action ?? (source ? patch.enabled !== undefined ? patch.enabled ? '启用账号' : '停用账号' : '编辑员工账号' : '新增员工账号'), source?.employeeName ?? patch.employeeName ?? '', ['staff', 'account'], {
    before: source ? safe(source) : null, after: { ...safe(source ?? {}), ...safe({ ...source, ...patch, enabled: patch.enabled ?? source?.enabled ?? true }), passwordChanged: !!patch.password },
  });
  try {
    if (source) {
      const update = { employeeName: patch.employeeName ?? source.employeeName, loginEmail: patch.loginEmail ?? source.loginEmail, enabled: patch.enabled ?? source.enabled, ...(patch.password ? { password: patch.password } : {}), ...(Object.prototype.hasOwnProperty.call(patch, "invitation") ? { invitation: patch.invitation } : {}) };
      if (!accounts.updateStaffLoginAccount(source.id, update)) throw Error('员工账号不存在');
      if (getAuthenticatedEmail()?.toLowerCase() === source.loginEmail.toLowerCase() && update.loginEmail !== source.loginEmail) setAuthenticated(update.loginEmail);
    } else {
      accounts.createStaffLoginAccount({ employeeId: patch.employeeId!, employeeName: patch.employeeName!, loginEmail: patch.loginEmail!, password: patch.password ?? "", enabled: true, openingMethod: patch.openingMethod });
    }
  } catch (error) {
    if (oldRaw === null) localStorage.removeItem(M_PERMISSION_STORAGE); else localStorage.setItem(M_PERMISSION_STORAGE, oldRaw);
    throw error;
  }
}


export function canDeleteMStaffAccount(account: accounts.StaffLoginAccount): boolean {
  return !account.enabled && !account.invitation && !account.isSystem;
}

/** Remove both authorization bindings before removing the disabled login identity. */
export function deleteDisabledMStaffAccount(state:MState,id:string):void {
  requireMAction('staff','account');
  if(readMState().revision!==state.revision)throw Error('权限已被其他窗口修改，请刷新后重试。');
  const account=accounts.getStaffLoginAccountById(id);
  if(!account||!canDeleteMStaffAccount(account))throw Error('仅支持删除已停用的普通账号。');
  const provider=readProviderState();
  if(provider.systemEmployeeIds.includes(account.employeeId))throw Error('系统兼容授权账号不能删除。');
  const providerEmployee=provider.employees.find(employee=>employee.employeeId===account.employeeId);
  if(providerEmployee?.bindings.length){
    try { requireMAction('provider-roles','manage'); }
    catch { throw Error('该员工仍有商户访问授权，请先由有权限的管理员解除。'); }
  }
  const next=structuredClone(state);
  const platformRoles=next.employees.find(employee=>employee.id===account.employeeId)?.roleIds??[];
  next.employees=next.employees.filter(employee=>employee.id!==account.employeeId);
  const before=[
    {key:PROVIDER_ACCESS_KEY,raw:localStorage.getItem(PROVIDER_ACCESS_KEY),event:PROVIDER_ACCESS_EVENT},
    {key:M_PERMISSION_STORAGE,raw:localStorage.getItem(M_PERMISSION_STORAGE),event:'m-platform-permissions-changed'},
  ];
  const written=new Map<string,string|null>();
  try {
    if(providerEmployee?.bindings.length){
      const changed={...provider,employees:provider.employees.filter(employee=>employee.employeeId!==account.employeeId)};
      saveProviderState(changed,provider.revision,account.employeeName,'移除商户访问授权');
      written.set(PROVIDER_ACCESS_KEY,localStorage.getItem(PROVIDER_ACCESS_KEY));
    }
    saveMState(next,'删除账号',account.employeeName,['staff','account'],{
      before:{employeeId:account.employeeId,employeeName:account.employeeName,loginEmail:account.loginEmail,enabled:false,openedVia:account.openedVia,platformRoleIds:platformRoles},
      after:null,
    });
    written.set(M_PERMISSION_STORAGE,localStorage.getItem(M_PERMISSION_STORAGE));
    if(!accounts.deleteStaffLoginAccount(id))throw Error('账号删除失败，请刷新后重试。');
  }catch(error){
    for(const record of before.reverse()){
      if(!written.has(record.key)||localStorage.getItem(record.key)!==written.get(record.key))continue;
      if(record.raw===null)localStorage.removeItem(record.key);
      else localStorage.setItem(record.key,record.raw);
      window.dispatchEvent(new Event(record.event));
    }
    throw error;
  }
}
