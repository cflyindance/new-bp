import {auditDayKey as dayKey,renderAuditCalendar} from './permission-audit-calendar';
import {accountExtraStoreIds,accessibleEmployeeStores,roleBindingScope,type Scope} from './center-domain';
import {renderRoleGrantedTree,renderRoleSummary,renderRoleTree,visibleRoleTree} from './center-role-tree';
import {createRoleTreeState,buildRoleTree,flattenRoleTree,roleSelectionTargets,roleSelectionState,toggleRoleSelection,applyTreeChoice,applyRoleVisibilityChoice,prepareRoleActionGrant,prepareRoleAccessBatch,applyTreeBatch,treeEffective,unselectedRoleMenus,undoRoleMenuSelection,visibleRoleBatchTargets,countEffectiveRolePermissions} from './center-role-tree-model';
import {listStaffLoginAccounts} from './staff-account-store';
import {openCenterAccount,deleteCenterAccount} from './center-account-opening';
import {accountOpeningFields,accountPasswordFields,bindAccountOpening,invitationStatus} from './account-opening-ui';
import {renderStandalonePageHeader} from '../ui/standalone-page-header';
import {isRoleOnlyMigrationAudit} from './center-audit-visibility';
import {auditDisplayText,presentAudit} from './center-audit-presentation';
import {renderAuditDiff} from './center-audit-diff';
import { applyCategoryGrant } from './center-category-grants';
import {deleteUnassignedRole,roleBoundEmployees} from './center-role-delete';
import './center.css';
import './center-prototype.css';
import { buildCenterCatalog, type Catalog } from './center-catalog';
import { esc, renderPermissionEditor } from './center-editor';
import {effectiveMenuView} from './center-effective-menu';
import {rolePageRoute} from './center-role-route';
import {refreshRoleVisibilityChecks} from './permission-checkbox-controls';
import {normalizePermissionCenterPath} from './center-routes';
import {applySubmenuMode} from './center-page-mode';
import {bindDialogBackdropClose} from './center-dialog-backdrop';
import {renderStaffRoles,renderScope,scopeStoreItems,scopeLabel,applicableRoles,staffRoleIcon,renderStaffAuthorizationEmpty} from './center-staff-roles';
import { readCenterState, saveCenterState, centerStores,centerBrands } from './center-store';
import {bindScopePicker} from './center-scope-picker';
import { resolveAccess, roleAccess, validateInvite, validateRole, type Access, type CenterState, type Audit, type Employee, type Role } from './center-domain';
import { getUserSessionContext } from '../auth/session-permissions';
import { authorizationRows } from './center-authorization';
import {applyPageAuthorization,applyPageResourceGrant,assertPageFeatureChoice} from './center-page-policy';

