/** Reserved identities for local permission-center examples, never arbitrary staff. */
interface PermissionSeed {employeeId:string;employeeName:string;loginEmail:string;enabled:boolean;isSystem:boolean;openedVia:'password'|'email';invitation?:{sentAt:string;expiresAt:string;revoked?:boolean}}
const invitation=(hours:number,revoked=false)=>{const now=Date.now();return {sentAt:new Date(now+(hours-72)*3600000).toISOString(),expiresAt:new Date(now+hours*3600000).toISOString(),...(revoked?{revoked:true}:{})};};
export const PERMISSION_DEMO_EXTRAS:PermissionSeed[]=[
 {employeeId:'demo-permission-unassigned',employeeName:'陈嘉宁',loginEmail:'permission.unassigned.demo@menusifu.cn',enabled:true,isSystem:false,openedVia:'password'},
 {employeeId:'demo-permission-disabled',employeeName:'赵明远',loginEmail:'permission.disabled.demo@menusifu.cn',enabled:false,isSystem:false,openedVia:'password'},
 {employeeId:'permission-invite-pending',employeeName:'王思宁',loginEmail:'permission.pending.demo@menusifu.cn',enabled:false,isSystem:false,openedVia:'email',invitation:invitation(71)},
 {employeeId:'permission-invite-expired',employeeName:'周雨桐',loginEmail:'permission.expired.demo@menusifu.cn',enabled:false,isSystem:false,openedVia:'email',invitation:invitation(-24)},
 {employeeId:'permission-invite-revoked',employeeName:'陈雅雯',loginEmail:'permission.revoked.demo@menusifu.cn',enabled:false,isSystem:false,openedVia:'email',invitation:invitation(48,true)},
 {employeeId:'permission-invite-accepted',employeeName:'林若晴',loginEmail:'permission.accepted.demo@menusifu.cn',enabled:true,isSystem:false,openedVia:'email'},
];
const emails:Record<string,string>={ent002:'preset.zhou@menusifu.cn',ent003:'blueprint.wu@menusifu.cn',ent004:'audit.zheng@menusifu.cn',...Object.fromEntries(PERMISSION_DEMO_EXTRAS.map(a=>[a.employeeId,a.loginEmail]))};
export interface PermissionDemoAccount {id:string;employeeId:string;employeeName:string;loginEmail:string;enabled:boolean;isSystem?:boolean}
export function permissionDemoAccounts(accounts:readonly PermissionDemoAccount[]):PermissionDemoAccount[]{
  return accounts.filter(a=>(a.isSystem===true||PERMISSION_DEMO_EXTRAS.some(seed=>seed.employeeId===a.employeeId&&seed.loginEmail===a.loginEmail.trim().toLowerCase()))&&a.id==='acct-'+a.employeeId&&emails[a.employeeId]===a.loginEmail.trim().toLowerCase());
}
export function permissionDemoExtraAccounts(existing:readonly {id?:string;employeeId?:string;loginEmail?:string}[]){
  return PERMISSION_DEMO_EXTRAS.filter(seed=>!existing.some(a=>(a.employeeId===seed.employeeId||a.id==='acct-'+seed.employeeId)&&(a.loginEmail??'').trim().toLowerCase()!==seed.loginEmail));
}
