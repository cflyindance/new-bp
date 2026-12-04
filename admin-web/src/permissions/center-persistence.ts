import { auditMetadata } from './center-audit-metadata';
import { validateRole, type Audit, type CenterState, type Resource, type Store } from './center-domain';
export function validateCenterState(state:CenterState,resources:Map<string,Resource>):void {
  if(state.employeeAuthorization!==undefined&&state.employeeAuthorization!=='roles-only')throw Error('员工角色授权模式无效');
  if(state.navigationVersion!==undefined&&state.navigationVersion!==1)throw Error('导航权限数据版本无效');
  const unique=(ids:string[])=>new Set(ids).size===ids.length;
  if(!unique(state.roles.map(r=>r.id))||!unique(state.employees.map(e=>e.id)))throw Error('角色或员工编号重复');
  for(const role of state.roles){
    validateRole(state,role);
    if(role.defaultStoreIds!==undefined&&(!Array.isArray(role.defaultStoreIds)||role.defaultStoreIds.some(id=>typeof id!=='string'||!id.trim())||!unique(role.defaultStoreIds)))throw Error('角色默认授权门店无效');
    if(role.defaultedGrants!==undefined&&(!Array.isArray(role.defaultedGrants)||role.defaultedGrants.some(k=>typeof k!=='string')||!unique(role.defaultedGrants)))throw Error('默认权限来源无效');
    if(role.readonlyChildren!==undefined){
      if(!role.readonlyChildren||typeof role.readonlyChildren!=='object'||Array.isArray(role.readonlyChildren))throw Error('新增子项默认策略无效');
      for(const [parent,keys] of Object.entries(role.readonlyChildren))if(!parent||!Array.isArray(keys)||keys.some(k=>typeof k!=='string')||!unique(keys))throw Error('新增子项默认目录快照无效');
    }
  }
  const emails=state.employees.map(e=>e.email.trim().toLowerCase()).filter(Boolean);
  if(!unique(emails))throw Error('员工邮箱重复');
  const validGrant=(key:string,value:string)=>{
    const resource=resources.get(key);
    if(!resource)return; // Preserve retired resources for review; resolver denies them.
    const values=resource.type==='action'?['hidden','edit']:resource.type==='setting'?['hidden','read','edit']:['hidden','read'];
    if(!values.includes(value))throw Error(`权限状态无效：${resource.title}`);
  };
  for(const role of state.roles)for(const [key,value] of Object.entries(role.grants))validGrant(key,value);
  for(const employee of state.employees){
    if(state.employeeAuthorization==='roles-only'&&Object.keys(employee.overrides).length)throw Error('员工仅支持角色授权，不能保存个人例外');
    if(!['unopened','pending','revoked','enabled','disabled'].includes(employee.status))throw Error('账号状态无效');
    const extras=employee.extraStoreIds;
    if(extras!==undefined&&(!Array.isArray(extras)||extras.some(id=>typeof id!=='string'||!id.trim())||!unique(extras)))throw Error('额外授权门店无效');
    if(employee.extraStoreRoleIds!==undefined){
      const mappings=employee.extraStoreRoleIds;
      if(!mappings||typeof mappings!=='object'||Array.isArray(mappings))throw Error('额外门店角色无效');
      const assigned=new Set(employee.bindings.map(binding=>binding.roleId));
      for(const [id,roles] of Object.entries(mappings)){
        if(!extras?.includes(id)||!Array.isArray(roles)||!roles.length||!unique(roles)||roles.some(role=>!assigned.has(role)))throw Error('额外门店必须使用该员工已分配的角色');
      }
    }
    if(!employee.name.trim()||employee.name.length>30)throw Error('员工姓名无效');
    for(const binding of employee.bindings){
      if(!state.roles.some(r=>r.id===binding.roleId))throw Error('绑定的角色不存在');
      if(!['stores','brands','regions'].includes(binding.scope.mode)||!Array.isArray(binding.scope.ids)||(binding.scope.mode!=='stores'&&!binding.scope.ids.length)||binding.scope.ids.some(id=>typeof id!=='string'||!id.trim()))throw Error('必须指定有效的授权范围');
    }
    for(const grants of Object.values(employee.overrides))for(const [key,value] of Object.entries(grants))validGrant(key,value);
  }
}
export function persistCenterChange(storage:Pick<Storage,'getItem'|'setItem'>,key:string,next:CenterState,expectedVersion:number,objectId:string,action:string,actor:string,resources:Map<string,Resource>,audit?:{stores:Store[];brands:{id:string;name:string}[];account?:Audit['account']}):CenterState {
  const raw=storage.getItem(key);if(!raw)throw Error('原权限数据不存在，请刷新后重新编辑');
  const current=JSON.parse(raw) as CenterState;
  if(current.version!==expectedVersion)throw Error('数据已被其他窗口修改。请保留当前内容，刷新后重新编辑');
  if(current.employeeAuthorization==='roles-only'&&next.employeeAuthorization!=='roles-only')throw Error('不能回退员工角色授权模式，请刷新后重新编辑');
  validateCenterState(next,resources);
  for(const old of current.roles)if(!next.roles.some(r=>r.id===old.id)&&[...current.employees,...next.employees].some(e=>e.bindings.some(b=>b.roleId===old.id)))throw Error('请先解除员工的角色分配，再删除角色');
  const saved=structuredClone(next);
  const object=(s:CenterState)=>s.roles.find(r=>r.id===objectId)??s.employees.find(e=>e.id===objectId)??null;
  const metadata=audit?auditMetadata(current,saved,objectId,audit.stores,audit.brands,audit.account):{};
  saved.logs=[{...metadata,id:crypto.randomUUID(),at:new Date().toISOString(),actor,objectId,action,before:JSON.stringify(object(current)),after:JSON.stringify(object(next))},...current.logs];
  saved.version=current.version+1;
  // One write; publish state to the caller only after persistence succeeds.
  storage.setItem(key,JSON.stringify(saved));return saved;
}