const roleDescription=(description:string)=>description==='门店全量管理，含财务与报表操作'?'':description;
const statusLabels: Record<Employee['status'],string> = {unopened:'未开通',pending:'待接受邀请',revoked:'邀请已撤销',enabled:'已启用',disabled:'已停用'};
let leaveGuard: (()=>boolean)|undefined;
let activeHash='';
window.addEventListener('beforeunload',e=>{if(leaveGuard){e.preventDefault();e.returnValue='';}});
window.addEventListener('hashchange',e=>{
  if(leaveGuard && location.hash!==activeHash && !leaveGuard()) {
    e.stopImmediatePropagation(); history.replaceState(null,'',activeHash);return;
  }
  leaveGuard=undefined;
},true);
export function renderCenterPage(path:string):string {
  return `<div class="pc" id="permission-center" data-path="${esc(path)}"><div class="pc-empty">正在加载权限中心…</div></div>`;
}
export function bindCenterPage(): void {
  const root=document.getElementById('permission-center');if(!root||root.dataset.centerBound==='true')return;
  root.dataset.centerBound='true';
  let state:CenterState;
  try{state=readCenterState();}catch(e){root.innerHTML=`<div class="pc-error">${esc((e as Error).message)}</div>`;return;}
  const catalog:Catalog=buildCenterCatalog(),stores=centerStores(),brandNames=centerBrands();
  let path=normalizePermissionCenterPath(root.dataset.path??'/permissions/roles');
  if(path==='/permissions/staff-accounts')path='/permissions/staff';
  let draft=structuredClone(state),dirty=false,storeId=stores[0]?.id??'';
  let page=[...catalog.resources.values()].find(r=>r.type==='page')?.key??'',group='',menuSearch='',query='',filter='';
  const roleRecordsRoute=/^\/permissions\/roles\/records\/([^/]+)$/.exec(path);
  const recordsRole=state.roles.find(role=>encodeURIComponent(role.id)===roleRecordsRoute?.[1]);
  const roleRoute=rolePageRoute(path);
  const creationPath=path==='/permissions/roles/new';
  const copyRoute=/^\/permissions\/roles\/copy\/([^/]+)$/.exec(path);
  let copySource: Role|undefined;
  if(copyRoute)try{copySource=state.roles.find(item=>item.id===decodeURIComponent(copyRoute[1]));}catch{/* Invalid role URL. */}
  const initialRole:Role|undefined=creationPath||copySource?{
    ...(copySource?structuredClone(copySource):{}),id:crypto.randomUUID(),
    name:copySource?copySource.name.slice(0,27)+' 副本':'',
    description:copySource?.description??'',system:false,grants:structuredClone(copySource?.grants??{}),
  }:undefined;
  if(initialRole)draft.roles.push(structuredClone(initialRole));
  const roleId=roleRoute?.id??initialRole?.id??'',roleView=roleRoute?.readonly??false;
  const roleConfig=!!roleId&&!roleView;
  let pickerRole:Role|undefined;
  const staffRoute=/^\/permissions\/staff\/([^/]+)(?:\/(authorization|security|records))?$/.exec(path);
  let employeeId='';
  try{employeeId=staffRoute?decodeURIComponent(staffRoute[1]):'';}catch{/* Invalid employee URL. */}
  const staffView=staffRoute?.[2]??'overview';
  const staffPath=(id:string)=>'/permissions/staff/'+encodeURIComponent(id);
  const staffEditable=staffView==='authorization'&&!!employeeId;
  const isDetail=!!roleId||path.startsWith('/permissions/staff/');
  if (path === '/permissions/roles' || path === '/permissions/staff' || path === '/permissions/change-log' || staffView==='records' || roleRecordsRoute) root.dataset.mbList = 'page';
  const role=()=>draft.roles.find(r=>r.id===roleId);
  const roleTree=createRoleTreeState();
  let roleSummaryCategory='';
  const treeNodes=roleId||staffEditable||path==='/permissions/roles'?buildRoleTree(catalog):[];
  const permissionCounts=new WeakMap<Role,number>();
  const permissionCount=(role:Role)=>{
    const cached=permissionCounts.get(role);
    if(cached!==undefined)return cached;
    const count=countEffectiveRolePermissions(catalog,treeNodes,role);
    permissionCounts.set(role,count);
    return count;
  };
  for(const n of flattenRoleTree(treeNodes))if(n.kind==='page'&&n.children.length)roleTree.collapsed.add(n.id);
  const treeNode=(id:string)=>flattenRoleTree(treeNodes).find(n=>n.id===id);
  const originalRole=()=>state.roles.find(r=>r.id===roleId)??initialRole!;
  const treeRole=()=>pickerRole??role()!;
  const hasPendingChanges=()=>roleId?JSON.stringify(role())!==JSON.stringify(originalRole()):dirty;
  let roleSaveNotice='';
  const employee=()=>draft.employees.find(e=>e.id===employeeId);
  const accountStatus=(e:Employee,a=listStaffLoginAccounts().find(a=>a.employeeId===e.id))=>a?.invitation?invitationStatus(a):statusLabels[e.status];
  const actor=()=>getUserSessionContext()?.employeeName??'本地管理员';
  const memberCount=(id:string)=>state.employees.filter(e=>e.bindings.some(b=>b.roleId===id)).length;
  const btn=(label:string,action:string,cls='')=>`<button type="button" class="${cls}" data-do="${action}">${label}</button>`;
  const link=(label:string,url:string,cls='')=>`<a class="pc-link ${cls}" data-mb-list-link href="#${url}">${label}</a>`;
  const title=path.includes('/roles')?'角色与功能权限':path.includes('/staff')?'员工与账号':path.includes('/change-log')?'变更记录':'权限管理中心';
  const mark=()=>{dirty=true;roleSaveNotice='';activeHash=location.hash;leaveGuard=()=>!hasPendingChanges()||confirm('有未保存的修改，确定放弃并离开？');};
  const value=(key:string):Access=>roleId&&role()?roleAccess(role()!,key,catalog.resources):resolveAccess(draft,employeeId,storeId,key,stores,catalog.resources);
  function editor(preview=false,selectedPage=page,selectedGroup=group,search=menuSearch):string {
    if(employeeId||roleView||roleConfig){
      const view=effectiveMenuView(catalog,value,selectedPage);
      if(view.page!==selectedPage)selectedGroup='';
      selectedPage=view.page;
      if(!preview){page=selectedPage;group=selectedGroup;}
    }
    return renderPermissionEditor({catalog,page:selectedPage,group:selectedGroup,preview,hideGenericEdit:preview,readonly:!!employeeId||roleView||roleConfig,staff:false,effectiveOnly:!!employeeId||roleView||roleConfig,grantedOnly:roleView||roleConfig,emptyMessage:roleView||roleConfig?'该角色暂无可访问菜单':undefined,value,own:key=>employeeId?'inherit':(role()?.grants[key]??catalog.resources.get(key)?.defaultAccess??'hidden'),parentInherited:key=>{const r=catalog.resources.get(key);const g=role()?.grants;return !employeeId&&!!r?.inheritFrom&&(g?.[r.parentChoiceKey!]==='read'||!employeeId&&g?.[key]===undefined);},search});
  }
  let auditFrom='',auditTo='',auditType='';
  let rangeStart='',rangeEnd='',calendarMonth=new Date();
  const auditCalendar=()=>renderAuditCalendar(calendarMonth,rangeStart,rangeEnd);
  function auditFilters():string {
    return `<div class="pc-prototype-audit-toolbar" role="group" aria-label="变更记录筛选">
      ${queryControl('搜索变更记录','搜索操作人、对象或操作')}
      ${roleRecordsRoute?'':`
      <button type="button" class="pc-picker-filter" popovertarget="pc-audit-type-options" aria-label="变更类型">${esc(auditType||'变更类型')}</button>
      <div class="pc-picker-options pc-picker-radio" id="pc-audit-type-options" popover="auto">${['角色','员工授权','账号'].map(type=>`<button type="button" data-audit-type-filter="${type}" aria-pressed="${auditType===type}">${type}</button>`).join('')}</div>`}
      <button type="button" class="pc-picker-filter" popovertarget="pc-audit-calendar" aria-label="筛选时间范围">▦ &nbsp;${esc(auditFrom||'开始时间')} → ${esc(auditTo||'结束时间')}</button>
      <div id="pc-audit-calendar" class="pc-picker-options" popover="auto" aria-label="选择日期范围">${auditCalendar()}</div>
      <button type="button" data-do="reset-audit-filters">↻ &nbsp;重置</button>
    </div>`;
  }
  function formatAuditTime(at:string):string {
    const date=new Date(at);
    return Number.isNaN(date.getTime())?'—':`${dayKey(date)} ${date.toTimeString().slice(0,8)}`;
  }
  function logs(objectId?:string):string {
    const needle=query.trim().toLowerCase();
    const rows=state.logs.filter(log=>{
      if(isRoleOnlyMigrationAudit(log))return false;
      if(roleRecordsRoute && log.objectId!==objectId)return false;
      if(!roleRecordsRoute&&objectId&&log.objectId!==objectId&&!log.storeChanges?.some(change=>change.employeeId===objectId))return false;
      const time=Date.parse(log.at);
      return (!auditFrom||time>=Date.parse(auditFrom+'T00:00:00'))&&(!auditTo||time<=Date.parse(auditTo+'T23:59:59.999'));
    }).map(log=>({log,...presentAudit(log,state,roleRecordsRoute?undefined:objectId)})).filter(row=>
      (!auditType||row.category===auditType)&&
      (!needle||[row.actor,row.log.actor,row.log.action,row.log.objectId,row.name,row.action].join(' ').toLowerCase().includes(needle))
    );
    return `<div class="pc-audit-scroll" data-scroll="center-list"><table data-mb-list-table class="pc-prototype-audit-table"><thead><tr><th>时间</th><th>操作人</th>${objectId?'':'<th>对象名称</th>'}<th>变更类型</th><th>操作</th><th>变更摘要</th><th data-mb-list-actions>详情</th></tr></thead><tbody>${listPage(rows).map(({log,name,actor,category,action,summary})=>`<tr><td>${esc(formatAuditTime(log.at))}</td><td>${esc(actor)}</td>${objectId?'':`<td>${esc(name)}</td>`}<td><span class="pc-audit-type">${esc(category)}</span></td><td>${esc(action)}</td><td>${esc(summary)}</td><td data-mb-list-actions><button type="button" data-mb-list-link data-log-id="${esc(log.id)}" aria-label="查看前后值" title="查看前后值">▤</button></td></tr>`).join('')||`<tr><td colspan="${objectId?6:7}" class="pc-empty">暂无变更记录</td></tr>`}</tbody></table></div>${pagination(rows.length)}`;
  }
  function logDetail(id:string):void {
    const log=state.logs.find(row=>row.id===id);
    if(!log){error('该变更记录不存在，请刷新后重试');return;}
    changeDetail(log);
  }
  function changeDetail(log:Audit,pending=false):void {
    const entry=presentAudit(log,state,employeeId||undefined);
    const dialog=modal('变更详情',`<div class="pc-audit-operation"><strong>操作内容</strong><div>${esc(entry.action)}${entry.name&&entry.name!=='—'?` · ${esc(entry.name)}`:''}</div></div>${renderAuditDiff(log,{state,stores,brands:centerBrands(),resources:catalog.resources},employeeId||undefined,true)}`,()=>true,'关闭');
    dialog.classList.add('pc-log-dialog','pc-audit-detail-dialog');
    styleWorkspaceModal(dialog);
    dialog.setAttribute('aria-label','变更详情');
    const meta=document.createElement('small');
    meta.className='pc-muted pc-prototype-count';
    meta.textContent=[entry.actor,pending?'':formatAuditTime(log.at),`变更类型 ${entry.category}`].filter(Boolean).join('　');
    dialog.querySelector('h2')?.append(meta);
  }
  let accountNotice='',listIndex=0,listSize=20;
  function listPage<T>(rows:T[]):T[]{
    listIndex=Math.min(listIndex,Math.max(0,Math.ceil(rows.length/listSize)-1));
    return rows.slice(listIndex*listSize,(listIndex+1)*listSize);
  }
  function pagination(total:number):string {
    const pages=Math.max(1,Math.ceil(total/listSize));
    const first=Math.max(0,Math.min(listIndex-2,pages-5));
    const buttons=Array.from({length:Math.min(pages,5)},(_,offset)=>{
      const index=first+offset;
      return `<button type="button" data-center-page="${index}" ${index===listIndex?'aria-current="page"':''}>${index+1}</button>`;
    });
    return `<nav class="pc-prototype-pagination" aria-label="分页"><span>共 ${total} 条</span><div><button type="button" aria-label="上一页" data-center-page="${listIndex-1}" ${listIndex===0?'disabled':''}>‹</button>${buttons.join('')}<button type="button" aria-label="下一页" data-center-page="${listIndex+1}" ${listIndex+1===pages?'disabled':''}>›</button><select aria-label="每页条数" data-center-page-size>${[20,50,100].map(size=>`<option value="${size}" ${size===listSize?'selected':''}>${size} 条/页</option>`).join('')}</select></div></nav>`;
  }
  function styleWorkspaceModal(dialog:HTMLDialogElement,action=false):void{
    dialog.classList.add('pc-prototype-workspace-modal');
    const header=dialog.querySelector('.pc-heading')!,title=header.querySelector('h2')!,close=header.querySelector<HTMLButtonElement>('[data-close]')!;
    const identity=document.createElement('div');
    identity.className='pc-prototype-modal-heading';
    identity.append(close,title);
    header.prepend(identity);
    const footer=dialog.querySelector('footer');
    if(action&&footer)header.append(footer.querySelector('[type="submit"]')!);
    footer?.remove();
    close.focus({preventScroll:true});
  }
  const cardActionPaths={
    edit:'<path d="m10.8 2.8 2.4 2.4M3 13l.6-3.4L11 2.2a1.7 1.7 0 0 1 2.4 2.4L6 12l-3 .9ZM3 14h10"/>',
    permissions:'<circle cx="5.2" cy="5.2" r="3"/><path d="m7.4 7.4 6.4 6.4m-3.8-3.8 1.8-1.8m.4 4 1.8-1.8"/>',
    stores:'<path d="M3 7.6v5.6h10V7.6M2.2 5.7 3.6 3h8.8l1.4 2.7v.8a1.5 1.5 0 0 1-2.9.4 1.5 1.5 0 0 1-2.9 0 1.5 1.5 0 0 1-2.9 0 1.5 1.5 0 0 1-2.9-.4v-.8ZM6.5 13.2V9.7h3v3.5"/>',
    members:'<circle cx="6" cy="5.3" r="2.2"/><path d="M1.7 13v-1.1a4.3 4.3 0 0 1 8.6 0V13m1.1-9.8a2.2 2.2 0 0 1 0 4.3m.6 1.3a3.2 3.2 0 0 1 2.4 3.1V13"/>',
    copy:'<rect x="5.2" y="5.2" width="8" height="8" rx="1.4"/><path d="M10.8 3.2A1.4 1.4 0 0 0 9.4 1.8H3.2a1.4 1.4 0 0 0-1.4 1.4v6.2a1.4 1.4 0 0 0 1.4 1.4"/>',
    records:'<rect x="3" y="2.4" width="10" height="11.2" rx="1.5"/><path d="M5.3 5.2h5.4M5.3 8h5.4m-5.4 2.8h3.2"/>',
    disable:'<circle cx="8" cy="8" r="5.6"/><path d="m4 4 8 8"/>',
    enable:'<circle cx="8" cy="8" r="5.6"/><path d="m5.3 8 1.8 1.8 3.5-3.6"/>',
    open:'<path d="M8 3v10M3 8h10"/>',
    remove:'<path d="M2.4 4h11.2M6 4V2.5h4V4M4 4l.6 9.4h6.8L12 4M6.5 6.5v4.6m3-4.6v4.6"/>',
  };
  const cardActionLabel=(icon:keyof typeof cardActionPaths,label:string)=>`<svg aria-hidden="true" class="pc-card-action-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">${cardActionPaths[icon]}</svg><span>${label}</span>`;
  function cardActions(id:string, name:string, actions:string):string {
    const menuId=esc(id);
    return `<div class="pc-card-actions"><button type="button" class="pc-card-more" popovertarget="${menuId}" aria-label="${esc(name)}的更多操作" title="更多操作">⋯</button><div id="${menuId}" class="pc-card-menu" data-center-card-menu popover="auto">${actions}</div></div>`;
  }
  function queryControl(label:string,placeholder:string):string {
    return `<div class="pc-prototype-search"><input data-query type="search" aria-label="${label}" placeholder="${placeholder}" value="${esc(query)}"></div>`;
  }
  function roleCards():string {
    const needle=query.trim().toLowerCase();
    const matching=state.roles.filter(r=>`${r.name} ${roleDescription(r.description)}`.toLowerCase().includes(needle));
    const cards=listPage(matching).map(r=>{
      const id=encodeURIComponent(r.id), details='/permissions/roles/configure/'+id, name=esc(r.name), key=esc(r.id);
      const menu=cardActions('center-role-menu-'+id,r.name,link(cardActionLabel('edit','编辑角色'),details)+link(cardActionLabel('permissions','编辑权限'),'/permissions/roles/edit/'+id)+link(cardActionLabel('stores','授权门店'),details+'/stores')+link(cardActionLabel('records','变更记录'),'/permissions/roles/records/'+id)+
        `<button type="button" data-members="${key}">${cardActionLabel('members','查看成员')}</button>${link(cardActionLabel('copy','复制角色'),'/permissions/roles/copy/'+id)}<div class="pc-card-action-divider" aria-hidden="true"></div><button type="button" class="danger" data-delete="${key}">${cardActionLabel('remove','删除角色')}</button>`);
      return `<li class="pc-role-card" data-role-row="${key}"><div class="pc-role-card-main"><span class="pc-role-symbol" aria-hidden="true">♙</span><div class="pc-role-card-heading"><h2><a class="pc-role-card-title" href="#${details}">${name}</a></h2><div class="pc-role-card-summary"><a href="#${details}/section/permissions">权限：${permissionCount(r)}</a><button type="button" data-members="${key}">成员：${memberCount(r.id)}</button><a href="#${details}/section/stores">授权门店：${r.defaultStoreIds?.length??0}</a></div></div></div>${menu}</li>`;
    });
    return `<div class="pc-toolbar pc-prototype-toolbar">${queryControl('搜索角色','搜索角色名称或描述')}${link('新建角色','/permissions/roles/new','primary')}</div><div class="pc-role-list-scroll"><ul class="pc-role-cards">${cards.join('')||'<li class="pc-empty">暂无匹配角色</li>'}</ul></div>${pagination(matching.length)}`;
  }
  function staffCards():string {
    const logins=new Map(listStaffLoginAccounts().map(account=>[account.employeeId,account]));
    const statuses=[statusLabels.unopened,statusLabels.pending,'邀请已过期',statusLabels.revoked,statusLabels.enabled,statusLabels.disabled];
    const matching=state.employees.filter(e=>(!filter||accountStatus(e,logins.get(e.id))===filter)&&`${e.name} ${e.email}`.toLowerCase().includes(query.trim().toLowerCase()));
    const cards=listPage(matching).map(e=>{
      const login=logins.get(e.id), status=accountStatus(e,login), name=esc(e.name), email=esc(e.email)||'—', stores=staffStoreLists(e);
      const method=login?.openedVia??(login?.invitation?'email':login?.isSystem?'password':undefined);
      const methodLabel=method==='email'?'邮箱邀请':method==='password'?'设置密码':'—';
      const actions=link(cardActionLabel('permissions','管理授权'),staffPath(e.id)+'/authorization')+link(cardActionLabel('records','变更记录'),staffPath(e.id)+'/records')+staffAccountActions(e,login);
      const roleNames=[...new Set(e.bindings.map(b=>b.roleId))].map(id=>esc(state.roles.find(r=>r.id===id)?.name??'失效角色'));
      const counter=(source:'role'|'extra',title:string,count:number)=>`<div><dt>${title}</dt><dd><button type="button" data-view-staff-stores="${esc(e.id)}" data-store-source="${source}" aria-label="查看 ${name} 的${title}，${count} 家">${count} 家</button></dd></div>`;
      return `<li class="pc-staff-card" data-staff-row="${esc(e.id)}"><div class="pc-staff-card-header"><div class="pc-staff-card-identity"><span class="pc-staff-card-avatar" aria-hidden="true">${esc(Array.from(e.name)[0]??'—')}</span><div class="pc-staff-card-heading"><span class="pc-staff-card-name" title="${name}">${name}</span><div class="pc-staff-card-meta"><span class="pc-staff-card-email" title="${email}">${email}</span><span class="pc-staff-card-method">${methodLabel}</span></div></div></div>${cardActions('center-staff-menu-'+encodeURIComponent(e.id),e.name,actions)}</div><dl class="pc-staff-card-info"><div><dt>账号状态</dt><dd><span class="pc-staff-status" data-tone="${status===statusLabels.enabled?'success':status===statusLabels.pending?'pending':'neutral'}">${esc(status)}</span></dd></div>${counter('role','角色授权门店',stores.role.length)}${counter('extra','账号单独授权门店',stores.extra.length)}</dl><ul class="pc-staff-card-roles" aria-label="门店角色" ${roleNames.length?'':'data-unassigned'}>${(roleNames.length?roleNames:['未分配角色']).map(roleName=>`<li>${roleName}</li>`).join('')}</ul></li>`;
    });
    return `<div class="pc-toolbar pc-prototype-toolbar"><div class="pc-actions">${queryControl('搜索员工','员工姓名或邮箱')}<button type="button" class="pc-picker-filter" popovertarget="pc-staff-status-options" aria-label="账号状态">${esc(filter||'账号状态')}</button><div id="pc-staff-status-options" class="pc-picker-options pc-picker-radio" aria-label="账号状态选项" popover="auto">${statuses.map(status=>`<button type="button" data-staff-status-filter="${esc(status)}" aria-pressed="${filter===status}">${esc(status)}</button>`).join('')}</div>${btn('重置','reset-staff-filters')}</div>${btn('新增员工账号','invite','primary')}</div>${accountNotice?`<p class="pc-notice" role="status">${esc(accountNotice)}</p>`:''}<div class="pc-staff-cards-scroll" data-scroll="center-list"><ul class="pc-staff-cards">${cards.join('')||'<li class="pc-empty">暂无匹配员工</li>'}</ul></div>${pagination(matching.length)}`;
  }
  function roleStoreTable(ids:string[],showIcon=false):string {
    const items=scopeStoreItems({mode:'stores',ids},stores);
    if(!items.length)return '<p class="pc-picker-empty">未配置</p>';
    return `<div class="pc-prototype-inline-stores"><table><thead><tr><th>门店名称 / MID</th><th>地址</th><th>品牌</th><th>邮编</th></tr></thead><tbody>${items.map(item=>{
      const store=stores.find(entry=>entry.id===item.id);
      const identity=`${esc(item.title)}<br><small>${esc(item.id)}</small>`;
      return `<tr><td>${showIcon?`<span class="pc-assignment-store-name">${cardActionLabel('stores',identity)}</span>`:identity}</td><td>${esc(store?.address||'—')}</td><td>${esc(brandNames.find(brand=>brand.id===store?.brand)?.name||'—')}</td><td>${esc(store?.postalCode||'—')}</td></tr>`;
    }).join('')}</tbody></table></div>`;
  }
  function roleWorkspace(r:Role):string {
    const id=encodeURIComponent(r.id), section=path.split('/').at(-1);
    const heading=renderStandalonePageHeader({className:'pc-heading',titleHtml:esc(creationPath?'新建角色':copySource?'复制角色':r.name),backHtml:btn('关闭','back'),
      actionsHtml:roleView?'':`<span class="pc-muted" data-role-workspace-status role="status">${hasPendingChanges()?'有未保存修改':''}</span>${btn('保存','save','primary')}`});
    const info=`<section id="pc-role-info" class="pc-role-config-surface"><h2>基本信息</h2><div class="pc-role-fields"><label><span>角色名称 <b class="pc-role-required" aria-hidden="true">*</b></span><input data-role-name value="${esc(r.name)}" maxlength="30" ${roleView?'readonly':'required'}></label><label>描述 <textarea data-role-description maxlength="160" ${roleView?'readonly':''}>${esc(r.description)}</textarea></label></div></section>`;
    const configure=roleView?link('配置','/permissions/roles/edit/'+id):btn(permissionCount(r)?'配置':'添加','open-role-permission-picker');
    const count=permissionCount(r);
    const permission=`<section id="pc-role-permissions" class="pc-role-config-surface"><div class="pc-role-section-heading"><div><h2>角色权限</h2>${count?`<p class="pc-role-summary-count">共 <mark>${count}</mark> 项</p>`:''}</div><div class="pc-actions">${count?btn('查看菜单效果','preview'):''}${configure}</div></div>${count?renderRoleSummary(catalog,r,treeNodes,roleSummaryCategory):'<div class="pc-picker-empty">未配置</div>'}</section>`;
    const scope=`<section id="pc-role-stores" class="pc-role-config-surface"><div class="pc-role-section-heading"><div><h2>授权门店</h2>${r.defaultStoreIds?.length?`<p class="pc-muted">共 ${r.defaultStoreIds.length} 家</p>`:''}</div>${roleView?'':`<button type="button" data-role-default-stores="${esc(r.id)}">${r.defaultStoreIds?.length?'配置':'添加'}</button>`}</div>${roleStoreTable(r.defaultStoreIds??[])}</section>`;
    return `<section class="pc-full pc-role-config" data-scroll="role-config">${heading}<div class="pc-role-config-scroll" data-role-config-start="${section==='stores'?'stores':section==='permissions'?'permissions':''}">${info+permission+scope}</div>${pickerRole?`<dialog class="pc-dialog pc-role-permission-workspace" aria-label="配置角色权限"><section class="pc"><header class="pc-heading"><div class="pc-actions"><button type="button" data-do="close-role-permission-picker" aria-label="关闭">×</button><div><h2>配置角色权限</h2><small class="pc-muted">可见 ${roleSelectionTargets(treeNodes).filter(node=>node.kind==='page'&&treeEffective(catalog,pickerRole!,node)!=='hidden').length} 个页面</small></div></div>${btn('确定','confirm-role-permission-picker','primary')}</header><div class="pc-picker-body">${renderRoleTree(catalog,pickerRole,r,roleTree,true)}</div></section></dialog>`:''}</section>`;
  }
  function staffDetail():string {
    const e=employee();if(!e)return '<div class="pc-empty">员工不存在</div>';
    if(staffEditable)return renderStaffRoles(e,draft.roles,stores,permissionCount);
    if(staffView==='security')return staffSecurityContent(e);
    const assigned=e.bindings.map(binding=>{
      const name=draft.roles.find(r=>r.id===binding.roleId)?.name??'失效角色';
      return `<li><strong>${esc(name)}</strong>${renderScope(roleBindingScope(binding,draft.roles.find(r=>r.id===binding.roleId)),stores,false,binding.id)}</li>`;
    }).join('');
    return `<div class="pc-staff-overview">
      <section class="pc-card"><header><h2>已分配角色</h2>${link('管理授权',staffPath(e.id)+'/authorization')}</header>${assigned?`<ul class="pc-staff-summary">${assigned}</ul>`:'<p class="pc-muted">尚未分配角色</p>'}</section>
    </div>`;
  }
  function objectRecords(object:{id:string;name:string}|undefined):string {
    const header=renderStandalonePageHeader({
      className:'pc-heading',
      titleHtml:'变更记录',
      subtitleHtml:object?esc(auditDisplayText(object.name)):undefined,
      backHtml:'<button type="button" data-do="back" aria-label="返回">←</button>',
    });
    const body=object?`${auditFilters()}${logs(object.id)}`:'<div class="pc-empty">记录不存在</div>';
    return `<section class="pc-full pc-object-records">${header}<div class="pc-content">${body}</div></section>`;
  }
  function render():void {

    const scroll=new Map([...root!.querySelectorAll<HTMLElement>('[data-scroll]')].map(el=>[el.dataset.scroll!,el.scrollTop]));
    const expanded=new Map([...root!.querySelectorAll<HTMLDetailsElement>('[data-menu-node]')].map(el=>[el.dataset.menuNode!,el.open]));
    if(roleRecordsRoute||staffView==='records'){
      root!.innerHTML=objectRecords(roleRecordsRoute?recordsRole:employee());
    }else if(roleId&&role()){
      root!.innerHTML=roleWorkspace(role()!);
    }else if(staffEditable&&employee()){
      const current=employee()!;
      root!.innerHTML=`<header class="pc-heading"><h1>员工与账号</h1></header>${staffCards()}<dialog class="pc-dialog pc-staff-authorization-workspace" aria-label="管理授权"><section class="pc"><header class="pc-heading"><div class="pc-actions"><button type="button" data-do="back" aria-label="关闭">×</button><h2>管理授权 · ${esc(current.name)}</h2></div><button type="button" class="primary" data-do="save" ${dirty?'':'disabled'}>保存更改</button></header><div class="pc-staff-authorization-body">${staffDetail()}</div></section></dialog>`;
      const workspace=root!.querySelector<HTMLDialogElement>('.pc-staff-authorization-workspace')!;
      workspace.addEventListener('cancel',event=>{event.preventDefault(); workspace.querySelector<HTMLButtonElement>('[data-do="back"]')?.click();});
      workspace.showModal();
    }else if(isDetail){
      const staffEmployee=!roleId?employee():undefined;
      const staffTitle={overview:'门店与权限',authorization:'管理授权',security:'登录与安全',records:'变更记录'}[staffView];
      const staffSubtitle=staffEmployee&&!staffEditable?`<span>${esc(staffEmployee.name)}</span> <span class="pc-tag">${accountStatus(staffEmployee)}</span>`:'';
      root!.innerHTML=`<section class="pc-full${staffEditable?' pc-staff-authorization':''}">${renderStandalonePageHeader({className:'pc-heading',titleHtml:esc(role()?.name??(staffEmployee?staffTitle:'记录不存在')),backHtml:btn('← 返回','back'),subtitleHtml:staffEmployee?staffSubtitle:`<span class="pc-tag">${roleView?'查看权限':roleId?'编辑权限':staffEditable?'管理授权':'员工详情'}</span>`,actionsHtml:(roleId&&role()?(roleView?link('编辑权限',`/permissions/roles/edit/${encodeURIComponent(roleId)}`):btn('查看菜单效果','preview')):'')+(staffEditable?`<span class="pc-muted" role="status">${dirty?'有未保存修改':''}</span>${btn('取消','cancel')}<button type="button" class="primary" data-do="save" ${dirty?'':'disabled'}>保存更改</button>`:roleId&&!roleView?btn('取消','cancel')+btn('保存更改','save','primary'):'')})}<div class="pc-content">${roleId?(role()?`${roleView?'<div class="pc-toolbar"><h3>当前角色生效权限</h3></div>':''}${editor()}`:'<div class="pc-empty">角色不存在</div>'):staffDetail()}</div>${roleView?`<footer class="pc-footer"><span class="pc-muted">仅展示当前角色实际生效的菜单与已授权功能</span></footer>`:roleId?`<footer class="pc-footer"><span role="status">${hasPendingChanges()?'有未保存修改':roleSaveNotice||'所有修改已保存'}</span></footer>`:''}</section>`;
    }else{
      let body='';
      if(path.includes('/roles'))body=roleCards();
      else if(path.includes('/staff'))body=staffCards();
      else if(path.includes('/change-log'))body=`${auditFilters()}${logs()}`;
      else body='<div class="pc-empty">未找到页面</div>';
      root!.innerHTML=`<header class="pc-heading"><h1>${title}</h1></header>${body}`;
    }
    const permissionWorkspace=root!.querySelector<HTMLDialogElement>('.pc-role-permission-workspace');
    if(permissionWorkspace){
      permissionWorkspace.addEventListener('keydown',event=>{if(event.key==='Escape')event.stopPropagation();});
      permissionWorkspace.addEventListener('cancel',event=>{event.preventDefault();closeRolePicker(false);});
      refreshRoleVisibilityChecks(permissionWorkspace);
      permissionWorkspace.showModal();
    }
    const sectionStart=root!.querySelector<HTMLElement>('[data-role-config-start]')?.dataset.roleConfigStart;
    if(roleId&&!roleView&&role()){
      const shown=visibleRoleTree(catalog,treeRole(),pickerRole?role()!:originalRole(),roleTree).nodes;
      for(const input of root!.querySelectorAll<HTMLInputElement>('[data-role-tree-select-all],[data-role-tree-select],[data-role-tree-category-select]')){
        const id=input.dataset.roleTreeCategorySelect??input.dataset.roleTreeSelect;
        const n=id?treeNode(id):undefined;
        input.indeterminate=roleSelectionState(n?[n]:shown,roleTree.selected).indeterminate;
      }
    }
    for(const el of root!.querySelectorAll<HTMLElement>('[data-scroll]'))el.scrollTop=scroll.get(el.dataset.scroll!)??0;
    if(sectionStart&&!scroll.has('role-config')){
      const section=root!.querySelector<HTMLElement>('#pc-role-'+sectionStart);
      const viewport=root!.querySelector<HTMLElement>('.pc-role-config');
      if(section&&viewport){
        const heading=viewport.querySelector<HTMLElement>(':scope > .pc-heading');
        viewport.scrollTop=section.getBoundingClientRect().top-viewport.getBoundingClientRect().top-(heading?.offsetHeight??0);
      }
    }
    for(const el of root!.querySelectorAll<HTMLDetailsElement>('[data-menu-node]'))if(expanded.has(el.dataset.menuNode!))el.open=expanded.get(el.dataset.menuNode!)!;
  }
  function error(message:string):void{modal('操作未完成',`<p class="pc-error">${esc(message)}</p>`,()=>true,'知道了');}
  function modal(title:string,body:string,submit:(dialog:HTMLDialogElement)=>boolean,primary='确认'):HTMLDialogElement {
    const trigger=document.activeElement as HTMLElement|null;
    const dialog=document.createElement('dialog');dialog.className='pc-dialog merchant-prototype-dialog';
    dialog.innerHTML=`<form class="pc"><header class="pc-heading"><h2>${esc(title)}</h2><button type="button" data-close aria-label="关闭">×</button></header><div class="pc-form">${body}</div><div class="pc-error" role="alert" data-error></div><footer><button type="button" data-close>取消</button><button type="submit" class="primary">${primary}</button></footer></form>`;
    root!.append(dialog);dialog.showModal();
    // Keep native Escape-to-close, without triggering the shell's navigation redraw.
    dialog.addEventListener('keydown',ev=>{if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();dialog.close();}});
    dialog.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>dialog.close()));
    dialog.addEventListener('click',ev=>{ev.stopPropagation();if((ev.target as Element).closest('a[href]'))dialog.close();});
    dialog.addEventListener('close',()=>{dialog.remove();trigger?.focus();});
    dialog.querySelector('form')!.addEventListener('submit',ev=>{ev.preventDefault();try{if(submit(dialog))dialog.close();}catch(e){dialog.querySelector('[data-error]')!.textContent=(e as Error).message;}});
    return dialog;
  }
  const field=(d:HTMLDialogElement,id:string)=>(d.querySelector(`[name="${id}"]`) as HTMLInputElement|HTMLSelectElement).value;
  function commit(next:CenterState,id:string,action:string):void {
    state=saveCenterState(next,state.version,id,action,actor());
    draft=structuredClone(state);dirty=false;leaveGuard=undefined;
    if(roleId&&roleId===id)roleSaveNotice=action==='批量更新角色权限'?'批量权限已保存':'权限已保存';
    render();
  }
  function openRolePicker():void {
    if(!role()||roleView)return;
    pickerRole=structuredClone(role()!);
    roleTree.undoSelectAll=undefined;
    roleTree.selected.clear();
    roleTree.checkedFilter=undefined;
    render();
  }
  function closeRolePicker(apply:boolean):void {
    if(apply&&pickerRole&&role()&&JSON.stringify(pickerRole)!==JSON.stringify(role())){
      const current=role()!;
      Object.assign(current,pickerRole);
      permissionCounts.delete(current);
      mark();
    }
    pickerRole=undefined;
    render();
    root!.querySelector<HTMLButtonElement>('[data-do="open-role-permission-picker"]')?.focus({preventScroll:true});
  }
  function editRoleDefaultStores(id:string):void {
    if(roleId!==id||roleView)return;
    const current=role();
    if(!current)return;
    const initial=current.defaultStoreIds??[];
    const dialog=modal('配置授权门店',`<select name="mode" hidden aria-hidden="true"><option value="stores">指定门店</option></select><div data-scope-options></div>`,()=>{
      const {ids}=readScope();
      if(current.defaultStoreIds!==undefined&&ids.length===initial.length&&ids.every(id=>initial.includes(id)))return true;
      current.defaultStoreIds=ids;
      mark();
      render();
      return true;
    },'确定');
    dialog.classList.add('pc-role-store-workspace-dialog');
    styleWorkspaceModal(dialog,true);
    const readScope=bindScopePicker(dialog,{mode:'stores',ids:initial},stores,brandNames,{allowEmptyStores:true,prototype:true});
  }
  function invite(existing?:Employee):void {
    const dialog=modal(existing?'开通账号':'新增员工账号',accountOpeningFields()+`<label>员工姓名 <span class="pc-required" aria-hidden="true">*</span><input name="name" placeholder="输入" required maxlength="30" autocomplete="name" value="${esc(existing?.name??'')}" ${existing?'readonly':''}></label><label>登录邮箱 <span class="pc-required" aria-hidden="true">*</span><input name="email" required type="email" maxlength="254" autocomplete="email" placeholder="name@menusifu.cn" value="${esc(existing?.email??'')}"></label>`+accountPasswordFields(),d=>{
      const name=field(d,'name').trim(),email=field(d,'email').trim().toLowerCase();validateInvite(existing?{...state,employees:state.employees.filter(item=>item.id!==existing.id)}:state,name,email);
      state=openCenterAccount(state,existing?.id??crypto.randomUUID(),{name,email,password:field(d,'password'),confirmPassword:field(d,'confirmPassword'),method:d.querySelector<HTMLInputElement>('[name=openingMethod]:checked')?.value==='invite'?'invite':'password'},actor());
      draft=structuredClone(state);render();return true;
    },'创建邀请');
    dialog.classList.add('pc-prototype-account');
    bindAccountOpening(dialog);
    styleWorkspaceModal(dialog,true);
  }
  function assign():void {
    const current=employee();
    if(!current)return;
    const assigned=new Set(current.bindings.map(binding=>binding.roleId));
    const selected=new Set<string>();
    let active:Role|undefined=draft.roles.find(role=>assigned.has(role.id))??draft.roles[0];
    const items=draft.roles.map(role=>`<li data-assignment-role data-role-name="${esc(role.name.toLowerCase())}"><input type="checkbox" name="role" value="${esc(role.id)}" aria-label="${esc(assigned.has(role.id)?role.name+'，已分配':'选择 '+role.name)}" ${assigned.has(role.id)?'checked disabled':''}><button type="button" data-preview-assignment-role="${esc(role.id)}">${esc(role.name)}</button></li>`).join('');
    const dialog=modal('分配员工角色',`<div class="pc-prototype-assignment"><div class="pc-prototype-assignment-left"><label class="pc-prototype-store-search"><input type="search" data-assignment-search aria-label="搜索角色" placeholder="搜索角色名称"></label><ul aria-label="角色列表">${items}</ul><p class="pc-empty" data-assignment-empty hidden>暂无匹配角色</p></div><div class="pc-prototype-assignment-right" data-assignment-preview></div></div>`,()=>{
      if(!selected.size)throw Error('请至少选择一个角色');
      current.bindings.push(...[...selected].map(roleId=>({id:crypto.randomUUID(),roleId,scope:{mode:'stores' as const,ids:[]}})));
      mark();
      render();
      return true;
    },'确认分配');
    dialog.classList.add('pc-role-assignment-dialog','pc-prototype-assignment-dialog');
    dialog.setAttribute('aria-label','分配员工角色');
    styleWorkspaceModal(dialog,true);
    const header=dialog.querySelector('.pc-prototype-modal-heading h2')!;
    const count=document.createElement('small');
    count.className='pc-muted pc-prototype-count';
    header.append(count);
    const submit=dialog.querySelector<HTMLButtonElement>('[type="submit"]')!;
    const preview=dialog.querySelector<HTMLElement>('[data-assignment-preview]')!;
    const refresh=()=>{
      submit.disabled=!selected.size;
      count.innerHTML=`已选 <mark>${assigned.size+selected.size}</mark> 个角色`;
      for(const btn of dialog.querySelectorAll<HTMLButtonElement>('[data-preview-assignment-role]'))
        btn.setAttribute('aria-pressed',String(btn.dataset.previewAssignmentRole===active?.id));
      if(!active){preview.innerHTML='<p class="pc-empty">请选择角色</p>';return;}
      if(preview.dataset.activeRole===active.id)return;
      preview.dataset.activeRole=active.id;
      preview.scrollTop=0;
      const permission=permissionCount(active);
      const storeIds=active.defaultStoreIds??[];
      const storeCount=scopeStoreItems({mode:'stores',ids:storeIds},stores).length;
      preview.innerHTML=`<h3>${esc(active.name)}</h3><section><h4>角色权限</h4><p class="pc-assignment-count">共 <mark>${permission}</mark> 项</p>${renderRoleGrantedTree(catalog,active,treeNodes)}</section><section><h4>授权门店</h4><p class="pc-assignment-count">共 <mark>${storeCount}</mark> 家</p>${roleStoreTable(storeIds,true)}</section>`;
    };
    dialog.addEventListener('click',event=>{
      const trigger=(event.target as Element).closest<HTMLButtonElement>('[data-preview-assignment-role]');
      if(!trigger)return;
      active=draft.roles.find(role=>role.id===trigger.dataset.previewAssignmentRole);
      refresh();
    });
    dialog.addEventListener('change',event=>{
      const input=event.target as HTMLInputElement;
      if(input.name!=='role'||input.disabled)return;
      if(input.checked)selected.add(input.value);else selected.delete(input.value);
      active=draft.roles.find(role=>role.id===input.value);
      refresh();
    });
    dialog.querySelector<HTMLInputElement>('[data-assignment-search]')!.addEventListener('input',event=>{
      const query=(event.target as HTMLInputElement).value.trim().toLowerCase();
      const rows=[...dialog.querySelectorAll<HTMLElement>('[data-assignment-role]')];
      rows.forEach(row=>{row.hidden=!row.dataset.roleName?.includes(query);});
      dialog.querySelector<HTMLElement>('[data-assignment-empty]')!.hidden=rows.some(row=>!row.hidden);
    });
    refresh();
    dialog.querySelector<HTMLInputElement>('[data-assignment-search]')?.focus();
  }
  function extraStoreRoleOptions(current:Employee,selected:string[]):string {
    const assigned=new Set(current.bindings.map(binding=>binding.roleId));
    const roles=draft.roles.filter(role=>assigned.has(role.id));
    return `<fieldset class="pc-extra-store-role-options"><legend>授权角色</legend>${roles.map(role=>`<label><input type="checkbox" name="extraStoreRole" value="${esc(role.id)}" ${(selected.length?selected.includes(role.id):roles.length===1)?'checked':''}>${esc(role.name)}</label>`).join('')||'<p class="pc-muted">请先为员工分配角色</p>'}</fieldset>`;
  }
  function selectedExtraStoreRoles(dialog:HTMLDialogElement):string[] {
    const ids=[...dialog.querySelectorAll<HTMLInputElement>('[name="extraStoreRole"]:checked')].map(input=>input.value);
    if(!ids.length)throw Error('请至少选择一个授权角色');
    return ids;
  }
  function addStoreSupplement():void {
    const current=employee();
    if(!staffEditable||!current)return;
    if(!current.bindings.length){error('请先为员工分配角色');return;}
    const existing=accountExtraStoreIds(current),candidates=stores.filter(store=>!existing.includes(store.id));
    const dialog=modal('添加门店',extraStoreRoleOptions(current,[])+'<select name="mode" hidden aria-hidden="true"><option value="stores">指定门店</option></select><div data-scope-options></div>',d=>{
      const {ids}=readScope();
      const roles=selectedExtraStoreRoles(d);
      current.extraStoreIds=[...existing,...ids];
      current.extraStoreRoleIds={...current.extraStoreRoleIds,...Object.fromEntries(ids.map(id=>[id,roles]))};
      delete current.supplementalStoreGrants;
      mark();
      render();
      return true;
    },'确认添加');
    dialog.classList.add('pc-role-store-workspace-dialog','pc-extra-store-dialog');
    styleWorkspaceModal(dialog,true);
    const readScope=bindScopePicker(dialog,{mode:'stores',ids:[]},candidates,brandNames,{prototype:true});
  }
  function editExtraStoreRoles(id:string):void {
    const current=employee(),store=stores.find(item=>item.id===id);
    if(!staffEditable||!current||!store||!accountExtraStoreIds(current).includes(id))return;
    if(!current.bindings.length){error('请先为员工分配角色');return;}
    const dialog=modal('配置门店授权角色',`<p>${esc(store.title)}</p>${extraStoreRoleOptions(current,current.extraStoreRoleIds?.[id]??[])}`,d=>{
      const roles=selectedExtraStoreRoles(d);
      if(JSON.stringify(roles)===JSON.stringify(current.extraStoreRoleIds?.[id]))return true;
      current.extraStoreIds=accountExtraStoreIds(current);
      current.extraStoreRoleIds={...current.extraStoreRoleIds,[id]:roles};
      mark();
      render();
      return true;
    },'确定');
    styleWorkspaceModal(dialog,true);
  }
  function showBindingStores(id:string):void {
    const binding=employee()?.bindings.find(b=>b.id===id);
    if(!binding){error('该角色授权不存在，请重新打开员工详情');return;}
    const role=draft.roles.find(r=>r.id===binding.roleId);
    const scope=roleBindingScope(binding,role);
    const ids=scopeStoreItems(scope,stores).map(item=>item.id);
    const title=`${role?.name??'已失效角色'} · 授权门店`;
    const dialog=modal(title,roleStoreTable(ids,true),()=>true);
    dialog.classList.add('pc-binding-stores-dialog');
    dialog.setAttribute('aria-label',title);
    styleWorkspaceModal(dialog);
  }
  function staffStoreLists(staff:typeof state.employees[number]) {
    const extraIds=new Set(accountExtraStoreIds(staff));
    const roleOwned=stores.flatMap(store=>{
      const sources=applicableRoles(staff,state.roles,store).map(role=>role.name);
      return sources.length?[{...store,sources}]:[];
    });
    const extra=stores.filter(store=>extraIds.has(store.id));
    return {role:roleOwned,extra};
  }
  function showStoreList(title:string,summary:string,items:{id:string;title:string;sources?:string[]}[],empty:string):void {
    const rows=items.map(item=>{
      const store=stores.find(row=>row.id===item.id);
      const searchText=[item.title,item.id,store?.address,store?.postalCode,...(item.sources??[])].join(' ');
      return `<article data-store-list-row data-search="${esc(searchText)}"><div class="pc-prototype-store-name"><strong>${esc(item.title)}</strong> <small>${esc(item.id)}</small><div class="pc-muted">${esc(store?.address?.trim()||'—')}${store?.postalCode?' · '+esc(store.postalCode):''}</div></div>${item.sources?.length?`<ul class="pc-staff-card-roles" aria-label="授权来源">${item.sources.map(source=>`<li>${esc(source)}</li>`).join('')}</ul>` : ''}</article>`;
    }).join('');
    const detail=rows?`<input type="search" data-store-list-search aria-label="搜索门店" placeholder="搜索名称、编号、地址或邮编"><div class="pc-prototype-store-results">${rows}<p class="pc-empty" data-store-list-empty hidden>没有匹配门店</p></div>`:empty;
    const dialog=modal(title,summary+detail,()=>true);
    dialog.classList.add('pc-staff-store-detail');
    styleWorkspaceModal(dialog);
    dialog.setAttribute('aria-label',title);
    const search=dialog.querySelector<HTMLInputElement>('[data-store-list-search]');
    search?.addEventListener('input',()=>{
      const query=search.value.trim().toLowerCase();
      const cards=[...dialog.querySelectorAll<HTMLElement>('[data-store-list-row]')];
      cards.forEach(card=>{card.hidden=!(card.dataset.search??'').toLowerCase().includes(query);});
      dialog.querySelector<HTMLElement>('[data-store-list-empty]')!.hidden=cards.some(card=>!card.hidden);
    });
  }
  function showConfiguredRoleStores(role:Role):void {
    const configured=role.defaultStoreIds??[];
    const rows=configured.map(id=>stores.find(store=>store.id===id)??{id,title:'已失效门店',brand:'',region:''});
    const dialog=modal('授权门店详情',`<p>角色：<strong>${esc(role.name)}</strong></p><select name="mode" hidden aria-hidden="true"><option value="stores">指定门店</option></select><div data-scope-options></div>`,()=>{
      confirmRemoval(readScope().ids);
      return false;
    },'批量移除');
    dialog.querySelector('footer [data-close]')!.textContent='关闭';
    const readScope=bindScopePicker(dialog,{mode:'stores',ids:[]},rows,brandNames);
    const batch=dialog.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    batch.disabled=true;
    const sync=()=>{batch.disabled=!dialog.querySelector('[data-store-row] input:checked');};
    dialog.addEventListener('change',sync);
    const table=dialog.querySelector('table')!;
    const heading=table.querySelector('thead tr')!.appendChild(document.createElement('th'));
    heading.scope='col';
    heading.textContent='操作';
    table.querySelector<HTMLTableCellElement>('[data-store-empty] td')!.colSpan=6;
    for(const row of table.querySelectorAll<HTMLTableRowElement>('[data-store-row]')){
      const id=row.querySelector<HTMLInputElement>('input')!.value;
      const button=row.insertCell().appendChild(document.createElement('button'));
      button.type='button';
      button.className='danger';
      button.textContent='移除';
      button.addEventListener('click',()=>confirmRemoval([id]));
    }
    function confirmRemoval(ids:string[]):void {
      const removing=new Set(ids);
      modal('移除角色授权门店',`<p>确认移除该角色的 ${removing.size} 家授权门店？保存后同步更新员工的角色门店授权。</p>`,()=>{
        const next=structuredClone(state);
        const current=next.roles.find(item=>item.id===role.id)!;
        current.defaultStoreIds=(current.defaultStoreIds??[]).filter(id=>!removing.has(id));
        commit(next,role.id,'更新角色授权门店');
        dialog.close();
        showConfiguredRoleStores(current);
        return true;
      },'移除');
    }
  }
  function removeExtraStores(ids:string[]):void {
    const current=employee();
    if(!staffEditable||!current||!ids.length)return;
    const removing=new Set(ids);
    modal('移除额外授权门店',`<p>确认移除该账号的 ${removing.size} 家额外授权门店？</p>`,()=>{
      current.extraStoreIds=accountExtraStoreIds(current).filter(id=>!removing.has(id));
      for(const id of removing)delete current.extraStoreRoleIds?.[id];
      delete current.supplementalStoreGrants;
      mark();
      render();
      return true;
    },'移除');
  }
  function showRolePermissions(id:string):void {
    const role=draft.roles.find(item=>item.id===id);
    if(!role){error('角色不存在');return;}
    const title=`${role.name} · 角色权限`;
    const summary=(category='')=>renderRoleSummary(catalog,role,treeNodes,category);
    const initial=summary();
    const dialog=modal(title,`<div data-staff-role-preview>${initial||renderStaffAuthorizationEmpty('暂无已授权权限')}</div>`,()=>true);
    dialog.classList.add('pc-staff-role-preview');
    dialog.setAttribute('aria-label',title);
    styleWorkspaceModal(dialog);
    const area=dialog.querySelector<HTMLElement>('[data-staff-role-preview]')!;
    const updateExpandButtons=()=>{
      const branches=[...area.querySelectorAll('details')];
      area.querySelector<HTMLButtonElement>('[data-role-summary-expand="open"]')?.toggleAttribute('disabled',branches.every(branch=>branch.open));
      area.querySelector<HTMLButtonElement>('[data-role-summary-expand="close"]')?.toggleAttribute('disabled',branches.every(branch=>!branch.open));
    };
    area.addEventListener('click',event=>{
      const button=(event.target as Element).closest<HTMLButtonElement>('[data-role-summary-category],[data-role-summary-expand]');
      if(!button)return;
      if(button.dataset.roleSummaryCategory){
        const scroll=area.querySelector('nav')?.scrollTop??0;
        area.innerHTML=summary(button.dataset.roleSummaryCategory);
        area.querySelector('nav')?.scrollTo(0,scroll);
        area.querySelector<HTMLElement>('[data-role-summary-category][aria-current]')?.focus({preventScroll:true});
      }else{
        area.querySelectorAll('details').forEach(branch=>{branch.open=button.dataset.roleSummaryExpand==='open';});
      }
      updateExpandButtons();
    });
    area.addEventListener('toggle',updateExpandButtons,true);
    updateExpandButtons();
  }
  function showStaffEffective():void {
    const e=employee();if(!e)return;
    const accessible=accessibleEmployeeStores(e,draft.roles,stores);
    if(!accessible.some(store=>store.id===storeId))storeId=accessible[0]?.id??'';
    let selected=page,category='',search='';
    const content=()=>{
      selected=effectiveMenuView(catalog,value,selected).page;
      const current=accessible.find(s=>s.id===storeId),roles=applicableRoles(e,draft.roles,current);
      const options=accessible.map(s=>`<option value="${esc(s.id)}" ${s.id===storeId?'selected':''}>${esc(s.title)}</option>`).join('');
      const roleTags=roles.map(role=>`<span class="pc-effective-role-tag">${staffRoleIcon}${esc(role.name)}</span>`).join('');
      const editor=selected?renderPermissionEditor({catalog,page:selected,group:category,search,preview:false,readonly:true,staff:false,effectiveOnly:true,value,own:()=> 'inherit'}):renderStaffAuthorizationEmpty(current?'当前门店暂无可访问菜单':'暂无可选门店');
      return `<div class="pc-effective-store-toolbar"><select aria-label="查看门店" data-effective-store ${accessible.length?'':'disabled'}>${options||'<option>暂无可选门店</option>'}</select><div class="pc-effective-role-tags"><span>当前生效角色</span>${roleTags||'<span>暂无适用角色</span>'}</div></div>${editor}`;
    };
    const dialog=modal(`${e.name} · 员工生效权限`,`<div data-effective-content>${content()}</div>`,()=>true,'关闭');
    dialog.classList.add('pc-prototype-effective');
    dialog.setAttribute('aria-label','员工生效权限');
    styleWorkspaceModal(dialog);
    bindDialogBackdropClose(dialog);
    const area=dialog.querySelector<HTMLElement>('[data-effective-content]')!;
    const redraw=()=>{const scroll=new Map([...area.querySelectorAll<HTMLElement>('[data-scroll]')].map(el=>[el.dataset.scroll!,el.scrollTop]));area.innerHTML=content();for(const el of area.querySelectorAll<HTMLElement>('[data-scroll]'))el.scrollTop=scroll.get(el.dataset.scroll!)??0;};
    area.addEventListener('change',ev=>{const input=ev.target as HTMLSelectElement;if(!input.hasAttribute('data-effective-store'))return;storeId=input.value;category='';search='';redraw();area.querySelector<HTMLSelectElement>('[data-effective-store]')?.focus();});
    area.addEventListener('click',ev=>{const b=(ev.target as Element).closest<HTMLElement>('[data-page],[data-group]');if(!b||b.hasAttribute('disabled'))return;ev.preventDefault();if(b.dataset.page){selected=b.dataset.page;category='';}if(b.dataset.group)category=b.dataset.group;redraw();const selector=b.dataset.group?'[data-group]':'[data-page]';[...area.querySelectorAll<HTMLButtonElement>(selector)].find(x=>b.dataset.group?x.dataset.group===category:x.dataset.page===selected)?.focus({preventScroll:true});});
    area.addEventListener('input',ev=>{const input=ev.target as HTMLInputElement;if(!input.hasAttribute('data-menu-search'))return;ev.stopPropagation();search=input.value;const pos=input.selectionStart;redraw();const next=area.querySelector<HTMLInputElement>('[data-menu-search]');next?.focus();next?.setSelectionRange(pos,pos);});
  }
  function preview():void {
    let previewPage=page,previewGroup=group,previewSearch='';
    const first=[...catalog.resources.values()].find(r=>r.type==='page'&&value(r.key)!=='hidden');if(value(previewPage)==='hidden')previewPage=first?.key??'';
    const previewEditor=()=>editor(true,previewPage,previewGroup,previewSearch);
    const dialog=modal('菜单效果预览',`<p class="pc-preview-note">当前草稿${employeeId?' · '+esc(stores.find(s=>s.id===storeId)?.title):''}</p><div data-preview>${previewEditor()}</div>`,()=>true,'关闭');
    dialog.classList.add('pc-role-menu-preview');
    dialog.setAttribute('aria-label','菜单效果预览');
    styleWorkspaceModal(dialog);
    const area=dialog.querySelector<HTMLElement>('[data-preview]')!;
    area.addEventListener('click',ev=>{const target=(ev.target as Element).closest<HTMLElement>('[data-page],[data-group],[data-demo]');if(!target)return;if(target.hasAttribute('data-demo'))return;ev.preventDefault();if(target.dataset.page){previewPage=target.dataset.page;previewGroup='';}if(target.dataset.group)previewGroup=target.dataset.group;const scroll=new Map([...area.querySelectorAll<HTMLElement>('[data-scroll]')].map(el=>[el.dataset.scroll!,el.scrollTop]));const expanded=new Map([...area.querySelectorAll<HTMLDetailsElement>('[data-menu-node]')].map(el=>[el.dataset.menuNode!,el.open]));area.innerHTML=previewEditor();for(const el of area.querySelectorAll<HTMLElement>('[data-scroll]'))el.scrollTop=el.dataset.scroll==='settings'?0:scroll.get(el.dataset.scroll!)??0;for(const el of area.querySelectorAll<HTMLDetailsElement>('[data-menu-node]'))if(expanded.has(el.dataset.menuNode!))el.open=expanded.get(el.dataset.menuNode!)!;
      // Replaced buttons lose focus to body: keep Escape inside the preview dialog.
      [...area.querySelectorAll<HTMLButtonElement>('[data-page],[data-group]')].find(b=>target.dataset.group?b.dataset.group===previewGroup:b.dataset.page===previewPage)?.focus({preventScroll:true});
    });
    area.addEventListener('input',ev=>{
      const target=ev.target as HTMLInputElement;
      if(!target.hasAttribute('data-menu-search'))return;
      ev.stopPropagation();
      previewSearch=target.value;
      const position=target.selectionStart;
      area.innerHTML=previewEditor();
      const input=area.querySelector<HTMLInputElement>('[data-menu-search]');
      input?.focus({preventScroll:true});
      input?.setSelectionRange(position,position);
    });
  }
  function staffAccountActions(e:Employee,login:ReturnType<typeof listStaffLoginAccounts>[number]|undefined,security=false):string {
    const action=(icon:keyof typeof cardActionPaths,label:string,id:string,style='')=>btn(security?label:cardActionLabel(icon,label),id,style);
    const actions=[
      e.status==='unopened'?action('open','开通账号','open-account'):'',
      security&&(e.status==='pending'||e.status==='revoked')?btn('重发邀请','resend'):'',
      e.status==='pending'?action('disable','撤销邀请','revoke','danger')+(security?btn('接受邀请','accept-invite'):''):'',
      e.status==='enabled'?action('disable','停用账号','toggle-account'):'',
      e.status==='disabled'?action('enable','启用账号','toggle-account'):'',
      e.status==='disabled'&&login&&!login.enabled?action('remove','删除账号','delete-account','danger'):'',
    ].join('');
    return actions?`<div class="${security?'pc-actions':'pc-staff-card-account-actions'}" data-staff-account="${esc(e.id)}">${security?'':'<div class="pc-card-action-divider" aria-hidden="true"></div>'}${actions}</div>`:'';
  }
  function staffSecurityContent(e:Employee):string {
    const login=listStaffLoginAccounts().find(account=>account.employeeId===e.id);
    return `<section class="pc-card pc-staff-security-panel"><h2>登录账号</h2>${accountNotice?`<p role="status">${esc(accountNotice)}</p>`:''}<dl><dt>登录邮箱</dt><dd>${esc(e.email)||'—'}</dd><dt>账号状态</dt><dd>${accountStatus(e,login)}</dd></dl>${staffAccountActions(e,login,true)}</section>`;
  }
  function handleStaffSecurity(action:string,e:Employee):void {
    const id=e.id;
    try{switch(action){
      case 'open-account':
        if(e.status==='unopened')invite(e);
        break;
      case 'accept-invite':case 'resend':case 'revoke':{
        if(dirty)throw Error('请先保存或取消当前员工的授权草稿');
        const accepting=action==='accept-invite';
        modal(accepting?'演示接受邀请':action==='resend'?'重发演示邀请':'撤销邀请',accepting?`<label>登录密码<input name="password" type="password" required minlength="6" autocomplete="new-password"></label><label>确认密码<input name="confirmPassword" type="password" required minlength="6" autocomplete="new-password"></label>`:'<p>仅更新本地演示邀请，不发送真实邮件。</p>',d=>{
          state=openCenterAccount(state,e.id,{name:e.name,email:e.email,password:accepting?field(d,'password'):'',confirmPassword:accepting?field(d,'confirmPassword'):'',method:'invite'},actor(),accepting?'accept':action==='resend'?'resend':'revoke');draft=structuredClone(state);render();return true;
        },accepting?'设置密码并启用':action==='revoke'?'确认撤销':'确认重发');break;
      }
      case 'delete-account':{
        if(dirty)throw Error('请先保存或取消当前员工的授权草稿');
        modal('删除账号',`<p>确定删除 <strong>${esc(e.name)}</strong> 的登录账号？</p><p>原登录凭据将被删除。员工资料、门店授权和变更记录会保留。</p>`,()=>{
          state=deleteCenterAccount(state,e.id,actor());
          draft=structuredClone(state);
          accountNotice=`${e.name}的登录账号已删除。`;
          render();
          return true;
        },'确认删除').querySelector('button[type="submit"]')?.classList.add('danger');
        break;
      }
      case 'toggle-account':{
        if(dirty)throw Error('请先保存或取消当前员工的授权草稿');
        const actionLabel=e.status==='enabled'?'停用':'启用';
        const disabling=e.status==='enabled';
        const message=disabling?`停用后，${esc(e.name)}将无法登录，已有授权保留。`:`启用后，${esc(e.name)}可重新登录。`;
        const dialog=modal(actionLabel+'账号',`<p>${message}</p>`,()=>{
          state=openCenterAccount(state,e.id,{name:e.name,email:e.email,password:'',confirmPassword:'',method:'password'},actor(),'toggle');draft=structuredClone(state);accountNotice=`${e.name}的登录账号已${actionLabel}。`;render();return true;
        },'确认'+actionLabel);
        dialog.classList.add('pc-account-toggle-dialog');
        dialog.querySelector('.pc-heading [data-close]')?.remove();
        dialog.querySelector<HTMLButtonElement>('footer [data-close]')?.focus();
        break;
      }
    }}catch(errorValue){error((errorValue as Error).message);}
  }
  root.addEventListener('click',ev=>{
    const clicked=ev.target as Element;
    const card=clicked.closest<HTMLElement>('[data-role-row]');
    if(card&&!clicked.closest('button,a,[popover]')){
      card.querySelector<HTMLAnchorElement>('.pc-role-card-title')?.click();
      return;
    }
    const menu=clicked.closest<HTMLElement>('[data-center-card-menu]:popover-open');
    if(menu){
      menu.hidePopover();
      root.querySelector<HTMLButtonElement>('[popovertarget="'+CSS.escape(menu.id)+'"]')?.focus({preventScroll:true});
    }
    const b=(ev.target as Element).closest<HTMLElement>('button');if(!b||b.hasAttribute('disabled'))return;
    try{
      if(pickerRole&&b.dataset.pickerOption){
        const key=b.dataset.pickerOption,value=b.dataset.value;
        if(key==='batch'&&(value==='read'||value==='edit'||value==='hidden')){openRoleBatch(value);return;}
        if(key==='status'&&(value==='hidden'||value==='read'||value==='edit'))roleTree.statusFilter=roleTree.statusFilter===value?undefined:value;
        if(key==='checked'&&(value==='selected'||value==='unselected'))roleTree.checkedFilter=roleTree.checkedFilter===value?undefined:value;
        render();root.querySelector<HTMLButtonElement>(`[popovertarget="pc-picker-${key}"]`)?.focus({preventScroll:true});return;
      }
      if(pickerRole&&b.dataset.rolePrototypeChoice){
        const id=b.dataset.rolePrototypeChoice,node=treeNode(id);
        if(node)applyTreeChoice(catalog,pickerRole,node,b.dataset.value as Access);
        render();
        root.querySelector<HTMLButtonElement>(`[popovertarget="permission-choice-${CSS.escape(encodeURIComponent(id))}"]`)?.focus({preventScroll:true});
        return;
      }
      if(b.dataset.auditTypeFilter){
        auditType=auditType===b.dataset.auditTypeFilter?'':b.dataset.auditTypeFilter;
        listIndex=0;render();
        root.querySelector<HTMLButtonElement>('[popovertarget="pc-audit-type-options"]')?.focus();
        return;
      }
      if(b.getAttribute('popovertarget')==='pc-audit-calendar'){
        const panel=root.querySelector('#pc-audit-calendar');
        if(panel&&!panel.matches(':popover-open')){
          rangeStart=auditFrom;rangeEnd=auditTo;
          calendarMonth=auditFrom?new Date(auditFrom+'T00:00:00'):new Date();
          panel.innerHTML=auditCalendar();
        }
      }
      const calendar=b.closest('#pc-audit-calendar');
      if(calendar){
        if(b.dataset.auditMove)calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+Number(b.dataset.auditMove),1);
        if(b.dataset.do==='audit-today')calendarMonth=new Date();
        if(b.dataset.auditDay){
          const day=b.dataset.auditDay;
          if(!rangeStart||rangeEnd){rangeStart=day;rangeEnd='';}
          else [rangeStart,rangeEnd]=[rangeStart,day].sort();
        }
        if(b.dataset.do==='apply-audit-range'){
          auditFrom=rangeStart;auditTo=rangeEnd;
          listIndex=0;render();
          root.querySelector<HTMLButtonElement>('[popovertarget="pc-audit-calendar"]')?.focus();
          return;
        }
        calendar.innerHTML=auditCalendar();
        const attribute=b.hasAttribute('data-audit-day')?'data-audit-day':b.hasAttribute('data-audit-move')?'data-audit-move':'data-do';
        calendar.querySelector<HTMLButtonElement>(`[${attribute}="${CSS.escape(b.getAttribute(attribute)??'')}"]`)?.focus({preventScroll:true});
        return;
      }
      if(b.dataset.roleSummaryCategory){
        roleSummaryCategory=b.dataset.roleSummaryCategory;
        render();
        root.querySelector<HTMLElement>('.pc-role-summary-detail')?.scrollTo(0,0);
        root.querySelector<HTMLElement>('[data-role-summary-category][aria-current]')?.focus({preventScroll:true});
        return;
      }
      if(b.dataset.roleSummaryExpand){
        b.closest('.pc-role-summary-detail')?.querySelectorAll('details').forEach(item=>{item.open=b.dataset.roleSummaryExpand==='open';});
        return;
      }
      if(b.dataset.staffStatusFilter){
        filter=filter===b.dataset.staffStatusFilter?'':b.dataset.staffStatusFilter;
        listIndex=0;
        render();
        root.querySelector<HTMLButtonElement>('[popovertarget="pc-staff-status-options"]')?.focus({preventScroll:true});
        return;
      }
      if(b.dataset.logId){logDetail(b.dataset.logId);return;}
      if(roleId&&!roleView&&role()){
        if(b.dataset.roleTreeCategory){roleTree.category=b.dataset.roleTreeCategory;roleTree.search='';render();root.querySelector<HTMLElement>('[data-role-tree-category="'+CSS.escape(b.dataset.roleTreeCategory)+'"]')?.focus({preventScroll:true});return;}
        if(b.dataset.roleTreeToggle){const id=b.dataset.roleTreeToggle;roleTree.collapsed.has(id)?roleTree.collapsed.delete(id):roleTree.collapsed.add(id);render();root.querySelector<HTMLElement>('[data-role-tree-toggle="'+CSS.escape(id)+'"]')?.focus({preventScroll:true});return;}
        if(b.dataset.roleTreeExpand){for(const n of flattenRoleTree(treeNodes))b.dataset.roleTreeExpand==='all'?roleTree.collapsed.delete(n.id):roleTree.collapsed.add(n.id);render();root.querySelector<HTMLElement>('[data-role-tree-expand="'+b.dataset.roleTreeExpand+'"]')?.focus({preventScroll:true});return;}
        if(b.hasAttribute('data-role-tree-clear')){
          roleTree.selected.clear();
          render();
          root.querySelector<HTMLElement>('[data-role-tree-select-all]')?.focus();
          return;
        }
      }
      if(roleView && !(b.dataset.page||b.dataset.group||['back','preview'].includes(b.dataset.do??'')))return;
      if(employeeId&&(b.dataset.authorization||b.dataset.categoryGrant||b.dataset.grant||b.dataset.submenuMode))return;
      if(b.dataset.submenuMode){ev.preventDefault();if(!role())return;const v=b.dataset.value;if(v!=='hidden'&&v!=='read'&&v!=='edit')throw Error('子导航状态无效');if(applySubmenuMode(catalog,role()!,page,b.dataset.submenuMode,v)){mark();render();}return;}
      if(b.dataset.page){ev.preventDefault();page=b.dataset.page;group='';const list=root.querySelector('[data-scroll="settings"]');if(list)list.scrollTop=0;render();return;}
      if(b.dataset.group){group=b.dataset.group;const list=root.querySelector('[data-scroll="settings"]');if(list)list.scrollTop=0;render();return;}
      const accountActions=b.closest<HTMLElement>('[data-staff-account]');
      if(accountActions&&b.dataset.do){
        const employee=state.employees.find(item=>item.id===accountActions.dataset.staffAccount);
        if(employee)handleStaffSecurity(b.dataset.do,employee);
        return;
      }
      if(b.dataset.authorization){ev.preventDefault();const row=authorizationRows(catalog,page).find(r=>r.contentKey===b.dataset.authorization);if(!row)return;const v=b.dataset.value as Access|'inherit';assertPageFeatureChoice(page,row,v,value);if(page!=='page:/operations/queue-call/buffet-rules'&&(v==='edit'||row.mode==='visibility'&&v==='read'))for(const key of [row.contentKey,...row.editKeys])assertSettingChoice(catalog,catalog.resources.get(key)!,'edit',value);if(employeeId)return;if(role()&&v!=='inherit')applyPageAuthorization(catalog,page,role()!.grants,row,v);else return;mark();render();return;}
      if(b.dataset.categoryGrant){ev.preventDefault();if(employeeId)return;const v=b.dataset.value as Access|'inherit';if(role()&&v!=='inherit')applyCategoryGrant(catalog,page,b.dataset.categoryGrant,role()!.grants,v);else return;mark();render();return;}
      if(b.dataset.grant){ev.preventDefault();const key=b.dataset.grant,v=b.dataset.value as Access|'inherit';if(catalog.resources.get(key)?.type==='action'&&value(page)==='hidden'&&v!=='hidden')throw Error('页面不可见，不能开启功能授权');assertSettingChoice(catalog,catalog.resources.get(key)!,v,value);if(employeeId)return;if(role()&&v!=='inherit')applyPageResourceGrant(catalog,page,role()!.grants,catalog.resources.get(key)!,v);else return;mark();render();return;}
      if(b.hasAttribute('data-center-page')){listIndex=Number(b.dataset.centerPage);render();((path==='/permissions/roles'||path==='/permissions/staff'||path==='/permissions/change-log')?root.closest('main'):root.querySelector('[data-scroll="center-list"]'))?.scrollTo(0,0);return;}
      if(b.hasAttribute('data-role-tree-reset-filters')){
        roleTree.search='';roleTree.statusFilter=undefined;roleTree.checkedFilter=undefined;render();
        root!.querySelector<HTMLInputElement>('.pc-rt-prototype-toolbar [data-role-tree-search]')?.focus();
        return;
      }
      if(pickerRole&&b.hasAttribute('data-role-tree-menu-select-all')){
        if(roleTree.undoSelectAll){
          roleTree.undoSelectAll();
          roleTree.undoSelectAll=undefined;
        }else{
          const targets=unselectedRoleMenus(treeNodes,node=>treeEffective(catalog,pickerRole!,node));
          const before=structuredClone(pickerRole);
          if(targets.length&&applyTreeBatch(catalog,pickerRole,targets,'read')){
            const after=structuredClone(pickerRole);
            roleTree.undoSelectAll=()=>undoRoleMenuSelection(before,after,pickerRole!);
          }
        }
        render();
        root.querySelector<HTMLButtonElement>('[data-role-tree-menu-select-all]')?.focus({preventScroll:true});
        return;
      }
      if(b.hasAttribute('data-role-tree-select-global')){
        toggleRoleSelection(treeNodes,treeNodes,roleTree.selected,!roleSelectionState(treeNodes,roleTree.selected).checked);
        render();root!.querySelector<HTMLElement>('[data-role-tree-select-global]')?.focus();return;
      }
      if(b.dataset.roleDefaultStores){editRoleDefaultStores(b.dataset.roleDefaultStores);return;}
      if(b.dataset.viewBindingStores){showBindingStores(b.dataset.viewBindingStores);return;}
      if(b.dataset.viewRole){showRolePermissions(b.dataset.viewRole);return;}
      if(b.dataset.members){
        const current=state.roles.find(role=>role.id===b.dataset.members);
        if(!current)return;
        const members=roleBoundEmployees(state,current.id);
        const rows=members.map(staff=>`<tr><td><div class="pc-prototype-member"><span aria-hidden="true" class="pc-staff-card-avatar">${esc(Array.from(staff.name)[0]??'—')}</span><div>${link(esc(staff.name),staffPath(staff.id)+'/authorization')}<small>${esc(staff.email||'—')}</small></div></div></td><td><span class="pc-role-member-status" data-state="${esc(staff.status)}">${esc(accountStatus(staff))}</span></td></tr>`).join('');
        const dialog=modal(`${current.name} · 角色成员`,`${rows?`<table><thead><tr><th>员工</th><th>账号状态</th></tr></thead><tbody>${rows}</tbody></table>`:'<p class="pc-empty">暂无成员</p>'}`,()=>true);
        dialog.classList.add('pc-prototype-member-dialog');
        styleWorkspaceModal(dialog);
        const count=document.createElement('small');
        count.className='pc-muted pc-prototype-count';
        count.innerHTML=`共 <mark>${members.length}</mark> 人`;
        dialog.querySelector('h2')?.append(count);
        dialog.setAttribute('aria-label',`${current.name} · 角色成员`);
        return;
      }
      if(b.dataset.delete){
        const id=b.dataset.delete;
        const role=state.roles.find(item=>item.id===id);
        if(!role)return;
        const members=roleBoundEmployees(state,id);
        if(members.length){
          const dialog=modal('暂不能删除角色',`<p><strong>${esc(role.name)}</strong>仍有 ${members.length} 位成员。请先解除这些员工的角色分配。</p><ul>${members.map(e=>`<li>${esc(e.name)}${e.email?`（${esc(e.email)}）`:''}</li>`).join('')}</ul>`,()=>true,'知道了');
          dialog.classList.add('pc-role-delete-dialog');
          dialog.querySelector('.pc-heading [data-close]')?.remove();
          dialog.querySelector('footer [data-close]')?.remove();
          dialog.querySelector<HTMLButtonElement>('footer [type="submit"]')?.focus();
          return;
        }
        const dialog=modal('删除角色',`<p>角色「${esc(role.name)}」删除后无法恢复。</p>`,()=>{const next=deleteUnassignedRole(state,id);commit(next,id,'删除角色');return true;},'删除');
        dialog.classList.add('pc-role-delete-dialog');
        dialog.querySelector('.pc-heading [data-close]')?.remove();
        dialog.querySelector<HTMLButtonElement>('footer [data-close]')?.focus();
        return;
      }
      if(b.dataset.editExtraStoreRoles){editExtraStoreRoles(b.dataset.editExtraStoreRoles);return;}
      if(b.dataset.removeExtraStore){removeExtraStores([b.dataset.removeExtraStore]);return;}
      if(b.dataset.viewStaffStores){
        const staff=state.employees.find(item=>item.id===b.dataset.viewStaffStores);
        if(!staff)return;
        const extra=b.dataset.storeSource==='extra';
        const lists=staffStoreLists(staff);
        const items=extra?lists.extra:lists.role;
        const title=extra?'账号单独授权门店':'角色授权门店';
        showStoreList(title,`<div class="pc-prototype-store-summary"><span class="pc-staff-card-avatar" aria-hidden="true">${esc(Array.from(staff.name)[0]??'—')}</span><div><strong>${esc(staff.name)}</strong><div class="pc-muted">共 ${items.length} 家门店</div></div></div>`,items,`<p class="pc-empty">该账号暂无${title}</p>`);
        return;
      }
      if(b.dataset.viewRoleStores){
        const current=state.roles.find(item=>item.id===b.dataset.viewRoleStores);
        if(current)showConfiguredRoleStores(current);
        return;
      }
      if(b.dataset.removeBinding){
        const current=employee();
        const binding=current?.bindings.find(item=>item.id===b.dataset.removeBinding);
        if(!current||!binding)return;
        const role=draft.roles.find(item=>item.id===binding.roleId);
        const scope=roleBindingScope(binding,role);
        const items=scopeStoreItems(scope,stores);
        const scopeText=scope.mode==='stores'
          ?items.length<=2?items.map(item=>item.title).join('、'):`共 ${items.length} 家门店`
          :scopeLabel(scope);
        const title='解除角色授权';
        const message=`保存后解除${current.name}的${role?.name??'已失效角色'}授权${scopeText?`（${scopeText}）`:''}。`;
        const dialog=modal(title,`<p>${esc(message)}</p>`,()=>{
          current.bindings=current.bindings.filter(item=>item.id!==binding.id);
          if(!current.bindings.some(item=>item.roleId===binding.roleId)){
            for(const [storeId,ids] of Object.entries(current.extraStoreRoleIds??{})){
              const remaining=ids.filter(id=>id!==binding.roleId);
              if(remaining.length)current.extraStoreRoleIds![storeId]=remaining;
              else delete current.extraStoreRoleIds?.[storeId];
            }
          }
          mark();
          render();
          return true;
        },'解除角色');
        dialog.classList.add('pc-revoke-binding-dialog');
        dialog.setAttribute('aria-label',title);
        dialog.querySelector('.pc-heading [data-close]')?.remove();
        dialog.querySelector<HTMLButtonElement>('footer [data-close]')?.focus();
        return;
      }
      switch(b.dataset.do){
        case 'reset-staff-filters':
          query=filter='';listIndex=0;render();root.querySelector<HTMLInputElement>('[data-query]')?.focus();break;
        case 'reset-audit-filters':
          query=auditType=auditFrom=auditTo='';listIndex=0;
          rangeStart=rangeEnd='';calendarMonth=new Date();
          render();
          root.querySelector<HTMLInputElement>('[data-query]')?.focus();
          break;
        case 'invite':invite();break;
        case 'open-role-permission-picker':openRolePicker();break;
        case 'close-role-permission-picker':closeRolePicker(false);break;
        case 'confirm-role-permission-picker':closeRolePicker(true);break;
        case 'preview':preview();break;
        case 'assign':assign();break;
        case 'remove-extra-stores':removeExtraStores([...root!.querySelectorAll<HTMLInputElement>('[data-extra-store-selection]:checked')].map(box=>box.value));break;
        case 'add-store-supplement':addStoreSupplement();break;
        case 'staff-effective':showStaffEffective();break;

        case 'back':case 'cancel':if(!hasPendingChanges()||confirm('放弃未保存的修改？')){dirty=false;leaveGuard=undefined;location.hash=roleId||roleRecordsRoute?'/permissions/roles':'/permissions/staff';}break;
        case 'save':{
          if(initialRole)validateRole(draft,role()!);
          if(!initialRole&&!hasPendingChanges()){
            if(roleId){
              modal('权限已保存',`<p>${roleSaveNotice==='批量权限已保存'?'批量权限已保存并生效。':'当前权限与已保存版本一致。'}</p>`,()=>true,'关闭');
            }else modal('无需保存','<p>当前没有未保存的修改。</p>',()=>true,'知道了');
            return;
          }
          const id=roleId||employeeId,old=roleId?state.roles.find(r=>r.id===id):state.employees.find(e=>e.id===id),next=roleId?role():employee();
          if(roleId&&role()&&!roleView){
            const current=role()!;
            validateRole(draft,current);
            current.name=current.name.trim();
          }
          const action=initialRole?(copySource?'复制角色':'新增角色'):roleId?(
            JSON.stringify(role()?.grants)!==JSON.stringify(originalRole()?.grants)?'更新角色权限':
            JSON.stringify(role()?.defaultStoreIds)!==JSON.stringify(originalRole()?.defaultStoreIds)?'更新角色授权门店':'更新角色资料'
          ):'更新员工授权';
          const pendingChange:Audit={id:'draft',at:'',actor:actor(),objectId:id,action,before:JSON.stringify(old??null),after:JSON.stringify(next??null)};
          const confirmation=modal('确认保存更改',`<p>${roleId?`影响 ${memberCount(id)} 位已绑定员工。`:'仅更新当前员工的草稿，包含已编辑的各门店。'}</p><button type="button" data-view-pending-change>查看变更前后值</button>`,()=>{commit(draft,id,action);if(initialRole)location.hash='/permissions/roles';return true;},'确认保存');
          confirmation.querySelector('[data-view-pending-change]')!.addEventListener('click',()=>changeDetail(pendingChange,true));break;
        }

      }
    }catch(e){error((e as Error).message);}
  });
  root.addEventListener('change',event=>{
    const input=event.target as HTMLInputElement;
    if(!input.matches('[data-extra-store-all],[data-extra-store-selection]'))return;
    const all=root!.querySelector<HTMLInputElement>('[data-extra-store-all]')!;
    const boxes=[...root!.querySelectorAll<HTMLInputElement>('[data-extra-store-selection]')];
    if(input===all)for(const box of boxes)box.checked=all.checked;
    const count=boxes.filter(box=>box.checked).length;
    all.checked=count===boxes.length;
    all.indeterminate=count>0&&count<boxes.length;
    root!.querySelector<HTMLButtonElement>('[data-do="remove-extra-stores"]')!.disabled=!count;
  });
  root.addEventListener('input',ev=>{
    const target=ev.target as HTMLInputElement;
    if(target.hasAttribute('data-role-tree-search')){roleTree.search=target.value;const pos=target.selectionStart;render();const next=root.querySelector<HTMLInputElement>('.pc-rt-prototype-toolbar [data-role-tree-search],.pc-rt-toolbar:not([hidden]) [data-role-tree-search]');next?.focus();next?.setSelectionRange(pos,pos);return;}
    if (roleId && target.matches('[data-role-name],[data-role-description]')) {
      const current=role();
      if (!current||roleView) return;
      if (target.hasAttribute('data-role-name')) current.name=target.value;
      else current.description=target.value;
      mark();
      const status=root.querySelector('[data-role-workspace-status]');
      if (status) status.textContent=hasPendingChanges()?'有未保存修改':'';
      return;
    }
    if(!target.matches('[data-query],[data-menu-search]'))return;
    const isMenu=target.hasAttribute('data-menu-search');if(isMenu)menuSearch=target.value;else{query=target.value;listIndex=0;}
    const position=target.selectionStart;render();const input=root.querySelector<HTMLInputElement>(isMenu?'[data-menu-search]':'[data-query]');input?.focus();input?.setSelectionRange(position,position);
  });
  function openRoleBatch(mode:Access):void {
    if(!pickerRole)return;
    try {
      const nodes=visibleRoleBatchTargets(treeNodes,node=>treeEffective(catalog,pickerRole!,node));
      const plan=prepareRoleAccessBatch(catalog,pickerRole,nodes,mode);
      const focusBatch=()=>root!.querySelector<HTMLButtonElement>('[popovertarget="pc-picker-batch"]')?.focus({preventScroll:true});
      const title=mode==='read'?'批量设为只读':'批量设为可编辑';
      const prompt='将 '+nodes.length+' 个已勾选项目设为'+(mode==='read'?'只读':'可编辑')+'。'+(plan.dependencies.length?'所需的上级权限也会设为可编辑。':'');
      root!.querySelector<HTMLElement>('#pc-picker-batch:popover-open')?.hidePopover();
      focusBatch();
      const confirmation=modal(title,'<p>'+prompt+'</p>',()=>{
        pickerRole=plan.role;
        render();
        focusBatch();
        return true;
      },'确认应用');
      confirmation.setAttribute('aria-label',title);
      styleWorkspaceModal(confirmation,true);
    } catch(problem){
      error((problem as Error).message);
    }
  }
  root.addEventListener('change',ev=>{const target=ev.target as HTMLSelectElement;
    if(roleId&&!roleView&&role())try{
      if(target.hasAttribute('data-role-prototype-filter')){
        const kind=target.dataset.rolePrototypeFilter;
        if(kind==='status')roleTree.statusFilter=target.value==='hidden'||target.value==='read'||target.value==='edit'?target.value:undefined;
        else roleTree.checkedFilter=target.value==='selected'||target.value==='unselected'?target.value:undefined;
        render();root!.querySelector<HTMLElement>(`[data-role-prototype-filter="${kind}"]`)?.focus();return;
      }
      if(target.hasAttribute('data-role-tree-batch-mode')){
        const mode=target.value;
        target.value='';
        if(mode==='hidden'||mode==='read'||mode==='edit')openRoleBatch(mode);
        return;
      }
      if(pickerRole&&target.hasAttribute('data-role-tree-visible')){
        const id=target.dataset.roleTreeVisible!;
        const node=treeNode(id);
        if(node){
          const choice=(target as unknown as HTMLInputElement).checked?(node.kind==='action'?'edit':'read'):'hidden';
          if(node.kind==='action'&&choice==='edit'){
            const plan=prepareRoleActionGrant(catalog,pickerRole,node);
            if(!plan.dependencies.length||confirm('启用「'+node.title+'」需要将「'+plan.dependencies.join('、')+'」设为可编辑。确定应用到当前草稿？'))pickerRole=plan.role;
          }else applyRoleVisibilityChoice(catalog,pickerRole,node,choice);
        }
        render();
        root.querySelector<HTMLInputElement>('[data-role-tree-visible="'+CSS.escape(id)+'"]')?.focus({preventScroll:true});
        return;
      }
      if(target.hasAttribute('data-role-tree-grant')){const n=treeNode(target.dataset.roleTreeGrant!);if(n&&applyTreeChoice(catalog,treeRole(),n,target.value as Access)&&!pickerRole)mark();render();root.querySelector<HTMLElement>('[data-role-tree-grant="'+CSS.escape(n?.id??'')+'"]')?.focus({preventScroll:true});return;}
      if(target.hasAttribute('data-role-tree-filter')){const checked=(target as unknown as HTMLInputElement).checked;if(target.dataset.roleTreeFilter==='granted')roleTree.onlyGranted=checked;else roleTree.onlyChanged=checked;render();root.querySelector<HTMLElement>('[data-role-tree-filter="'+target.dataset.roleTreeFilter+'"]')?.focus({preventScroll:true});return;}
      if(target.hasAttribute('data-role-tree-category-select')){const n=treeNode(target.dataset.roleTreeCategorySelect!);if(n)toggleRoleSelection(treeNodes,[n],roleTree.selected,(target as unknown as HTMLInputElement).checked);render();root.querySelector<HTMLElement>('[data-role-tree-category-select="'+CSS.escape(n?.id??'')+'"]')?.focus({preventScroll:true});return;}
      if(target.hasAttribute('data-role-tree-select')){const id=target.dataset.roleTreeSelect!;const n=treeNode(id);if(n)toggleRoleSelection(treeNodes,[n],roleTree.selected,(target as unknown as HTMLInputElement).checked);render();root.querySelector<HTMLElement>('[data-role-tree-select="'+CSS.escape(id)+'"]')?.focus({preventScroll:true});return;}
      if(target.hasAttribute('data-role-tree-select-all')){const checked=(target as unknown as HTMLInputElement).checked;toggleRoleSelection(treeNodes,visibleRoleTree(catalog,treeRole(),pickerRole?role()!:originalRole(),roleTree).nodes,roleTree.selected,checked);render();root.querySelector<HTMLElement>('[data-role-tree-select-all]')?.focus({preventScroll:true});return;}
    }catch(e){render();error((e as Error).message);return;}
    if(target.hasAttribute('data-store')){storeId=target.value;render();}if(target.hasAttribute('data-center-page-size')){listSize=Number(target.value);listIndex=0;render();if(path==='/permissions/staff'||path==='/permissions/change-log')root.closest('main')?.scrollTo(0,0);}});
  render();
  if(roleId&&!roleView&&path.startsWith('/permissions/roles/edit/'))openRolePicker();
  if(roleId&&!roleView&&path.endsWith('/stores')&&!path.endsWith('/section/stores'))editRoleDefaultStores(roleId);
}
import {assertSettingChoice} from './center-setting-levels';
