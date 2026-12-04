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

export function renderStaffRoles(employee:Employee,roles:Role[],stores:Store[],permissionCount:(role:Role)=>number):string {
  const rows=employee.bindings.map(binding=>{
    const role=roles.find(item=>item.id===binding.roleId);
    const scope=roleBindingScope(binding,role);
    const roleName=esc(role?.name??'已失效角色');
    const id=esc(binding.id);
    const count=scopeStoreItems(scope,stores).length;
    return `<li class="pc-role-card pc-staff-binding-card">
      <div class="pc-role-card-main"><span class="pc-staff-role-icon">${staffRoleIcon}</span><div class="pc-role-card-heading"><h3>${roleName}</h3><div class="pc-role-card-summary">
        <button type="button" data-view-role="${esc(binding.roleId)}" ${role?'':'disabled'} aria-label="查看角色权限">权限：${role?permissionCount(role):0}</button>
        <button type="button" data-view-binding-stores="${id}" ${count?'':'disabled'}>授权门店：${count}</button>
      </div></div></div><button type="button" class="danger pc-binding-remove" data-remove-binding="${id}" aria-label="解除角色：${roleName}" title="解除角色">×</button>
    </li>`;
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
