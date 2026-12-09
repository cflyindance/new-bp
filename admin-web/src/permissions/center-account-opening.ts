import * as accounts from './staff-account-store';
import {saveCenterState} from './center-store';
import {invitationStatus} from './account-opening-ui';
import type {AuditAccount,CenterState} from './center-domain';
const ACCOUNT_KEY='menusifu:staff-login-accounts:v1';
const newInvitation=()=>{
  const now=Date.now();
  return {sentAt:new Date(now).toISOString(),expiresAt:new Date(now+72*60*60*1000).toISOString()};
};

function auditAccount(account:accounts.StaffLoginAccount|undefined):AuditAccount|undefined {
  if(!account)return;
  const invite=account.invitation;
  return {
    method:account.openedVia??(invite?'email':account.isSystem?'password':undefined),
    ...(invite?{
      invitation:invite.revoked?'revoked':Date.parse(invite.expiresAt)<=Date.now()?'expired':'pending',
      sentAt:invite.sentAt,
      expiresAt:invite.expiresAt,
    }:{}),
  };
}
/** Both local stores roll back together; credentials never enter the permission audit. */
export function openCenterAccount(state:CenterState, employeeId:string, input:{name:string;email:string;password:string;confirmPassword:string;method:'invite'|'password'}, actor:string, operation:'create'|'accept'|'resend'|'revoke'|'toggle'='create',expectedInvite?:accounts.StaffLoginAccount):CenterState {
  const previous=accounts.listStaffLoginAccounts().find(a=>a.employeeId===employeeId);
  if(operation!=='create' && !state.employees.some(e=>e.id===employeeId))throw Error('员工不存在');
  if(operation==='accept'&&expectedInvite&&(previous?.loginEmail!==expectedInvite.loginEmail||previous?.invitation?.sentAt!==expectedInvite.invitation?.sentAt))throw Error('邀请已更新，请重新打开最新邀请');
  if(operation==='accept'&&(!previous?.invitation||previous.invitation.revoked||Date.parse(previous.invitation.expiresAt)<=Date.now()))throw Error('邀请已过期、撤销或不存在，请重新邀请');
  const requiresPassword=operation==='accept'||operation==='create'&&input.method==='password';
  const problem=accounts.validateStaffAccountInput({employeeId,employeeName:input.name,loginEmail:input.email,password:input.password,confirmPassword:input.confirmPassword,requirePassword:requiresPassword,excludeId:previous?.id});
  if(problem)throw Error(problem);
  if(operation==='create'&&previous)throw Error('该员工已有账号');
  if(operation==='resend'&&previous&&!previous.invitation)throw Error('账号已开通，不能重新邀请');
  if(operation==='revoke'&&!previous?.invitation)throw Error('邀请不存在或已接受');
  const beforeAccounts=localStorage.getItem(ACCOUNT_KEY);
  try {
    let account;
    if(!previous) account=accounts.createStaffLoginAccount({employeeId,employeeName:input.name,loginEmail:input.email,password:input.password,enabled:true,openingMethod:input.method});
    else if(operation==='toggle')account=accounts.updateStaffLoginAccount(previous.id,{enabled:!previous.enabled});
    else if(operation==='accept')account=accounts.updateStaffLoginAccount(previous.id,{password:input.password,enabled:true,invitation:undefined});
    else account=accounts.updateStaffLoginAccount(previous.id,{invitation:operation==='revoke'?{...previous.invitation!,revoked:true}:newInvitation()});
    if(!account)throw Error('账号不存在');
    const next=structuredClone(state); let employee=next.employees.find(e=>e.id===employeeId);
    if(!employee){employee={id:employeeId,name:input.name,email:input.email,status:'unopened',bindings:[],overrides:{}};next.employees.push(employee);}
    if(operation==='create'){employee.name=input.name;employee.email=input.email;}
    employee.status=account.invitation?account.invitation.revoked?'revoked':'pending':account.enabled?'enabled':'disabled';
    return saveCenterState(next,state.version,employeeId,operation==='create'?(input.method==='invite'?'创建演示邀请':'设置密码开通账号'):operation==='accept'?'演示接受邀请':operation==='resend'?'重发演示邀请':operation==='toggle'?(account.enabled?'启用账号':'停用账号'):'撤销邀请',actor,{before:auditAccount(previous),after:auditAccount(account)});
  } catch(error) {
    if(beforeAccounts===null)localStorage.removeItem(ACCOUNT_KEY);else localStorage.setItem(ACCOUNT_KEY,beforeAccounts);
    throw error;
  }
}

