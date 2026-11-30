import {merchantOperationExamples} from './permission-demo-events';
import type { Resource } from './center-domain';
import type { ProviderAccessState, ProviderEmployee, ProviderScope,ProviderRole } from './provider-access-domain';
export interface ProviderDemoTargets {brandIds:string[];storeIds:string[];employees:{id:string;name:string}[]}
/** Explicit demo directory only. Existing authorization data never passes through this factory. */
export function createProviderDemoState(resources: Map<string, Resource>,targets?:ProviderDemoTargets): ProviderAccessState {
  const roles: ProviderRole[] = [['orders','订单服务专员'],['finance','财务核对专员'],['dashboard','经营分析专员'],['store-mgmt','门店运营专员']].map(([module,name]) => {
    const inModule = (r:Resource):boolean => {
      const seen=new Set<string>();
      while(!seen.has(r.key)) {
        if(r.key==='module:'+(module==='finance'?'finance-center':module))return true;
        seen.add(r.key);const parent=r.parent&&resources.get(r.parent);if(!parent)return false;r=parent;
      }
      return false;
    };
    return {id:'provider-demo-'+module,name,description:module==='store-mgmt'?'维护门店档案、营业设置和日常运营。':'查看负责商户的业务数据，不允许修改。',system:false,
      grants:Object.fromEntries([...resources.values()].filter(r=>(module==='store-mgmt'||!['action','setting'].includes(r.type))&&!r.compatibilityOnly&&inModule(r)).map(r=>[r.key,module==='store-mgmt'&&['action','setting'].includes(r.type)?'edit' as const:'read' as const]))};
  });
  roles.push({id:'provider-demo-unused',name:'区域支持专员',description:'暂未配置访问权限及关联员工。',system:false,grants:{}});
  const employees:ProviderEmployee[]=[];
  const add=(id:string,roleId:string,scope:ProviderScope)=>{
    if(!targets?.employees.some(e=>e.id===id)||!scope.ids.length)return;
    let employee=employees.find(e=>e.employeeId===id);if(!employee){employee={employeeId:id,bindings:[]};employees.push(employee);}
    employee.bindings.push({id:'provider-demo-binding-'+id+'-'+roleId,roleId,scope});
  };
  if(targets){
    add('ent002','provider-demo-dashboard',{mode:'brands',ids:targets.brandIds.slice(0,1)});
    add('ent003','provider-demo-orders',{mode:'stores',ids:targets.storeIds.slice(0,2)});
    add('ent004','provider-demo-finance',{mode:'brands',ids:targets.brandIds.slice(1,2)});
    add('ent002','provider-demo-store-mgmt',{mode:'stores',ids:targets.storeIds.slice(0,1)});
    add('demo-permission-disabled','provider-demo-store-mgmt',{mode:'stores',ids:targets.storeIds.slice(0,1)});
  }
  for(const role of roles){
    const scopes=employees.flatMap(employee=>employee.bindings.filter(binding=>binding.roleId===role.id).map(binding=>binding.scope));
    const mode=scopes[0]?.mode??'stores';
    role.defaultScope={mode,ids:[...new Set(scopes.filter(scope=>scope.mode===mode).flatMap(scope=>scope.ids))]};
  }
  const extraStore=targets?.storeIds[2];
  if(extraStore){const employee=employees.find(e=>e.employeeId==='ent003');if(employee)employee.extraScopes=[{mode:'stores',ids:[extraStore]}];}
  const state:ProviderAccessState={schema:1,revision:0,systemEmployeeIds:['ent001'],employees,roles,logs:[]};
  return {...state,logs:merchantOperationExamples(state)};
}

/** Existing snapshots, including deliberate empty lists, always win. Never write or repair storage here. */
export function providerStateFromStorage(raw:string|null,resources:()=>Map<string,Resource>,targets?:()=>ProviderDemoTargets):ProviderAccessState {
  return raw===null?createProviderDemoState(resources(),targets?.()):JSON.parse(raw);
}
