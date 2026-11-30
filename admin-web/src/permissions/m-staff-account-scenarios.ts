import {M_STAFF_LOGIN_STORAGE,listStaffLoginAccounts,upsertStaffLoginAccount} from './enterprise-staff-account-store';
import {requireMAction} from './m-platform-store';
import type {StaffLoginAccount} from './staff-account-store-factory';

const marker='menusifu:m-staff-account-scenarios:v1';
const day=86400000;

export function mStaffAccountMethod(account:StaffLoginAccount):string {
  if(account.openedVia==='email'||account.invitation)return '邮箱邀请';
  return account.openedVia==='password'||account.isSystem&&account.password?'设置密码':'—';
}

export function mStaffAccountName(account:StaffLoginAccount):string {
  return account.employeeId==='demo-permission-disabled'||account.employeeId==='demo-permission-unassigned'
    ? account.employeeName.replace(/^演示\s*[·：:]\s*/,'')
    : account.employeeName;
}

/** Seed only missing reserved identities, once per local account directory. */
export function ensureMStaffAccountScenarios():void {
  if(localStorage.getItem(marker)==='1')return;
  requireMAction('staff','account');
  const initial=localStorage.getItem(M_STAFF_LOGIN_STORAGE);
  const used=listStaffLoginAccounts();
  const now=Date.now(),date=(days:number)=>new Date(now+days*day).toISOString();
  const invite=(sent:number,expires:number,revoked=false)=>({sentAt:date(sent),expiresAt:date(expires),...(revoked?{revoked}:{} )});
  const fixtures:Pick<StaffLoginAccount,'employeeId'|'employeeName'|'openedVia'|'enabled'|'invitation'>[]=[
    {employeeId:'mp-account-email-active',employeeName:'许宁',openedVia:'email',enabled:true},
    {employeeId:'mp-account-disabled',employeeName:'顾晨',openedVia:'password',enabled:false},
    {employeeId:'mp-account-invited',employeeName:'方敏',openedVia:'email',enabled:false,invitation:invite(0,3)},
    {employeeId:'mp-account-revoked',employeeName:'何川',openedVia:'email',enabled:false,invitation:invite(-1,2,true)},
    {employeeId:'mp-account-expired',employeeName:'沈悦',openedVia:'email',enabled:false,invitation:invite(-4,-1)},
  ];
  let written=initial;
  try {
    for(const fixture of fixtures){
      const id='acct-'+fixture.employeeId,loginEmail=fixture.employeeId+'@menusifu.cn';
      if(used.some(row=>row.id===id||row.employeeId===fixture.employeeId||row.loginEmail.toLowerCase()===loginEmail))continue;
      upsertStaffLoginAccount({...fixture,id,loginEmail,password:fixture.invitation?'':crypto.randomUUID(),isSystem:false,orgTier:'enterprise'});
      written=localStorage.getItem(M_STAFF_LOGIN_STORAGE);
    }
    localStorage.setItem(marker,'1');
  } catch(error) {
    if(written!==initial&&localStorage.getItem(M_STAFF_LOGIN_STORAGE)===written){
      if(initial===null)localStorage.removeItem(M_STAFF_LOGIN_STORAGE);else localStorage.setItem(M_STAFF_LOGIN_STORAGE,initial);
    }
    throw error;
  }
}
