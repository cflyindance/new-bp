import {accountExtraStoreIds,employeeStoreRoles,roleBindingScope,scopeMatches,type Employee,type Role,type Scope,type Store} from './center-domain';
import {esc} from './center-editor';

const isUnconfiguredScope=(scope:Scope):boolean=>scope.mode==='stores'&&scope.ids.length===0;
export const scopeLabel=(scope:Scope):string=>scope.mode==='stores'?(isUnconfiguredScope(scope)?'未配置门店':'指定门店'):scope.mode==='brands'?'动态品牌':'动态区域';
export const bindingStores=(scope:Scope,stores:Store[]):Store[]=>stores.filter(s=>scopeMatches(scope,s));
export function applicableRoles(employee:Employee,roles:Role[],store:Store|undefined):Role[]{
  return store?employeeStoreRoles(employee,roles,store):[];
}
/** Preserve unmatched stored IDs; reading or viewing never repairs authorization. */
export const scopeStoreItems=(scope:Scope,stores:Store[]):{id:string;title:string}[]=>scope.mode==='stores'?scope.ids.map(id=>({id,title:stores.find(s=>s.id===id)?.title??'已失效门店'})):bindingStores(scope,stores).map(s=>({id:s.id,title:s.title}));
export function renderScope(scope:Scope,stores:Store[],expanded=false,bindingId=''):string {
  if(isUnconfiguredScope(scope))return '<span class="pc-muted">未配置门店</span>';
  const items=scopeStoreItems(scope,stores);
  const item=(s:{id:string;title:string})=>`<span class="pc-store-name">${esc(s.title)}<small>${esc(s.id)}</small></span>`;
  const list=items.map(item);
  const dynamic=scope.mode!=='regions'?'':`<p class="pc-muted">${scopeLabel(scope)}：${esc(scope.ids.join('、'))}；包括未来新增或纳入的门店。</p>`;
  const shown=expanded||!list.length||!bindingId?list.join(''):list.slice(0,2).join('')+`<button type="button" class="pc-scope-more" data-view-binding-stores="${esc(bindingId)}">共 ${list.length} 家，查看全部</button>`;
  return `<div class="pc-scope-list">${shown||'<span class="pc-muted">当前无匹配门店</span>'}</div>${dynamic}`;
}
export const staffRoleIcon='<svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"><rect x="1.5" y="3" width="13" height="10" rx="1.4"/><circle cx="5.4" cy="6.5" r="1.2"/><path d="M3.4 10.4a2.1 2.1 0 0 1 4 0M9.4 6.4h2.7m-2.7 2.7h2.7"/></svg>';

export function renderStaffAuthorizationEmpty(message:string):string {
  return `<div class="pc-staff-auth-empty"><svg aria-hidden="true" viewBox="0 0 88 72" width="88" height="72"><ellipse cx="44" cy="63" rx="42" ry="6" fill="#ededed"/><path d="M9 32 23 14h42l14 18v26a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3Z" fill="#f5f5f5" stroke="#ccc"/><path d="M9 32h17l7 6h21l8-6h17v26a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3Z" fill="#eef0f1" stroke="#ccc"/><path d="m26 5 8 3m28-3-8 3" stroke="#ddd" stroke-linecap="round"/></svg><p>${esc(message)}</p></div>`;
}

export function renderStaffBindingCard(name:string,summaryHtml:string,removeHtml=''):string {
  return `<li class="pc-role-card pc-staff-binding-card">
    <div class="pc-role-card-main"><span class="pc-staff-role-icon">${staffRoleIcon}</span><div class="pc-role-card-heading"><h3>${esc(name)}</h3><div class="pc-role-card-summary">${summaryHtml}</div></div></div>${removeHtml}
  </li>`;
}

interface StaffRoleChoice {
  id:string;
  name:string;
  preview:()=>string;
}

