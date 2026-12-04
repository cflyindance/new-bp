import { renderPageStoreFilter } from "../ui/page-store-filter";
import {accountExtraStoreIds,accessibleEmployeeStores,roleBindingScope,type Scope} from './center-domain';
import {renderRoleTree,visibleRoleTree,treeChoices} from './center-role-tree';
import {createRoleTreeState,buildRoleTree,flattenRoleTree,roleSelectionTargets,roleSelectionState,toggleRoleSelection,roleTreePath,applyTreeChoice,applyTreeBatch,treeSelection,treeChanged,selectSavedRolePermissions,countEffectiveRolePermissions} from './center-role-tree-model';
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
import {normalizePermissionCenterPath} from './center-routes';
import {applySubmenuMode} from './center-page-mode';
import {bindDialogBackdropClose} from './center-dialog-backdrop';
import {renderStaffRoles,renderScope,scopeStoreItems,scopeLabel,applicableRoles} from './center-staff-roles';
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
  const root=document.getElementById('permission-center');if(!root)return;
  let state:CenterState;
  try{state=readCenterState();}catch(e){root.innerHTML=`<div class="pc-error">${esc((e as Error).message)}</div>`;return;}
  const catalog:Catalog=buildCenterCatalog(),stores=centerStores(),brandNames=centerBrands();
  let path=normalizePermissionCenterPath(root.dataset.path??'/permissions/roles');
  if(path==='/permissions/staff-accounts')path='/permissions/staff';
  let draft=structuredClone(state),dirty=false,storeId=stores[0]?.id??'';
  let page=[...catalog.resources.values()].find(r=>r.type==='page')?.key??'',group='',menuSearch='',query='',filter='';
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
  if (path === '/permissions/roles' || path === '/permissions/staff' || path === '/permissions/change-log') root.dataset.mbList = 'page';
  const role=()=>draft.roles.find(r=>r.id===roleId);
  const roleTree=createRoleTreeState();
  const treeNodes=(roleId&&!roleView)||staffEditable||path==='/permissions/roles'?buildRoleTree(catalog):[];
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
  const savedRole=originalRole();
  if(savedRole&&!roleView)selectSavedRolePermissions(catalog,treeNodes,roleTree.selected,savedRole);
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
    return renderPermissionEditor({catalog,page:selectedPage,group:selectedGroup,preview,readonly:!!employeeId||roleView||roleConfig,staff:false,effectiveOnly:!!employeeId||roleView||roleConfig,grantedOnly:roleView||roleConfig,emptyMessage:roleView||roleConfig?'该角色暂无可访问菜单':undefined,value,own:key=>employeeId?'inherit':(role()?.grants[key]??catalog.resources.get(key)?.defaultAccess??'hidden'),parentInherited:key=>{const r=catalog.resources.get(key);const g=role()?.grants;return !employeeId&&!!r?.inheritFrom&&(g?.[r.parentChoiceKey!]==='read'||!employeeId&&g?.[key]===undefined);},search});
  }
  let auditFrom='',auditTo='',auditType='',auditDatesOpen=false;
  function auditFilters():string {
    return `<div data-mb-list-filters class="pc-audit-filters pc-prototype-audit-toolbar" role="group" aria-label="变更记录筛选">
      <label class="pc-audit-search">搜索<input data-mb-list-search data-query aria-label="搜索变更记录" placeholder="搜索操作人、对象或操作" value="${esc(query)}"></label>
      <label>变更类型<select class="pc-filter-pill" data-audit-type><option value="">全部变更类型</option>${['角色','员工授权','账号'].map(type=>`<option${auditType===type?' selected':''}>${type}</option>`).join('')}</select></label>
      <details class="pc-audit-date-range" ${auditDatesOpen?'open':''}><summary class="pc-filter-pill">${auditFrom?esc(auditFrom):'开始时间'} – ${auditTo?esc(auditTo):'结束时间'}</summary><div class="pc-audit-date-options"><label>开始日期<input type="date" data-audit-from value="${esc(auditFrom)}"></label><label>结束日期<input type="date" data-audit-to value="${esc(auditTo)}"></label></div></details>
      <button type="button" data-mb-list-reset data-do="reset-audit-filters"${query||auditType||auditFrom||auditTo?'':' disabled'}>重置</button>
    </div>`;
  }
  function logs(objectId?:string):string {
    const needle=query.trim().toLowerCase();
    const rows=state.logs.filter(log=>{
      if(isRoleOnlyMigrationAudit(log))return false;
      if(objectId&&log.objectId!==objectId&&!log.storeChanges?.some(change=>change.employeeId===objectId))return false;
      const time=Date.parse(log.at);
      return (!auditFrom||time>=Date.parse(auditFrom+'T00:00:00'))&&(!auditTo||time<=Date.parse(auditTo+'T23:59:59.999'));
    }).map(log=>({log,...presentAudit(log,state,objectId)})).filter(row=>
      (!auditType||row.category===auditType)&&
      (!needle||[row.actor,row.log.actor,row.log.action,row.log.objectId,row.name,row.action].join(' ').toLowerCase().includes(needle))
    );
    return `<table data-mb-list-table class="pc-prototype-audit-table"><thead><tr><th>时间</th><th>操作人</th>${objectId?'':'<th>对象名称</th>'}<th>变更类型</th><th>操作</th><th>变更摘要</th><th data-mb-list-actions>详情</th></tr></thead><tbody>${rows.map(({log,name,actor,category,action,summary})=>`<tr><td>${esc(new Date(log.at).toLocaleString())}</td><td>${esc(actor)}</td>${objectId?'':`<td>${esc(name)}</td>`}<td><span class="pc-audit-type">${esc(category)}</span></td><td>${esc(action)}</td><td>${esc(summary)}</td><td data-mb-list-actions><button type="button" data-mb-list-link data-log-id="${esc(log.id)}">查看前后值</button></td></tr>`).join('')||`<tr><td colspan="${objectId?6:7}" class="pc-empty">暂无变更记录</td></tr>`}</tbody></table>`;
  }
  function logDetail(id:string):void {
    const log=state.logs.find(row=>row.id===id);
    if(!log){error('该变更记录不存在，请刷新后重试');return;}
    changeDetail(log);
  }
  function changeDetail(log:Audit,pending=false):void {
    const entry=presentAudit(log,state,employeeId||undefined);
    const dialog=modal('变更详情',`<dl class="pc-log-meta">${pending?'':`<div><dt>时间</dt><dd>${esc(new Date(log.at).toLocaleString())}</dd></div>`}<div><dt>操作人</dt><dd>${esc(entry.actor)}</dd></div><div><dt>操作</dt><dd>${esc(entry.action)}</dd></div></dl>${renderAuditDiff(log,{state,stores,brands:centerBrands(),resources:catalog.resources},employeeId||undefined)}`,()=>true,'关闭');
    dialog.classList.add('pc-log-dialog');
    dialog.setAttribute('aria-label','变更详情');
    dialog.querySelector('footer [data-close]')?.remove();
  }
  let accountNotice='';
  function cardActions(id:string, name:string, actions:string):string {
    const menuId=esc(id);
    return `<div class="pc-card-actions"><button type="button" class="pc-card-more" popovertarget="${menuId}" aria-label="${esc(name)}的更多操作" title="更多操作">⋯</button><div id="${menuId}" class="pc-card-menu" data-center-card-menu popover="auto">${actions}</div></div>`;
  }
  function queryControl(label:string,placeholder:string):string {
    return `<div class="pc-prototype-search"><input data-query type="search" aria-label="${label}" placeholder="${placeholder}" value="${esc(query)}"></div>`;
  }
  function roleCards():string {
    const needle=query.trim().toLowerCase();
    const cards=state.roles.filter(r=>`${r.name} ${roleDescription(r.description)}`.toLowerCase().includes(needle)).map(r=>{
      const id=encodeURIComponent(r.id), details='/permissions/roles/configure/'+id, name=esc(r.name), key=esc(r.id);
      const menu=cardActions('center-role-menu-'+id,r.name,link('编辑角色',details)+link('编辑权限','/permissions/roles/edit/'+id)+link('授权门店',details+'/stores')+
        `<button type="button" data-members="${key}">查看成员</button>${link('复制角色','/permissions/roles/copy/'+id)}<button type="button" class="danger" data-delete="${key}">删除角色</button>`);
      return `<li class="pc-role-card" data-role-row="${key}"><div class="pc-role-card-main"><span class="pc-role-symbol" aria-hidden="true">♙</span><div class="pc-role-card-heading"><h2><a class="pc-role-card-title" href="#${details}">${name}</a></h2><div class="pc-role-card-summary"><a href="#${details}/section/permissions">权限：${permissionCount(r)}</a><button type="button" data-members="${key}">成员：${memberCount(r.id)}</button><a href="#${details}/section/stores">授权门店：${r.defaultStoreIds?.length??0}</a></div>${roleDescription(r.description)?`<p class="pc-role-card-description">${esc(roleDescription(r.description))}</p>`:''}</div></div>${menu}</li>`;
    });
    return `<div class="pc-toolbar pc-prototype-toolbar">${queryControl('搜索角色','搜索角色名称或描述')}${link('新建角色','/permissions/roles/new','primary')}</div><div class="pc-role-list-scroll"><ul class="pc-role-cards">${cards.join('')||'<li class="pc-empty">暂无匹配角色</li>'}</ul></div>`;
  }
  function staffCards():string {
    const logins=new Map(listStaffLoginAccounts().map(account=>[account.employeeId,account]));
    const statuses=[...Object.values(statusLabels),'邀请已过期'];
    const cards=state.employees.filter(e=>(!filter||accountStatus(e,logins.get(e.id))===filter)&&`${e.name} ${e.email}`.toLowerCase().includes(query.trim().toLowerCase())).map(e=>{
      const login=logins.get(e.id), status=accountStatus(e,login), name=esc(e.name), email=esc(e.email)||'—', stores=staffStoreLists(e);
      const method=login?.openedVia??(login?.invitation?'email':login?.isSystem?'password':undefined);
      const methodLabel=method==='email'?'邮箱邀请':method==='password'?'设置密码':'—';
      const actions=link('管理授权',staffPath(e.id)+'/authorization')+link('变更记录',staffPath(e.id)+'/records')+staffAccountActions(e,login);
      const roleNames=[...new Set(e.bindings.map(b=>b.roleId))].map(id=>esc(state.roles.find(r=>r.id===id)?.name??'失效角色'));
      const counter=(source:'role'|'extra',title:string,count:number)=>`<div><dt>${title}</dt><dd><button type="button" data-view-staff-stores="${esc(e.id)}" data-store-source="${source}" aria-label="查看 ${name} 的${title}，${count} 家">${count} 家</button></dd></div>`;
      return `<li class="pc-staff-card" data-staff-row="${esc(e.id)}"><div class="pc-staff-card-header"><div class="pc-staff-card-identity"><span class="pc-staff-card-avatar" aria-hidden="true">${esc(Array.from(e.name)[0]??'—')}</span><div class="pc-staff-card-heading"><span class="pc-staff-card-name" title="${name}">${name}</span><div class="pc-staff-card-meta"><span class="pc-staff-card-email" title="${email}">${email}</span><span class="pc-staff-card-method">${methodLabel}</span></div></div></div>${cardActions('center-staff-menu-'+encodeURIComponent(e.id),e.name,actions)}</div><dl class="pc-staff-card-info"><div><dt>账号状态</dt><dd><span class="pc-staff-status" data-tone="${status===statusLabels.enabled?'success':status===statusLabels.disabled?'danger':'neutral'}">${esc(status)}</span></dd></div>${counter('role','角色授权门店',stores.role.length)}${counter('extra','账号单独授权门店',stores.extra.length)}</dl><ul class="pc-staff-card-roles" aria-label="门店角色" ${roleNames.length?'':'data-unassigned'}>${(roleNames.length?roleNames:['未授权']).map(roleName=>`<li>${roleName}</li>`).join('')}</ul></li>`;
    });
    return `<div class="pc-toolbar pc-prototype-toolbar"><div class="pc-actions">${queryControl('搜索员工','员工姓名或邮箱')}<select class="pc-filter-pill" data-status aria-label="账号状态"><option value="">账号状态</option>${statuses.map(status=>`<option value="${status}" ${filter===status?'selected':''}>${status}</option>`).join('')}</select>${btn('重置','reset-staff-filters')}</div>${btn('新增员工账号','invite','primary')}</div>${accountNotice?`<p class="pc-notice" role="status">${esc(accountNotice)}</p>`:''}<div class="pc-staff-cards-scroll"><ul class="pc-staff-cards">${cards.join('')||'<li class="pc-empty">暂无匹配员工</li>'}</ul></div>`;
  }
  function roleWorkspace(r:Role):string {
    const id=encodeURIComponent(r.id), section=path.split('/').at(-1);
    const heading=renderStandalonePageHeader({className:'pc-heading',titleHtml:esc(creationPath?'新建角色':copySource?'复制角色':r.name),backHtml:btn('关闭','back'),
      actionsHtml:roleView?'':btn('保存','save','primary')});
    const info=`<section id="pc-role-info" class="pc-role-config-surface"><h2>基本信息</h2><div class="pc-role-fields"><label>角色名称 <input data-role-name value="${esc(r.name)}" maxlength="30" ${roleView?'readonly':'required'}></label><label>角色描述 <textarea data-role-description maxlength="160" ${roleView?'readonly':''}>${esc(roleDescription(r.description))}</textarea></label></div></section>`;
    const configure=roleView?link('配置','/permissions/roles/edit/'+id):btn('配置','open-role-permission-picker');
    const permission=`<section id="pc-role-permissions" class="pc-role-config-surface"><div class="pc-role-section-heading"><h2>角色权限</h2><div class="pc-actions">${btn('查看菜单效果','preview')}${configure}</div></div>${!permissionCount(r)?'<div class="pc-role-count">暂无可访问菜单</div>':editor()}</section>`;
    const scope=`<section id="pc-role-stores" class="pc-role-config-surface"><div class="pc-role-section-heading"><h2>授权门店</h2>${roleView?'':`<button type="button" class="primary" data-role-default-stores="${esc(r.id)}">添加</button>`}</div>${r.defaultStoreIds?.length?renderScope({mode:'stores',ids:r.defaultStoreIds},stores,true):'<p class="pc-muted">暂无授权门店</p>'}</section>`;
    return `<section class="pc-full pc-role-config">${heading}<div class="pc-role-config-scroll" data-scroll="role-config" data-role-config-start="${section==='stores'?'stores':section==='permissions'?'permissions':''}">${info+permission+scope}</div>${pickerRole?`<dialog class="pc-dialog pc-role-permission-workspace" aria-label="配置角色权限"><section class="pc"><header class="pc-heading"><div class="pc-actions">${btn('关闭','close-role-permission-picker')}<h2>配置角色权限</h2></div>${btn('确定','confirm-role-permission-picker','primary')}</header>${renderRoleTree(catalog,pickerRole,r,roleTree)}</section></dialog>`:''}<footer class="pc-footer" role="status">${hasPendingChanges()?'有未保存修改':roleSaveNotice||'所有修改已保存'}</footer></section>`;
  }
  function staffDetail():string {
    const e=employee();if(!e)return '<div class="pc-empty">员工不存在</div>';
    if(staffEditable)return renderStaffRoles(e,draft.roles,stores,accountStatus(e),permissionCount);
    if(staffView==='security')return staffSecurityContent(e);
    if(staffView==='records')return `${auditFilters()}<div class="pc-card">${logs(e.id)}</div>`;
    const assigned=e.bindings.map(binding=>{
      const name=draft.roles.find(r=>r.id===binding.roleId)?.name??'失效角色';
      return `<li><strong>${esc(name)}</strong>${renderScope(roleBindingScope(binding,draft.roles.find(r=>r.id===binding.roleId)),stores,false,binding.id)}</li>`;
    }).join('');
    return `<div class="pc-staff-overview">
      <section class="pc-card"><header><h2>已分配角色</h2>${link('管理授权',staffPath(e.id)+'/authorization')}</header>${assigned?`<ul class="pc-staff-summary">${assigned}</ul>`:'<p class="pc-muted">尚未分配角色</p>'}</section>
    </div>`;
  }
  function render():void {
    auditDatesOpen=root!.querySelector<HTMLDetailsElement>('.pc-audit-date-range')?.open??auditDatesOpen;
    const scroll=new Map([...root!.querySelectorAll<HTMLElement>('[data-scroll]')].map(el=>[el.dataset.scroll!,el.scrollTop]));
    const expanded=new Map([...root!.querySelectorAll<HTMLDetailsElement>('[data-menu-node]')].map(el=>[el.dataset.menuNode!,el.open]));
    if(roleId&&role()){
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
      const staffSubtitle=staffEmployee&&!staffEditable?`<span>${esc(staffView==='records'?auditDisplayText(staffEmployee.name):staffEmployee.name)}</span> <span class="pc-tag">${accountStatus(staffEmployee)}</span>`:'';
      root!.innerHTML=`<section class="pc-full${staffEditable?' pc-staff-authorization':''}">${renderStandalonePageHeader({className:'pc-heading',titleHtml:esc(role()?.name??(staffEmployee?staffTitle:'记录不存在')),backHtml:btn('← 返回','back'),subtitleHtml:staffEmployee?staffSubtitle:`<span class="pc-tag">${roleView?'查看权限':roleId?'编辑权限':staffEditable?'管理授权':'员工详情'}</span>`,actionsHtml:(roleId&&role()?(roleView?link('编辑权限',`/permissions/roles/edit/${encodeURIComponent(roleId)}`):btn('查看菜单效果','preview')):'')+(staffEditable?`<span class="pc-muted" role="status">${dirty?'有未保存修改':''}</span>${btn('取消','cancel')}<button type="button" class="primary" data-do="save" ${dirty?'':'disabled'}>保存更改</button>`:roleId&&!roleView?btn('取消','cancel')+btn('保存更改','save','primary'):'')})}<div class="pc-content">${roleId?(role()?`${roleView?'<div class="pc-toolbar"><h3>当前角色生效权限</h3></div>':''}${editor()}`:'<div class="pc-empty">角色不存在</div>'):staffDetail()}</div>${roleView?`<footer class="pc-footer"><span class="pc-muted">仅展示当前角色实际生效的菜单与已授权功能</span></footer>`:roleId?`<footer class="pc-footer"><span role="status">${hasPendingChanges()?'有未保存修改':roleSaveNotice||'所有修改已保存'}</span></footer>`:''}</section>`;
    }else{
      let body='';
      if(path.includes('/roles'))body=roleCards();
      else if(path.includes('/staff'))body=staffCards();
      else if(path.includes('/change-log'))body=`${auditFilters()}<div data-mb-list-scroll>${logs()}</div>`;
      else body='<div class="pc-empty">未找到页面</div>';
      root!.innerHTML=`<header class="pc-heading"><h1>${title}</h1></header>${body}`;
    }
    const permissionWorkspace=root!.querySelector<HTMLDialogElement>('.pc-role-permission-workspace');
    if(permissionWorkspace){
      permissionWorkspace.addEventListener('keydown',event=>{if(event.key==='Escape')event.stopPropagation();});
      permissionWorkspace.addEventListener('cancel',event=>{event.preventDefault();closeRolePicker(false);});
      permissionWorkspace.showModal();
    }
    const sectionStart=root!.querySelector<HTMLElement>('[data-role-config-start]')?.dataset.roleConfigStart;
    if(sectionStart&&!scroll.has('role-config'))root!.querySelector('#pc-role-'+sectionStart)?.scrollIntoView({block:'start'});
    if(roleId&&!roleView&&role()){
      const shown=visibleRoleTree(catalog,treeRole(),pickerRole?role()!:originalRole(),roleTree).nodes;
      for(const input of root!.querySelectorAll<HTMLInputElement>('[data-role-tree-select-all],[data-role-tree-select],[data-role-tree-category-select]')){
        const id=input.dataset.roleTreeCategorySelect??input.dataset.roleTreeSelect;
        const n=id?treeNode(id):undefined;
        input.indeterminate=roleSelectionState(n?[n]:shown,roleTree.selected).indeterminate;
      }
    }
    for(const el of root!.querySelectorAll<HTMLElement>('[data-scroll]'))el.scrollTop=scroll.get(el.dataset.scroll!)??0;
    for(const el of root!.querySelectorAll<HTMLDetailsElement>('[data-menu-node]'))if(expanded.has(el.dataset.menuNode!))el.open=expanded.get(el.dataset.menuNode!)!;
  }
  function error(message:string):void{modal('操作未完成',`<p class="pc-error">${esc(message)}</p>`,()=>true,'知道了');}
  function modal(title:string,body:string,submit:(dialog:HTMLDialogElement)=>boolean,primary='确认'):HTMLDialogElement {
    const trigger=document.activeElement as HTMLElement|null;
    const dialog=document.createElement('dialog');dialog.className='pc-dialog merchant-prototype-dialog';
    dialog.innerHTML=`<form class="pc"><header class="pc-heading"><h2>${esc(title)}</h2><button type="button" data-close aria-label="关闭">×</button></header><div class="pc-form">${body}</div><div class="pc-error" role="alert" data-error></div><footer><button type="button" data-close>取消</button><button type="submit" class="primary">${primary}</button></footer></form>`;
    document.body.append(dialog);dialog.showModal();
    // Keep native Escape-to-close, without triggering the shell's navigation redraw.
    dialog.addEventListener('keydown',ev=>{if(ev.key==='Escape')ev.stopPropagation();});
    dialog.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>dialog.close()));
    dialog.addEventListener('click',ev=>{if((ev.target as Element).closest('a[href]'))dialog.close();});
    dialog.addEventListener('close',()=>{dialog.remove();trigger?.focus();});
    dialog.querySelector('form')!.addEventListener('submit',ev=>{ev.preventDefault();try{if(submit(dialog))dialog.close();}catch(e){dialog.querySelector('[data-error]')!.textContent=(e as Error).message;}});
    return dialog;
  }
  const field=(d:HTMLDialogElement,id:string)=>(d.querySelector(`[name="${id}"]`) as HTMLInputElement|HTMLSelectElement).value;
  function commit(next:CenterState,id:string,action:string):void {
    const previous=roleId===id&&action==='更新角色权限'?originalRole():undefined;
    state=saveCenterState(next,state.version,id,action,actor());
    draft=structuredClone(state);dirty=false;leaveGuard=undefined;
    if(previous)selectSavedRolePermissions(catalog,treeNodes,roleTree.selected,originalRole(),previous);
    if(roleId&&roleId===id)roleSaveNotice=action==='批量更新角色权限'?'批量权限已保存':'权限已保存';
    render();
  }
  function openRolePicker():void {
    if(!role()||roleView)return;
    pickerRole=structuredClone(role()!);
    roleTree.selected.clear();
    selectSavedRolePermissions(catalog,treeNodes,roleTree.selected,pickerRole);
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
    const dialog=modal('配置授权门店',`<p>角色：<strong>${esc(current.name)}</strong></p><select name="mode" hidden aria-hidden="true"><option value="stores">指定门店</option></select><div data-scope-options></div>`,()=>{
      const {ids}=readScope();
      if(current.defaultStoreIds!==undefined&&ids.length===initial.length&&ids.every(id=>initial.includes(id)))return true;
      current.defaultStoreIds=ids;
      mark();
      render();
      return true;
    },'确定');
    dialog.classList.add('pc-role-store-workspace-dialog');
    const readScope=bindScopePicker(dialog,{mode:'stores',ids:initial},stores,brandNames,{allowEmptyStores:true});
  }
  function invite():void {
    const dialog=modal('新增员工账号',accountOpeningFields()+`<label>员工姓名<input name="name" required maxlength="30" autocomplete="name"></label><label>登录邮箱<input name="email" required type="email" maxlength="254" autocomplete="email" placeholder="name@menusifu.cn"></label>`+accountPasswordFields(),d=>{
      const name=field(d,'name').trim(),email=field(d,'email').trim().toLowerCase();validateInvite(state,name,email);
      state=openCenterAccount(state,crypto.randomUUID(),{name,email,password:field(d,'password'),confirmPassword:field(d,'confirmPassword'),method:d.querySelector<HTMLInputElement>('[name=openingMethod]:checked')?.value==='invite'?'invite':'password'},actor());
      draft=structuredClone(state);render();return true;
    },'创建邀请');
    bindAccountOpening(dialog);
  }
  function assign():void {
    if(!employee())return;
    const rows=draft.roles.map(role=>{
      const scope:Scope={mode:'stores',ids:role.defaultStoreIds??[]};
      const items=scopeStoreItems(scope,stores);
      return `<tr>
        <td><input type="checkbox" name="role" value="${esc(role.id)}" aria-label="选择 ${esc(role.name)}"></td>
        <td>${esc(role.name)}</td>
        <td>${items.length?items.slice(0,2).map(item=>esc(item.title)).join('、'):'<span class="pc-muted">未配置门店</span>'}
        ${items.length>2?`<button type="button" class="pc-scope-more" data-preview-assignment-stores="${esc(role.id)}">共 ${items.length} 家，查看全部</button>`:''}</td>
        <td><button type="button" data-preview-assignment-role="${esc(role.id)}" aria-label="查看 ${esc(role.name)} 的角色权限">查看角色权限</button></td>
      </tr>`;
    }).join('');
    const selectedRoleIds=(d:HTMLDialogElement)=>new Set([...d.querySelectorAll<HTMLInputElement>('[name="role"]:checked')].map(input=>input.value));
    const dialog=modal('分配员工角色',`<div class="pc-role-assignment-list"><table aria-label="角色列表">
      <thead><tr><th scope="col">选择</th><th scope="col">角色</th><th scope="col">授权门店</th><th scope="col">操作</th></tr></thead>
      <tbody>${rows||'<tr><td colspan="4" class="pc-empty">暂无可分配角色</td></tr>'}</tbody>
    </table></div>`,d=>{
      const selected=selectedRoleIds(d);
      const roles=draft.roles.filter(role=>selected.has(role.id));
      if(!roles.length)throw Error('请至少选择一个角色');
      employee()!.bindings.push(...roles.map(role=>({
        id:crypto.randomUUID(),roleId:role.id,scope:{mode:'stores' as const,ids:[]},
      })));
      mark();
      render();
      return true;
    },'确认分配');
    dialog.classList.add('pc-assignment-dialog','pc-role-assignment-dialog');
    const next=dialog.querySelector<HTMLButtonElement>('[type="submit"]')!;
    next.disabled=true;
    dialog.addEventListener('change',()=>{next.disabled=selectedRoleIds(dialog).size===0;});
    dialog.addEventListener('click',event=>{
      const trigger=(event.target as Element).closest<HTMLButtonElement>('[data-preview-assignment-role]');
      if(trigger){showRolePermissions(trigger.dataset.previewAssignmentRole!);return;}
      const storesTrigger=(event.target as Element).closest<HTMLButtonElement>('[data-preview-assignment-stores]');
      const role=draft.roles.find(item=>item.id===storesTrigger?.dataset.previewAssignmentStores);
      if(role)showRoleStores(role.name,{mode:'stores',ids:role.defaultStoreIds??[]});
    });
  }
  function addStoreSupplement():void {
    const current=employee();
    if(!staffEditable||!current)return;
    const existing=accountExtraStoreIds(current);
    const candidates=stores.filter(store=>!existing.includes(store.id));
    const dialog=modal('添加门店','<select name="mode" hidden aria-hidden="true"><option value="stores">指定门店</option></select><div data-scope-options></div>',()=>{
      const {ids}=readScope();
      current.extraStoreIds=[...existing,...ids];
      delete current.supplementalStoreGrants;
      mark();
      render();
      return true;
    },'确认添加');
    const readScope=bindScopePicker(dialog,{mode:'stores',ids:[]},candidates,brandNames);
  }
  function showBindingStores(id:string):void {
    const binding=employee()?.bindings.find(b=>b.id===id);
    if(!binding){error('该角色授权不存在，请重新打开员工详情');return;}
    const name=draft.roles.find(r=>r.id===binding.roleId)?.name??'已失效角色';
    showRoleStores(name,roleBindingScope(binding,draft.roles.find(r=>r.id===binding.roleId)));
  }
  function showRoleStores(name:string,scope:Scope):void {
    const items=scopeStoreItems(scope,stores);
    showStoreList('查看角色授权门店',`<p>角色：<strong>${esc(name)}</strong></p><p>${esc(scopeLabel(scope))} · 共 ${items.length} 家门店</p>`,items,renderScope(scope,stores,true));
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
    const showSources=items.some(item=>item.sources);
    const rows=items.map(item=>{
      const store=stores.find(row=>row.id===item.id);
      const searchText=[item.title,item.id,store?.address,store?.postalCode].join(' ');
      return `<tr data-store-list-row data-search="${esc(searchText)}"><td>${esc(item.title)} <small>${esc(item.id)}</small></td><td>${esc(store?.address?.trim()||'—')}</td><td>${esc(store?.postalCode?.trim()||'—')}</td>${showSources?`<td>${item.sources?.map(source=>`<div>${esc(source)}</div>`).join('')??''}</td>`:''}</tr>`;
    }).join('');
    const detail=rows?`<div class="pc-store-picker-toolbar"><input type="search" data-store-list-search aria-label="搜索门店" placeholder="搜索名称、编号、地址或邮编"></div><div class="pc-store-picker-scroll"><table class="pc-store-picker-table">
      <thead><tr><th scope="col">门店</th><th scope="col">地址</th><th scope="col">邮编</th>${showSources?`<th scope="col">授权来源</th>`:''}</tr></thead><tbody>${rows}<tr data-store-list-empty hidden><td colspan="${showSources?4:3}" class="pc-empty">没有匹配门店</td></tr></tbody>
    </table></div>`:empty;
    const dialog=modal(title,summary+detail,()=>true,'关闭');
    dialog.classList.add('pc-scope-dialog','pc-role-store-detail');
    const search=dialog.querySelector<HTMLInputElement>('[data-store-list-search]');
    search?.addEventListener('input',()=>{
      const query=search.value.trim().toLowerCase();
      let matched=0;
      for(const row of dialog.querySelectorAll<HTMLTableRowElement>('[data-store-list-row]')){
        row.hidden=!(row.dataset.search??'').toLowerCase().includes(query);
        if(!row.hidden)matched++;
      }
      dialog.querySelector<HTMLElement>('[data-store-list-empty]')!.hidden=matched>0;
    });
    dialog.setAttribute('aria-label',title);
    dialog.querySelector('footer [data-close]')?.remove();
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
      delete current.supplementalStoreGrants;
      mark();
      render();
      return true;
    },'移除');
  }
  function showRolePermissions(id:string):void {
    const r=draft.roles.find(r=>r.id===id);if(!r){error('角色不存在');return;}
    const roleValue=(key:string)=>roleAccess(r,key,catalog.resources);
    let selected=effectiveMenuView(catalog,roleValue,'').page,category='',search='';
    const body=()=>renderPermissionEditor({catalog,page:selected,group:category,search,preview:false,readonly:true,staff:false,effectiveOnly:true,grantedOnly:true,emptyMessage:'该角色暂无可访问菜单',value:roleValue,own:key=>r.grants[key]??'hidden'});
    const dialog=modal(`${r.name} · 角色权限`,`${r.description&&!roleDescription(r.description)?'':`<p>${esc(roleDescription(r.description))||'该角色暂无描述'}</p>`}<div data-role-permissions>${body()}</div>`,()=>true,'关闭');dialog.classList.add('pc-role-permissions');
    const area=dialog.querySelector<HTMLElement>('[data-role-permissions]')!;
    area.addEventListener('click',ev=>{const b=(ev.target as Element).closest<HTMLElement>('[data-page],[data-group]');if(!b)return;ev.preventDefault();if(b.dataset.page){selected=b.dataset.page;category='';}if(b.dataset.group)category=b.dataset.group;area.innerHTML=body();[...area.querySelectorAll<HTMLButtonElement>('[data-page],[data-group]')].find(x=>b.dataset.group?x.dataset.group===category:x.dataset.page===selected)?.focus({preventScroll:true});});
    area.addEventListener('input',ev=>{const input=ev.target as HTMLInputElement;if(!input.hasAttribute('data-menu-search'))return;search=input.value;const pos=input.selectionStart;area.innerHTML=body();const next=area.querySelector<HTMLInputElement>('[data-menu-search]');next?.focus();next?.setSelectionRange(pos,pos);});
  }
  function showStaffEffective():void {
    const e=employee();if(!e)return;
    const accessible=accessibleEmployeeStores(e,draft.roles,stores);
    if(!accessible.some(store=>store.id===storeId))storeId=accessible[0]?.id??'';
    let selected=page,category='',search='';
    const content=()=>{
      selected=effectiveMenuView(catalog,value,selected).page;
      const current=accessible.find(s=>s.id===storeId),roles=applicableRoles(e,draft.roles,current);
      const empty=!current?'暂无可选门店，暂时无法查看门店生效权限':roles.length?`当前门店匹配到 ${roles.length} 个角色，但合并后暂无可访问菜单，请检查角色权限配置。`:'当前门店暂无角色功能授权。';
      return `<div class="page-store-filter-toolbar">${renderPageStoreFilter(accessible.length?accessible.map(s=>`<option value="${esc(s.id)}" ${s.id===storeId?'selected':''}>${esc(s.title)}</option>`).join(''):'<option>暂无可选门店</option>',{label:"查看门店",attributes:`data-effective-store ${accessible.length?'':'disabled'}`})}</div><p>当前生效角色：${roles.map(r=>`<span class="pc-tag">${esc(r.name)}</span>`).join('')||'<span class="pc-muted">暂无适用角色</span>'}</p>${renderPermissionEditor({catalog,page:selected,group:category,search,preview:false,readonly:true,staff:false,effectiveOnly:true,emptyMessage:empty,value,own:()=> 'inherit'})}`;
    };
    const dialog=modal(`${e.name} · 员工生效权限`,`<div data-effective-content>${content()}</div>`,()=>true,'关闭');dialog.classList.add('pc-effective-drawer');
    bindDialogBackdropClose(dialog);
    const area=dialog.querySelector<HTMLElement>('[data-effective-content]')!;
    const redraw=()=>{const scroll=new Map([...area.querySelectorAll<HTMLElement>('[data-scroll]')].map(el=>[el.dataset.scroll!,el.scrollTop]));area.innerHTML=content();for(const el of area.querySelectorAll<HTMLElement>('[data-scroll]'))el.scrollTop=scroll.get(el.dataset.scroll!)??0;};
    area.addEventListener('change',ev=>{const input=ev.target as HTMLSelectElement;if(!input.hasAttribute('data-effective-store'))return;storeId=input.value;category='';search='';redraw();area.querySelector<HTMLSelectElement>('[data-effective-store]')?.focus();});
    area.addEventListener('click',ev=>{const b=(ev.target as Element).closest<HTMLElement>('[data-page],[data-group]');if(!b||b.hasAttribute('disabled'))return;ev.preventDefault();if(b.dataset.page){selected=b.dataset.page;category='';}if(b.dataset.group)category=b.dataset.group;redraw();const selector=b.dataset.group?'[data-group]':'[data-page]';[...area.querySelectorAll<HTMLButtonElement>(selector)].find(x=>b.dataset.group?x.dataset.group===category:x.dataset.page===selected)?.focus({preventScroll:true});});
    area.addEventListener('input',ev=>{const input=ev.target as HTMLInputElement;if(!input.hasAttribute('data-menu-search'))return;search=input.value;const pos=input.selectionStart;redraw();const next=area.querySelector<HTMLInputElement>('[data-menu-search]');next?.focus();next?.setSelectionRange(pos,pos);});
  }
  function preview():void {
    let previewPage=page,previewGroup=group,previewSearch='';
    const first=[...catalog.resources.values()].find(r=>r.type==='page'&&value(r.key)!=='hidden');if(value(previewPage)==='hidden')previewPage=first?.key??'';
    const previewEditor=()=>editor(true,previewPage,previewGroup,previewSearch);
    const dialog=modal('菜单效果预览',`<p class="pc-preview-note">当前草稿${employeeId?' · '+esc(stores.find(s=>s.id===storeId)?.title):''}；仅展示权限，不执行真实业务操作。</p><div data-preview>${previewEditor()}</div>`,()=>true,'关闭');dialog.classList.add('pc-preview');
    const area=dialog.querySelector<HTMLElement>('[data-preview]')!;
    area.addEventListener('click',ev=>{const target=(ev.target as Element).closest<HTMLElement>('[data-page],[data-group],[data-demo]');if(!target)return;if(target.hasAttribute('data-demo'))return;ev.preventDefault();if(target.dataset.page){previewPage=target.dataset.page;previewGroup='';}if(target.dataset.group)previewGroup=target.dataset.group;const scroll=new Map([...area.querySelectorAll<HTMLElement>('[data-scroll]')].map(el=>[el.dataset.scroll!,el.scrollTop]));const expanded=new Map([...area.querySelectorAll<HTMLDetailsElement>('[data-menu-node]')].map(el=>[el.dataset.menuNode!,el.open]));area.innerHTML=previewEditor();for(const el of area.querySelectorAll<HTMLElement>('[data-scroll]'))el.scrollTop=el.dataset.scroll==='settings'?0:scroll.get(el.dataset.scroll!)??0;for(const el of area.querySelectorAll<HTMLDetailsElement>('[data-menu-node]'))if(expanded.has(el.dataset.menuNode!))el.open=expanded.get(el.dataset.menuNode!)!;
      // Replaced buttons lose focus to body: keep Escape inside the preview dialog.
      [...area.querySelectorAll<HTMLButtonElement>('[data-page],[data-group]')].find(b=>target.dataset.group?b.dataset.group===previewGroup:b.dataset.page===previewPage)?.focus({preventScroll:true});
    });
    area.addEventListener('input',ev=>{if((ev.target as HTMLElement).hasAttribute('data-menu-search')){previewSearch=(ev.target as HTMLInputElement).value;const pos=(ev.target as HTMLInputElement).selectionStart;area.innerHTML=previewEditor();const input=area.querySelector<HTMLInputElement>('[data-menu-search]')!;input.focus();input.setSelectionRange(pos,pos);}});
  }
  function staffAccountActions(e:Employee,login:ReturnType<typeof listStaffLoginAccounts>[number]|undefined):string {
    return `<div class="pc-actions" data-staff-account="${esc(e.id)}">
      ${e.status==='pending'||e.status==='revoked'?btn('重发演示邀请','resend'):''}
      ${e.status==='pending'?btn('撤销邀请','revoke','danger')+btn('演示接受邀请','accept-invite'):''}
      ${e.status==='enabled'||e.status==='disabled'?btn(e.status==='enabled'?'停用账号':'启用账号','toggle-account'):''}
      ${e.status==='disabled'&&login&&!login.enabled?btn('删除账号','delete-account','danger'):''}
    </div>`;
  }
  function staffSecurityContent(e:Employee):string {
    const login=listStaffLoginAccounts().find(account=>account.employeeId===e.id);
    return `<section class="pc-card pc-staff-security-panel"><h2>登录账号</h2>${accountNotice?`<p role="status">${esc(accountNotice)}</p>`:''}<dl><dt>登录邮箱</dt><dd>${esc(e.email)||'—'}</dd><dt>账号状态</dt><dd>${accountStatus(e,login)}</dd></dl>${staffAccountActions(e,login)}</section>`;
  }
  function handleStaffSecurity(action:string,e:Employee):void {
    const id=e.id;
    try{switch(action){
      case 'accept-invite':case 'resend':case 'revoke':{
        if(dirty)throw Error('请先保存或取消当前员工的授权草稿');
        const accepting=action==='accept-invite';
        modal(accepting?'演示接受邀请':action==='resend'?'重发演示邀请':'撤销邀请',accepting?`<label>登录密码<input name="password" type="password" required minlength="6" autocomplete="new-password"></label><label>确认密码<input name="confirmPassword" type="password" required minlength="6" autocomplete="new-password"></label>`:'<p>仅更新本地演示邀请，不发送真实邮件。</p>',d=>{
          state=openCenterAccount(state,e.id,{name:e.name,email:e.email,password:accepting?field(d,'password'):'',confirmPassword:accepting?field(d,'confirmPassword'):'',method:'invite'},actor(),accepting?'accept':action==='resend'?'resend':'revoke');draft=structuredClone(state);render();return true;
        },accepting?'设置密码并启用':'确认');break;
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
        modal(actionLabel+'账号',`<p>确认${actionLabel} <strong>${esc(e.name)}</strong> 的登录账号？</p><p>角色及门店范围保留，确认后立即更新本地账号状态。</p>`,()=>{
          state=openCenterAccount(state,e.id,{name:e.name,email:e.email,password:'',confirmPassword:'',method:'password'},actor(),'toggle');draft=structuredClone(state);accountNotice=`${e.name}的登录账号已${actionLabel}。`;render();return true;
        });break;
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
      if(b.dataset.roleDefaultStores){editRoleDefaultStores(b.dataset.roleDefaultStores);return;}
      if(b.dataset.viewBindingStores){showBindingStores(b.dataset.viewBindingStores);return;}
      if(b.dataset.viewRole){showRolePermissions(b.dataset.viewRole);return;}
      if(b.dataset.members){modal('角色成员',state.employees.filter(e=>e.bindings.some(x=>x.roleId===b.dataset.members)).map(e=>`<p>${link(esc(e.name),`/permissions/staff/${encodeURIComponent(e.id)}`)}</p>`).join('')||'<p>暂无成员</p>',()=>true,'关闭');return;}
      if(b.dataset.delete){const id=b.dataset.delete, members=roleBoundEmployees(state,id);if(members.length){modal('暂不能删除角色',`<p>当前角色已被以下 ${members.length} 位员工绑定，请先解除角色分配，再删除角色。</p><ul>${members.map(e=>`<li>${esc(e.name)}${e.email?`（${esc(e.email)}）`:''}</li>`).join('')}</ul>`,()=>true,'知道了');return;}modal('删除角色','<p>删除后无法恢复，确定删除此角色？</p>',()=>{const next=deleteUnassignedRole(state,id);commit(next,id,'删除角色');return true;},'删除');return;}
      if(b.dataset.removeExtraStore){removeExtraStores([b.dataset.removeExtraStore]);return;}
      if(b.dataset.viewStaffStores){
        const staff=state.employees.find(item=>item.id===b.dataset.viewStaffStores);
        if(!staff)return;
        const extra=b.dataset.storeSource==='extra';
        const lists=staffStoreLists(staff);
        const items=extra?lists.extra:lists.role;
        const title=extra?'账号单独授权门店':'角色授权门店';
        showStoreList(title,`<p>员工：<strong>${esc(staff.name)}</strong></p><p>共 ${items.length} 家门店</p>`,items,`<p class="pc-empty">该账号暂无${title}</p>`);
        return;
      }
      if(b.dataset.viewRoleStores){
        const current=state.roles.find(item=>item.id===b.dataset.viewRoleStores);
        if(current)showConfiguredRoleStores(current);
        return;
      }
      if(b.dataset.removeBinding){const binding=employee()?.bindings.find(x=>x.id===b.dataset.removeBinding);if(!binding)return;modal('解除角色授权',`<p>员工：${esc(employee()!.name)}</p><p>解除角色：${esc(draft.roles.find(r=>r.id===binding.roleId)?.name??'已失效角色')}</p>${renderScope(roleBindingScope(binding,draft.roles.find(r=>r.id===binding.roleId)),stores,true)}`,()=>{const current=employee()!;current.bindings=current.bindings.filter(x=>x.id!==binding.id);mark();render();return true;},'解除角色');return;}
      switch(b.dataset.do){
        case 'reset-staff-filters':
          query=filter='';render();root.querySelector<HTMLInputElement>('[data-query]')?.focus();break;
        case 'reset-audit-filters':
          query=auditType=auditFrom=auditTo='';
          root.querySelector<HTMLDetailsElement>('.pc-audit-date-range')?.removeAttribute('open');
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

        case 'back':case 'cancel':if(!hasPendingChanges()||confirm('放弃未保存的修改？')){dirty=false;leaveGuard=undefined;location.hash=roleId?'/permissions/roles':'/permissions/staff';}break;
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
  root.addEventListener('change',ev=>{
    const input=ev.target as HTMLInputElement|HTMLSelectElement;
    const filter=['data-audit-type','data-audit-from','data-audit-to'].find(attr=>input.hasAttribute(attr));
    if(!filter)return;
    if(filter==='data-audit-type')auditType=input.value;
    else if(filter==='data-audit-from')auditFrom=input.value;
    else auditTo=input.value;
    render();
    root.querySelector<HTMLElement>(`[${filter}]`)?.focus({preventScroll:true});
  });
  root.addEventListener('input',ev=>{
    const target=ev.target as HTMLInputElement;
    if(target.hasAttribute('data-role-tree-search')){roleTree.search=target.value;const pos=target.selectionStart;render();const next=root.querySelector<HTMLInputElement>('[data-role-tree-search]');next?.focus();next?.setSelectionRange(pos,pos);return;}
    if (roleId && target.matches('[data-role-name],[data-role-description]')) {
      const current=role();
      if (!current||roleView) return;
      if (target.hasAttribute('data-role-name')) current.name=target.value;
      else current.description=target.value;
      mark();
      const status=root.querySelector('.pc-role-config footer');
      if (status) status.textContent=hasPendingChanges()?'有未保存修改':'所有修改已保存';
      return;
    }
    if(!target.matches('[data-query],[data-menu-search]'))return;
    const isMenu=target.hasAttribute('data-menu-search');if(isMenu)menuSearch=target.value;else query=target.value;
    const position=target.selectionStart;render();const input=root.querySelector<HTMLInputElement>(isMenu?'[data-menu-search]':'[data-query]');input?.focus();input?.setSelectionRange(position,position);
  });
  function openRoleBatch(mode:Access):void {
    if(!pickerRole)return;
    try {
      const nodes=roleSelectionTargets(treeNodes).filter(n=>roleTree.selected.has(n.id));
      const original=treeRole();
      const candidate=structuredClone(original);
      if(!applyTreeBatch(catalog,candidate,nodes,mode))throw Error('所选项目已是目标权限');
      const changes=roleSelectionTargets(treeNodes).filter(node=>treeChanged(catalog,candidate,original,node));
      const label=(node:typeof changes[number],subject:Role)=>treeChoices(node).find(([value])=>value===treeSelection(catalog,subject,node))?.[1]??'—';
      const summary=[...new Set(changes.map(node=>label(node,candidate)))].map(status=>status+' '+changes.filter(node=>label(node,candidate)===status).length+' 项').join(' · ');
      const changedIds=new Set(changes.map(node=>node.id));
      const rows=treeNodes.map(category=>{
        const items=roleSelectionTargets([category]).filter(node=>changedIds.has(node.id));
        if(!items.length)return '';
        return `<tbody><tr class="pc-batch-group"><th colspan="3" scope="rowgroup">${esc(category.title)} · ${items.length} 项</th></tr>`+items.map(node=>`<tr><th scope="row">${esc(roleTreePath(treeNodes,node.id))}</th><td>${esc(label(node,original))}</td><td>${esc(label(node,candidate))}</td></tr>`).join('')+'</tbody>';
      }).join('');
      const confirmation=modal('批量设置权限',`<p>实际变更 ${changes.length} 项。确认后更新权限选择。</p><p>${esc(summary)}</p><div class="pc-batch-preview"><table><thead><tr><th>权限项目</th><th>变更前</th><th>变更后</th></tr></thead>${rows}</table></div>`,()=>{
        pickerRole=candidate;
        render();
        return true;
      },'确认');
      confirmation.classList.add('pc-batch-dialog');return;
    } catch(error){
      modal('批量设置暂不可应用',`<p>${esc((error as Error).message)}</p>`,()=>true,'返回调整');
    }
  }
  root.addEventListener('change',ev=>{const target=ev.target as HTMLSelectElement;
    if(roleId&&!roleView&&role())try{
      if(target.hasAttribute('data-role-tree-batch-mode')){
        const mode=target.value;
        target.value='';
        if(mode==='hidden'||mode==='read'||mode==='edit')openRoleBatch(mode);
        return;
      }
      if(target.hasAttribute('data-role-tree-grant')){const n=treeNode(target.dataset.roleTreeGrant!);if(n&&applyTreeChoice(catalog,treeRole(),n,target.value as Access)&&!pickerRole)mark();render();root.querySelector<HTMLElement>('[data-role-tree-grant="'+CSS.escape(n?.id??'')+'"]')?.focus({preventScroll:true});return;}
      if(target.hasAttribute('data-role-tree-filter')){const checked=(target as unknown as HTMLInputElement).checked;if(target.dataset.roleTreeFilter==='granted')roleTree.onlyGranted=checked;else roleTree.onlyChanged=checked;render();root.querySelector<HTMLElement>('[data-role-tree-filter="'+target.dataset.roleTreeFilter+'"]')?.focus({preventScroll:true});return;}
      if(target.hasAttribute('data-role-tree-category-select')){const n=treeNode(target.dataset.roleTreeCategorySelect!);if(n)toggleRoleSelection(treeNodes,[n],roleTree.selected,(target as unknown as HTMLInputElement).checked);render();root.querySelector<HTMLElement>('[data-role-tree-category-select="'+CSS.escape(n?.id??'')+'"]')?.focus({preventScroll:true});return;}
      if(target.hasAttribute('data-role-tree-select')){const id=target.dataset.roleTreeSelect!;const n=treeNode(id);if(n)toggleRoleSelection(treeNodes,[n],roleTree.selected,(target as unknown as HTMLInputElement).checked);render();root.querySelector<HTMLElement>('[data-role-tree-select="'+CSS.escape(id)+'"]')?.focus({preventScroll:true});return;}
      if(target.hasAttribute('data-role-tree-select-all')){const checked=(target as unknown as HTMLInputElement).checked;toggleRoleSelection(treeNodes,visibleRoleTree(catalog,treeRole(),pickerRole?role()!:originalRole(),roleTree).nodes,roleTree.selected,checked);render();root.querySelector<HTMLElement>('[data-role-tree-select-all]')?.focus({preventScroll:true});return;}
    }catch(e){render();error((e as Error).message);return;}
    if(target.hasAttribute('data-store')){storeId=target.value;render();}if(target.hasAttribute('data-status')){filter=target.value;render();}});
  render();
  if(roleId&&!roleView&&path.startsWith('/permissions/roles/edit/'))openRolePicker();
  if(roleId&&!roleView&&path.endsWith('/stores')&&!path.endsWith('/section/stores'))editRoleDefaultStores(roleId);
}
import {assertSettingChoice} from './center-setting-levels';