type AccountEdit={name:string;email:string}|{password:string;confirmPassword:string};

export function editCenterAccount(state:CenterState,source:accounts.StaffLoginAccount,input:AccountEdit,actor:string):CenterState {
  const employee=state.employees.find(e=>e.id===source.employeeId);
  const previous=accounts.getStaffLoginAccountById(source.id);
  if(!employee||!previous||previous.updatedAt!==source.updatedAt)throw Error('账号资料已变化，请重新打开后编辑');
  const reset='password' in input;
  const name=reset?previous.employeeName:input.name.trim();
  const email=reset?previous.loginEmail:input.email.trim().toLowerCase();
  const emailChanged=email!==previous.loginEmail;
  if(reset&&previous.invitation)throw Error('账号尚未开通');
  if(emailChanged&&invitationStatus(previous)!=='待接受邀请')throw Error('只有待接受邀请的账号可以更正登录邮箱并重发邀请');
  if(!reset&&name.length>30)throw Error('员工姓名最多 30 字');
  const problem=accounts.validateStaffAccountInput({employeeId:employee.id,employeeName:name,loginEmail:email,password:reset?input.password:'',confirmPassword:reset?input.confirmPassword:undefined,requirePassword:reset,excludeId:previous.id});
  if(problem)throw Error(problem);
  if(!reset&&name===employee.name&&name===previous.employeeName&&!emailChanged)return state;
  const next=structuredClone(state),target=next.employees.find(e=>e.id===employee.id)!;
  if(!reset){target.name=name;target.email=email;}
  const raw=localStorage.getItem(ACCOUNT_KEY);
  try {
    const account=accounts.updateStaffLoginAccount(previous.id,reset?{password:input.password}:{employeeName:name,...(emailChanged?{loginEmail:email,invitation:newInvitation()}:{})});
    if(!account)throw Error('账号不存在，请刷新后重试');
    const after=auditAccount(account);
    return saveCenterState(next,state.version,employee.id,reset?'重置账号密码':emailChanged?'更正邮箱并重发邀请':'编辑员工账号',actor,{before:auditAccount(previous),after:reset?{...after,passwordReset:true}:after});
  } catch(error){
    if(raw===null)localStorage.removeItem(ACCOUNT_KEY);else localStorage.setItem(ACCOUNT_KEY,raw);
    throw error;
  }
}

/** Delete only the disabled login credential and preserve the employee and their authorization history. */
export function deleteCenterAccount(state:CenterState,employeeId:string,actor:string):CenterState {
  const employee=state.employees.find(e=>e.id===employeeId);
  const account=accounts.listStaffLoginAccounts().find(a=>a.employeeId===employeeId);
  if(!employee||!account)throw Error('账号不存在，请刷新后重试');
  if(employee.status!=='disabled'||account.enabled)throw Error('请先停用账号');
  const beforeAccounts=localStorage.getItem(ACCOUNT_KEY);
  const next=structuredClone(state);
  const target=next.employees.find(e=>e.id===employeeId)!;
  target.status='unopened';
  target.email='';
  try {
    if(!accounts.deleteStaffLoginAccount(account.id))throw Error('账号删除失败，请刷新后重试');
    return saveCenterState(next,state.version,employeeId,'删除登录账号',actor,{before:auditAccount(account)});
  } catch(error){
    if(beforeAccounts===null)localStorage.removeItem(ACCOUNT_KEY);
    else localStorage.setItem(ACCOUNT_KEY,beforeAccounts);
    throw error;
  }
}
