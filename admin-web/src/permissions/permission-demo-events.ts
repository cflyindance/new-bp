import {permissionDemoAccounts,type PermissionDemoAccount} from './permission-demo-identities';
import type {MRole,MState} from './m-platform-domain';
import type {ProviderAccessState,ProviderEmployee} from './provider-access-domain';

// Local fixture provenance stays internal; these are not production operation records.
export function permissionFixtureLog(index:number,action:string,object:string,before:unknown,after:unknown,prefix='m-demo-log-case-') {
  return {id:prefix+index,at:new Date(Date.UTC(2026,10,30,2,index)).toISOString(),actor:'刘企业',action,object,before:JSON.stringify(before),after:JSON.stringify(after),source:'fixture' as const};
}
export function platformOperationExamples(roles:MRole[],employees:MState['employees']) {
  const logs:ReturnType<typeof permissionFixtureLog>[]=[];
  const add=(action:string,object:string,before:unknown,after:unknown)=>logs.push(permissionFixtureLog(logs.length,action,object,before,after));
  for(const role of roles.filter(r=>!r.system&&r.id!=='m-demo-unused')) {
    add('新建角色',role.name,{roles:[]},{roles:[{...role,grants:{}}]});
    if(Object.keys(role.grants).length)add('保存角色权限',role.name,{roles:[{...role,grants:{}}]},{roles:[role]});
  }
  const editable=roles.find(r=>r.id==='m-demo-presets')!;
  add('编辑角色',editable.name,{roles:[{...editable,description:'维护平台预设'}]},{roles:[editable]});
  const copy=roles.find(r=>r.id==='m-demo-unused')!;
  add('复制角色',copy.name,{roles:[]},{roles:[copy]});
  const removed={id:'m-demo-deleted',name:'区域支持专员',description:'区域门店支持',grants:{}};
  add('删除角色',removed.name,{roles:[removed]},{roles:[]});
  for(const employee of employees.filter(e=>e.id!=='ent001'))add('分配角色',employee.id,{employees:[{...employee,roleIds:[]}]},{employees:[employee]});
  const account={employeeId:'demo-permission-disabled',employeeName:'赵明远',loginEmail:'permission.disabled.demo@menusifu.cn',openedVia:'password',enabled:true};
  add('新建账号',account.employeeName,null,account);
  add('编辑账号',account.employeeName,{...account,employeeName:'赵明' },account);
  add('更新密码',account.employeeName,{employeeId:account.employeeId,passwordChanged:false},{employeeId:account.employeeId,passwordChanged:true});
  add('停用账号',account.employeeName,account,{...account,enabled:false});
  add('启用账号',account.employeeName,{...account,enabled:false},account);
  add('停用账号',account.employeeName,account,{...account,enabled:false});
  const deleted={employeeId:'permission-former-staff',employeeName:'孙立新',enabled:false,openedVia:'password'};
  add('删除账号',deleted.employeeName,deleted,null);
  const invite={employeeId:'permission-invite-pending',employeeName:'王思宁',enabled:false,openedVia:'email',invitation:{sentAt:'2026-11-30T01:00:00Z',expiresAt:'2026-12-03T01:00:00Z'}};
  add('邀请开通账号',invite.employeeName,null,invite);
  add('重发邀请',invite.employeeName,invite,{...invite,invitation:{sentAt:'2026-11-30T02:00:00Z',expiresAt:'2026-12-03T02:00:00Z'}});
  add('撤销邀请','陈雅雯',{...invite,employeeId:'permission-invite-revoked'},{...invite,employeeId:'permission-invite-revoked',invitation:{...invite.invitation,revoked:true}});
  const accepted={...invite,employeeId:'permission-invite-accepted',employeeName:'林若晴'};
  add('接受邀请',accepted.employeeName,accepted,{employeeId:accepted.employeeId,employeeName:accepted.employeeName,openedVia:'email',enabled:true,passwordChanged:true});
  return logs.reverse();
}
export function merchantOperationExamples(state:ProviderAccessState) {
  const logs:ReturnType<typeof permissionFixtureLog>[]=[];
  const add=(action:string,object:string,before:unknown,after:unknown)=>logs.push(permissionFixtureLog(logs.length,action,object,before,after,'provider-demo-log-case-'));
  for(const role of state.roles){
    add('新建访问角色',role.name,{roles:[]},{roles:[{...role,grants:{}}]});
    if(Object.keys(role.grants).length)add('更新访问角色权限',role.name,{roles:[{...role,grants:{}}]},{roles:[role]});
  }
  for(const role of state.roles)if(role.defaultScope?.ids.length){
    const empty={...role,defaultScope:{mode:'stores',ids:[]}};
    add('更新角色授权商户',role.name,{roles:state.roles.map(r=>r.id===role.id?empty:r),employees:state.employees},{roles:state.roles,employees:state.employees});
  }
  const role=state.roles[0];
  add('编辑访问角色',role.name,{roles:[{...role,description:'查看订单'}]},{roles:[role]});
  const copy={...role,id:'provider-case-copy',name:'区域订单专员'};
  add('复制访问角色',copy.name,{roles:[]},{roles:[copy]});
  add('删除访问角色',copy.name,{roles:[copy]},{roles:[]});
  for(const employee of state.employees){
    if(employee.extraScopes?.length)add('更新额外授权商户',employee.employeeId,{roles:state.roles,employees:[{...employee,extraScopes:[]}]},{roles:state.roles,employees:[employee]});
    const first:ProviderEmployee={...employee,bindings:employee.bindings.slice(0,1).map(b=>({...b,scope:{...b.scope,ids:b.scope.ids.slice(0,1)}}))};
    add('添加商户访问授权',employee.employeeId,{employees:[]},{roles:state.roles,employees:[first]});
    if(JSON.stringify(first)!==JSON.stringify(employee))add('更新商户访问范围',employee.employeeId,{roles:state.roles,employees:[first]},{roles:state.roles,employees:[employee]});
    add('移除商户访问授权',employee.employeeId,{roles:state.roles,employees:[employee]},{employees:[]});
    add('更新商户访问范围',employee.employeeId,{employees:[]},{roles:state.roles,employees:[employee]});
  }
  return logs.reverse();
}


