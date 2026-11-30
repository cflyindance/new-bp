import {platformOperationExamples} from './permission-demo-events';
import {M_RESOURCES,mModuleKey,mPageKey,mActionKey} from './m-platform-catalog';
import type {MRole,MState} from './m-platform-domain';
import {permissionDemoAccounts,type PermissionDemoAccount} from './permission-demo-identities';
export function createMDemoState(accounts:readonly PermissionDemoAccount[]=[]):MState {
  const role=(id:string,name:string,description:string,grants:MRole['grants']):MRole=>({id,name,description,grants});
  const merchant=role('m-demo-merchant','商户运营专员','品牌与门店查看、进入商户后台；不含商户状态维护。',{[mModuleKey('merchants')]:'read',[mPageKey('brands')]:'read',[mPageKey('stores')]:'read',[mActionKey('brands','impersonate')]:'edit',[mActionKey('stores','impersonate')]:'edit'});
  const preset=role('m-demo-presets','平台配置专员','预设可编辑，允许同步；发布与恢复默认禁止。',{[mModuleKey('presets')]:'read',[mPageKey('presets')]:'edit',[mActionKey('presets','sync')]:'edit'});
  const auditor=role('m-demo-auditor','权限审计员','只读查看权限总览、角色、员工和两类变更记录。',{[mModuleKey('permissions')]:'read',...Object.fromEntries(['permission-overview','roles','provider-roles','staff','permission-log'].map(id=>[mPageKey(id),'read' as const]))});
  const exporter=role('m-demo-devices','设备运维专员','全量设备只读，独立允许导出。',{[mModuleKey('hardware')]:'read',[mPageKey('hardware-overview')]:'read',[mPageKey('devices')]:'read',[mActionKey('devices','export')]:'edit'});
  const empty=role('m-demo-empty','待配置角色','暂未配置菜单权限。',{});
  const copy=role('m-demo-unused','临时设备支持','设备查询与导出，暂未分配员工。',{...exporter.grants});
  const roles=[{id:'m-system-admin',name:'服务商管理员',description:'M 平台初始系统管理员',system:true,grants:Object.fromEntries([...M_RESOURCES].map(([key,r])=>[key,r.kind==='module'||r.kind==='page'&&!r.editable?'read' as const:'edit' as const]))},merchant,preset,auditor,exporter,empty,copy];
  const assignments:Record<string,string[]>={ent002:[preset.id,merchant.id],ent003:[merchant.id,exporter.id],ent004:[auditor.id],'demo-permission-disabled':[exporter.id]};
  const employees=[{id:'ent001',roleIds:['m-system-admin']},...permissionDemoAccounts(accounts).filter(a=>assignments[a.employeeId]).map(a=>({id:a.employeeId,roleIds:[...assignments[a.employeeId]]}))];
  const logs=platformOperationExamples(roles,employees);
  return {schema:1,catalogVersion:3,revision:0,roles,employees,logs};
}
export function mStateFromStorage(raw:string|null,accounts:()=>readonly PermissionDemoAccount[]):MState {
  return raw===null?createMDemoState(accounts()):JSON.parse(raw);
}
