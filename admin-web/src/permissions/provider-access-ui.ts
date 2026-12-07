import {bindMRoleWorkspace} from './m-role-workspace';
import {openMerchantScopePicker,openMerchantScopeList,merchantScopeRows,merchantScopeCount,merchantScopeTable,mergeMerchantScopes,removeMerchantScopes} from './provider-merchant-scopes';
import {effectiveMenuView} from './center-effective-menu';
import {mRoleRecordsPath} from './permission-audit-domain';
import {ROLE_LIST_CREATE_LABEL, ROLE_ACTION_LABELS, renderRoleActions, renderRoleListTable, renderRoleMemberCount, uniqueRoleEmployeeIds, openRoleMembersDialog} from './role-list-ui';
import {renderStandalonePageHeader} from '../ui/standalone-page-header';
import {employeeMerchantPreviewAccess} from './employee-access-domain';
import {brandCatalog,mappedRuntimeKeys} from '../config/brand-access-store';
import {getStoreCapability} from '../config/enterprise-merchant-store';
import { esc, renderPermissionEditor } from './center-editor';
import { buildCenterCatalog } from './center-catalog';
import { roleAccess, type Access, type Role } from './center-domain';
import {renderRoleTree,renderRoleGrantedTree,treeChoices,visibleRoleTree} from './center-role-tree';
import {applyTreeBatch,applyTreeChoice,buildRoleTree,countEffectiveRolePermissions,createRoleTreeState,flattenRoleTree,roleTreePath,selectSavedRolePermissions,treeChanged,treeSelection,type RoleTreeNode} from './center-role-tree-model';
import {bindPermissionCheckboxTree,refreshPermissionTreeChecks} from './permission-checkbox-controls';
import {openMPermissionComparison} from './m-permission-comparison';
import { readProviderState, saveProviderState, currentProviderCanTarget, readProviderMerchantDirectory } from './provider-access-store';
import { currentMAccess } from './m-platform-store';
import { PERMISSION_ROLE_LABELS, mActionKey } from './m-platform-catalog';
import { listStaffLoginAccounts } from './enterprise-staff-account-store';
import { providerScopeEqual, providerApplicableBindings, providerBindingScope, providerRoleScopes, providerCanTarget, providerRoleAccess, type ProviderBinding, type ProviderScope } from './provider-access-domain';
import {renderStaffAuthorizationEmpty,renderStaffBindingCard,openStaffRolePicker} from './center-staff-roles';
import './provider-access.css';
const prefix='/m-platform/permissions/provider-roles';
const link=(path:string,text:string)=>`<a class="pc-link" href="#${path}">${esc(text)}</a>`;
export function bindProviderAccess(host:HTMLElement,url:string,setLeave:(guard:(()=>boolean)|undefined)=>void,options:{embedded?:boolean;employeePreview?:boolean;workbench?:boolean;previewAction?:boolean;actionsHost?:HTMLElement}={}):void {
  if(!options.embedded&&bindMRoleWorkspace(host,url,setLeave,'provider'))return;
  const path=url.split('?')[0];
  const roleView=new URLSearchParams(location.hash.split('?')[1]??'').get('view')==='effective';
  let saved=readProviderState(),draft=structuredClone(saved),page='module:dashboard',group='',query='',preview=roleView,target='',dirty=false,roleQuery='';
  const catalog=buildCenterCatalog(),accounts=listStaffLoginAccounts();
  const roleId=path.startsWith(prefix+'/edit/')?decodeURIComponent(path.slice((prefix+'/edit/').length)):'';
  const staffMatch=/\/staff\/([^/]+)\/merchant-access$/.exec(path);
  const employeeId=staffMatch?decodeURIComponent(staffMatch[1]):'';
  const account=accounts.find(a=>a.employeeId===employeeId);
  const canEdit=()=>!options.employeePreview&&currentMAccess(mActionKey('provider-roles','manage'))==='edit';
  const role=()=>draft.roles.find(r=>r.id===roleId);
  const originalRole=()=>saved.roles.find(r=>r.id===roleId)!;
  const treeNodes=roleId||employeeId||path===prefix?buildRoleTree(catalog):[];
  const treeState=createRoleTreeState();
  const visibleNodes=()=>visibleRoleTree(catalog,role()!,originalRole(),treeState).nodes;
  if(role()){
    for(const node of flattenRoleTree(treeNodes))if(node.kind==='page'&&node.children.length)treeState.collapsed.add(node.id);
    selectSavedRolePermissions(catalog,treeNodes,treeState.selected,originalRole());
  }
  const treeRows=(before:Role,after:Role)=>{
    const label=(node:RoleTreeNode,subject:Role)=>treeChoices(node).find(([value])=>value===treeSelection(catalog,subject,node))?.[1]??'—';
    return flattenRoleTree(treeNodes).filter(node=>treeChanged(catalog,after,before,node)).map(node=>({
      label:roleTreePath(treeNodes,node.id),before:label(node,before),after:label(node,after),
    }));
  };
  const isEditingRole=()=>!!role()&&!preview&&!roleView&&canEdit();
  let roleSaveNotice='';
  const savedRoleSelection=(previous:Role)=>{
    selectSavedRolePermissions(catalog,treeNodes,treeState.selected,originalRole(),previous);
    roleSaveNotice='保存成功';
    render();
  };
  const snap=readProviderMerchantDirectory();
  const brandOptions=snap.merchants.filter(m=>currentProviderCanTarget(m.merchantId)).map(m=>({id:m.merchantId,title:m.name+' · '+m.bid}));

  const directory={
    stores:snap.stores.filter(s=>currentProviderCanTarget(s.merchantId,s.storeId)).map(s=>({id:s.storeId,title:s.name,brand:s.merchantId,region:s.regionId,address:s.address,postalCode:s.postalCode})),
    brands:snap.merchants.filter(m=>currentProviderCanTarget(m.merchantId)).map(m=>({id:m.merchantId,name:m.name,bid:m.bid})),
  };
  const fullDirectory={stores:snap.stores.map(s=>({id:s.storeId,title:s.name,brand:s.merchantId,region:s.regionId,address:s.address,postalCode:s.postalCode})),brands:snap.merchants.map(m=>({id:m.merchantId,name:m.name,bid:m.bid}))};
  const scopesFor=(id:string)=>providerRoleScopes(draft,id);
  const scopeText=(scopes:ProviderScope[])=>merchantScopeRows(scopes,fullDirectory).slice(0,2).map(row=>esc(row.name)).join('、')||'未配置商户';
  function viewRoleScope(id:string,trigger:HTMLElement):void {
    const r=draft.roles.find(r=>r.id===id);if(!r)return;
    openMerchantScopeList(r.name+' · 授权商户',merchantScopeRows(scopesFor(id),fullDirectory),trigger,path===prefix&&canEdit()&&r.defaultScope?(keys,panel)=>{
      if(!keys.size)return;
      modal('移除角色授权商户',`<p>确认移除 ${keys.size} 个授权对象？保存后同步更新 ${members(id)} 位员工的角色授权商户。</p>`,()=>{
        if(!canEdit())throw Error('暂无授权管理权限。');
        const next=structuredClone(saved),scope=next.roles.find(r=>r.id===id)!.defaultScope!;
        scope.ids=scope.ids.filter(value=>!keys.has(scope.mode+':'+value));
        persist('更新角色授权商户',r.name,next);panel.close();
      },'移除');
    }:undefined);
  }
  function editRoleScope(id:string,trigger:HTMLElement):void {
    const r=draft.roles.find(r=>r.id===id);if(!r)return;
    const scopes=scopesFor(id),allBrands=scopes.length>0&&scopes.every(scope=>scope.mode==='brands');
    const initial:ProviderScope=r.defaultScope??(allBrands?{mode:'brands',ids:[...new Set(scopes.flatMap(scope=>scope.ids))]}:{mode:'stores',ids:[...new Set(scopes.flatMap(scope=>scope.mode==='stores'?scope.ids:fullDirectory.stores.filter(store=>scope.ids.includes(store.brand)).map(store=>store.id)))]});
    openMerchantScopePicker({title:'授权商户',subject:r.name+' · 保存后同步更新 '+members(id)+' 位员工的角色授权商户',initial,directory,allowEmpty:true,trigger,onSave:scope=>{
      if(!canEdit())throw Error('暂无授权管理权限。');
      if(providerScopeEqual(r.defaultScope,scope))return;
      const next=structuredClone(saved);next.roles.find(r=>r.id===id)!.defaultScope=scope;
      persist('更新角色授权商户',r.name,next);render();
    }});
  }
  function previewRole(id:string):void {
    const r=draft.roles.find(r=>r.id===id);if(!r)return;
    const value=(key:string)=>roleAccess(r,key,catalog.resources);
    let selected=effectiveMenuView(catalog,value,'').page,category='',search='';
    const dialog=modal(r.name+' · 角色权限','<div data-provider-role-view></div>',()=>{},'关闭');
    const area=dialog.querySelector<HTMLElement>('[data-provider-role-view]')!;
    const draw=()=>area.innerHTML=renderPermissionEditor({catalog,page:selected,group:category,search,preview:false,readonly:true,staff:false,effectiveOnly:true,own:key=>r.grants[key]??'inherit',value});
    dialog.classList.add('pc-role-permissions');
    area.addEventListener('click',event=>{const b=(event.target as Element).closest<HTMLElement>('[data-page],[data-group]');if(!b)return;if(b.dataset.page){selected=b.dataset.page;category='';}if(b.dataset.group)category=b.dataset.group;draw();});
    area.addEventListener('input',event=>{const input=event.target as HTMLInputElement;if(!input.matches('[data-menu-search]'))return;search=input.value;const caret=input.selectionStart;draw();const next=area.querySelector<HTMLInputElement>('[data-menu-search]');next?.focus();next?.setSelectionRange(caret,caret);});draw();
  }

  const mark=()=>{dirty=JSON.stringify({roles:draft.roles,employees:draft.employees})!==JSON.stringify({roles:saved.roles,employees:saved.employees});setLeave(dirty?()=>{const destination=location.hash;modal('放弃未保存的修改？','<p>尚未保存的授权修改将被丢弃。</p>',()=>{dirty=false;setLeave(undefined);location.hash=destination;},'放弃修改');return false;}:undefined);};
  const error=(e:unknown)=>{const el=host.querySelector('[data-provider-error]');if(el)el.textContent=(e as Error).message;};
  const memberIds=(id:string)=>uniqueRoleEmployeeIds(draft.employees.filter(e=>e.bindings.some(b=>b.roleId===id)).map(e=>e.employeeId));
  const members=(id:string)=>memberIds(id).length;
  function persist(action:string,object:string,next=draft):void {saved=saveProviderState(next,saved.revision,object,action);draft=structuredClone(saved);mark();}
  function modal(title:string,body:string,save:(form:HTMLFormElement)=>void,button='保存'):HTMLDialogElement {
    const el=document.createElement('dialog');el.className='pc-dialog provider-dialog';
    el.setAttribute('aria-label',title);
    el.innerHTML=`<form class="pc" novalidate><h2>${esc(title)}</h2><div class="pc-form">${body}</div><p class="pc-error" role="alert"></p><footer><button type="button" data-cancel>取消</button><button type="submit" class="primary">${esc(button)}</button></footer></form>`;
    document.body.append(el);el.addEventListener('close',()=>el.remove());
    el.querySelector('[data-cancel]')!.addEventListener('click',()=>el.close());
    el.querySelector('form')!.onsubmit=ev=>{ev.preventDefault();try{save(ev.currentTarget as HTMLFormElement);el.close();render();}catch(e){el.querySelector('.pc-error')!.textContent=(e as Error).message;}};
    el.addEventListener('keydown',event=>{if(event.key==='Escape')event.stopPropagation();});
    el.showModal();return el;
  }
  function roleDialog(id?:string,copy=false):void {
    const original=draft.roles.find(r=>r.id===id);
    modal(copy?'复制角色':original?'编辑角色':'新建角色',`<label>角色名称<input name="name" maxlength="30" value="${esc(copy?'':original?.name??'')}" required></label><label>描述<textarea name="description" maxlength="160">${esc(original?.description??'')}</textarea></label>`,form=>{
      if(!canEdit())throw Error('暂无授权管理权限。');
      const fd=new FormData(form),name=String(fd.get('name')??'').trim(),description=String(fd.get('description')??'').trim();
      if(original&&!copy)Object.assign(draft.roles.find(r=>r.id===id)!,{name,description});
      else draft.roles.push({id:crypto.randomUUID(),name,description,system:false,grants:copy?{...original!.grants}:{},defaultScope:copy&&original?.defaultScope?structuredClone(original.defaultScope):{mode:'stores',ids:[]}});
      try{persist(copy?'复制访问角色':original?'编辑访问角色':'新建访问角色',name);}catch(e){draft=structuredClone(saved);throw e;}
    });
  }
  const bindings=():ProviderBinding[]=>draft.employees.find(e=>e.employeeId===employeeId)?.bindings??[];
  function bindingDialog(trigger:HTMLElement):void {
    if(options.workbench){
      openStaffRolePicker(draft.roles.map(role=>({id:role.id,name:role.name,preview:()=>{
        const rows=merchantScopeRows(role.defaultScope?[role.defaultScope]:[],fullDirectory);
        return `<section><h4>角色权限</h4><p class="pc-assignment-count">共 <mark>${countEffectiveRolePermissions(catalog,treeNodes,role)}</mark> 项</p>${renderRoleGrantedTree(catalog,role,treeNodes)}</section><section><h4>授权商户</h4>${rows.length?merchantScopeTable(rows):renderStaffAuthorizationEmpty('未配置')}</section>`;
      }})),new Set(bindings().map(binding=>binding.roleId)),trigger,ids=>{
        if(!canEdit())throw Error('暂无授权管理权限。');
        employeeDraft().bindings.push(...ids.map(roleId=>({id:crypto.randomUUID(),roleId,scope:{mode:'stores' as const,ids:[]}})));
        mark();render();host.querySelector<HTMLElement>('[data-provider-add-binding]')?.focus();
      });
      return;
    }
    const assigned=new Set(bindings().map(b=>b.roleId)),pending=new Set<string>();
    const candidates=draft.roles.filter(r=>!assigned.has(r.id));
    const dialog=modal('分配员工角色',`<div class="pc-role-assignment-list"><table><thead><tr><th>选择</th><th>角色</th><th>授权商户</th><th>操作</th></tr></thead><tbody>${candidates.map(r=>`<tr><td><input type="checkbox" data-provider-assign-role="${esc(r.id)}" aria-label="选择 ${esc(r.name)}"></td><td>${esc(r.name)}</td><td>${scopeText(r.defaultScope?[r.defaultScope]:[])}${r.defaultScope?`<button type="button" data-provider-role-scope-view="${esc(r.id)}">${merchantScopeCount([r.defaultScope])}，查看全部</button>`:''}</td><td><button type="button" data-provider-role-preview="${esc(r.id)}">查看角色权限</button></td></tr>`).join('')||'<tr><td colspan="4" class="pc-empty">暂无可分配角色</td></tr>'}</tbody></table></div>`,()=>{
      if(!canEdit())throw Error('暂无授权管理权限。');if(!pending.size)throw Error('请至少选择一个角色');
      let employee=draft.employees.find(e=>e.employeeId===employeeId);if(!employee){employee={employeeId,bindings:[]};draft.employees.push(employee);}
      for(const roleId of pending)employee.bindings.push({id:crypto.randomUUID(),roleId,scope:{mode:'stores',ids:[]}});
      mark();
    },'确认分配');
    dialog.classList.add('pc-assignment-dialog');
    const submit=dialog.querySelector<HTMLButtonElement>('[type=submit]')!;submit.disabled=true;
    dialog.addEventListener('change',event=>{const input=event.target as HTMLInputElement;const id=input.dataset.providerAssignRole;if(!id)return;if(input.checked)pending.add(id);else pending.delete(id);submit.disabled=!pending.size;});
    dialog.addEventListener('click',event=>{const b=(event.target as Element).closest<HTMLElement>('button');if(b?.dataset.providerRoleScopeView)viewRoleScope(b.dataset.providerRoleScopeView,b);if(b?.dataset.providerRolePreview)previewRole(b.dataset.providerRolePreview);});
  }
  const employeeDraft=()=>{let employee=draft.employees.find(e=>e.employeeId===employeeId);if(!employee){employee={employeeId,bindings:[]};draft.employees.push(employee);}return employee;};
  function addExtra(trigger:HTMLElement):void {
    const existing=draft.employees.find(e=>e.employeeId===employeeId)?.extraScopes??[];
    const candidates={stores:directory.stores.filter(store=>!existing.some(scope=>scope.mode==='stores'&&scope.ids.includes(store.id))),brands:directory.brands.filter(brand=>!existing.some(scope=>scope.mode==='brands'&&scope.ids.includes(brand.id)))};
    const brandMode=trigger.hasAttribute('data-provider-add-extra-brand');
    openMerchantScopePicker({
      title:options.workbench?(brandMode?'添加授权品牌':'添加授权门店'):'添加商户',
      submitLabel:options.workbench?'确定':'确认添加',workspace:!!options.workbench&&!brandMode,
      initial:{mode:brandMode?'brands':'stores',ids:[]},directory:candidates,trigger,onSave:scope=>{
      if(!canEdit())throw Error('暂无授权管理权限。');
      const employee=employeeDraft();
      employee.extraScopes=mergeMerchantScopes(employee.extraScopes??[],scope);
      mark();render();
      requestAnimationFrame(()=>host.querySelector<HTMLElement>(brandMode?'[data-provider-add-extra-brand]':'[data-provider-add-extra]')?.focus({preventScroll:true}));
    }});
  }
  function removeExtras(keys:Set<string>):void {
    if(!keys.size)return;
    modal('移除额外授权商户',`<p>确认移除 ${keys.size} 个额外授权对象？角色授权范围保持不变。</p>`,()=>{
      if(!canEdit())throw Error('暂无授权管理权限。');const employee=employeeDraft();employee.extraScopes=removeMerchantScopes(employee.extraScopes??[],keys);mark();
    },'移除');
  }
  function render():void {
    const positions=[...host.querySelectorAll<HTMLElement>('[data-scroll]')].map(el=>[el.dataset.scroll,el.scrollTop] as const);
    const readOnly=!canEdit();
    let body='',title:string=PERMISSION_ROLE_LABELS.merchantTitle;
    if(path===prefix+'/change-log'){
      title='变更记录';
      body=`<table><thead><tr><th>时间</th><th>操作人</th><th>操作</th><th>对象</th></tr></thead><tbody>${saved.logs.map(l=>`<tr><td>${esc(new Date(l.at).toLocaleString())}</td><td>${esc(l.actor)}</td><td>${esc(l.action)}</td><td>${esc(l.object)}</td></tr>`).join('')||'<tr><td colspan="4" class="pc-empty">暂无商户访问角色变更记录</td></tr>'}</tbody></table>`;
    }else if(employeeId&&options.employeePreview){
      title='商户访问权限';
      if(!account){host.innerHTML='<p class="pc-empty">员工不存在</p>';return;}
      const targets=[...brandOptions.filter(o=>providerCanTarget(saved,employeeId,{brandId:o.id})).map(o=>({id:o.id,title:o.title})),...snap.stores.filter(s=>currentProviderCanTarget(s.merchantId,s.storeId)&&providerCanTarget(saved,employeeId,{brandId:s.merchantId,storeId:s.storeId})).map(s=>({id:s.merchantId+'|'+s.storeId,title:s.name+' · '+s.storeId}))];
      if(!targets.some(o=>o.id===target))target=targets[0]?.id??'';
      const [brandId,storeId]=target.split('|');
      const ceiling=brandId?brandCatalog(brandId,catalog).ceiling:new Set<string>();
      const storeCeiling=storeId?mappedRuntimeKeys(new Set(getStoreCapability(storeId)?.enabledKeys??[]),catalog):undefined;
      const value=(key:string):Access=>employeeMerchantPreviewAccess(saved,employeeId,{brandId:brandId??'',storeId},key,catalog.resources,ceiling,storeCeiling,account.enabled);
      const targetRoles=saved.systemEmployeeIds.includes(employeeId)?'系统管理员':providerApplicableBindings(saved,employeeId,{brandId,storeId}).map(b=>saved.roles.find(r=>r.id===b.roleId)?.name??'失效角色').filter((name,index,list)=>list.indexOf(name)===index).join('、')||'无适用角色';
      body=targets.length?`<p class="pc-muted">当前对象角色：${esc(targetRoles)}</p><label>预览品牌／门店<select data-provider-target>${targets.map(o=>`<option value="${esc(o.id)}" ${target===o.id?'selected':''}>${esc(o.title)}</option>`).join('')}</select></label><p class="pc-muted">展示已保存角色在所选对象的生效权限；受品牌和门店已开通菜单限制。</p>${renderPermissionEditor({catalog,page,group,preview:true,readonly:true,staff:true,effectiveOnly:true,search:query,own:value,value,emptyMessage:!account.enabled?'账号已停用，商户访问权限不生效':targetRoles==='无适用角色'?'当前对象暂无角色功能授权':'当前对象暂无可访问菜单'})}`:'<p class="pc-empty">该员工暂无可预览的商户访问范围</p>';
    }else if(employeeId){
      title='商户访问授权 · '+(account?.employeeName??employeeId);
      if(!account){host.innerHTML='<p class="pc-empty">员工不存在</p>';return;}
      const employee=draft.employees.find(e=>e.employeeId===employeeId);
      const extras=merchantScopeRows(employee?.extraScopes??[],fullDirectory);
      const previewAction=options.previewAction?'<button type="button" data-employee-mode="effective">查看员工生效权限</button>':'';
      const cards=bindings().map(binding=>{
        const role=draft.roles.find(item=>item.id===binding.roleId);
        const scope=providerBindingScope(binding,role),name=role?.name??'已失效角色';
        return renderStaffBindingCard(name,
          `<button type="button" data-provider-role-preview="${esc(binding.roleId)}" ${role?'':'disabled'} title="查看角色权限">权限：${role?countEffectiveRolePermissions(catalog,treeNodes,role):0}</button>
          <button type="button" data-provider-assigned-scope="${esc(binding.id)}" ${scope.ids.length?'':'disabled'}>授权商户：${scope.ids.length}</button>${role?.defaultScope?'':'<span>按员工原授权</span>'}`,
          readOnly?'':`<button type="button" class="danger pc-binding-remove" data-provider-remove="${esc(binding.id)}" aria-label="解除角色：${esc(name)}" title="解除角色">×</button>`);
      }).join('');
      const assigned=`<section class="pc-card" data-staff-roles><header class="pc-toolbar"><h2>已分配角色</h2><div class="pc-actions">
        ${previewAction}<button type="button" data-provider-add-binding ${readOnly?'disabled':''}>分配员工角色</button></div></header>
        <ul class="pc-role-cards pc-role-bindings">${cards||'<li class="pc-empty">该员工尚未分配角色</li>'}</ul></section>`;
      const extra=`<section class="pc-card" data-account-store-scope><header class="pc-toolbar"><h2>账号单独授权门店</h2><div class="pc-actions">
        <button type="button" data-provider-remove-extras disabled>批量移除</button><button type="button" data-provider-add-extra ${readOnly?'disabled':''}>添加门店</button><button type="button" data-provider-add-extra-brand ${readOnly?'disabled':''}>添加品牌</button></div></header>
        ${extras.length?merchantScopeTable(extras,{selectable:!readOnly,removable:!readOnly,employeeWorkspace:true}):renderStaffAuthorizationEmpty('未配置')}</section>`;
      if(options.workbench){
        body=draft.systemEmployeeIds.includes(employeeId)
          ?`<section class="pc-card" data-staff-roles><header class="pc-toolbar"><h2>已分配角色</h2>${previewAction}</header><p class="pc-notice">系统管理员：全部品牌／门店，按商户菜单上限访问。</p></section>`
          :assigned+extra;
      }else{
      body=draft.systemEmployeeIds.includes(employeeId)?'<p class="pc-notice">系统管理员：全部品牌／门店，按商户菜单上限访问。</p>':`<section class="pc-card"><header class="pc-toolbar"><h2>已分配角色</h2><button type="button" data-provider-add-binding ${readOnly?'disabled':''}>分配员工角色</button></header><table><thead><tr><th>商户访问角色</th><th>授权范围</th><th>操作</th></tr></thead><tbody>${bindings().map(b=>{const r=draft.roles.find(r=>r.id===b.roleId),scope=providerBindingScope(b,r);return `<tr><td>${esc(r?.name??'已失效角色')}</td><td>${scopeText([scope])}<br><button type="button" data-provider-assigned-scope="${esc(b.id)}">${merchantScopeCount([scope])}，查看全部</button>${r?.defaultScope?'':'<small>按员工原授权</small>'}</td><td><div class="pc-actions"><button type="button" data-provider-role-preview="${esc(b.roleId)}">查看角色权限</button><button type="button" class="danger" data-provider-remove="${esc(b.id)}" ${readOnly?'disabled':''}>解除角色</button></div></td></tr>`;}).join('')||'<tr><td colspan="3" class="pc-empty">该员工尚未分配角色</td></tr>'}</tbody></table></section><section class="pc-card"><header class="pc-toolbar"><h2>额外授权商户</h2><div class="pc-actions"><button type="button" data-provider-remove-extras disabled>批量移除</button><button type="button" data-provider-add-extra ${readOnly?'disabled':''}>添加商户</button></div></header>${merchantScopeTable(extras,{selectable:!readOnly,removable:!readOnly})}</section>`;
      }
    }else if(roleId){
      const r=role();if(!r){host.innerHTML='<p class="pc-empty">访问角色不存在</p>';return;}title=r.name;
      const targetParts=target.split('|'),previewTarget={brandId:targetParts[0]??'',storeId:targetParts[1]||undefined};
      const value=(key:string):Access=>{
        if(preview&&target){
          const ceiling=brandCatalog(previewTarget.brandId,catalog).ceiling;
          const storeCeiling=previewTarget.storeId?mappedRuntimeKeys(new Set(getStoreCapability(previewTarget.storeId)?.enabledKeys??[]),catalog):undefined;
          if(!ceiling.has(key)||storeCeiling&&!storeCeiling.has(key))return 'hidden';
        }
        return roleAccess(r,key,catalog.resources);
      };
      body=isEditingRole()?renderRoleTree(catalog,r,originalRole(),treeState):`${preview?`<div class="pc-actions"><label>预览对象<select data-provider-target><option value="">仅查看角色权限</option>${brandOptions.map(o=>`<option value="${esc(o.id)}" ${target===o.id?'selected':''}>${esc(o.title)}</option>`).join('')}${snap.stores.filter(s=>currentProviderCanTarget(s.merchantId,s.storeId)).map(s=>`<option value="${esc(s.merchantId+'|'+s.storeId)}" ${target===s.merchantId+'|'+s.storeId?'selected':''}>${esc(s.name+' · '+s.storeId)}</option>`).join('')}</select></label></div>`:''}${renderPermissionEditor({catalog,page,group,preview:true,readonly:true,staff:false,search:query,own:key=>r.grants[key]??'inherit',value})}`;
    }else{
      body=renderRoleListTable(draft.roles.filter(r=>r.name.toLowerCase().includes(roleQuery.trim().toLowerCase())).map(r=>`<tr><td><strong>${esc(r.name)}</strong></td><td>${esc(r.description)||'—'}</td><td>${link(prefix+'/edit/'+encodeURIComponent(r.id)+'?view=effective',countEffectiveRolePermissions(catalog,treeNodes,r)+' 项')}</td><td>${renderRoleMemberCount(members(r.id),`data-provider-members="${esc(r.id)}"`,r.name)}</td><td><button type="button" data-provider-role-scope-view="${esc(r.id)}">${merchantScopeCount(scopesFor(r.id))}</button>${r.defaultScope?'':'<small>按员工原授权</small>'}</td><td>${renderRoleActions({
        permissions:link(prefix+'/edit/'+encodeURIComponent(r.id),'编辑权限'),
        scope:`<button type="button" data-provider-role-scope="${esc(r.id)}" ${readOnly?'disabled':''}>授权商户</button>`,
        edit:`<button type="button" data-provider-info="${esc(r.id)}" ${readOnly?'disabled':''}>${ROLE_ACTION_LABELS.edit}</button>`,
        copy:`<button type="button" data-provider-copy="${esc(r.id)}" ${readOnly?'disabled':''}>${ROLE_ACTION_LABELS.copy}</button>`,
        changes:`<button type="button" data-role-audit-open="${esc(r.id)}">${ROLE_ACTION_LABELS.changes}</button>`,
        delete:`<button type="button" data-provider-delete="${esc(r.id)}" ${readOnly?'disabled':''}>${ROLE_ACTION_LABELS.delete}</button>`,
      })}</td></tr>`).join(''),!!roleQuery.trim(),'授权商户');
    }
    if(options.actionsHost)options.actionsHost.innerHTML=!options.employeePreview&&employeeId&&!readOnly&&!draft.systemEmployeeIds.includes(employeeId)?`<button type="button" class="primary" data-provider-save ${!dirty||readOnly?'disabled':''}>保存更改</button>`:'';
    const roleActions=roleId?(roleView?(readOnly?'':link(path,'编辑权限')):
      `<button type="button" data-provider-preview>${preview?'返回编辑':'查看菜单效果'}</button>${preview||readOnly?'':link(prefix,'取消')+`<button type="button" class="primary" data-provider-save ${dirty?'':'disabled'}>保存更改</button>`}`):'';
    host.innerHTML=`<div class="provider-access ${path===prefix?'provider-role-list':''} ${roleId?'provider-editor':''}">${options.workbench&&!options.employeePreview?'':!options.embedded&&(employeeId||roleId)?renderStandalonePageHeader({className:'pc-heading',titleHtml:esc(title),backHtml:link(employeeId?'/m-platform/permissions/staff':prefix,'返回列表'),subtitleHtml:roleId?`<span class="pc-tag">${roleView?'查看权限':'编辑权限'}</span>`:undefined,actionsHtml:`${roleActions}${!roleId&&!options.employeePreview?`<button type="button" class="primary" data-provider-save ${!dirty||readOnly?'disabled':''}>保存商户访问授权</button>`:''}` }):`<header class="pc-heading ${path===prefix?'permission-role-list-heading':''}"><div class="provider-title">${(!options.embedded&&(employeeId||roleId))?link(employeeId?'/m-platform/permissions/staff':prefix,'返回列表'):''}${options.embedded?`<h2>${options.employeePreview?'商户访问权限':'商户访问授权'}</h2>`:`<h1>${esc(title)}</h1>`}</div>${roleActions}</header>`}<p class="pc-error" data-provider-error role="alert"></p>${path===prefix?`<div class="pc-toolbar mp-list-toolbar"><input data-provider-role-search aria-label="搜索角色" placeholder="搜索角色名称" value="${esc(roleQuery)}"><button type="button" class="primary" data-provider-new ${readOnly?'disabled':''}>${ROLE_LIST_CREATE_LABEL}</button></div>`:''}<div class="provider-body">${body}</div>${(!options.employeePreview&&(employeeId||roleId)&&(!options.workbench||!readOnly&&!draft.systemEmployeeIds.includes(employeeId)))?`<footer class="pc-footer"><span>${options.workbench?(dirty?'有未保存的修改':'无未保存修改'):(dirty?'有未保存的修改':roleId?roleSaveNotice||'所有修改已保存':'商户访问授权已保存')}</span>${(!options.embedded&&(employeeId||roleId)||options.actionsHost)?'':`<button type="button" class="primary" data-provider-save ${!dirty||readOnly?'disabled':''}>${employeeId?'保存商户访问授权':'保存授权'}</button>`}</footer>`:''}</div>`;
    if(isEditingRole())refreshPermissionTreeChecks(host,treeNodes,visibleNodes(),treeState);
    for(const [id,top]of positions){const el=host.querySelector<HTMLElement>(`[data-scroll="${id}"]`);if(el)el.scrollTop=top;}
  }
  const handleClick=(ev:Event)=>{
    const b=(ev.target as Element).closest<HTMLElement>('button');if(!b||b.hasAttribute('disabled'))return;
    try{
      if(b.hasAttribute('data-employee-mode'))return;
      if(b.dataset.page){page=b.dataset.page;group='';render();return;}
      if(b.dataset.group){group=b.dataset.group;render();return;}
      if(b.hasAttribute('data-provider-preview')){preview=!preview;render();return;}
      if(b.dataset.roleAuditOpen){const r=draft.roles.find(r=>r.id===b.dataset.roleAuditOpen);if(r)location.hash=mRoleRecordsPath('provider',r.id);return;}
      if(b.dataset.providerMembers){const r=draft.roles.find(r=>r.id===b.dataset.providerMembers);if(r)openRoleMembersDialog(r.name,memberIds(r.id),accounts,b);return;}
      if(b.dataset.providerRoleScopeView){viewRoleScope(b.dataset.providerRoleScopeView,b);return;}
      if(b.dataset.providerRolePreview){previewRole(b.dataset.providerRolePreview);return;}
      if(b.dataset.providerAssignedScope){const binding=bindings().find(item=>item.id===b.dataset.providerAssignedScope);if(binding)openMerchantScopeList('角色授权商户',merchantScopeRows([providerBindingScope(binding,draft.roles.find(r=>r.id===binding.roleId))],fullDirectory),b);return;}
      if(!canEdit())throw Error('暂无授权管理权限。');
      if(b.dataset.providerRoleScope){editRoleScope(b.dataset.providerRoleScope,b);return;}
      if(b.hasAttribute('data-provider-add-extra')||b.hasAttribute('data-provider-add-extra-brand')){addExtra(b);return;}
      if(b.dataset.providerExtraRemove){removeExtras(new Set([b.dataset.providerExtraRemove]));return;}
      if(b.hasAttribute('data-provider-remove-extras')){removeExtras(new Set([...host.querySelectorAll<HTMLInputElement>('[data-provider-extra-selection]:checked')].map(input=>input.value)));return;}
      if(b.hasAttribute('data-provider-new')){roleDialog();return;}
      if(b.dataset.providerInfo){roleDialog(b.dataset.providerInfo);return;}
      if(b.dataset.providerCopy){roleDialog(b.dataset.providerCopy,true);return;}
      if(b.dataset.providerDelete){const id=b.dataset.providerDelete;if(members(id))throw Error('此角色仍有员工绑定，请先解除绑定。');modal('删除访问角色','<p>删除后无法恢复。</p>',()=>{draft.roles=draft.roles.filter(r=>r.id!==id);persist('删除访问角色',id);},'确认删除');return;}
      if(b.hasAttribute('data-provider-add-binding')){bindingDialog(b);return;}
      if(b.dataset.providerRemove){modal('解除角色','<p>确认解除该角色？额外授权商户保持不变。</p>',()=>{const employee=employeeDraft();employee.bindings=employee.bindings.filter(x=>x.id!==b.dataset.providerRemove);mark();},'解除角色');return;}
      if(b.hasAttribute('data-provider-save')){
        if(!dirty)return;
        if(roleId){
          if(!isEditingRole())return;
          const previous=originalRole(),current=role()!;
          openMPermissionComparison({title:'确认保存更改',summary:`${current.name} · 影响 ${members(roleId)} 位已关联员工`,rows:treeRows(previous,current),
            save:()=>persist('更新访问角色权限',current.name),onSaved:()=>savedRoleSelection(previous)});
        }else modal('保存授权','<p>保存后将按新的角色及范围计算该员工访问权限。</p>',()=>persist(JSON.stringify(saved.employees.find(e=>e.employeeId===employeeId)?.bindings)===JSON.stringify(draft.employees.find(e=>e.employeeId===employeeId)?.bindings)?'更新额外授权商户':'更新员工商户授权',account?.employeeName??employeeId),'确认保存');
      }
    }catch(e){error(e);}
  };
  host.addEventListener('click',handleClick);
  options.actionsHost?.addEventListener('click',handleClick);
  host.addEventListener('input',ev=>{const el=ev.target as HTMLInputElement;if(!el.matches('[data-menu-search],[data-provider-role-search]'))return;const selector=el.matches('[data-provider-role-search]')?'[data-provider-role-search]':'[data-menu-search]';if(selector==='[data-provider-role-search]')roleQuery=el.value;else query=el.value;const pos=el.selectionStart;render();const input=host.querySelector<HTMLInputElement>(selector);input?.focus();input?.setSelectionRange(pos,pos);});
  host.addEventListener('change',ev=>{const input=ev.target as HTMLInputElement;
    if(!canEdit()||!input.matches('[data-provider-scope-all],[data-provider-extra-selection]'))return;
    const boxes=[...host.querySelectorAll<HTMLInputElement>('[data-provider-extra-selection]')];
    const all=host.querySelector<HTMLInputElement>('[data-provider-scope-all]');
    if(input.hasAttribute('data-provider-scope-all'))boxes.forEach(box=>box.checked=input.checked);
    const count=boxes.filter(box=>box.checked).length;if(all){all.checked=count>0&&count===boxes.length;all.indeterminate=count>0&&count<boxes.length;}
    const remove=host.querySelector<HTMLButtonElement>('[data-provider-remove-extras]');if(remove)remove.disabled=!count;
  });
  host.addEventListener('change',ev=>{const el=ev.target as HTMLSelectElement;if(el.hasAttribute('data-provider-target')){target=el.value;render();}});
  if(roleId&&!roleView)bindPermissionCheckboxTree({
    root:host,nodes:treeNodes,state:treeState,visible:visibleNodes,render,error,
    setChoice:(node,choice)=>{
      if(!isEditingRole())throw Error('暂无授权管理权限。');
      if(applyTreeChoice(catalog,role()!,node,choice))mark();
    },
    batch:(nodes,choice)=>{
      if(!isEditingRole())throw Error('暂无授权管理权限。');
      if(dirty)throw Error('批量设置会直接保存。请先保存现有修改，或取消编辑后重新进入。');
      const previous=originalRole(),next=structuredClone(saved),candidate=next.roles.find(item=>item.id===roleId)!;
      if(!applyTreeBatch(catalog,candidate,nodes,choice))throw Error('所选项目已是目标权限');
      const rows=treeRows(previous,candidate);
      openMPermissionComparison({title:'批量设置权限',summary:`实际变更 ${rows.length} 项。确认保存后立即生效。`,rows,confirmLabel:'确认并保存',
        save:()=>{
          if(dirty)throw Error('请先处理未保存的修改，再重新预览批量设置');
          persist('批量更新访问角色权限',candidate.name,next);
        },
        onSaved:()=>savedRoleSelection(previous),
      });
    },
  });
  page=catalog.tree[0]?.key??'';render();
}
