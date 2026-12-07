import {renderAuditCalendar} from './permission-audit-calendar';
import {employeePermissionAuditExamples} from './permission-demo-events';
import {listStaffLoginAccounts} from './enterprise-staff-account-store';
import {permissionFilter,bindPermissionFilters} from './permission-filter';
import { esc } from './center-editor';
import {renderStandalonePageHeader} from '../ui/standalone-page-header';
import {currentMAccess,readMState} from './m-platform-store';
import {PERMISSION_ROLE_LABELS,mPageKey} from './m-platform-catalog';
import {readProviderState,readProviderMerchantDirectory,currentProviderCanTarget} from './provider-access-store';
import {allowedAuditTypes,auditMatchesEmployee,filterAuditRecords,type AuditRecord} from './permission-audit-domain';
import {mGrantChanges,mRoleName,openMPermissionComparison,type PermissionChangeRow,type PermissionChangeSection} from './m-permission-comparison';
import {buildCenterCatalog} from './center-catalog';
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
type AuditRow=PermissionChangeRow&{section?:string;authorization?:boolean};
function recordCategory(rows:AuditRow[]):string {
  if(rows.some(row=>row.section==='角色资料'||row.section==='功能权限'))return '角色';
  return rows.some(row=>row.authorization||row.section==='角色授权')?'员工授权':'账号';
}
type Snapshot={roles?:(MRole&{defaultScope?:ProviderBinding['scope']})[];employees?:{id:string;roleIds:string[]}[]}&Record<string,unknown>;
function changes(log:AuditRecord, roleNames:Map<string,string>):AuditRow[] {
  let before:Snapshot,after:Snapshot;
  try { before=JSON.parse(log.before)??{}; after=JSON.parse(log.after)??{}; }
  catch { return log.before===log.after?[]:[{label:'记录内容',before:log.before||'—',after:log.after||'—'}]; }
  if(typeof before!=='object'||typeof after!=='object'||Array.isArray(before)||Array.isArray(after)){
    return JSON.stringify(before)===JSON.stringify(after)?[]:[{label:'记录内容',before:display('',before),after:display('',after)}];
  }
  const rows:AuditRow[]=[];
  const add=(label:string,oldValue:string,newValue:string,section?:string)=>{if(oldValue!==newValue)rows.push({label,before:oldValue,after:newValue,section});};
  const oldRoles=new Map((Array.isArray(before.roles)?before.roles:[]).map(role=>[role.id,role]));
  const newRoles=new Map((Array.isArray(after.roles)?after.roles:[]).map(role=>[role.id,role]));
  const resources=log.type==='provider'&&oldRoles.size+newRoles.size?buildCenterCatalog().resources:undefined;
  for(const id of new Set([...oldRoles.keys(),...newRoles.keys()])){
    if(log.type==='provider'&&(!Array.isArray(before.roles)||!Array.isArray(after.roles)))break;
    const old=oldRoles.get(id),next=newRoles.get(id);
    add('授权商户',scopeText(old?.defaultScope),scopeText(next?.defaultScope),'角色资料');
    const name=(role:MRole|undefined)=>role?mRoleName(id,role.name):'—';
    add('角色名称',name(old),name(next),'角色资料');
    add('角色描述',old?.description||'—',next?.description||'—','角色资料');
    const system=(role:MRole|undefined)=>role?(role.system?'是':'否'):'—';
    add('系统角色',system(old),system(next),'角色资料');
    rows.push(...mGrantChanges(old?.grants??{},next?.grants??{}).map(row=>({
      ...row,label:resources?.get(row.label)?.title??row.label,before:old?row.before:'—',after:next?row.after:'—',section:'功能权限',
    })));
  }
  const oldEmployees=new Map((log.type==='m'&&Array.isArray(before.employees)?before.employees:[]).map(employee=>[employee.id,employee.roleIds]));
  const newEmployees=new Map((log.type==='m'&&Array.isArray(after.employees)?after.employees:[]).map(employee=>[employee.id,employee.roleIds]));
  const roleList=(ids:string[]|undefined)=>ids?.map(id=>newRoles.get(id)?.name?mRoleName(id,newRoles.get(id)!.name):oldRoles.get(id)?.name?mRoleName(id,oldRoles.get(id)!.name):roleNames.get(id)??id).join('、')||'—';
  for(const id of new Set([...oldEmployees.keys(),...newEmployees.keys()])){
    add('平台管理角色',roleList(oldEmployees.get(id)),roleList(newEmployees.get(id)),'角色授权');
  }
  for(const key of new Set([...Object.keys(before),...Object.keys(after)])){
    if(key==='enabled'||key==='roles'||key==='employees'||key==='passwordChanged'&&!before[key]&&!after[key])continue;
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
  const accountStatus=(snapshot:Snapshot)=>{
    if(!('enabled' in snapshot))return Object.keys(snapshot).length?'—':'未开通';
    if(snapshot.enabled)return '已启用';
    const invite=snapshot.invitation as {revoked?:boolean}|undefined;
    return invite?(invite.revoked?'邀请已撤销':'待接受邀请'):'已停用';
  };
  if('enabled' in before||'enabled' in after)add('账号状态',accountStatus(before),accountStatus(after));
  return rows;
}
function scopeText(scope:ProviderBinding['scope']|undefined):string {
  if(!scope?.ids.length)return '—';
  const directory=readProviderMerchantDirectory();
  return scope.ids.map(id=>{
    if(scope.mode==='brands'){
      return currentProviderCanTarget(id)?directory.merchants.find(merchant=>merchant.merchantId===id)?.name??id:id;
    }
    const store=directory.stores.find(entry=>entry.storeId===id);
    return store&&currentProviderCanTarget(store.merchantId,id)?store.name:id;
  }).join('\n');
}
function providerEmployeeChanges(log:AuditRecord,employeeId:string,roleNames:Map<string,string>):AuditRow[] {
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
    return [role,scopeText(scope)].join('\n');
  };
  const old=new Map(bindings(before).filter(binding=>binding?.id).map(binding=>[binding.id,binding]));
  const next=new Map(bindings(after).filter(binding=>binding?.id).map(binding=>[binding.id,binding]));
  const rows:AuditRow[]=[...new Set([...old.keys(),...next.keys()])].flatMap(id=>{
    const left=describe(old.get(id),before),right=describe(next.get(id),after);
    return left===right?[]:[{label:'商户访问授权',before:left,after:right,section:'角色授权'}];
  });
  const extras=(snapshot:ProviderSnapshot)=>snapshot.employees?.find(employee=>employee.employeeId===employeeId)?.extraScopes?.map(scope=>scopeText(scope)).filter(value=>value!=='—').join('\n')||'—';
  if(extras(before)!==extras(after))rows.push({label:'额外授权商户',before:extras(before),after:extras(after),section:'账号资料',authorization:true});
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
  const globalAudit=!employee&&!roleContext;
  const referenceList=!roleContext;
  const header=roleContext?'':employee?renderStandalonePageHeader({className:'pc-heading',titleHtml:'变更记录',
    backHtml:'<a data-do="back" href="#/m-platform/permissions/staff" aria-label="返回">返回</a>',
    subtitleHtml:`<span>${esc(employee.name)}</span>`}):'<h1 class="mp-audit-heading">变更记录</h1>';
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
  if(employee&&allowed.includes('m')){
    const account=listStaffLoginAccounts().find(item=>item.employeeId===employee.id);
    if(account){
      const ids=new Set(records.map(record=>record.id));
      records.push(...employeePermissionAuditExamples(account).filter(record=>!ids.has(record.id)).map(record=>({...record,type:'m' as const})));
    }
  }
  const presetRoleNames=new Set([...rolesByType.m].filter(([id])=>id.startsWith('m-demo-')).map(([,name])=>name));
  const sync=()=>{if(roleContext)return;const next=new URLSearchParams({type});if(roleId)next.set('role',roleId);history.replaceState(null,'',location.hash.split('?')[0]+'?'+next);};
  let rangeStart='',rangeEnd='',calendarMonth=new Date();
  let page=0,size=20,employeeCategory='all';
  const draw=()=>{
    const roleName=type==='m'||type==='provider'?rolesByType[type].get(roleId):undefined;
    const needle=search.trim().toLowerCase();
    const source=filterAuditRecords(records,allowed,type,roleId,roleName);
    const employeeCategories=new Map(employee?source.map(log=>[log,recordCategory(log.type==='provider'
      ?providerEmployeeChanges(log,employee.id,rolesByType.provider):changes(log,rolesByType.m))]):[]);
    const actions=[...new Set(source.map(log=>rowInfo(log,presetRoleNames).action))];
    const start=from?new Date(from+'T00:00:00').getTime():-Infinity;
    const end=to?new Date(to+'T23:59:59.999').getTime():Infinity;
    const matching=source.filter(log=>{
      const info=rowInfo(log,presetRoleNames),at=Date.parse(log.at);
      return (employeeCategory==='all'||employeeCategories.get(log)===employeeCategory)&&(!action||action===info.action)&&(!from&&!to||at>=start&&at<=end)
        &&[...Object.values(info),label(log.type)].some(value=>value.toLowerCase().includes(needle));
    });
    const pages=Math.max(1,Math.ceil(matching.length/size));
    page=Math.min(page,pages-1);
    const visible=matching.slice(page*size,(page+1)*size);
    const firstPage=Math.max(0,Math.min(page-2,pages-5));
    const pageNumbers=Array.from({length:Math.min(5,pages)},(_,index)=>firstPage+index);
    const dateId=employee?'pc-audit-calendar':'audit-dates-'+(roleContext?'role':'global');
    host.classList.add('mp-audit-reference');
    host.classList.toggle('mp-audit-global',globalAudit);
    if(employee)host.dataset.mbList='page';
    host.innerHTML=`<section data-permission-audit class="${employee?'pc-full pc-staff-records':''}">${header}${employee?'<div class="pc-content">':''}<div class="pc-audit-filters pc-prototype-audit-toolbar" role="group" aria-label="变更记录筛选"><div class="pc-prototype-search">${referenceList?'<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg>':''}<input aria-label="搜索变更记录" data-audit-search type="text" value="${esc(search)}" placeholder="搜索操作人、对象或操作"></div>${roleContext?'':employee?permissionFilter('mp-audit-employee-category','变更类型',employeeCategory,[['all','全部'],['员工授权','员工授权'],['账号','账号'],['角色','角色']]):permissionFilter('mp-audit-type',referenceList?'变更类型':'权限类型',type,[['all','全部'],...allowed.map(t=>[t,label(t)] as const)])}${referenceList?'':permissionFilter('mp-audit-action','操作',action,[['','全部'],...actions.map(value=>[value,value] as const)])}<button type="button" class="pc-picker-filter" popovertarget="${dateId}" aria-label="筛选时间范围">${employee?'▦ &nbsp;':''}${esc((from||'开始时间')+' → '+(to||'结束时间'))}</button><div class="pc-picker-options ${employee?'pc-staff-audit-calendar':'mp-audit-date-options'}" id="${dateId}" popover="auto" aria-label="选择日期范围">${employee?renderAuditCalendar(calendarMonth,rangeStart,rangeEnd):`<label>开始日期<input type="date" data-audit-from value="${esc(from)}"></label><label>结束日期<input type="date" data-audit-to value="${esc(to)}"></label><button type="button" data-audit-apply-date>确定</button>`}</div><button type="button" class="pc-picker-reset" data-audit-reset>↻ 重置</button>${roleId&&!roleContext?`<div class="pc-actions"><span>${esc(type==='m'?mRoleName(roleId,roleName??roleId):roleName??roleId)}</span><button type="button" data-audit-clear>清除角色筛选</button></div>`:''}</div>${type!=='all'&&!allowed.some(t=>t===type)?'<p class="pc-notice">暂无该类型变更记录查看权限。</p>':''}${errors.map(e=>`<p class="pc-error" role="alert">${esc(e)}</p>`).join('')}<div class="${employee?'pc-audit-scroll':'pc-card'} permission-audit-scroll"><table class="pc-prototype-audit-table"><thead><tr><th scope="col">时间</th><th scope="col">操作人</th>${referenceList?`${globalAudit?'<th scope="col">对象名称</th>':''}<th scope="col">变更类型</th><th scope="col">操作</th><th scope="col">变更摘要</th><th scope="col">详情</th>`:'<th scope="col">权限类型</th><th scope="col">操作</th><th scope="col">变更对象</th><th scope="col">变更详情</th>'}</tr></thead><tbody>${visible.map((log,index)=>{
      const row=rowInfo(log,presetRoleNames);
      if(referenceList){
        const diffs=employee&&log.type==='provider'?providerEmployeeChanges(log,employee.id,rolesByType.provider):changes(log,rolesByType.m);
        const summary=diffs.length===1&&[diffs[0].before,diffs[0].after].every(value=>value.length<=36&&!value.includes('\n'))
          ?diffs[0].before+' → '+diffs[0].after:diffs.length?'变更 '+diffs.length+' 项':'—';
        return `<tr><td>${esc(new Date(log.at).toLocaleString('sv-SE'))}</td><td>${esc(row.actor)}</td>${globalAudit?`<td>${esc(row.object)}</td>`:''}<td><span class="pc-audit-type">${employee?recordCategory(diffs):label(log.type)}</span></td><td>${esc(row.action)}</td><td>${esc(summary)}</td><td><button type="button" data-audit-detail="${index}" aria-label="查看变更详情" title="查看变更详情">▤</button></td></tr>`;
      }
      return `<tr><td>${esc(new Date(log.at).toLocaleString())}</td><td>${esc(row.actor)}</td><td><span class="pc-audit-type">${label(log.type)}</span></td><td>${esc(row.action)}</td><td>${esc(row.object)}</td><td>${log.type==='m'||employee||roleContext?`<button type="button" data-audit-detail="${index}">查看前后值</button>`:'—'}</td></tr>`;
    }).join('')||`<tr><td colspan="${globalAudit?7:6}" class="pc-empty">暂无匹配变更记录</td></tr>`}</tbody></table></div><nav class="pc-prototype-pagination" aria-label="分页"><span>共 ${matching.length} 条</span><div><button type="button" data-audit-page="${page-1}" aria-label="上一页" ${page===0?'disabled':''}>‹</button>${referenceList?pageNumbers.map(number=>`<button type="button" data-audit-page="${number}" aria-label="第 ${number+1} 页" ${number===page?'aria-current="page"':''}>${number+1}</button>`).join(''):`<span>${page+1} / ${pages}</span>`}<button type="button" data-audit-page="${page+1}" aria-label="下一页" ${page+1===pages?'disabled':''}>›</button><select data-audit-size aria-label="每页条数">${[20,50,100].map(n=>`<option value="${n}" ${n===size?'selected':''}>${n} 条/页</option>`).join('')}</select></div></nav>${employee?'</div>':''}</section>`;
    bindPermissionFilters(host,(id,value)=>{
      page=0;
      if(id==='mp-audit-type'){type=value;roleId='';action='';sync();}
      else if(id==='mp-audit-employee-category')employeeCategory=value;
      else action=value;
      draw();
    });
    if(employee){
      const calendar=host.querySelector<HTMLElement>('.pc-staff-audit-calendar')!;
      calendar.addEventListener('click',event=>{
        const button=(event.target as Element).closest<HTMLButtonElement>('button');
        if(!button)return;
        const {auditDay,auditMove,do:action}=button.dataset;
        if(action==='apply-audit-range'){
          from=rangeStart;to=rangeEnd;page=0;draw();
          host.querySelector<HTMLElement>('[popovertarget="'+dateId+'"]')?.focus();
          return;
        }
        if(auditMove)calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+Number(auditMove),1);
        if(action==='audit-today')calendarMonth=new Date();
        if(auditDay){
          if(!rangeStart||rangeEnd){rangeStart=auditDay;rangeEnd='';}
          else [rangeStart,rangeEnd]=[rangeStart,auditDay].sort();
        }
        calendar.innerHTML=renderAuditCalendar(calendarMonth,rangeStart,rangeEnd);
        const selector=auditDay?'[data-audit-day="'+auditDay+'"]:enabled':auditMove?'[data-audit-move="'+auditMove+'"]':'[data-do="audit-today"]';
        calendar.querySelector<HTMLElement>(selector)?.focus();
      });
    }
    host.querySelector('[data-audit-apply-date]')?.addEventListener('click',()=>{
      from=host.querySelector<HTMLInputElement>('[data-audit-from]')!.value;
      to=host.querySelector<HTMLInputElement>('[data-audit-to]')!.value;
      page=0;draw();host.querySelector<HTMLElement>('[popovertarget="'+dateId+'"]')?.focus();
    });
    host.querySelector('[data-audit-reset]')?.addEventListener('click',()=>{
      from=to=search=action=rangeStart=rangeEnd='';calendarMonth=new Date();employeeCategory='all';if(!roleContext){type='all';roleId='';sync();}page=0;draw();
    });
    host.querySelectorAll<HTMLButtonElement>('[data-audit-page]').forEach(button=>button.onclick=()=>{page=Number(button.dataset.auditPage);draw();});
    host.querySelector<HTMLSelectElement>('[data-audit-size]')!.onchange=event=>{size=Number((event.target as HTMLSelectElement).value);page=0;draw();};
    host.querySelector('[data-audit-clear]')?.addEventListener('click',()=>{roleId='';sync();draw();});
    host.querySelector<HTMLInputElement>('[data-audit-search]')!.oninput=event=>{
      if((event as InputEvent).isComposing)return;
      const input=event.target as HTMLInputElement;
      const caret=input.selectionStart;
      search=input.value;page=0;draw();
      const next=host.querySelector<HTMLInputElement>('[data-audit-search]');
      next?.focus();next?.setSelectionRange(caret,caret);
    };
    host.querySelectorAll<HTMLButtonElement>('[data-audit-detail]').forEach(button=>button.onclick=()=>{
      const log=visible[Number(button.dataset.auditDetail)];
      const row=rowInfo(log,presetRoleNames);
      const names=new Map([...rolesByType.m].map(([id,name])=>[id,mRoleName(id,name)]));
      const employeeRows=log.type==='provider'?providerEmployeeChanges(log,employee?.id??log.object,rolesByType.provider):[];
      const rows=employeeRows.length?employeeRows:changes(log,names);
      const category=recordCategory(rows);
      const groups=new Map<string,AuditRow[]>();
      for(const item of rows){
        const group=item.section??'账号资料';
        const entries=groups.get(group)??[];
        entries.push(item);
        groups.set(group,entries);
      }
      const sections:PermissionChangeSection[]=[...groups].map(([title,entries])=>({title,rows:entries,
        addedOnly:category!=='账号'&&entries.every(item=>item.before==='—')}));
      const detail=openMPermissionComparison({
        title:'变更详情',summary:[row.actor,new Date(log.at).toLocaleString('sv-SE'),'变更类型 '+category].join(' · '),rows,sections,
      });
      detail.classList.add('mp-audit-detail-reference');
      const content=document.createElement('div');
      content.className='pc-notice mp-audit-operation';
      const heading=document.createElement('strong');heading.textContent='操作内容';
      const text=document.createElement('p');text.textContent=[row.action,row.object].filter(Boolean).join(' · ');
      content.append(heading,text);detail.querySelector('.mp-comparison-body')?.prepend(content);
      if(roleContext){detail.setAttribute('data-role-audit-detail','');roleContext.onDetailOpen?.(detail);}
    });
  };
  draw();
}
