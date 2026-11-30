import {rank,type Access,type Resource} from './center-domain';
import {providerBindingScope,type ProviderAccessState,type ProviderRole,type ProviderScope,type ProviderTarget} from './provider-access-domain';

/** Same save-time ceiling for assigned and unassigned role ranges and personal extras. */
export function assertProviderScopeChanges(before:ProviderAccessState,next:ProviderAccessState,options:{target:(mode:ProviderScope['mode'],id:string)=>ProviderTarget;canTarget:(target:ProviderTarget)=>boolean;access:(target:ProviderTarget,key:string)=>Access;resources:Map<string,Resource>}):void {
  const check=(scope:ProviderScope,role?:ProviderRole)=>{
    for(const id of scope.ids){
      const target=options.target(scope.mode,id);
      if(!options.canTarget(target))throw Error('不能授予超出自己范围或当前服务商的品牌／门店。');
      if(role)for(const [key,value]of Object.entries(role.grants))if(options.resources.has(key)&&rank[value]>rank[options.access(target,key)])throw Error('不能授予超出自己权限的商家菜单或操作。');
    }
  };
  for(const role of next.roles){
    const old=before.roles.find(r=>r.id===role.id);
    if(role.defaultScope&&JSON.stringify(old)!==JSON.stringify(role))check(role.defaultScope,role);
  }
  for(const employee of next.employees){
    const previous=before.employees.find(e=>e.employeeId===employee.employeeId);
    for(const binding of employee.bindings){
      const role=next.roles.find(r=>r.id===binding.roleId)!;
      const prior=previous?.bindings.find(b=>b.id===binding.id);
      const oldRole=before.roles.find(r=>r.id===binding.roleId);
      if(JSON.stringify(prior)===JSON.stringify(binding)&&JSON.stringify(oldRole)===JSON.stringify(role))continue;
      check(providerBindingScope(binding,role),role);
    }
    for(const scope of employee.extraScopes??[]){
      const existing=new Set(previous?.extraScopes?.filter(s=>s.mode===scope.mode).flatMap(s=>s.ids)??[]);
      check({...scope,ids:scope.ids.filter(id=>!existing.has(id))});
    }
  }
}
