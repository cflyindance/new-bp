import { esc } from './center-editor';
import {renderStandalonePageHeader} from '../ui/standalone-page-header';
import {currentMAccess,readMState} from './m-platform-store';
import {PERMISSION_ROLE_LABELS,mPageKey} from './m-platform-catalog';
import {readProviderState} from './provider-access-store';
import {allowedAuditTypes,auditMatchesEmployee,filterAuditRecords,type AuditRecord} from './permission-audit-domain';
import {mGrantChanges,mRoleName,openMPermissionComparison,type PermissionChangeRow} from './m-permission-comparison';
import type {MRole} from './m-platform-domain';
import {providerBindingScope,type ProviderBinding,type ProviderEmployee,type ProviderRole} from './provider-access-domain';

const label=(type:string)=>type==='m'?PERMISSION_ROLE_LABELS.platformScope+'权限':PERMISSION_ROLE_LABELS.merchantScope+'权限';
const labels:Record<string,string>={employeeId:'员工工号',employeeName:'员工姓名',loginEmail:'登录邮箱',enabled:'账号状态',openedVia:'开通方式',invitation:'邀请',sentAt:'发送时间',expiresAt:'到期时间',revoked:'已撤销',passwordChanged:'密码已更新',platformRoleIds:'平台管理角色'};
const display=(key:string,value:unknown):string=>{
  if(value==null||value==='')return '—';
  if(key==='enabled')return value?'已启用':'已停用';
  if((key==='sentAt'||key==='expiresAt')&&typeof value==='string'&&Number.isFinite(Date.parse(value)))return new Date(value).toLocaleString();
  if(key==='openedVia')return value==='email'?'邮箱邀请':value==='password'?'设置密码':String(value);
  if(typeof value==='boolean')return value?'是':'否';
  return typeof value==='string'?value:JSON.stringify(value,null,2);
};
type Snapshot={roles?:MRole[];employees?:{id:string;roleIds:string[]}[]}&Record<string,unknown>;
function changes(log:AuditRecord, roleNames:Map<string,string>):PermissionChangeRow[] {
  let before:Snapshot,after:Snapshot;
  try { before=JSON.parse(log.before)??{}; after=JSON.parse(log.after)??{}; }
  catch { return log.before===log.after?[]:[{label:'记录内容',before:log.before||'—',after:log.after||'—'}]; }
  if(typeof before!=='object'||typeof after!=='object'||Array.isArray(before)||Array.isArray(after)){
    return JSON.stringify(before)===JSON.stringify(after)?[]:[{label:'记录内容',before:display('',before),after:display('',after)}];
  }
  const rows:PermissionChangeRow[]=[];
  const add=(label:string,oldValue:string,newValue:string)=>{if(oldValue!==newValue)rows.push({label,before:oldValue,after:newValue});};
  const oldRoles=new Map((Array.isArray(before.roles)?before.roles:[]).map(role=>[role.id,role]));
  const newRoles=new Map((Array.isArray(after.roles)?after.roles:[]).map(role=>[role.id,role]));
  for(const id of new Set([...oldRoles.keys(),...newRoles.keys()])){
    const old=oldRoles.get(id),next=newRoles.get(id);
    const name=mRoleName(id,next?.name??old?.name??id);
    add(name+' / 角色名称',old?mRoleName(id,old.name):'—',next?mRoleName(id,next.name):'—');
    add(name+' / 描述',old?.description||'—',next?.description||'—');
    rows.push(...mGrantChanges(old?.grants??{},next?.grants??{}).map(row=>({...row,label:name+' / '+row.label})));
  }
  const oldEmployees=new Map((Array.isArray(before.employees)?before.employees:[]).map(employee=>[employee.id,employee.roleIds]));
  const newEmployees=new Map((Array.isArray(after.employees)?after.employees:[]).map(employee=>[employee.id,employee.roleIds]));
  const roleList=(ids:string[]|undefined)=>ids?.map(id=>newRoles.get(id)?.name?mRoleName(id,newRoles.get(id)!.name):oldRoles.get(id)?.name?mRoleName(id,oldRoles.get(id)!.name):roleNames.get(id)??id).join('、')||'—';
  for(const id of new Set([...oldEmployees.keys(),...newEmployees.keys()])){
    add('平台管理角色 · '+id,roleList(oldEmployees.get(id)),roleList(newEmployees.get(id)));
  }
  for(const key of new Set([...Object.keys(before),...Object.keys(after)])){
    if(key==='roles'||key==='employees'||key==='passwordChanged'&&!before[key]&&!after[key])continue;
    if(key==='invitation'&&[before[key],after[key]].every(value=>!value||typeof value==='object'&&!Array.isArray(value))){
      const old=(before[key]??{}) as Record<string,unknown>,next=(after[key]??{}) as Record<string,unknown>;
      for(const field of new Set([...Object.keys(old),...Object.keys(next)])){
        add('邀请 / '+(labels[field]??field),display(field,old[field]),display(field,next[field]));
      }
      continue;
    }
    if(key==='platformRoleIds'){
      const ids=(value:unknown)=>Array.isArray(value)?value.map(id=>String(id)):undefined;
      add(labels[key],roleList(ids(before[key])),roleList(ids(after[key])));
    }else add(labels[key]??key,display(key,before[key]),display(key,after[key]));
  }
  return rows;
}
function providerEmployeeChanges(log:AuditRecord,employeeId:string,roleNames:Map<string,string>):PermissionChangeRow[] {
  type ProviderSnapshot={roles?:ProviderRole[];employees?:ProviderEmployee[]};
  let before:ProviderSnapshot,after:ProviderSnapshot;
  try {before=JSON.parse(log.before)??{};after=JSON.parse(log.after)??{};} catch {return [];}
  const bindings=(snapshot:ProviderSnapshot)=>{
    const items=Array.isArray(snapshot.employees)?snapshot.employees.find(employee=>employee?.employeeId===employeeId)?.bindings:undefined;
    return Array.isArray(items)?items:[];
  };
  const describe=(binding:ProviderBinding|undefined,snapshot:ProviderSnapshot):string=>{
    if(!binding)return '—';
    const {roleId}=binding,scope=providerBindingScope(binding,snapshot.roles?.find(role=>role.id===binding.roleId));
    if(!scope||!Array.isArray(scope.ids))return roleNames.get(roleId)??roleId;
    const name=(Array.isArray(snapshot.roles)?snapshot.roles.find(role=>role?.id===roleId)?.name:undefined)??roleNames.get(roleId)??roleId;
    const role=roleId.startsWith('provider-demo-')?name.replace(/^演示\s*[·：:]\s*/,''):name;
    return [role,(scope.mode==='brands'?'指定品牌':'指定门店')+' · '+scope.ids.join('、')].join('\n');
  };
  const old=new Map(bindings(before).filter(binding=>binding?.id).map(binding=>[binding.id,binding]));
  const next=new Map(bindings(after).filter(binding=>binding?.id).map(binding=>[binding.id,binding]));
  const rows=[...new Set([...old.keys(),...next.keys()])].flatMap(id=>{
    const left=describe(old.get(id),before),right=describe(next.get(id),after);
    return left===right?[]:[{label:'商户访问授权',before:left,after:right}];
  });
  const extras=(snapshot:ProviderSnapshot)=>snapshot.employees?.find(employee=>employee.employeeId===employeeId)?.extraScopes?.map(scope=>(scope.mode==='brands'?'指定品牌':'指定门店')+' · '+scope.ids.join('、')).join('；')||'—';
  if(extras(before)!==extras(after))rows.push({label:'账号单独授权商户',before:extras(before),after:extras(after)});
  return rows;
}
function rowInfo(log:AuditRecord, presetRoleNames: ReadonlySet<string>){
  const preset=log.id.startsWith('m-demo-log-')||log.id.startsWith('provider-demo-log-');
  return {
    actor:preset&&log.actor.startsWith('演示')?'系统':log.actor,
    action:preset?log.action.replace(/^演示[：:]\s*/,''):log.action,
    object:preset||presetRoleNames.has(log.object)?log.object.replace(/^演示\s*[·：:]\s*/,''):log.object,
  };
}
export function bindPermissionAudit(host:HTMLElement,employee?:{id:string;name:string},roleContext?:{type:'m'|'provider';roleId:string;onDetailOpen?:(dialog:HTMLDialogElement)=>void}):void {
  const params=new URLSearchParams(location.hash.split('?')[1]??'');
  const legacy=location.hash.startsWith('#/m-platform/permissions/provider-roles/change-log');
  let type=roleContext?.type??params.get('type')??(legacy?'provider':'all'),roleId=roleContext?.roleId??params.get('role')??'',search='',action='',from='',to='';
  const canReadPlatform=currentMAccess(mPageKey('permission-log'))!=='hidden';
  const allowed=allowedAuditTypes(canReadPlatform,(!employee||canReadPlatform)&&currentMAccess(mPageKey('provider-roles'))!=='hidden').filter(source=>!roleContext||source===roleContext.type);
  const header=roleContext?'':employee?renderStandalonePageHeader({className:'pc-heading',titleHtml:'变更记录',
    backHtml:'<a class="pc-link" href="#/m-platform/permissions/staff">返回列表</a>',
    subtitleHtml:`<span>${esc(employee.name)}</span>`}):'<header class="pc-heading"><h1>变更记录</h1></header>';
  if(!allowed.length){host.innerHTML=header+'<p class="pc-empty">暂无变更记录查看权限</p>';return;}
  const records:AuditRecord[]=[],errors:string[]=[];
  const rolesByType={m:new Map<string,string>(),provider:new Map<string,string>()};
  for(const source of allowed){
    try {
      const state=source==='m'?readMState():readProviderState();
      const logs=state.logs.map(log=>({...log,type:source}));
      records.push(...(employee?logs.filter(log=>auditMatchesEmployee(log,employee.id)):logs));
      state.roles.forEach(role=>rolesByType[source].set(role.id,role.name));
    }catch{errors.push(label(source)+'记录无法读取，请保留原数据并联系管理员。');}
  }
  const presetRoleNames=new Set([...rolesByType.m].filter(([id])=>id.startsWith('m-demo-')).map(([,name])=>name));
  const sync=()=>{if(roleContext)return;const next=new URLSearchParams({type});if(roleId)next.set('role',roleId);history.replaceState(null,'',location.hash.split('?')[0]+'?'+next);};
  const draw=()=>{
    const roleName=type==='m'||type==='provider'?rolesByType[type].get(roleId):undefined;
    const needle=search.trim().toLowerCase();
    const source=filterAuditRecords(records,allowed,type,roleId,roleName);
    const actions=[...new Set(source.map(log=>rowInfo(log,presetRoleNames).action))];
    const start=from?new Date(from+'T00:00:00').getTime():-Infinity;
    const end=to?new Date(to+'T23:59:59.999').getTime():Infinity;
    const visible=source.filter(log=>{
      const info=rowInfo(log,presetRoleNames),at=Date.parse(log.at);
      return (!action||action===info.action)&&(!from&&!to||at>=start&&at<=end)
        &&[...Object.values(info),label(log.type)].some(value=>value.toLowerCase().includes(needle));
    });
    host.innerHTML=`<section data-permission-audit class="${employee?'mp-staff-records':''}">${header}<div class="pc-audit-filters" role="group" aria-label="变更记录筛选"><label class="pc-audit-search">搜索<input data-audit-search type="search" value="${esc(search)}" placeholder="操作人、变更对象或操作"></label>${roleContext?'':`<label>权限类型<select data-audit-type><option value="all">全部</option>${allowed.map(t=>`<option value="${t}" ${type===t?'selected':''}>${label(t)}</option>`).join('')}</select></label>`}<label>操作<select data-audit-action><option value="">全部操作</option>${actions.map(value=>`<option value="${esc(value)}" ${value===action?'selected':''}>${esc(value)}</option>`).join('')}</select></label><label>开始日期<input type="date" data-audit-from value="${esc(from)}"></label><label>结束日期<input type="date" data-audit-to value="${esc(to)}"></label>${roleId&&!roleContext?`<div class="pc-actions"><span>${esc(type==='m'?mRoleName(roleId,roleName??roleId):roleName??roleId)}</span><button type="button" data-audit-clear>清除角色筛选</button></div>`:''}</div>${type!=='all'&&!allowed.some(t=>t===type)?'<p class="pc-notice">暂无该类型变更记录查看权限。</p>':''}${errors.map(e=>`<p class="pc-error" role="alert">${esc(e)}</p>`).join('')}<div class="pc-card"><table><thead><tr><th scope="col">时间</th><th scope="col">操作人</th><th scope="col">权限类型</th><th scope="col">操作</th><th scope="col">变更对象</th><th scope="col">变更详情</th></tr></thead><tbody>${visible.map((log,index)=>{
      const row=rowInfo(log,presetRoleNames);
      return `<tr><td>${esc(new Date(log.at).toLocaleString())}</td><td>${esc(row.actor)}</td><td>${label(log.type)}</td><td>${esc(row.action)}</td><td>${esc(row.object)}</td><td>${log.type==='m'||employee?`<button type="button" data-audit-detail="${index}">查看前后值</button>`:'—'}</td></tr>`;
    }).join('')||'<tr><td colspan="6" class="pc-empty">暂无匹配变更记录</td></tr>'}</tbody></table></div></section>`;
    host.querySelector<HTMLSelectElement>('[data-audit-type]')?.addEventListener('change',event=>{type=(event.target as HTMLSelectElement).value;roleId='';action='';sync();draw();});
    for(const [key,set] of [['action',(v:string)=>action=v],['from',(v:string)=>from=v],['to',(v:string)=>to=v]] as const){
      const selector=`[data-audit-${key}]`;
      host.querySelector<HTMLInputElement|HTMLSelectElement>(selector)!.onchange=event=>{
        set((event.target as HTMLInputElement).value);
        draw();host.querySelector<HTMLElement>(selector)?.focus();
      };
    }
    host.querySelector('[data-audit-clear]')?.addEventListener('click',()=>{roleId='';sync();draw();});
    host.querySelector<HTMLInputElement>('[data-audit-search]')!.oninput=event=>{
      if((event as InputEvent).isComposing)return;
      const input=event.target as HTMLInputElement;
      const caret=input.selectionStart;
      search=input.value;draw();
      const next=host.querySelector<HTMLInputElement>('[data-audit-search]');
      next?.focus();next?.setSelectionRange(caret,caret);
    };
    host.querySelectorAll<HTMLButtonElement>('[data-audit-detail]').forEach(button=>button.onclick=()=>{
      const log=visible[Number(button.dataset.auditDetail)];
      const row=rowInfo(log,presetRoleNames);
      const names=new Map([...rolesByType.m].map(([id,name])=>[id,mRoleName(id,name)]));
      const detail=openMPermissionComparison({title:'变更详情',summary:[new Date(log.at).toLocaleString(),row.actor,row.action,row.object].filter(Boolean).join(' · '),rows:log.type==='provider'&&employee?providerEmployeeChanges(log,employee.id,rolesByType.provider):changes(log,names)});
      if(roleContext){detail.setAttribute('data-role-audit-detail','');roleContext.onDetailOpen?.(detail);}
    });
  };
  draw();
}
