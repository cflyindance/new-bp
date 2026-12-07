export type AuditType='m'|'provider';
export interface AuditRecord {id:string;at:string;actor:string;action:string;object:string;before:string;after:string;type:AuditType}
export function allowedAuditTypes(m:boolean,provider:boolean):AuditType[]{return [...(m?['m' as const]:[]),...(provider?['provider' as const]:[])];}
export function auditMatchesRole(log:AuditRecord,id:string,name?:string):boolean {
  if(!id)return true;
  try {
    const before=JSON.parse(log.before),after=JSON.parse(log.after);
    const role=(value:any)=>Array.isArray(value?.roles)?value.roles.find((r:any)=>r.id===id):value?.id===id?value:undefined;
    // A one-sided role directory can be name context for employee bindings.
    const roleSnapshots=Array.isArray(before?.roles)&&Array.isArray(after?.roles)||before?.id===id||after?.id===id;
    if(roleSnapshots&&JSON.stringify(role(before))!==JSON.stringify(role(after)))return true;
    const bindings=(value:any)=>(value?.employees??[]).filter((e:any)=>e.roleIds?.includes(id)||e.bindings?.some((b:any)=>b.roleId===id)).map((e:any)=>({id:e.id??e.employeeId,roleIds:e.roleIds?.filter((r:string)=>r===id),bindings:e.bindings?.filter((b:any)=>b.roleId===id)}));
    if(JSON.stringify(bindings(before))!==JSON.stringify(bindings(after)))return true;
  }catch{/* Older summary-only records can still match the exact role name. */}
  return !!name&&log.object===name;
}
export function filterAuditRecords(records:AuditRecord[],allowed:AuditType[],type:string,roleId='',name?:string):AuditRecord[]{
 return records.filter(log=>allowed.includes(log.type)&&(type==='all'||log.type===type)&&auditMatchesRole(log,roleId,name)).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
}


export function auditMatchesEmployee(log:AuditRecord,employeeId:string):boolean {
  if(!employeeId)return false;
  const employee=(snapshot:unknown):unknown=>{
    if(!snapshot||typeof snapshot!=='object')return undefined;
    const state=snapshot as {employeeId?:unknown;employees?:unknown};
    if(state.employeeId===employeeId)return state;
    if(!Array.isArray(state.employees))return undefined;
    return state.employees.find(item=>item&&typeof item==='object'&&(item.id??item.employeeId)===employeeId);
  };
  try {
    const beforeSnapshot=JSON.parse(log.before),afterSnapshot=JSON.parse(log.after);
    const before=employee(beforeSnapshot),after=employee(afterSnapshot);
    if(JSON.stringify(before)!==JSON.stringify(after))return true;
    if(log.type==='provider'){
      const roles=new Set([before,after].flatMap(value=>(value as {bindings?:{roleId:string}[]}|undefined)?.bindings?.map(binding=>binding.roleId)??[]));
      for(const id of roles){
        const scope=(snapshot:any)=>snapshot?.roles?.find((role:any)=>role.id===id)?.defaultScope;
        if(JSON.stringify(scope(beforeSnapshot))!==JSON.stringify(scope(afterSnapshot)))return true;
      }
    }
  }catch{/* Older summaries can still carry the exact employee identifier. */}
  return log.object===employeeId;
}

export const mRoleRecordsPath=(type:AuditType,id:string)=>`/m-platform/permissions/${type==='m'?'roles':'provider-roles'}/${encodeURIComponent(id)}/records`;