/** Picker writes only to the caller's draft after explicit confirmation. */
export function openStaffRolePicker(roles:StaffRoleChoice[],assigned:ReadonlySet<string>,trigger:HTMLElement,onAssign:(ids:string[])=>void):void {
  const dialog=document.createElement('dialog');
  dialog.className='pc-dialog pc-prototype-assignment-dialog mp-permission-dialog';
  dialog.setAttribute('aria-label','分配员工角色');
  const checked=new Set<string>();
  let active:StaffRoleChoice|undefined=roles.find(role=>assigned.has(role.id))??roles[0];
  dialog.innerHTML=`<form class="pc"><header class="pc-heading"><div class="pc-prototype-modal-heading"><button type="button" data-close aria-label="关闭">×</button><h2>分配员工角色<small class="pc-muted pc-prototype-count" data-staff-picker-count></small></h2></div><button type="submit" class="primary" disabled>确认分配</button></header>
    <div class="pc-form"><div class="pc-prototype-assignment"><div class="pc-prototype-assignment-left"><label class="pc-prototype-store-search"><input type="search" data-staff-picker-search aria-label="搜索角色" placeholder="搜索角色名称"></label><ul aria-label="角色列表">${roles.map(role=>`<li data-assignment-role data-role-name="${esc(role.name.toLowerCase())}"><input type="checkbox" value="${esc(role.id)}" aria-label="${esc('选择 '+role.name)}" ${assigned.has(role.id)?'checked disabled':''}><button type="button" data-staff-picker-preview="${esc(role.id)}">${esc(role.name)}</button></li>`).join('')}</ul><p class="pc-empty" data-staff-picker-empty hidden>暂无匹配角色</p></div>
    <div class="pc-prototype-assignment-right" data-assignment-preview></div></div><p class="pc-error" role="alert"></p></div></form>`;
  const submit=dialog.querySelector<HTMLButtonElement>('[type=submit]')!;
  const search=dialog.querySelector<HTMLInputElement>('[data-staff-picker-search]')!;
  const options=[...dialog.querySelectorAll<HTMLElement>('[data-assignment-role]')];
  const preview=dialog.querySelector<HTMLElement>('[data-assignment-preview]')!;
  const sync=()=>{
    submit.disabled=!checked.size;
    dialog.querySelector('[data-staff-picker-count]')!.innerHTML=`已选 <mark>${assigned.size+checked.size}</mark> 个角色`;
    dialog.querySelectorAll<HTMLElement>('[data-staff-picker-preview]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.staffPickerPreview===active?.id)));
  };
  const drawPreview=()=>{preview.innerHTML=active?`<h3>${esc(active.name)}</h3>${active.preview()}`:'<p class="pc-empty">请选择角色</p>';preview.scrollTop=0;sync();};
  search.oninput=()=>{
    const needle=search.value.trim().toLowerCase();
    options.forEach(item=>{item.hidden=!item.dataset.roleName?.includes(needle);});
    dialog.querySelector<HTMLElement>('[data-staff-picker-empty]')!.hidden=options.some(item=>!item.hidden);
  };
  dialog.onchange=event=>{
    const input=event.target;
    if(!(input instanceof HTMLInputElement)||input.type!=='checkbox')return;
    if(input.checked)checked.add(input.value);else checked.delete(input.value);
    sync();
  };
  dialog.onclick=event=>{
    const button=(event.target as Element).closest<HTMLElement>('[data-close],[data-staff-picker-preview]');
    if(button?.hasAttribute('data-close'))dialog.close();
    if(button?.dataset.staffPickerPreview){active=roles.find(role=>role.id===button.dataset.staffPickerPreview);drawPreview();}
  };
  dialog.querySelector('form')!.onsubmit=event=>{
    event.preventDefault();
    if(!checked.size)return;
    try{onAssign([...checked]);dialog.close();}
    catch(error){dialog.querySelector('[role=alert]')!.textContent=(error as Error).message;}
  };
  dialog.addEventListener('close',()=>{dialog.remove();if(trigger.isConnected)trigger.focus();},{once:true});
  (trigger.closest('#m-permission-center,#permission-center')??document.body).append(dialog);
  drawPreview();
  dialog.showModal();
}

export function renderStaffRoles(employee:Employee,roles:Role[],stores:Store[],permissionCount:(role:Role)=>number):string {
  const rows=employee.bindings.map(binding=>{
    const role=roles.find(item=>item.id===binding.roleId);
    const scope=roleBindingScope(binding,role);
    const roleName=esc(role?.name??'已失效角色');
    const id=esc(binding.id);
    const count=scopeStoreItems(scope,stores).length;
    return renderStaffBindingCard(role?.name??'已失效角色',
      `<button type="button" data-view-role="${esc(binding.roleId)}" ${role?'':'disabled'} aria-label="查看角色权限">权限：${role?permissionCount(role):0}</button>
       <button type="button" data-view-binding-stores="${id}" ${count?'':'disabled'}>授权门店：${count}</button>`,
      `<button type="button" class="danger pc-binding-remove" data-remove-binding="${id}" aria-label="解除角色：${roleName}" title="解除角色">×</button>`);
  }).join('');
  const extras=accountExtraStoreIds(employee).map(id=>{
    const store=stores.find(row=>row.id===id);
    const name=store?.title??'已失效门店';
    const selectedRoles=(employee.extraStoreRoleIds?.[id]??[]).map(id=>roles.find(role=>role.id===id)?.name).filter(Boolean);
    return `<tr><td><input type="checkbox" data-extra-store-selection value="${esc(id)}" aria-label="选择 ${esc(name)}"></td>
      <td>${esc(name)} <small>${esc(id)}</small></td>
      <td>${esc(store?.address?.trim()||'—')}</td>
      <td>${esc(store?.postalCode?.trim()||'—')}</td>
      <td>${selectedRoles.length?selectedRoles.map(esc).join('、'):'未配置'}</td>
      <td><button type="button" data-edit-extra-store-roles="${esc(id)}" ${store?'':'disabled'}>配置角色</button> <button type="button" class="danger" data-remove-extra-store="${esc(id)}">移除</button></td>
    </tr>`;
  }).join('');
  return `<section class="pc-card" data-staff-roles>
    <div class="pc-toolbar">
      <h2>已分配角色</h2><div class="pc-actions">
      <button type="button" data-do="staff-effective">查看员工生效权限</button>
      <button type="button" data-do="assign">分配员工角色</button>
    </div></div>
    ${employee.migrationReview?'<p class="pc-notice">旧授权范围需复核：请明确门店范围后重新分配，旧数据未删除。</p>':''}
    <ul class="pc-role-cards pc-role-bindings">${rows||'<li class="pc-empty">该员工尚未分配角色</li>'}</ul>
  </section><section class="pc-card" data-account-store-scope>
    <div class="pc-toolbar"><h2>账号单独授权门店</h2><div class="pc-actions"><button type="button" data-do="remove-extra-stores" disabled>批量移除</button><button type="button" data-do="add-store-supplement">添加门店</button></div></div>
    ${extras?`<table><thead><tr><th><input type="checkbox" data-extra-store-all aria-label="全选额外授权门店"></th><th>门店</th><th>地址</th><th>邮编</th><th>授权角色</th><th>操作</th></tr></thead><tbody>${extras}</tbody></table>`:renderStaffAuthorizationEmpty('未配置')}
  </section>`;
}
/** Atomically replace only this binding's scope. Equivalent sets are a no-op. */
export function updateBindingScope(employee:Employee,id:string,scope:Scope):boolean {
  if(!['stores','brands','regions'].includes(scope.mode))throw Error('授权范围无效');
  const ids=[...new Set(scope.ids)];if(!ids.length||ids.some(id=>!id.trim()))throw Error('请选择至少一个授权范围');
  const binding=employee.bindings.find(b=>b.id===id);if(!binding)throw Error('角色授权不存在，请重新打开');
  if(binding.scope.mode===scope.mode&&binding.scope.ids.length===ids.length&&binding.scope.ids.every(id=>ids.includes(id)))return false;
  binding.scope={mode:scope.mode,ids};return true;
}
