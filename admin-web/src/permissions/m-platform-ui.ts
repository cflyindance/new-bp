import {openRoleAuditPanel} from './role-audit-panel';
import {accountOpeningFields,accountPasswordFields,bindAccountOpening,invitationStatus} from './account-opening-ui';
import {ROLE_LIST_CREATE_LABEL, ROLE_ACTION_LABELS, renderRoleActions, renderRoleListTable, renderRoleMemberCount, uniqueRoleEmployeeIds, openRoleMembersDialog} from './role-list-ui';
import {renderStandalonePageHeader} from '../ui/standalone-page-header';
import {bindEmployeeAccess} from './employee-access-ui';
import {employeeAccessRoute,providerEmployeeScope,providerRoleLabel} from './employee-access-domain';
import {getEnterpriseMerchantSnapshotForAuthorization} from '../config/enterprise-merchant-store';
import {readProviderState} from './provider-access-store';
import { bindPermissionAudit } from './permission-audit-ui';
import {bindProviderAccess} from './provider-access-ui';
import {mGrantChanges,mRoleName,openMPermissionComparison} from './m-permission-comparison';
import './center.css';
import './m-platform.css';
import {buildMEditorCatalog,mEditorValue,renderMRolePermissionEditor} from './m-platform-editor';
import {buildMCheckboxTree,mCheckboxPresentation,applyMCheckboxChoice,applyMCheckboxBatch} from './m-role-checkbox-tree';
import {renderPermissionCheckboxTree,visiblePermissionCheckboxTree} from './center-role-tree';
import {createRoleTreeState,flattenRoleTree,type RoleTreeState} from './center-role-tree-model';
import {bindPermissionCheckboxTree,initializePermissionTree,refreshPermissionTreeChecks,selectEffectivePermissions} from './permission-checkbox-controls';
import { PERMISSION_ROLE_LABELS, M_MODULES, M_PAGES, M_RESOURCES, mModuleKey, mPageKey, mActionKey, type MAccess } from './m-platform-catalog';
import { mResolve, mRoleState, type MRole, type MState } from './m-platform-domain';
import { currentMAccess, currentMAccount, readMState, saveMState, requireMAction } from './m-platform-store';
import * as accounts from './enterprise-staff-account-store';
import {canDeleteMStaffAccount,deleteDisabledMStaffAccount,saveMAccountChange} from './m-platform-account-actions';
import {ensureMStaffAccountScenarios,mStaffAccountMethod,mStaffAccountName} from './m-staff-account-scenarios';
export const mEsc = (value: unknown): string => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const prefix = '/m-platform/permissions';
let canLeave: (() => boolean) | undefined;
let editorHash = '';
let savedEditor: { path: string; tree: RoleTreeState } | undefined;
window.addEventListener('beforeunload', event => { if (canLeave) { event.preventDefault(); event.returnValue = ''; } });
window.addEventListener('hashchange', event => {
  if (canLeave && !canLeave()) { event.stopImmediatePropagation(); history.replaceState(null, '', editorHash); return; }
  canLeave = undefined;
}, true);
export function renderMCenter(path: string): string {
  return `<div class="pc mp-center" id="m-permission-center" data-path="${mEsc(path)}"><p class="pc-empty">正在加载权限中心…</p></div>`;
}
export function bindMCenter(onMount: () => void): void {
  const root = document.getElementById('m-permission-center');
  if (!root) return;
  const host: HTMLElement = root;
  const recordsPath=/^\/m-platform\/permissions\/staff\/([^/?]+)\/records$/.exec((root.dataset.path??'').split('?')[0]);
  if(recordsPath){
    let id:string;
    try{id=decodeURIComponent(recordsPath[1]);}catch{host.innerHTML='<p class="pc-empty">员工不存在</p>';return;}
    const account=accounts.listStaffLoginAccounts().find(item=>item.employeeId===id);
    bindPermissionAudit(host,{id,name:account?mStaffAccountName(account):id});
    return;
  }
  const employeeRoute=employeeAccessRoute(root.dataset.path??'');
  if(employeeRoute){try{bindEmployeeAccess(root,employeeRoute.id,employeeRoute.preview,guard=>{canLeave=guard;editorHash=location.hash;});}catch(e){root.textContent=(e as Error).message;}return;}
  if((root.dataset.path??'').split('?')[0].endsWith('/change-log')){bindPermissionAudit(root);return;}
  if((root.dataset.path??'').includes('/provider-roles')||(root.dataset.path??'').endsWith('/merchant-access')){try{bindProviderAccess(root,root.dataset.path??'',guard=>{canLeave=guard;editorHash=location.hash;});}catch(e){root.textContent=(e as Error).message;}return;}
  let state: MState;
  try { state = readMState(); } catch { host.innerHTML = '<p class="pc-error">权限数据无法读取，请保留原数据并联系管理员。</p>'; return; }
  const path = (host.dataset.path ?? '').split('?')[0];
  const roleView = new URLSearchParams(location.hash.split('?')[1]??'').get('view')==='effective';
  const restoredEditor = savedEditor?.path === path ? savedEditor : undefined;
  savedEditor = undefined;
  const decodeId = (id: string) => { try { return decodeURIComponent(id); } catch { return id; } };
  const staffView = path.includes('/staff');
  const roleId = path.startsWith(`${prefix}/roles/edit/`) ? decodeId(path.slice(`${prefix}/roles/edit/`.length)) : '';
  const employeeId = path.startsWith(`${prefix}/staff/`) ? decodeId(path.slice(`${prefix}/staff/`.length)) : '';
  let draft = structuredClone(state), dirty = false, selected = mModuleKey(M_MODULES[0].id), preview = roleView, query = '', editingSelection = selected, accountFilter = '', methodFilter = '', providerRoleFilter = '', accountNotice = '', seedFailure = '';
  const role = () => draft.roles.find(r => r.id === roleId);
  const originalRole = () => state.roles.find(r => r.id === roleId)!;
  const account = () => accounts.listStaffLoginAccounts().find(a => a.employeeId === employeeId);
  const allowed = (page: string, action: string) => currentMAccess(mActionKey(page, action)) === 'edit';
  const button = (text: string, attr: string, enabled = true, primary = false) => `<button type="button" ${attr} ${enabled ? '' : 'disabled title="暂无操作权限"'} class="${primary ? 'primary' : ''}">${mEsc(text)}</button>`;
  if(path===prefix+'/staff'&&allowed('staff','account')){
    try{ensureMStaffAccountScenarios();}
    catch{seedFailure='部分账号场景暂未加载，请刷新后重试。';}
  }
  const members = (id: string) => draft.employees.filter(e => e.roleIds.includes(id));
  function mark(): void {
    const before = state.roles.find(r => r.id === roleId)?.grants ?? {}, after = role()?.grants ?? {};
    dirty = [...new Set([...Object.keys(before), ...Object.keys(after)])].some(key => (before[key] ?? 'hidden') !== (after[key] ?? 'hidden'));
    editorHash = location.hash;
    canLeave = dirty ? () => confirm('有未保存的修改，确定放弃并离开？') : undefined;
  }
  function persist(action: string, object: string, gate: [string, string], next = draft): void {
    state = saveMState(next, action, object, gate); draft = structuredClone(state); dirty = false; canLeave = undefined;
  }
  function error(message: string): void { const target = host.querySelector<HTMLElement>('[data-mp-error]'); if (target) target.textContent = message; }
  const access = (key: string): MAccess => roleId && role() ? mResolve(mRoleState(role()!), 'preview', key) : mResolve(draft, employeeId, key, account()?.enabled === true);
  const roleName = (role: MRole) => mRoleName(role.id,role.name);
  const permissionCount = (role: MRole) => {
    const effective = mRoleState(role);
    return [...M_RESOURCES.keys()].filter(key=>M_RESOURCES.get(key)?.kind!=='module'&&mResolve(effective,'preview',key)!=='hidden').length;
  };
  const editorCatalog = buildMEditorCatalog();
  const treeNodes=roleId?buildMCheckboxTree(editorCatalog):[];
  const treeState=restoredEditor?.tree??createRoleTreeState();
  const seenKeys=new Set<string>(),sharedKeys=new Set<string>();
  for(const node of flattenRoleTree(treeNodes))if(node.key){
    if(seenKeys.has(node.key))sharedKeys.add(node.key);
    seenKeys.add(node.key);
  }
  const presentation=()=>mCheckboxPresentation(role()!,originalRole(),sharedKeys);
  const visibleNodes=()=>visiblePermissionCheckboxTree(treeNodes,treeState,presentation()).nodes;
  const mayDefault=(key:string)=>currentMAccess(key)!=='hidden';
  const isEditing=()=>!!role()&&!preview&&!roleView&&allowed('roles','edit');
  if(role()&&!restoredEditor)initializePermissionTree(treeNodes,treeState,presentation().effective);
  function refreshSavedSelection(previous:MRole):void {
    selectEffectivePermissions(treeNodes,treeState,presentation().effective,mCheckboxPresentation(previous,previous,sharedKeys).effective);
    savedEditor={path,tree:treeState};
    onMount();
  }
  function editor(): string {
    if(isEditing())return renderPermissionCheckboxTree(treeNodes,treeState,presentation());
    if (preview || employeeId || roleId) {
      const keys = [...editorCatalog.resources.values()].filter(r => r.type !== 'action' && mEditorValue(editorCatalog,r.key,access) !== 'hidden').map(r => r.key);
      if (!keys.includes(selected)) selected = keys[0] ?? '';
    }
    return renderMRolePermissionEditor({catalog:editorCatalog,selected,preview:preview||!!employeeId||!!roleId,
      readonly:preview||!!employeeId||!allowed('roles','edit'),search:query,
      own:key=>role()?.grants[key]??'hidden',value:access});
  }
  function staffAccountActions(account:accounts.StaffLoginAccount):string {
    const canOperate=allowed('staff','account'),id=mEsc(account.id);
    if(account.invitation){
      const resend=button('重发邀请',`data-mp-invite-resend="${id}"`,canOperate);
      return invitationStatus(account)==='待接受邀请'
        ?resend+button('撤销邀请',`data-mp-invite-revoke="${id}"`,canOperate)+button('模拟接受邀请',`data-mp-invite-accept="${id}"`,canOperate)
        :resend;
    }
    return button('编辑账号',`data-mp-account="${id}"`,canOperate)
      +button(account.enabled?'停用':'启用',`data-mp-toggle="${id}"`,canOperate)
      +(canOperate&&canDeleteMStaffAccount(account)?`<button type="button" class="danger" data-mp-account-delete="${id}">删除账号</button>`:'');
  }
  function recentChanges():string {
    return `<table><thead><tr><th scope="col">时间</th><th scope="col">操作人</th><th scope="col">操作</th><th scope="col">变更对象</th></tr></thead><tbody>${state.logs.slice(0,5).map(log=>{
      const preset=log.id.startsWith('m-demo-log-');
      return `<tr><td>${mEsc(new Date(log.at).toLocaleString())}</td><td>${mEsc(preset?'系统':log.actor)}</td><td>${mEsc(preset?log.action.replace(/^演示[：:]\s*/,''):log.action)}</td><td>${mEsc(preset?log.object.replace(/^演示[·：:]\s*/,''):log.object)}</td></tr>`;
    }).join('')||'<tr><td colspan="4" class="pc-empty">暂无变更记录</td></tr>'}</tbody></table>`;
  }
  function render(): void {
    const positions = [...host.querySelectorAll<HTMLElement>('[data-scroll]')].map(el => [el.dataset.scroll!, el.scrollTop] as const);
    const message = '<p class="pc-error" data-mp-error role="alert"></p>';
    if (roleId || employeeId) {
      const object = roleId ? role() : account();
      if (!object) { host.innerHTML = renderStandalonePageHeader({titleHtml:'角色或员工不存在',backHtml:button('返回','data-mp-do="back"')}); return; }
      const name = roleId ? roleName(role()!) : account()!.employeeName;
      host.innerHTML = `<div class="pc-full">${renderStandalonePageHeader({className:'pc-heading',titleHtml:mEsc(name),backHtml:button('返回','data-mp-do="back"'),subtitleHtml:`<span class="pc-tag">${roleView?'查看权限':'编辑权限'}</span>`,actionsHtml:roleId ? (roleView||!allowed('roles','edit') ? (roleView&&allowed('roles','edit')?`<a class="pc-link" href="#${path}">编辑权限</a>`:'') : button(preview ? '返回编辑' : '查看菜单效果', 'data-mp-do="preview"')+(preview?'':button('取消','data-mp-do="back"')+button('保存更改','data-mp-do="save-grants"',dirty,true))) : button('分配角色', `data-mp-assign="${mEsc(employeeId)}"`, allowed('staff', 'assign'))})}${message}${employeeId ? `<div class="mp-role-summary">${(draft.employees.find(e => e.id === employeeId)?.roleIds ?? []).map(id => `<span class="pc-tag">${mEsc(draft.roles.find(r => r.id === id)?.name ?? '失效角色')}</span>`).join('') || '尚未分配角色'}${account()?.enabled ? '' : '<span class="pc-tag">账号已停用，全部权限不生效</span>'}</div>` : ''}<div class="pc-content">${editor()}</div><footer class="pc-footer"><span role="status">${dirty ? '有未保存的修改' : restoredEditor ? '保存成功' : '所有修改已保存'}</span></footer></div>`;
    } else if (path.endsWith('/roles') || path.endsWith('/roles/new')) {
      const rows = state.roles.filter(r=>roleName(r).toLowerCase().includes(query.trim().toLowerCase())).map(r => {
        const employeeIds = uniqueRoleEmployeeIds(members(r.id).map(e => e.id));
        return `<tr><td><strong>${mEsc(roleName(r))}</strong>${r.system ? '<span class="pc-tag">系统角色</span>' : ''}</td><td>${mEsc(r.description) || '—'}</td><td><a class="pc-link" href="#${prefix}/roles/edit/${encodeURIComponent(r.id)}?view=effective" aria-label="查看${mEsc(roleName(r))}的权限">${permissionCount(r)} 项</a></td><td>${renderRoleMemberCount(employeeIds.length, `data-mp-members="${mEsc(r.id)}"`, roleName(r))}</td><td>${renderRoleActions({
          permissions: `<a class="pc-link" href="#${prefix}/roles/edit/${encodeURIComponent(r.id)}">编辑权限</a>`,
          edit: button(ROLE_ACTION_LABELS.edit, `data-mp-edit="${mEsc(r.id)}"`, allowed('roles', 'edit')),
          copy: button(ROLE_ACTION_LABELS.copy, `data-mp-copy="${mEsc(r.id)}"`, allowed('roles', 'create')),
          changes: currentMAccess(mPageKey('permission-log')) !== 'hidden' ? button(ROLE_ACTION_LABELS.changes, `data-role-audit-open="${mEsc(r.id)}"`) : '',
          delete: button(ROLE_ACTION_LABELS.delete, `data-mp-delete="${mEsc(r.id)}"`, allowed('roles', 'delete') && !r.system),
        })}</td></tr>`;
      }).join('');
      host.innerHTML = `<header class="pc-heading permission-role-list-heading"><h1>${PERMISSION_ROLE_LABELS.platformTitle}</h1></header><div class="pc-toolbar mp-list-toolbar"><input data-mp-role-search aria-label="搜索角色" placeholder="搜索角色名称" value="${mEsc(query)}">${button(ROLE_LIST_CREATE_LABEL, 'data-mp-do="new-role"', allowed('roles', 'create'), true)}</div>${message}${renderRoleListTable(rows,!!query.trim())}`;
    } else if (staffView) {
      let providerState:ReturnType<typeof readProviderState>|undefined;
      const providerVisible=currentMAccess(mPageKey('provider-roles'))!=='hidden';
      if(providerVisible)try{providerState=readProviderState();}catch{/* Keep the independent M dimension available. */}
      const statuses=['已启用','已停用','待接受邀请','邀请已撤销','邀请已过期'];
      const staffAccounts = accounts.listStaffLoginAccounts();
      const providerScopes = new Map(staffAccounts.map(account => [
        account.employeeId, providerState ? providerEmployeeScope(providerState, account.employeeId) : undefined,
      ]));
      const rows=staffAccounts.filter(a=>
        (!providerState || !providerRoleFilter || providerScopes.get(a.employeeId)?.roles.has(providerRoleFilter)) &&
        (!accountFilter||invitationStatus(a)===accountFilter)&&(!methodFilter||mStaffAccountMethod(a)===methodFilter)&&
        `${a.employeeId} ${mStaffAccountName(a)} ${a.loginEmail}`.toLowerCase().includes(query.trim().toLowerCase()));
      host.innerHTML = `<header class="pc-heading"><h1>员工与账号</h1></header><div class="pc-toolbar mp-list-toolbar"><div class="pc-actions"><input data-mp-staff-search aria-label="搜索员工" value="${mEsc(query)}" placeholder="姓名、工号或邮箱"><select data-mp-account-filter aria-label="账号状态"><option value="">全部账号状态</option>${statuses.map(status=>`<option ${status===accountFilter?'selected':''}>${status}</option>`).join('')}</select><select data-mp-method-filter aria-label="开通方式"><option value="">全部开通方式</option>${['邮箱邀请','设置密码','—'].map(method=>`<option value="${method}" ${method===methodFilter?'selected':''}>${method==='—'?'未知':method}</option>`).join('')}</select>${providerState ? `<select data-mp-provider-role-filter aria-label="商户访问角色"><option value="">全部商户访问角色</option>${providerState.roles.map(role=>`<option value="${mEsc(role.id)}" ${role.id===providerRoleFilter?'selected':''}>${mEsc(providerRoleLabel(role))}</option>`).join('')}</select>` : ''}</div>${button('新增员工账号', 'data-mp-do="new-account"', allowed('staff', 'account'), true)}</div>${message}${accountNotice?`<p class="pc-notice" role="status">${mEsc(accountNotice)}</p>`:''}${seedFailure?`<p class="pc-error" role="alert">${mEsc(seedFailure)}</p>`:''}<div class="pc-card"><table><thead><tr>${['员工','登录邮箱','开通方式','账号状态','平台管理角色','商户访问角色','授权品牌／门店','操作'].map(title=>`<th scope="col">${title}</th>`).join('')}</tr></thead><tbody>${rows.map(a=>{
        const employeePath=prefix+'/staff/'+encodeURIComponent(a.employeeId);
        const roles=(state.employees.find(e=>e.id===a.employeeId)?.roleIds??[]).map(id=>state.roles.find(r=>r.id===id));
        const method=mStaffAccountMethod(a);
        const scope=providerScopes.get(a.employeeId);
        const unavailable=providerVisible?'数据读取失败':'无查看权限';
        const providerRoles=scope ? (scope.system?'系统管理员':[...scope.roles.values()].map(mEsc).join('、')||'未配置') : unavailable;
        const scopeButton = (kind: 'brands'|'stores'|'all', label: string) =>
          `<button type="button" data-mp-scope-employee="${mEsc(a.employeeId)}" data-mp-scope-kind="${kind}" aria-label="${mEsc(mStaffAccountName(a))} · ${label}">${label}</button>`;
        const scopes=scope ? (scope.system ? scopeButton('all','全部品牌／门店') : [
          scope.brands.size ? scopeButton('brands',`${scope.brands.size} 个品牌`) : '',
          scope.stores.size ? scopeButton('stores',`${scope.stores.size} 家指定门店`) : '',
        ].filter(Boolean).join(' ') || '未配置') : unavailable;
        return `<tr><td><strong>${mEsc(mStaffAccountName(a))}</strong><br><small>${mEsc(a.employeeId)}</small></td><td>${mEsc(a.loginEmail)}</td><td>${method}</td><td><span class="pc-tag">${invitationStatus(a)}</span></td><td>${roles.map(r=>r?mEsc(roleName(r)):'失效角色').join('、')||'未授权'}</td><td>${providerRoles}</td><td><div class="pc-actions">${scopes}</div></td><td><div class="pc-actions"><a class="pc-link" href="#${employeePath}/roles">管理授权</a>${currentMAccess(mPageKey('permission-log'))!=='hidden'?`<a class="pc-link" href="#${employeePath}/records">变更记录</a>`:''}${staffAccountActions(a)}</div></td></tr>`;
      }).join('')||'<tr><td colspan="8" class="pc-empty">暂无匹配员工</td></tr>'}</tbody></table></div>`;
    } else {
      const stats = [['角色', state.roles.length], ['员工账号', accounts.listStaffLoginAccounts().length], ['已授权员工', state.employees.filter(e => e.roleIds.length).length], ['可授权菜单页', M_PAGES.length]];
      host.innerHTML = `<header class="pc-heading"><h1>权限总览</h1></header>${message}<div class="pc-stats mp-overview-stats">${stats.map(([label, count]) => `<div class="pc-card">${label}<strong>${count}</strong></div>`).join('')}</div>${currentMAccess(mPageKey('permission-log'))==='hidden'?'':`<section class="pc-card"><header class="pc-toolbar"><h2>最近变更</h2><a class="pc-link" href="#${prefix}/change-log?type=m">查看全部记录</a></header>${recentChanges()}</section>`}`;
    }
    if(isEditing())refreshPermissionTreeChecks(host,treeNodes,visibleNodes(),treeState);
    for (const [id, top] of positions) { const el = host.querySelector<HTMLElement>(`[data-scroll="${id}"]`); if (el) el.scrollTop = top; }
  }
  function dialog(title: string, body: string, save: (form: HTMLFormElement) => void, primary='保存'): HTMLDialogElement {
    const modal = document.createElement('dialog'); modal.className = 'pc-dialog mp-permission-dialog';
    modal.setAttribute('aria-label', title);
    modal.innerHTML = `<form class="pc" novalidate><h2>${mEsc(title)}</h2><div class="pc-form">${body}</div><p class="pc-error" role="alert"></p><footer><button type="button" data-cancel>取消</button><button class="primary" type="submit">${mEsc(primary)}</button></footer></form>`;
    document.body.append(modal);
    modal.addEventListener('close', () => modal.remove());
    modal.querySelector('[data-cancel]')!.addEventListener('click', () => modal.close());
    modal.querySelector('form')!.addEventListener('submit', event => {
      event.preventDefault();
      try { save(event.currentTarget as HTMLFormElement); modal.close(); render(); }
      catch (e) { modal.querySelector('.pc-error')!.textContent = (e as Error).message; }
    }); modal.showModal(); return modal;
  }
  const field = (label: string, name: string, value = '', type = 'text', extra = '') => `<label>${label}<input name="${name}" type="${type}" value="${mEsc(value)}" ${extra}></label>`;
  function editRole(id?: string, copy = false): void {
    requireMAction('roles', id && !copy ? 'edit' : 'create');
    const source = state.roles.find(r => r.id === id);
    dialog(copy ? '复制角色' : source ? '编辑角色' : '新建角色', field('角色名称', 'name', copy ? '' : source?.name, 'text', 'maxlength="30" required') + `<label>角色描述<textarea name="description" maxlength="160">${mEsc(source?.description)}</textarea></label>`, form => {
      const data = new FormData(form), name = String(data.get('name') ?? '').trim(), description = String(data.get('description') ?? '').trim();
      const next = structuredClone(state);
      if (source && !copy) Object.assign(next.roles.find(r => r.id === id)!, { name, description });
      else next.roles.push({ id: crypto.randomUUID(), name, description, grants: copy ? { ...source!.grants } : {} });
      persist(source && !copy ? '编辑角色' : copy ? '复制角色' : '新建角色', name, ['roles', source && !copy ? 'edit' : 'create'], next);
    });
  }
  function assign(id: string): void {
    location.hash=`${prefix}/staff/${encodeURIComponent(id)}/roles`;
  }

  function editAccount(id?: string): void {
    requireMAction('staff', 'account');
    const source = accounts.getStaffLoginAccountById(id ?? '');
    const modal = dialog(source ? '编辑员工账号' : '新增员工账号', (!source ? accountOpeningFields() : '') + field('员工工号', 'employeeId', source?.employeeId, 'text', source ? 'readonly' : 'required') + field('员工姓名', 'employeeName', source?.employeeName, 'text', 'required maxlength="30"') + field('登录邮箱', 'email', source?.loginEmail, 'email', 'required') + (source ? field('新密码（留空保留原密码）', 'password', '', 'password', 'autocomplete="new-password"') + field('确认密码', 'confirmPassword', '', 'password', 'autocomplete="new-password"') : accountPasswordFields()), form => {
      requireMAction('staff', 'account');
      const data = new FormData(form), employeeId = String(data.get('employeeId') ?? '').trim(), employeeName = String(data.get('employeeName') ?? '').trim(), loginEmail = String(data.get('email') ?? '').trim(), password = String(data.get('password') ?? ''), confirmPassword = String(data.get('confirmPassword') ?? '');
      const openingMethod = data.get("openingMethod") === "invite" ? "invite" : "password";
      if (source?.invitation) throw Error("待接受邀请的账号请使用重发、撤销或模拟接受邀请操作");
      const problem = accounts.validateStaffAccountInput({ employeeId, employeeName, loginEmail, password, confirmPassword, requirePassword: source ? !!password : openingMethod === "password", excludeId: source?.id });
      if (problem) throw Error(problem);
      if (employeeName.length > 30) throw Error('员工姓名最多 30 字');
      saveMAccountChange(state, source, { employeeId, employeeName, loginEmail, password: !source && openingMethod === "invite" ? "" : password, ...(!source ? {openingMethod} : {}) });
      state = readMState(); draft = structuredClone(state);
      accountNotice=source?'账号已更新':openingMethod==='invite'?'邀请已创建':'账号已开通';
    });
    if (!source) bindAccountOpening(modal);
  }
  function viewStaffScope(trigger: HTMLElement): void {
    if (currentMAccess(mPageKey('provider-roles')) === 'hidden') return;
    const employee = accounts.listStaffLoginAccounts().find(account => account.employeeId === trigger.dataset.mpScopeEmployee);
    const kind = trigger.dataset.mpScopeKind;
    if (!employee || (kind !== 'brands' && kind !== 'stores' && kind !== 'all')) return;
    const scope = providerEmployeeScope(readProviderState(), employee.employeeId);
    const snapshot = scope.system ? undefined : getEnterpriseMerchantSnapshotForAuthorization();
    const brands = new Map(snapshot?.merchants.map(brand => [brand.merchantId, brand]));
    const stores = new Map(snapshot?.stores.map(store => [store.storeId, store]));
    const rows = scope.system
      ? '<tr><td>全部品牌／门店</td><td>—</td><td>系统管理员</td></tr>'
      : [...(kind === 'stores' ? scope.stores : scope.brands)].map(([id, roles]) => {
        const brand = kind === 'brands' ? brands.get(id) : undefined;
        const store = kind === 'stores' ? stores.get(id) : undefined;
        return `<tr><td>${mEsc(brand?.name ?? store?.name ?? id)}${kind === 'brands' ? '<br><small>含新增门店</small>' : ''}</td><td>${mEsc(brand?.bid ?? id)}</td><td>${[...roles.values()].map(mEsc).join('、')}</td></tr>`;
      }).join('');
    const modal = document.createElement('dialog');
    const titleId = `staff-scope-${crypto.randomUUID()}`;
    modal.className = 'pc-dialog permission-role-members-dialog';
    modal.setAttribute('aria-labelledby', titleId);
    const title = kind === 'brands' ? '授权品牌' : kind === 'stores' ? '指定门店' : '授权品牌／门店';
    modal.innerHTML = `<div class="pc"><h2 id="${titleId}">${title} · ${mEsc(mStaffAccountName(employee))}</h2>
      <div class="permission-role-members-scroll">${rows ? `<table class="permission-role-members-table"><thead><tr><th scope="col">授权对象</th><th scope="col">编号</th><th scope="col">商户访问角色</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="pc-empty">未配置</p>'}</div>
      <footer><button type="button" autofocus>关闭</button></footer></div>`;
    modal.querySelector('button')!.addEventListener('click', () => modal.close());
    modal.addEventListener('close', () => { modal.remove(); if (trigger.isConnected) trigger.focus(); }, {once:true});
    document.body.append(modal);
    modal.showModal();
  }

  host.addEventListener('click', event => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('button'); if (!target || target.hasAttribute('disabled')) return;
    try {
      if (target.hasAttribute('data-mp-scope-kind')) { viewStaffScope(target); return; }
      if (target.dataset.page) { selected = target.dataset.page; render(); }
      const inviteId = target.dataset.mpInviteResend || target.dataset.mpInviteRevoke || target.dataset.mpInviteAccept;
      if (inviteId) {
        requireMAction('staff', 'account');
        const source = accounts.getStaffLoginAccountById(inviteId);
        if (!source?.invitation) throw Error('邀请不存在或已接受');
        if (target.dataset.mpInviteAccept) {
          dialog('模拟接受邀请', `<p>邀请到期时间 ${mEsc(new Date(source.invitation.expiresAt).toLocaleString())}</p>` + field('登录密码','password','','password','required minlength="6" autocomplete="new-password"') + field('确认密码','confirmPassword','','password','required minlength="6" autocomplete="new-password"'), form => {
            const latest = accounts.getStaffLoginAccountById(inviteId);
            if (!latest?.invitation || latest.invitation.revoked || Date.parse(latest.invitation.expiresAt) <= Date.now()) throw Error('邀请已撤销、过期或已接受，请刷新后重试');
            const fd = new FormData(form), password = String(fd.get('password') ?? '');
            if (password.length < 6 || password !== fd.get('confirmPassword')) throw Error('密码至少 6 位，且两次输入须一致');
            saveMAccountChange(readMState(), latest, {password, enabled:true, invitation:undefined}); state=readMState(); draft=structuredClone(state);
            accountNotice='账号已启用';
          });
        } else {
          dialog(target.dataset.mpInviteRevoke ? '撤销邀请' : '重发邀请',target.dataset.mpInviteRevoke?'<p>撤销后，此邀请无法用于开通账号。</p>':'<p>重发后，邀请有效期重新计为 72 小时。</p>', () => {
            const latest=accounts.getStaffLoginAccountById(inviteId); if(!latest?.invitation) throw Error('邀请已变化，请刷新');
            saveMAccountChange(readMState(),latest,{invitation:target.dataset.mpInviteRevoke ? {...latest.invitation,revoked:true} : {sentAt:new Date().toISOString(),expiresAt:new Date(Date.now()+72*60*60*1000).toISOString()}}); state=readMState(); draft=structuredClone(state);
            accountNotice=target.dataset.mpInviteRevoke?'已撤销邀请':'已重发邀请';
          });
        }
        return;
      }
      if (target.dataset.mpEdit) editRole(target.dataset.mpEdit);
      if (target.dataset.mpCopy) editRole(target.dataset.mpCopy, true);
      if (target.dataset.mpAssign) assign(target.dataset.mpAssign);
      if (target.dataset.mpAccount) editAccount(target.dataset.mpAccount);
      if(target.dataset.mpAccountDelete){
        requireMAction('staff','account');
        const id=target.dataset.mpAccountDelete;
        const account=accounts.getStaffLoginAccountById(id);
        if(!account||!canDeleteMStaffAccount(account))throw Error('仅支持删除已停用的普通账号。');
        dialog('删除账号',`<p>确定删除「${mEsc(mStaffAccountName(account))}」的账号？删除后会解除该员工的角色及商户访问授权。</p>`,()=>{
          deleteDisabledMStaffAccount(state,id);
          state=readMState();draft=structuredClone(state);accountNotice='账号已删除';
        },'确认删除');return;
      }
      if (target.dataset.mpToggle) {
        requireMAction('staff','account');
        const id=target.dataset.mpToggle;
        const account=accounts.getStaffLoginAccountById(id);
        if(!account||account.invitation)throw Error('账号状态已变化，请刷新后重试。');
        const verb=account.enabled?'停用':'启用', enabled=!account.enabled;
        dialog(verb+'账号',`<p>确定${verb}「${mEsc(mStaffAccountName(account))}」的账号？</p>`,()=>{
          const latest=accounts.getStaffLoginAccountById(id);
          if(!latest||latest.invitation||latest.enabled!==account.enabled)throw Error('账号状态已变化，请刷新后重试。');
          const isCurrent=currentMAccount()?.id===id;
          saveMAccountChange(state,latest,{enabled});state=readMState();draft=structuredClone(state);
          accountNotice=enabled?'账号已启用':'账号已停用';
          if(isCurrent)onMount();
        },'确认'+verb);return;
      }
      if (target.dataset.roleAuditOpen) {
        const r=state.roles.find(r=>r.id===target.dataset.roleAuditOpen);
        if(r)openRoleAuditPanel('m',r.id,r.name,target);
        return;
      }
      if (target.dataset.mpMembers) {
        const r = state.roles.find(r => r.id === target.dataset.mpMembers);
        if (r) openRoleMembersDialog(r.name, members(r.id).map(e => e.id), accounts.listStaffLoginAccounts(), target);
      }
      if (target.dataset.mpDelete) {
        requireMAction('roles', 'delete');
        const r = state.roles.find(r => r.id === target.dataset.mpDelete)!;
        if (r.system) throw Error('系统角色不可删除');
        if (members(r.id).length) throw Error('该角色仍有关联员工，请先解除角色绑定');
        if (confirm(`确定删除角色“${r.name}”？`)) { const next = structuredClone(state); next.roles = next.roles.filter(role => role.id !== r.id); persist('删除角色', r.name, ['roles', 'delete'], next); render(); }
      }
      switch (target.dataset.mpDo) {
        case 'new-role': editRole(); break;
        case 'new-account': editAccount(); break;
        case 'preview':
          if (!preview) { editingSelection = selected; preview = true; }
          else { preview = false; selected = editingSelection; }
          render(); break;
        case 'back': location.hash = `${prefix}/${employeeId ? 'staff' : 'roles'}`; break;
        case 'save-grants': {
          if (!dirty||!isEditing()) break;
          const current = role()!, previous=originalRole();
          openMPermissionComparison({
            title:'确认保存更改',summary:`${roleName(current)} · 影响 ${members(roleId).length} 位已关联员工`,
            rows:mGrantChanges(state.roles.find(r=>r.id===roleId)!.grants,current.grants),
            save:()=>{persist('编辑角色权限',current.name,['roles','edit']);},
            onSaved:()=>refreshSavedSelection(previous),
          });
          break;
        }
      }
    } catch (e) { error((e as Error).message); }
  });
  host.addEventListener('change', event => {
    const select = event.target as HTMLSelectElement;
    const attr = ['data-mp-account-filter','data-mp-method-filter','data-mp-provider-role-filter'].find(name=>select.hasAttribute(name));
    if(!attr)return;
    if (attr==='data-mp-account-filter') accountFilter=select.value;
    else if (attr==='data-mp-method-filter') methodFilter=select.value;
    else providerRoleFilter=select.value;
    render();host.querySelector<HTMLSelectElement>(`[${attr}]`)?.focus();
  });
  host.addEventListener('input', event => {
    const input = event.target as HTMLInputElement;
    const attr = ['data-menu-search','data-mp-staff-search','data-mp-role-search'].find(name=>input.hasAttribute(name));
    if (!attr) return;
    const pos = input.selectionStart;
    query = input.value; render(); const next = host.querySelector<HTMLInputElement>(`[${attr}]`); next?.focus(); next?.setSelectionRange(pos, pos);
  });
  if(roleId&&!roleView)bindPermissionCheckboxTree({
    root:host,nodes:treeNodes,state:treeState,visible:visibleNodes,render,
    setChoice:(node,choice)=>{
      if(!isEditing())throw Error('暂无操作权限');
      requireMAction('roles','edit');
      applyMCheckboxChoice(role()!,node,choice,mayDefault);
      mark();
    },
    batch:(nodes,choice)=>{
      if(!isEditing())throw Error('暂无操作权限');
      if(dirty)throw Error('批量设置会直接保存。请先保存现有修改，或取消编辑后重新进入。');
      const previous=originalRole(),next=structuredClone(state);
      const candidate=next.roles.find(item=>item.id===roleId)!;
      applyMCheckboxBatch(candidate,nodes,choice,mayDefault);
      const rows=mGrantChanges(previous.grants,candidate.grants);
      if(!rows.length)throw Error('所选项目已是目标权限');
      openMPermissionComparison({
        title:'批量设置权限',summary:`实际变更 ${rows.length} 项。确认保存后立即生效。`,rows,confirmLabel:'确认并保存',
        save:()=>{
          if(dirty)throw Error('请先处理未保存的修改，再重新预览批量设置');
          persist('批量更新角色权限',candidate.name,['roles','edit'],next);
        },
        onSaved:()=>refreshSavedSelection(previous),
      });
    },
    error:exception=>error((exception as Error).message),
  });
  render();
  if (path.endsWith('/roles/new') && allowed('roles', 'create')) editRole();
}