/** Employee history is generated for reserved demo identities only, without writing account or grant state. */
export function employeePermissionAuditExamples(account:PermissionDemoAccount) {
  if(!permissionDemoAccounts([account]).length)return [];
  const {employeeId,employeeName,loginEmail,enabled}=account;
  const profile={employeeId,employeeName,loginEmail,openedVia:'password',enabled:true};
  const prefix='m-demo-log-staff-'+employeeId+'-';
  const add=(index:number,action:string,before:unknown,after:unknown)=>
    permissionFixtureLog(index,action,employeeName,before,after,prefix);
  if(employeeId.startsWith('permission-invite-')){
    const sentAt='2026-11-26T02:00:00.000Z',expiresAt='2026-11-29T02:00:00.000Z';
    const invitation={sentAt,expiresAt};
    const invited={...profile,openedVia:'email',enabled:false,invitation};
    const logs=[add(0,'创建邀请',null,invited)];
    return logs;
  }
  const logs=[add(0,'新增员工账号',null,profile),add(1,'更新密码',{employeeId,passwordChanged:false},{employeeId,passwordChanged:true})];
  if(!enabled&&employeeId!=='ent003'&&employeeId!=='demo-permission-disabled')logs.push(add(2,'停用账号',profile,{...profile,enabled:false}));
  if(employeeId==='ent003'){
    logs.push(add(2,'停用账号',profile,{...profile,enabled:false}),add(3,'启用账号',{...profile,enabled:false},profile));
  }
  return logs;
}
