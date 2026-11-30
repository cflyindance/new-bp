import {M_MODULES,mPageKey,mActionKey} from './m-platform-catalog';
import {mResolve,type MState} from './m-platform-domain';
import { providerBindingScope, providerRoleAccess, type ProviderAccessState, type ProviderTarget } from './provider-access-domain';
import type { Access,Resource } from './center-domain';

export function employeeAccessRoute(path:string):{id:string;preview:boolean}|undefined {
  const match=/^\/m-platform\/permissions\/staff\/([^/]+)(?:\/(roles(?:\/preview)?|merchant-access))?$/.exec(path.split('?')[0]);
  if(!match)return;
  try{return {id:decodeURIComponent(match[1]),preview:!match[2]||match[2]==='roles/preview'};}catch{return;}
}
export function providerRoleLabel(role: ProviderAccessState['roles'][number]): string {
  return role.id.startsWith('provider-demo-') ? role.name.replace(/^演示\s*[·：:]\s*/, '') : role.name;
}

export function providerEmployeeScope(state: ProviderAccessState, employeeId: string) {
  const system = state.systemEmployeeIds.includes(employeeId);
  const roles = new Map<string, string>();
  const targets = { brands: new Map<string, Map<string, string>>(), stores: new Map<string, Map<string, string>>() };
  for (const binding of system ? [] : state.employees.find(employee => employee.employeeId === employeeId)?.bindings ?? []) {
    const role = state.roles.find(item => item.id === binding.roleId);
    if (!role) continue;
    const roleName = providerRoleLabel(role);
    roles.set(role.id, roleName);
    const scope=providerBindingScope(binding,role);
    const scopes = targets[scope.mode];
    for (const id of scope.ids) {
      const names = scopes.get(id) ?? new Map<string, string>();
      names.set(role.id, roleName);
      scopes.set(id, names);
    }
  }
  const extras={brands:new Map<string,Map<string,string>>(),stores:new Map<string,Map<string,string>>()};
  for(const scope of system?[]:state.employees.find(e=>e.employeeId===employeeId)?.extraScopes??[])for(const id of scope.ids)extras[scope.mode].set(id,new Map([['extra','账号单独授权']]));
  return {system,roles,...targets,extras};
}

/** Employee grants and both menu ceilings must allow the selected target. */
export function employeeMerchantPreviewAccess(state:ProviderAccessState,id:string,target:ProviderTarget,key:string,resources:Map<string,Resource>,brandCeiling:Set<string>,storeCeiling:Set<string>|undefined,enabled:boolean):Access {
  if(!enabled||!brandCeiling.has(key)||storeCeiling&&!storeCeiling.has(key))return 'hidden';
  return providerRoleAccess(state,id,target,key,resources);
}

export function mEmployeePermissionPages(state:MState,id:string,enabled:boolean){
  return M_MODULES.flatMap(module=>module.pages.map(page=>({
    page,module:module.title,access:mResolve(state,id,mPageKey(page.id),enabled),
    actions:page.actions.map(action=>({id:action.id,title:action.title,allowed:mResolve(state,id,mActionKey(page.id,action.id),enabled)==='edit'}))
  })));
}

export function employeeWorkbenchSurface(path:string):'m'|'merchant' {
  const [pathname,query]=path.replace(/^#/,'').split('?');
  return new URLSearchParams(query??'').get('surface')==='merchant'||pathname.endsWith('/merchant-access')?'merchant':'m';
}
