import {readonlyChildDefault} from './center-child-defaults';
/** Store-scoped, framework-free permission semantics. No network or implicit grants. */
export type Access = "hidden" | "read" | "edit";
export interface Resource { key: string; title: string; type: "module" | "navigation" | "page" | "content" | "field" | "action" | "setting"; parent?: string; path?: string; viewId?: string; seq?: number; help?: string; previewValue?: string; requires?: string[]; legacyGateKey?:string; compatibilityOnly?:boolean; relatedGrantKeys?:string[]; followParentVisibility?:boolean }
export interface Resource {pageContentKeys?:string[];settingPageGate?:string;ceilingKeys?:string[];defaultAccess?:Access;inheritFrom?:string;parentChoiceKey?:string;aggregateRelatedGrants?:boolean}
/** Raw inheritance is acyclic and deliberately does not traverse the business page. */
export function configuredAccess(resource:Resource,resources:Map<string,Resource>,own:(key:string)=>Access|undefined,seen=new Set<string>()):Access|undefined {
  if(seen.has(resource.key))return 'hidden';seen.add(resource.key);
  const explicit=resource.parentChoiceKey&&own(resource.parentChoiceKey)==='read'?undefined:own(resource.key);
  if(explicit!==undefined)return explicit;
  const parent=resource.inheritFrom?resources.get(resource.inheritFrom):undefined;
  return parent?configuredAccess(parent,resources,own,seen):resource.defaultAccess;
}
function capAccess(resource:Resource,value:Access,read:(key:string)=>Access):Access {
  for(const key of resource.ceilingKeys??[]){const cap=read(key);if(cap==='read'&&resource.readonlyAllowed)continue;if(rank[cap]<rank[value])value=cap;}
  if(value==='edit'&&resource.editRequires?.some(k=>read(k)!=='edit'))value='read';
  return resource.type==='action'&&value!=='edit'?'hidden':value;
}
function coreVisible(resource:Resource,resources:Map<string,Resource>,own:(key:string)=>Access|undefined):boolean {
  return resource.pageContentKeys!.some(key=>{
    const r=resources.get(key);if(!r)return false;
    const raw=(r:Resource)=>configuredAccess(r,resources,own);
    const visible=(r:Resource)=>(r.type==='setting'?raw(r)==='read'||raw(r)==='edit':raw(r)==='read')&&!(r.ceilingKeys??[]).some(k=>{const cap=resources.get(k);return !cap||(raw(cap)??'hidden')==='hidden';});
    return visible(r)&&(r.relatedGrantKeys??[]).every(k=>{const related=resources.get(k);return !!related&&visible(related);});
  });
}
export interface Store { id: string; title: string; brand: string; region: string; address?: string; postalCode?: string }
export interface Scope { mode: "stores" | "brands" | "regions"; ids: string[] }
export interface Role { id: string; name: string; description: string; system: boolean; grants: Record<string, Access> }
export interface Role {readonlyChildren?:Record<string,string[]>;defaultedGrants?:string[];defaultStoreIds?:string[]}
export interface Resource {readonlyAllowed?:boolean; editRequires?:string[]}
export interface Binding { id: string; roleId: string; scope: Scope }
export interface Employee { id: string; name: string; email: string; status: "unopened" | "pending" | "revoked" | "enabled" | "disabled"; bindings: Binding[]; overrides: Record<string, Record<string, Access>>; migrationReview?: boolean; extraStoreIds?: string[]; extraStoreRoleIds?: Record<string,string[]>; supplementalStoreGrants?: {roleId:string;storeId:string}[] }
export interface AuditAccount { method?:'email'|'password'; invitation?:'pending'|'expired'|'revoked'; sentAt?:string; expiresAt?:string; passwordReset?:true }
export interface AuditStoreChange { id:string; name:string; before:string[]; after:string[] }
export interface Audit {
  names?:{roles:Record<string,string>;stores:Record<string,string>;brands:Record<string,string>};
  account?:{before?:AuditAccount;after?:AuditAccount};
  storeChanges?:{employeeId:string;employeeName:string;stores:AuditStoreChange[]}[];
}
export interface Audit { source?:'demo'; id: string; at: string; actor: string; objectId: string; action: string; before: string; after: string }
export interface CenterState { schema: 1; navigationVersion?: 1; version: number; roles: Role[]; employees: Employee[]; logs: Audit[] }
export interface CenterState {employeeAuthorization?:'roles-only'}
export const rank: Record<Access, number> = { hidden: 0, read: 1, edit: 2 };
function validAccess(resource:Resource,value:Access|undefined):Access {
  if(resource.type==='setting')return value==='read'||value==='edit'?value:'hidden';
  return resource.type==='action' ? value==='edit'?'edit':'hidden' : value==='read'?'read':'hidden';
}
/** An explicit page-level grant can replace only an absent legacy page key, never an explicit denial. */
function pageGrantFallback(resource:Resource,own:(key:string)=>Access|undefined):Access|undefined {
  const gate=resource.type==='page'&&resource.settingPageGate?own(resource.settingPageGate):undefined;
  return gate==='read'||gate==='edit'?'read':undefined;
}
function treePageCeiling(resource:Resource,role:Role):boolean {
  return !!resource.aggregateRelatedGrants&&!!role.readonlyChildren?.[resource.key.replace(/^setting-page:/,'')];
}
export function accountExtraStoreIds(employee:Employee):string[] {
  return [...new Set(employee.extraStoreIds??employee.supplementalStoreGrants?.map(grant=>grant.storeId)??[])];
}
export function roleBindingScope(binding:Binding,role:Role|undefined):Scope {
  return role?.defaultStoreIds===undefined?binding.scope:{mode:'stores',ids:role.defaultStoreIds};
}
export function accessibleEmployeeStores(employee:Employee,roles:Role[],stores:Store[]):Store[] {
  const extras=new Set(accountExtraStoreIds(employee));
  const validRoles=new Set(roles.map(role=>role.id));
  const bindings=employee.bindings.filter(binding=>validRoles.has(binding.roleId));
  return stores.filter(store=>extras.has(store.id)||bindings.some(binding=>scopeMatches(roleBindingScope(binding,roles.find(role=>role.id===binding.roleId)),store)));
}
export function scopeMatches(scope: Scope, store: Store): boolean {
  return scope.ids.includes(scope.mode === "stores" ? store.id : scope.mode === "brands" ? store.brand : store.region);
}
export function roleAccess(role: Role, key: string, resources: Map<string, Resource>, seen = new Set<string>()): Access {
  const resource = resources.get(key);
  if (!resource || seen.has(key)) return "hidden";
  seen.add(key);
  if(resource.legacyGateKey&&roleAccess(role,resource.legacyGateKey,resources,new Set(seen))==='hidden')return 'hidden';
  if (resource.parent && roleAccess(role, resource.parent, resources, new Set(seen)) === "hidden") return "hidden";
  if (resource.requires?.some(k=>roleAccess(role,k,resources,new Set(seen))==='hidden'))return 'hidden';
  const own=(k:string)=>role.grants[k]??(resources.has(k)?readonlyChildDefault(role,resources.get(k)!,resources):undefined);
  if(resource.pageContentKeys&&!coreVisible(resource,resources,own))return 'hidden';
  if(resource.type==='field'&&resource.followParentVisibility&&resource.parent)return 'read';
  const values=[validAccess(resource,configuredAccess(resource,resources,own)??pageGrantFallback(resource,own)),...(treePageCeiling(resource,role)?[]:resource.relatedGrantKeys??[]).map(k=>roleAccess(role,k,resources,new Set(seen)))];
  return capAccess(resource,values.reduce((a,b)=>rank[a]<rank[b]?a:b),k=>roleAccess(role,k,resources,new Set(seen)));
}
/** Account-wide store eligibility does not grant role permissions by itself. */
export function employeeStoreRoles(employee:Employee,roles:Role[],store:Store):Role[] {
  const extra=accountExtraStoreIds(employee).includes(store.id)?employee.extraStoreRoleIds?.[store.id]:undefined;
  const matching=new Set<string>();
  for(const binding of employee.bindings){
    const role=roles.find(item=>item.id===binding.roleId);
    if(role&&(scopeMatches(roleBindingScope(binding,role),store)||Array.isArray(extra)&&extra.includes(role.id)))matching.add(role.id);
  }
  return roles.filter(role=>matching.has(role.id));
}
export function resolveAccess(state: CenterState, employeeId: string, storeId: string, key: string, stores: Store[], resources: Map<string, Resource>, seen = new Set<string>()): Access {
  const savedEmployee = state.employees.find(e => e.id === employeeId), store = stores.find(s => s.id === storeId), resource = resources.get(key);
  const employee=savedEmployee&&state.employeeAuthorization==='roles-only'?{...savedEmployee,overrides:{}}:savedEmployee;
  if (!employee || !store || !resource || seen.has(key)) return "hidden";
  seen.add(key);
  const roles=employeeStoreRoles(employee,state.roles,store);
  if(resource.legacyGateKey&&resolveAccess(state,employeeId,storeId,resource.legacyGateKey,stores,resources,new Set(seen))==='hidden')return 'hidden';
  if (resource.parent && resolveAccess(state, employeeId, storeId, resource.parent, stores, resources, new Set(seen)) === "hidden") return "hidden";
  if(resource.requires?.some(k=>resolveAccess(state,employeeId,storeId,k,stores,resources,new Set(seen))==='hidden'))return 'hidden';
  const raw=(k:string):Access|undefined=>{
    const target=resources.get(k);if(!target)return undefined;
    if(target.parentChoiceKey&&employee.overrides[storeId]?.[target.parentChoiceKey]==='read')return undefined;
    const override=employee.overrides[storeId]?.[k];if(override!==undefined)return override;
    if(k.startsWith('setting-parent-choice:'))return undefined;
    let value:Access|undefined;for(const role of roles){
      const explicit=target.parentChoiceKey&&role.grants[target.parentChoiceKey]==='read'?undefined:role.grants[k]??readonlyChildDefault(role,target,resources);
      const parent=target.inheritFrom?resources.get(target.inheritFrom):undefined;
      const v=explicit??(parent?configuredAccess(parent,resources,raw):target.defaultAccess);if(v!==undefined&&(value===undefined||rank[v]>rank[value]))value=v;
    }return value;
  };
  if(resource.pageContentKeys&&!coreVisible(resource,resources,raw))return 'hidden';
  if(resource.type==='field'&&resource.followParentVisibility&&resource.parent)return 'read';
  const override = employee.overrides[storeId]?.[key];
  const treeCeiling=roles.some(role=>treePageCeiling(resource,role));
  const finish=(value:Access):Access=>capAccess(resource,(treeCeiling?[]:resource.relatedGrantKeys??[]).reduce<Access>((a,k)=>{const b=resolveAccess(state,employeeId,storeId,k,stores,resources,new Set(seen));return rank[a]<rank[b]?a:b;},value),k=>resolveAccess(state,employeeId,storeId,k,stores,resources,new Set(seen)));
  if(resource.inheritFrom&&resource.parentChoiceKey&&employee.overrides[storeId]?.[resource.parentChoiceKey]==='read')return finish(resolveAccess(state,employeeId,storeId,resource.inheritFrom,stores,resources,new Set(seen)));
  if (override !== undefined) return finish(validAccess(resource,override));
  // Supplemental ceilings are neutral until explicitly configured, including legacy standalone personal grants.
  if(resource.key.startsWith('page-mode:')&&raw(key)===undefined)return finish(resource.defaultAccess??'edit');
  const personalPage=pageGrantFallback(resource,k=>employee.overrides[storeId]?.[k]);
  if(personalPage)return finish(personalPage);
  if(resource.inheritFrom&&raw(key)===undefined)return finish(resolveAccess(state,employeeId,storeId,resource.inheritFrom,stores,resources,new Set(seen)));
  let value: Access = "hidden";
  for (const role of roles) {
    // Union applicable roles first. Ancestor gates use the same effective union above.
    const inherited=resource.inheritFrom?resolveAccess(state,employeeId,storeId,resource.inheritFrom,stores,resources,new Set(seen)):resource.defaultAccess??(role?pageGrantFallback(resource,k=>role.grants[k]):undefined);
    const grant = validAccess(resource,role?(resource.parentChoiceKey&&role.grants[resource.parentChoiceKey]==='read'?undefined:role.grants[key]??readonlyChildDefault(role,resource,resources))??inherited:undefined);
    if (rank[grant] > rank[value]) value = grant;
  }
  return finish(value);
}
export function deniedStores(state: CenterState, employeeId: string, storeIds: string[], key: string, stores: Store[], resources: Map<string, Resource>): string[] {
  return [...new Set(storeIds)].filter(id => resolveAccess(state, employeeId, id, key, stores, resources) !== "edit");
}
export function validateRole(state: CenterState, role: Role): void {
  if (!role.name.trim() || role.name.trim().length > 30) throw Error("角色名称必填且不能超过 30 字");
  if (role.description.length > 160) throw Error("描述不能超过 160 字");
  if (state.roles.some(r => r.id !== role.id && r.name.trim() === role.name.trim())) throw Error("角色名称已存在");
}
export function validateInvite(state: CenterState, name: string, email: string): void {
  if (!name.trim() || name.trim().length > 30) throw Error("员工姓名必填且不能超过 30 字");
  if (email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw Error("请输入有效的员工邮箱");
  if (state.employees.some(e => e.email.toLowerCase() === email.trim().toLowerCase())) throw Error("邮箱已存在，请管理原员工账号");
}

export interface CenterState {demoAuditSeedVersion?:1}

export interface CenterState {demoBindingsSeedVersion?:1;demoScenarioSeedVersion?:1|2;demoStaffScenarioSeedVersion?:1|2}
export interface Employee {demoAuthorization?:'single-store'|'multi-store'|'split-roles'}
