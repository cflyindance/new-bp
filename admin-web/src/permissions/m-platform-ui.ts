import {cardActionLabel} from './permission-card-actions';
import {permissionFilter,bindPermissionFilters} from './permission-filter';
import {bindMRoleWorkspace} from './m-role-workspace';
import {openMerchantScopeList,merchantScopeRows,merchantScopeCount} from './provider-merchant-scopes';
import {mRoleRecordsPath} from './permission-audit-domain';
import {accountOpeningFields,accountPasswordFields,bindAccountOpening,invitationStatus} from './account-opening-ui';
import {ROLE_LIST_CREATE_LABEL, ROLE_ACTION_LABELS, renderRoleActions, renderRoleListTable, renderRoleMemberCount, uniqueRoleEmployeeIds, openRoleMembersDialog} from './role-list-ui';
import {renderStandalonePageHeader} from '../ui/standalone-page-header';
import {bindEmployeeAccess} from './employee-access-ui';
import {employeeAccessRoute,providerEmployeeScope,providerRoleLabel} from './employee-access-domain';
import {getEnterpriseMerchantSnapshotForAuthorization} from '../config/enterprise-merchant-store';
import {readProviderState} from './provider-access-store';
import { bindPermissionAudit } from './permission-audit-ui';
import {bindProviderAccess} from './provider-access-ui';
import {mGrantChanges,mRoleName,openMPermissionComparison} from './m-permission-comparison';
import './center.css';
import './m-platform.css';
import {buildMEditorCatalog,mEditorValue,renderMRolePermissionEditor} from './m-platform-editor';
import {buildMCheckboxTree,mCheckboxPresentation,applyMCheckboxChoice,applyMCheckboxBatch} from './m-role-checkbox-tree';
import {renderPermissionCheckboxTree,visiblePermissionCheckboxTree} from './center-role-tree';
import {createRoleTreeState,flattenRoleTree,type RoleTreeState} from './center-role-tree-model';
import {bindPermissionCheckboxTree,initializePermissionTree,refreshPermissionTreeChecks,selectEffectivePermissions} from './permission-checkbox-controls';
import { PERMISSION_ROLE_LABELS, M_MODULES, M_PAGES, M_RESOURCES, mModuleKey, mPageKey, mActionKey, type MAccess } from './m-platform-catalog';
import { mResolve, mRoleState, type MRole, type MState } from './m-platform-domain';
import { currentMAccess, currentMAccount, readMState, saveMState, requireMAction } from './m-platform-store';
import * as accounts from './enterprise-staff-account-store';
import {canDeleteMStaffAccount,deleteDisabledMStaffAccount,saveMAccountChange} from './m-platform-account-actions';
import {ensureMStaffAccountScenarios,mStaffAccountMethod,mStaffAccountName} from './m-staff-account-scenarios';
export const mEsc = (value: unknown): string => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const prefix = '/m-platform/permissions';
let canLeave: (() => boolean) | undefined;
let editorHash = '';
let savedEditor: { path: string; tree: RoleTreeState } | undefined;
window.addEventListener('beforeunload', event => { if (canLeave) { event.preventDefault(); event.returnValue = ''; } });
window.addEventListener('hashchange', event => {
  if (canLeave && !canLeave()) { event.stopImmediatePropagation(); history.replaceState(null, '', editorHash); return; }
  canLeave = undefined;
}, true);
export function renderMCenter(path: string): string {
  return `<div class="pc mp-center" id="m-permission-center" data-path="${mEsc(path)}"><p class="pc-empty">正在加载权限中心…</p></div>`;
}
export function bindMCenter(onMount: () => void): void {
  const root = document.getElementById('m-permission-center');
  if (!root) return;
  const host: HTMLElement = root;
  const roleRecords=/^\/m-platform\/permissions\/(roles|provider-roles)\/([^/?]+)\/records$/.exec((root.dataset.path??'').split('?')[0]);
  if(roleRecords){
    const type=roleRecords[1]==='roles'?'m':'provider';
    let roleId:string;
    try{roleId=decodeURIComponent(roleRecords[2]);}
    catch{host.innerHTML='<p class="pc-empty">角色不存在</p>';return;}
    bindPermissionAudit(host,undefined,{type,roleId});
    return;
  }
  if(bindMRoleWorkspace(root,root.dataset.path??'',guard=>{canLeave=guard;editorHash=location.hash;},'m'))return;
  const recordsPath=/^\/m-platform\/permissions\/staff\/([^/?]+)\/records$/.exec((root.dataset.path??'').split('?')[0]);
  if(recordsPath){
    let id:string;
    try{id=decodeURIComponent(recordsPath[1]);}catch{host.innerHTML='<p class="pc-empty">员工不存在</p>';return;}
    const account=accounts.listStaffLoginAccounts().find(item=>item.employeeId===id);
    if(!account){host.innerHTML='<p class="pc-empty">员工不存在</p>';return;}
    bindPermissionAudit(host,{id,name:mStaffAccountName(account)});
    return;
  }
  const employeeRoute=employeeAccessRoute(root.dataset.path??'');
  if(employeeRoute){try{bindEmployeeAccess(root,employeeRoute.id,employeeRoute.preview,guard=>{canLeave=guard;editorHash=location.hash;});}catch(e){root.textContent=(e as Error).message;}return;}
  if((root.dataset.path??'').split('?')[0].endsWith('/change-log')){bindPermissionAudit(root);return;}
  if((root.dataset.path??'').includes('/provider-roles')||(root.dataset.path??'').endsWith('/merchant-access')){try{bindProviderAccess(root,root.dataset.path??'',guard=>{canLeave=guard;editorHash=location.hash;});}catch(e){root.textContent=(e as Error).message;}return;}
  let state: MState;
  try { state = readMState(); } catch { host.innerHTML = '<p class="pc-error">权限数据无法读取，请保留原数据并联系管理员。</p>'; return; }
  const path = (host.dataset.path ?? '').split('?')[0];
  const roleView = new URLSearchParams(location.hash.split('?')[1]??'').get('view')==='effective';
  const restoredEditor = savedEditor?.path === path ? savedEditor : undefined;
  savedEditor = undefined;
  const decodeId = (id: string) => { try { return decodeURIComponent(id); } catch { return id; } };
  const staffView = path.includes('/staff');
  const roleId = path.startsWith(`${prefix}/roles/edit/`) ? decodeId(path.slice(`${prefix}/roles/edit/`.length)) : '';
  const employeeId = path.startsWith(`${prefix}/staff/`) ? decodeId(path.slice(`${prefix}/staff/`.length)) : '';
  let draft = structuredClone(state), dirty = false, selected = mModuleKey(M_MODULES[0].id), preview = roleView, query = '', editingSelection = selected, accountFilter = '', methodFilter = '', providerRoleFilter = '', accountNotice = '', seedFailure = '';
  let staffPage=0,staffPageSize=20;
  const role = () => draft.roles.find(r => r.id === roleId);
  const originalRole = () => state.roles.find(r => r.id === roleId)!;
  const account = () => accounts.listStaffLoginAccounts().find(a => a.employeeId === employeeId);
  const allowed = (page: string, action: string) => currentMAccess(mActionKey(page, action)) === 'edit';
  const button = (text: string, attr: string, enabled = true, primary = false) => `<button type="button" ${attr} ${enabled ? '' : 'disabled title="暂无操作权限"'} class="${primary ? 'primary' : ''}">${mEsc(text)}</button>`;
  if(path===prefix+'/staff'&&allowed('staff','account')){
    try{ensureMStaffAccountScenarios();}
    catch{seedFailure='部分账号场景暂未加载，请刷新后重试。';}
  }
  const members = (id: string) => draft.employees.filter(e => e.roleIds.includes(id));
  function mark(): void {
    const before = state.roles.find(r => r.id === roleId)?.grants ?? {}, after = role()?.grants ?? {};
    dirty = [...new Set([...Object.keys(before), ...Object.keys(after)])].some(key => (before[key] ?? 'hidden') !== (after[key] ?? 'hidden'));
    editorHash = location.hash;
    canLeave = dirty ? () => confirm('有未保存的修改，确定放弃并离开？') : undefined;
  }
  function persist(action: string, object: string, gate: [string, string], next = draft): void {
    state = saveMState(next, action, object, gate); draft = structuredClone(state); dirty = false; canLeave = undefined;
  }
  function error(message: string): void { const target = host.querySelector<HTMLElement>('[data-mp-error]'); if (target) target.textContent = message; }
  const access = (key: string): MAccess => roleId && role() ? mResolve(mRoleState(role()!), 'preview', key) : mResolve(draft, employeeId, key, account()?.enabled === true);
  const roleName = (role: MRole) => mRoleName(role.id,role.name);
  const permissionCount = (role: MRole) => {
    const effective = mRoleState(role);
    return [...M_RESOURCES.keys()].filter(key=>M_RESOURCES.get(key)?.kind!=='module'&&mResolve(effective,'preview',key)!=='hidden').length;
  };
  const editorCatalog = buildMEditorCatalog();
  const treeNodes=roleId?buildMCheckboxTree(editorCatalog):[];
  const treeState=restoredEditor?.tree??createRoleTreeState();
  const seenKeys=new Set<string>(),sharedKeys=new Set<string>();
  for(const node of flattenRoleTree(treeNodes))if(node.key){
    if(seenKeys.has(node.key))sharedKeys.add(node.key);
    seenKeys.add(node.key);
  }
  const presentation=()=>mCheckboxPresentation(role()!,originalRole(),sharedKeys);
  const visibleNodes=()=>visiblePermissionCheckboxTree(treeNodes,treeState,presentation()).nodes;
  const mayDefault=(key:string)=>currentMAccess(key)!=='hidden';
  const isEditing=()=>!!role()&&!preview&&!roleView&&allowed('roles','edit');
  if(role()&&!restoredEditor)initializePermissionTree(treeNodes,treeState,presentation().effective);
  function refreshSavedSelection(previous:MRole):void {
    selectEffectivePermissions(treeNodes,treeState,presentation().effective,mCheckboxPresentation(previous,previous,sharedKeys).effective);
    savedEditor={path,tree:treeState};
    onMount();
  }
  function editor(): string {
    if(isEditing())return renderPermissionCheckboxTree(treeNodes,treeState,presentation());
    if (preview || employeeId || roleId) {
      const keys = [...editorCatalog.resources.values()].filter(r => r.type !== 'action' && mEditorValue(editorCatalog,r.key,access) !== 'hidden').map(r => r.key);
      if (!keys.includes(selected)) selected = keys[0] ?? '';
    }
    return renderMRolePermissionEditor({catalog:editorCatalog,selected,preview:preview||!!employeeId||!!roleId,
      readonly:preview||!!employeeId||!allowed('roles','edit'),search:query,
      own:key=>role()?.grants[key]??'hidden',value:access});
  }
  function staffAccountActions(account:accounts.StaffLoginAccount):string {
    const canOperate=allowed('staff','account'),id=mEsc(account.id);
    const item=(icon:Parameters<typeof cardActionLabel>[0],text:string,attribute:string,danger=false)=>
      '<button type="button" '+attribute+'="'+id+'" '+(canOperate?'':'disabled title="暂无操作权限"')+(danger?' class="danger"':'')+'>'+cardActionLabel(icon,text)+'</button>';
    const edit=item('edit','编辑账号','data-mp-account');
    if(account.invitation){
      const resend=item('send','重发邀请','data-mp-invite-resend');
      return invitationStatus(account)==='待接受邀请'
        ?edit+resend+item('disable','撤销邀请','data-mp-invite-revoke')+item('enable','模拟接受邀请','data-mp-invite-accept')
        :edit+resend;
    }
    return edit+item('permissions','重置密码','data-mp-account-reset')
      +item(account.enabled?'disable':'enable',account.enabled?'停用':'启用','data-mp-toggle')
      +(canOperate&&canDeleteMStaffAccount(account)?'<div class="pc-card-action-divider" aria-hidden="true"></div>'+item('remove','删除账号','data-mp-account-delete',true):'');
  }
  function recentChanges():string {
    return `<table><thead><tr><th scope="col">时间</th><th scope="col">操作人</th><th scope="col">操作</th><th scope="col">变更对象</th></tr></thead><tbody>${state.logs.slice(0,5).map(log=>{
      const preset=log.id.startsWith('m-demo-log-');
      return `<tr><td>${mEsc(new Date(log.at).toLocaleString())}</td><td>${mEsc(preset?'系统':log.actor)}</td><td>${mEsc(preset?log.action.replace(/^演示[：:]\s*/,''):log.action)}</td><td>${mEsc(preset?log.object.replace(/^演示[·：:]\s*/,''):log.object)}</td></tr>`;
    }).join('')||'<tr><td colspan="4" class="pc-empty">暂无变更记录</td></tr>'}</tbody></table>`;
  }
  function render(): void {
    const positions = [...host.querySelectorAll<HTMLElement>('[data-scroll]')].map(el => [el.dataset.scroll!, el.scrollTop] as const);
    const message = '<p class="pc-error" data-mp-error role="alert"></p>';
    if (roleId || employeeId) {
      const object = roleId ? role() : account();
      if (!object) { host.innerHTML = renderStandalonePageHeader({titleHtml:'角色或员工不存在',backHtml:button('返回','data-mp-do="back"')}); return; }
      const name = roleId ? roleName(role()!) : account()!.employeeName;
      host.innerHTML = `<div class="pc-full">${renderStandalonePageHeader({className:'pc-heading',titleHtml:mEsc(name),backHtml:button('返回','data-mp-do="back"'),subtitleHtml:`<span class="pc-tag">${roleView?'查看权限':'编辑权限'}</span>`,actionsHtml:roleId ? (roleView||!allowed('roles','edit') ? (roleView&&allowed('roles','edit')?`<a class="pc-link" href="#${path}">编辑权限</a>`:'') : button(preview ? '返回编辑' : '查看菜单效果', 'data-mp-do="preview"')+(preview?'':button('取消','data-mp-do="back"')+button('保存更改','data-mp-do="save-grants"',dirty,true))) : button('分配角色', `data-mp-assign="${mEsc(employeeId)}"`, allowed('staff', 'assign'))})}${message}${employeeId ? `<div class="mp-role-summary">${(draft.employees.find(e => e.id === employeeId)?.roleIds ?? []).map(id => `<span class="pc-tag">${mEsc(draft.roles.find(r => r.id === id)?.name ?? '失效角色')}</span>`).join('') || '尚未分配角色'}${account()?.enabled ? '' : '<span class="pc-tag">账号已停用，全部权限不生效</span>'}</div>` : ''}<div class="pc-content">${editor()}</div><footer class="pc-footer"><span role="status">${dirty ? '有未保存的修改' : restoredEditor ? '保存成功' : '所有修改已保存'}</span></footer></div>`;
    } else if (path.endsWith('/roles') || path.endsWith('/roles/new')) {
      const rows = state.roles.filter(r=>roleName(r).toLowerCase().includes(query.trim().toLowerCase())).map(r => {
        const employeeIds = uniqueRoleEmployeeIds(members(r.id).map(e => e.id));
        return `<tr><td><strong>${mEsc(roleName(r))}</strong>${r.system ? '<span class="pc-tag">系统角色</span>' : ''}</td><td>${mEsc(r.description) || '—'}</td><td><a class="pc-link" href="#${prefix}/roles/edit/${encodeURIComponent(r.id)}?view=effective" aria-label="查看${mEsc(roleName(r))}的权限">${permissionCount(r)} 项</a></td><td>${renderRoleMemberCount(employeeIds.length, `data-mp-members="${mEsc(r.id)}"`, roleName(r))}</td><td>${renderRoleActions({
          permissions: `<a class="pc-link" href="#${prefix}/roles/edit/${encodeURIComponent(r.id)}">编辑权限</a>`,
          edit: button(ROLE_ACTION_LABELS.edit, `data-mp-edit="${mEsc(r.id)}"`, allowed('roles', 'edit')),
          copy: button(ROLE_ACTION_LABELS.copy, `data-mp-copy="${mEsc(r.id)}"`, allowed('roles', 'create')),
          changes: currentMAccess(mPageKey('permission-log')) !== 'hidden' ? button(ROLE_ACTION_LABELS.changes, `data-role-audit-open="${mEsc(r.id)}"`) : '',
          delete: button(ROLE_ACTION_LABELS.delete, `data-mp-delete="${mEsc(r.id)}"`, allowed('roles', 'delete') && !r.system),
        })}</td></tr>`;
      }).join('');
      host.innerHTML = `<header class="pc-heading permission-role-list-heading"><h1>${PERMISSION_ROLE_LABELS.platformTitle}</h1></header><div class="pc-toolbar mp-list-toolbar"><input data-mp-role-search aria-label="搜索角色" placeholder="搜索角色名称" value="${mEsc(query)}">${button(ROLE_LIST_CREATE_LABEL, 'data-mp-do="new-role"', allowed('roles', 'create'), true)}</div>${message}${renderRoleListTable(rows,!!query.trim())}`;
    } else if (staffView) {
      let providerState:ReturnType<typeof readProviderState>|undefined;
      const providerVisible=currentMAccess(mPageKey('provider-roles'))!=='hidden';
      if(providerVisible)try{providerState=readProviderState();}catch{/* Keep the independent M dimension available. */}
      const statuses=['已启用','已停用','待接受邀请','邀请已撤销','邀请已过期'];
      const staffAccounts = accounts.listStaffLoginAccounts();
      const providerScopes = new Map(staffAccounts.map(account => [
        account.employeeId, providerState ? providerEmployeeScope(providerState, account.employeeId) : undefined,
      ]));
      const rows=staffAccounts.filter(a=>
        (!providerState || !providerRoleFilter || providerScopes.get(a.employeeId)?.roles.has(providerRoleFilter)) &&
        (!accountFilter||invitationStatus(a)===accountFilter)&&(!methodFilter||mStaffAccountMethod(a)===methodFilter)&&
        `${a.employeeId} ${mStaffAccountName(a)} ${a.loginEmail}`.toLowerCase().includes(query.trim().toLowerCase()));
      const pages=Math.max(1,Math.ceil(rows.length/staffPageSize));
      staffPage=Math.min(staffPage,pages-1);
      const start=Math.max(0,Math.min(staffPage-2,pages-5));
      const pageNumbers=Array.from({length:Math.min(5,pages)},(_,index)=>start+index);
      host.classList.add('pc-merchant-aligned');
      host.dataset.mbList='page';
      host.innerHTML = `<header class="pc-heading"><h1>员工与账号</h1></header><div class="pc-toolbar pc-prototype-toolbar mp-list-toolbar"><div class="pc-actions"><div class="pc-prototype-search"><input type="search" data-mp-staff-search aria-label="搜索员工" value="${mEsc(query)}" placeholder="姓名、工号或邮箱"></div>${permissionFilter('mp-status','账号状态',accountFilter,[['','全部'],...statuses.map(status=>[status,status] as const)])}${permissionFilter('mp-method','开通方式',methodFilter,[['','全部'],['邮箱邀请','邮箱邀请'],['设置密码','设置密码'],['—','未知']])}${providerState?permissionFilter('mp-provider-role','商户访问角色',providerRoleFilter,[['','全部'],...providerState.roles.map(role=>[role.id,providerRoleLabel(role)] as const)]):''}<button type="button" class="pc-picker-reset" data-mp-reset-filters>↻ 重置</button></div>${button('新增员工账号', 'data-mp-do="new-account"', allowed('staff', 'account'), true)}</div>${message}${accountNotice?`<p class="pc-notice" role="status">${mEsc(accountNotice)}</p>`:''}${seedFailure?`<p class="pc-error" role="alert">${mEsc(seedFailure)}</p>`:''}<div class="pc-staff-cards-scroll"><ul class="pc-staff-cards">${rows.slice(staffPage*staffPageSize,(staffPage+1)*staffPageSize).map(a=>{
        const employeePath=prefix+'/staff/'+encodeURIComponent(a.employeeId);
        const roles=(state.employees.find(e=>e.id===a.employeeId)?.roleIds??[]).map(id=>state.roles.find(r=>r.id===id));
        const method=mStaffAccountMethod(a);
        const scope=providerScopes.get(a.employeeId);
        const unavailable=providerVisible?'数据读取失败':'无查看权限';
        const providerRoles=scope ? (scope.system?'系统管理员':[...scope.roles.values()].map(mEsc).join('、')||'未配置') : unavailable;
        const summary=(extra=false)=>{
          if(!scope)return unavailable;
          const sources=extra?scope.extras:scope;
          const ranges=[{mode:'brands' as const,ids:[...sources.brands.keys()]},{mode:'stores' as const,ids:[...sources.stores.keys()]}];
          const label=scope.system?(extra?'0 家':'全部品牌／门店'):merchantScopeCount(ranges);
          return `<button type="button" data-mp-scope-employee="${mEsc(a.employeeId)}" data-mp-scope-source="${extra?'extra':'role'}" data-mp-scope-kind="all" aria-label="${mEsc(mStaffAccountName(a))} · ${extra?'账号单独授权商户':'角色授权商户'}">${label}</button>`;
        };
        const name=mEsc(mStaffAccountName(a)), email=mEsc(a.loginEmail), status=invitationStatus(a);
        const menuId='m-staff-menu-'+encodeURIComponent(a.employeeId);
        const records=currentMAccess(mPageKey('permission-log'))!=='hidden'?`<a class="pc-link" href="#${employeePath}/records">${cardActionLabel('records','变更记录')}</a>`:'';
        const platformRoles=roles.map(r=>r?mEsc(roleName(r)):'失效角色').join('、')||'未授权';
        return `<li class="pc-staff-card"><div class="pc-staff-card-header"><div class="pc-staff-card-identity"><span class="pc-staff-card-avatar" aria-hidden="true">${mEsc(Array.from(mStaffAccountName(a))[0])}</span><div class="pc-staff-card-heading"><strong class="pc-staff-card-name">${name}</strong><div class="pc-staff-card-meta"><span class="pc-staff-card-email" title="${email}">${email}</span><span>${mEsc(a.employeeId)}</span><span class="pc-staff-card-method">${method}</span></div></div></div><div class="pc-card-actions"><button type="button" class="pc-card-more" popovertarget="${menuId}" aria-label="${name}的更多操作">⋯</button><div id="${menuId}" class="pc-card-menu" popover="auto"><a class="pc-link" href="#${employeePath}/roles">${cardActionLabel('permissions','管理授权')}</a>${records}${staffAccountActions(a)}</div></div></div><dl class="pc-staff-card-info"><div><dt>账号状态</dt><dd><span class="pc-staff-status" data-tone="${status==='已启用'?'success':status==='待接受邀请'?'pending':'neutral'}">${mEsc(status)}</span></dd></div><div><dt>角色授权商户</dt><dd>${summary()}</dd></div><div><dt>账号单独授权商户</dt><dd>${summary(true)}</dd></div></dl><ul class="pc-staff-card-roles" aria-label="员工角色"><li>平台管理 · ${platformRoles}</li><li>商户访问 · ${providerRoles}</li></ul></li>`;
      }).join('')||'<li class="pc-empty">暂无匹配员工</li>'}</ul></div><nav class="pc-prototype-pagination" aria-label="分页"><span>共 ${rows.length} 条</span><div><button type="button" data-mp-staff-page="${staffPage-1}" aria-label="上一页" ${staffPage===0?'disabled':''}>‹</button>${pageNumbers.map(index=>`<button type="button" data-mp-staff-page="${index}" ${index===staffPage?'aria-current="page"':''}>${index+1}</button>`).join('')}<button type="button" data-mp-staff-page="${staffPage+1}" aria-label="下一页" ${staffPage+1>=pages?'disabled':''}>›</button><select data-mp-staff-size aria-label="每页条数">${[20,50,100].map(size=>`<option value="${size}" ${size===staffPageSize?'selected':''}>${size} 条/页</option>`).join('')}</select></div></nav>`;
    } else {
      const stats = [['角色', state.roles.length], ['员工账号', accounts.listStaffLoginAccounts().length], ['已授权员工', state.employees.filter(e => e.roleIds.length).length], ['可授权菜单页', M_PAGES.length]];
      host.innerHTML = `<header class="pc-heading"><h1>权限总览</h1></header>${message}<div class="pc-stats mp-overview-stats">${stats.map(([label, count]) => `<div class="pc-card">${label}<strong>${count}</strong></div>`).join('')}</div>${currentMAccess(mPageKey('permission-log'))==='hidden'?'':`<section class="pc-card"><header class="pc-toolbar"><h2>最近变更</h2><a class="pc-link" href="#${prefix}/change-log?type=m">查看全部记录</a></header>${recentChanges()}</section>`}`;
    }
    host.querySelectorAll<HTMLButtonElement>('[data-mp-staff-page]').forEach(button=>button.onclick=()=>{
      staffPage=Number(button.dataset.mpStaffPage);render();host.closest('main')?.scrollTo(0,0);
    });
    const perPage=host.querySelector<HTMLSelectElement>('[data-mp-staff-size]');
    if(perPage)perPage.onchange=()=>{staffPageSize=Number(perPage.value);staffPage=0;render();host.closest('main')?.scrollTo(0,0);};
    bindPermissionFilters(host,(id,value)=>{
      if(id==='mp-status')accountFilter=value;
      else if(id==='mp-method')methodFilter=value;
      else if(id==='mp-provider-role')providerRoleFilter=value;
      staffPage=0;
      render();
    });
    host.querySelector<HTMLButtonElement>('[data-mp-reset-filters]')?.addEventListener('click',()=>{
      query=accountFilter=methodFilter=providerRoleFilter='';staffPage=0;render();
      host.querySelector<HTMLElement>('[data-mp-staff-search]')?.focus();
    });
    if(isEditing())refreshPermissionTreeChecks(host,treeNodes,visibleNodes(),treeState);
    for (const [id, top] of positions) { const el = host.querySelector<HTMLElement>(`[data-scroll="${id}"]`); if (el) el.scrollTop = top; }
  }
  function dialog(title: string, body: string, save: (form: HTMLFormElement) => void, primary='保存',accountConfirmation=false): HTMLDialogElement {
    const modal = document.createElement('dialog'); modal.className = 'pc-dialog mp-permission-dialog';
    const trigger=document.activeElement;
    if(accountConfirmation)modal.classList.add('merchant-prototype-dialog','pc-account-toggle-dialog');
    modal.setAttribute('aria-label', title);
    modal.innerHTML = `<form class="pc" novalidate>${accountConfirmation?`<header class="pc-heading"><h2>${mEsc(title)}</h2></header>`:`<h2>${mEsc(title)}</h2>`}<div class="pc-form">${body}</div><p class="pc-error" role="alert"></p><footer><button type="button" data-cancel ${accountConfirmation?'data-close autofocus':''}>取消</button><button class="primary" type="submit">${mEsc(primary)}</button></footer></form>`;
    document.body.append(modal);
    modal.addEventListener('close', () => {modal.remove();if(trigger instanceof HTMLElement&&trigger.isConnected)trigger.focus();});
    modal.querySelector('[data-cancel]')!.addEventListener('click', () => modal.close());
    modal.querySelector('form')!.addEventListener('submit', event => {
      event.preventDefault();
      try { save(event.currentTarget as HTMLFormElement); modal.close(); render(); }
      catch (e) { modal.querySelector('.pc-error')!.textContent = (e as Error).message; }
    }); modal.showModal(); return modal;
  }
  const field = (label: string, name: string, value = '', type = 'text', extra = '') => `<label>${label}<input name="${name}" type="${type}" value="${mEsc(value)}" ${extra}></label>`;
  function editRole(id?: string, copy = false): void {
    requireMAction('roles', id && !copy ? 'edit' : 'create');
    const source = state.roles.find(r => r.id === id);
    dialog(copy ? '复制角色' : source ? '编辑角色' : '新建角色', field('角色名称', 'name', copy ? '' : source?.name, 'text', 'maxlength="30" required') + `<label>角色描述<textarea name="description" maxlength="160">${mEsc(source?.description)}</textarea></label>`, form => {
      const data = new FormData(form), name = String(data.get('name') ?? '').trim(), description = String(data.get('description') ?? '').trim();
      const next = structuredClone(state);
      if (source && !copy) Object.assign(next.roles.find(r => r.id === id)!, { name, description });
      else next.roles.push({ id: crypto.randomUUID(), name, description, grants: copy ? { ...source!.grants } : {} });
      persist(source && !copy ? '编辑角色' : copy ? '复制角色' : '新建角色', name, ['roles', source && !copy ? 'edit' : 'create'], next);
    });
  }
  function assign(id: string): void {
    location.hash=`${prefix}/staff/${encodeURIComponent(id)}/roles`;
  }

  function styleAccountEditor(modal:HTMLDialogElement):void {
    modal.classList.add('pc-prototype-workspace-modal','mp-account-opening-dialog');
    const form=modal.querySelector('form')!;
    const title=form.querySelector('h2')!,footer=form.querySelector('footer')!;
    const close=footer.querySelector<HTMLButtonElement>('[data-cancel]')!;
    close.textContent='×';close.setAttribute('aria-label','关闭');
    const identity=document.createElement('div');identity.className='pc-prototype-modal-heading';identity.append(close,title);
    const header=document.createElement('header');header.className='pc-heading';header.append(identity,footer.querySelector('[type=submit]')!);
    form.prepend(header);footer.remove();
  }
  const newInvitation=()=>{
    const now=Date.now();
    return {sentAt:new Date(now).toISOString(),expiresAt:new Date(now+72*60*60*1000).toISOString()};
  };
  function editAccount(id?: string): void {
    requireMAction('staff','account');
    const source=id?accounts.getStaffLoginAccountById(id):undefined;
    if(id&&!source)throw Error('员工账号不存在');
    const canCorrectEmail=!!source&&invitationStatus(source)==='待接受邀请';
    const fields=field('员工姓名','employeeName',source?.employeeName,'text','required maxlength="30"')
      +field('登录邮箱','email',source?.loginEmail,'email',source&&!canCorrectEmail?'disabled':'required');
    const body=source?fields:accountOpeningFields()+field('员工工号','employeeId','','text','required')+fields+accountPasswordFields();
    const modal=dialog(source?'编辑员工账号':'新增员工账号',body,form=>{
      const data=new FormData(form);
      const employeeId=source?.employeeId??String(data.get('employeeId')??'').trim();
      const employeeName=String(data.get('employeeName')??'').trim();
      const loginEmail=canCorrectEmail||!source?String(data.get('email')??'').trim().toLowerCase():source.loginEmail;
      const password=source?'':String(data.get('password')??'');
      const openingMethod=data.get('openingMethod')==='invite'?'invite':'password';
      const problem=accounts.validateStaffAccountInput({employeeId,employeeName,loginEmail,password,confirmPassword:String(data.get('confirmPassword')??''),requirePassword:!source&&openingMethod==='password',excludeId:source?.id});
      if(problem)throw Error(problem);
      if(employeeName.length>30)throw Error('员工姓名最多 30 字');
      const emailChanged=!!source&&loginEmail!==source.loginEmail;
      if(source&&employeeName===source.employeeName&&!emailChanged)return;
      saveMAccountChange(state,source,source?{employeeName,...(emailChanged?{loginEmail,invitation:newInvitation()}:{})}:{employeeId,employeeName,loginEmail,password:openingMethod==='invite'?'':password,openingMethod});
      state=readMState();draft=structuredClone(state);
      accountNotice=emailChanged?'登录邮箱已更正，邀请已重发':source?'账号已更新':openingMethod==='invite'?'邀请已创建':'账号已开通';
    });
    styleAccountEditor(modal);
    if(!source)bindAccountOpening(modal);
    else if(canCorrectEmail){
      const email=modal.querySelector<HTMLInputElement>('[name=email]')!;
      const submit=modal.querySelector<HTMLButtonElement>('[type=submit]')!;
      email.addEventListener('input',()=>{submit.textContent=email.value.trim().toLowerCase()!==source.loginEmail?'更正邮箱并重发邀请':'保存';});
    }
  }
  function resetAccountPassword(id:string):void {
    requireMAction('staff','account');
    const source=accounts.getStaffLoginAccountById(id);
    if(!source||source.invitation)throw Error('账号尚未开通');
    const modal=dialog('重置密码',field('新密码','password','','password','required minlength="6" autocomplete="new-password"')+field('确认密码','confirmPassword','','password','required minlength="6" autocomplete="new-password"'),form=>{
      const data=new FormData(form),password=String(data.get('password')??'');
      if(password.length<6||password!==data.get('confirmPassword'))throw Error('密码至少 6 位，且两次输入须一致');
      saveMAccountChange(state,source,{password});
      state=readMState();draft=structuredClone(state);accountNotice='密码已重置';
    },'确认重置');
    styleAccountEditor(modal);
  }
  function viewStaffScope(trigger: HTMLElement): void {
    if (currentMAccess(mPageKey('provider-roles')) === 'hidden') return;
    const employee = accounts.listStaffLoginAccounts().find(account => account.employeeId === trigger.dataset.mpScopeEmployee);
    const kind = trigger.dataset.mpScopeKind;
    if (!employee || (kind !== 'brands' && kind !== 'stores' && kind !== 'all')) return;
    const scope=providerEmployeeScope(readProviderState(),employee.employeeId),extra=trigger.dataset.mpScopeSource==='extra';
    const snapshot=getEnterpriseMerchantSnapshotForAuthorization();
    const directory={stores:snapshot.stores.map(s=>({id:s.storeId,title:s.name,brand:s.merchantId,region:s.regionId,address:s.address,postalCode:s.postalCode})),brands:snapshot.merchants.map(m=>({id:m.merchantId,name:m.name,bid:m.bid}))};
    const source=extra?scope.extras:scope;
    const ranges=[{mode:'brands' as const,ids:[...source.brands.keys()]},{mode:'stores' as const,ids:[...source.stores.keys()]}];
    const rows=merchantScopeRows(ranges,directory).map(row=>({...row,sources:[...source[row.mode].get(row.id)?.values()??[]]}));
    if(scope.system&&!extra)rows.push({mode:'brands',id:'all',name:'全部品牌／门店',code:'—',address:'—',postalCode:'—',sources:['系统管理员']});
    openMerchantScopeList((extra?'账号单独授权商户':'角色授权商户')+' · '+mStaffAccountName(employee),rows,trigger);
  }

  host.addEventListener('click', event => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('button'); if (!target || target.hasAttribute('disabled')) return;
    try {
      if (target.hasAttribute('data-mp-scope-kind')) { viewStaffScope(target); return; }
      if (target.dataset.page) { selected = target.dataset.page; render(); }
      const inviteId = target.dataset.mpInviteResend || target.dataset.mpInviteRevoke || target.dataset.mpInviteAccept;
      if (inviteId) {
        requireMAction('staff', 'account');
        const source = accounts.getStaffLoginAccountById(inviteId);
        if (!source?.invitation) throw Error('邀请不存在或已接受');
        if (target.dataset.mpInviteAccept) {
          dialog('模拟接受邀请', `<p>邀请到期时间 ${mEsc(new Date(source.invitation.expiresAt).toLocaleString())}</p>` + field('登录密码','password','','password','required minlength="6" autocomplete="new-password"') + field('确认密码','confirmPassword','','password','required minlength="6" autocomplete="new-password"'), form => {
            const latest = accounts.getStaffLoginAccountById(inviteId);
            if (!latest?.invitation || latest.loginEmail!==source.loginEmail || latest.invitation.sentAt!==source.invitation?.sentAt || latest.invitation.revoked || Date.parse(latest.invitation.expiresAt) <= Date.now()) throw Error('邀请已撤销、过期或已接受，请刷新后重试');
            const fd = new FormData(form), password = String(fd.get('password') ?? '');
            if (password.length < 6 || password !== fd.get('confirmPassword')) throw Error('密码至少 6 位，且两次输入须一致');
            saveMAccountChange(readMState(), latest, {password, enabled:true, invitation:undefined}); state=readMState(); draft=structuredClone(state);
            accountNotice='账号已启用';
          });
        } else {
          dialog(target.dataset.mpInviteRevoke ? '撤销邀请' : '重发邀请',target.dataset.mpInviteRevoke?'<p>撤销后，此邀请无法用于开通账号。</p>':'<p>重发后，邀请有效期重新计为 72 小时。</p>', () => {
            const latest=accounts.getStaffLoginAccountById(inviteId); if(!latest?.invitation) throw Error('邀请已变化，请刷新');
            saveMAccountChange(readMState(),latest,{invitation:target.dataset.mpInviteRevoke ? {...latest.invitation,revoked:true} : newInvitation()}); state=readMState(); draft=structuredClone(state);
            accountNotice=target.dataset.mpInviteRevoke?'已撤销邀请':'已重发邀请';
          },target.dataset.mpInviteRevoke?'确认撤销':'确认重发',true);
        }
        return;
      }
      if (target.dataset.mpEdit) editRole(target.dataset.mpEdit);
      if (target.dataset.mpCopy) editRole(target.dataset.mpCopy, true);
      if (target.dataset.mpAssign) assign(target.dataset.mpAssign);
      if(target.dataset.mpAccountReset)resetAccountPassword(target.dataset.mpAccountReset);
      if (target.dataset.mpAccount) editAccount(target.dataset.mpAccount);
      if(target.dataset.mpAccountDelete){
        requireMAction('staff','account');
        const id=target.dataset.mpAccountDelete;
        const account=accounts.getStaffLoginAccountById(id);
        if(!account||!canDeleteMStaffAccount(account))throw Error('仅支持删除已停用的普通账号。');
        dialog('删除账号',`<p>确定删除「${mEsc(mStaffAccountName(account))}」的账号？删除后会解除该员工的角色及商户访问授权。</p>`,()=>{
          deleteDisabledMStaffAccount(state,id);
          state=readMState();draft=structuredClone(state);accountNotice='账号已删除';
        },'确认删除',true);return;
      }
      if (target.dataset.mpToggle) {
        requireMAction('staff','account');
        const id=target.dataset.mpToggle;
        const account=accounts.getStaffLoginAccountById(id);
        if(!account||account.invitation)throw Error('账号状态已变化，请刷新后重试。');
        const verb=account.enabled?'停用':'启用', enabled=!account.enabled;
        const name=mEsc(mStaffAccountName(account));
        const message=enabled?`启用后，${name}可重新登录。`:`停用后，${name}将无法登录，已有授权保留。`;
        dialog(verb+'账号',`<p>${message}</p>`,()=>{
          const latest=accounts.getStaffLoginAccountById(id);
          if(!latest||latest.invitation||latest.enabled!==account.enabled)throw Error('账号状态已变化，请刷新后重试。');
          const isCurrent=currentMAccount()?.id===id;
          saveMAccountChange(state,latest,{enabled});state=readMState();draft=structuredClone(state);
          accountNotice=enabled?'账号已启用':'账号已停用';
          if(isCurrent)onMount();
        },'确认'+verb,true);return;
      }
      if (target.dataset.roleAuditOpen) {
        const r=state.roles.find(r=>r.id===target.dataset.roleAuditOpen);
        if(r)location.hash=mRoleRecordsPath('m',r.id);
        return;
      }
      if (target.dataset.mpMembers) {
        const r = state.roles.find(r => r.id === target.dataset.mpMembers);
        if (r) openRoleMembersDialog(r.name, members(r.id).map(e => e.id), accounts.listStaffLoginAccounts(), target);
      }
      if (target.dataset.mpDelete) {
        requireMAction('roles', 'delete');
        const r = state.roles.find(r => r.id === target.dataset.mpDelete)!;
        if (r.system) throw Error('系统角色不可删除');
        if (members(r.id).length) throw Error('该角色仍有关联员工，请先解除角色绑定');
        if (confirm(`确定删除角色“${r.name}”？`)) { const next = structuredClone(state); next.roles = next.roles.filter(role => role.id !== r.id); persist('删除角色', r.name, ['roles', 'delete'], next); render(); }
      }
      switch (target.dataset.mpDo) {
        case 'new-role': editRole(); break;
        case 'new-account': editAccount(); break;
        case 'preview':
          if (!preview) { editingSelection = selected; preview = true; }
          else { preview = false; selected = editingSelection; }
          render(); break;
        case 'back': location.hash = `${prefix}/${employeeId ? 'staff' : 'roles'}`; break;
        case 'save-grants': {
          if (!dirty||!isEditing()) break;
          const current = role()!, previous=originalRole();
          openMPermissionComparison({
            title:'确认保存更改',summary:`${roleName(current)} · 影响 ${members(roleId).length} 位已关联员工`,
            rows:mGrantChanges(state.roles.find(r=>r.id===roleId)!.grants,current.grants),
            save:()=>{persist('编辑角色权限',current.name,['roles','edit']);},
            onSaved:()=>refreshSavedSelection(previous),
          });
          break;
        }
      }
    } catch (e) { error((e as Error).message); }
  });
  host.addEventListener('change', event => {
    const select = event.target as HTMLSelectElement;
    const attr = ['data-mp-account-filter','data-mp-method-filter','data-mp-provider-role-filter'].find(name=>select.hasAttribute(name));
    if(!attr)return;
    if (attr==='data-mp-account-filter') accountFilter=select.value;
    else if (attr==='data-mp-method-filter') methodFilter=select.value;
    else providerRoleFilter=select.value;
    render();host.querySelector<HTMLSelectElement>(`[${attr}]`)?.focus();
  });
  host.addEventListener('input', event => {
    const input = event.target as HTMLInputElement;
    const attr = ['data-menu-search','data-mp-staff-search','data-mp-role-search'].find(name=>input.hasAttribute(name));
    if(attr==='data-mp-staff-search')staffPage=0;
    if (!attr) return;
    const pos = input.selectionStart;
    query = input.value; render(); const next = host.querySelector<HTMLInputElement>(`[${attr}]`); next?.focus(); next?.setSelectionRange(pos, pos);
  });
  if(roleId&&!roleView)bindPermissionCheckboxTree({
    root:host,nodes:treeNodes,state:treeState,visible:visibleNodes,render,
    setChoice:(node,choice)=>{
      if(!isEditing())throw Error('暂无操作权限');
      requireMAction('roles','edit');
      applyMCheckboxChoice(role()!,node,choice,mayDefault);
      mark();
    },
    batch:(nodes,choice)=>{
      if(!isEditing())throw Error('暂无操作权限');
      if(dirty)throw Error('批量设置会直接保存。请先保存现有修改，或取消编辑后重新进入。');
      const previous=originalRole(),next=structuredClone(state);
      const candidate=next.roles.find(item=>item.id===roleId)!;
      applyMCheckboxBatch(candidate,nodes,choice,mayDefault);
      const rows=mGrantChanges(previous.grants,candidate.grants);
      if(!rows.length)throw Error('所选项目已是目标权限');
      openMPermissionComparison({
        title:'批量设置权限',summary:`实际变更 ${rows.length} 项。确认保存后立即生效。`,rows,confirmLabel:'确认并保存',
        save:()=>{
          if(dirty)throw Error('请先处理未保存的修改，再重新预览批量设置');
          persist('批量更新角色权限',candidate.name,['roles','edit'],next);
        },
        onSaved:()=>refreshSavedSelection(previous),
      });
    },
    error:exception=>error((exception as Error).message),
  });
  render();
  if (path.endsWith('/roles/new') && allowed('roles', 'create')) editRole();
}
