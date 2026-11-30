import {openRoleAuditPanel} from './role-audit-panel';
import {ROLE_LIST_CREATE_LABEL, ROLE_ACTION_LABELS, renderRoleActions, renderRoleListTable, renderRoleMemberCount, uniqueRoleEmployeeIds, openRoleMembersDialog} from './role-list-ui';
import {renderStandalonePageHeader} from '../ui/standalone-page-header';
import {employeeMerchantPreviewAccess} from './employee-access-domain';
import {brandCatalog,mappedRuntimeKeys} from '../config/brand-access-store';
import {getStoreCapability} from '../config/enterprise-merchant-store';
import { esc, renderPermissionEditor } from './center-editor';
import { buildCenterCatalog } from './center-catalog';
import { roleAccess, type Access, type Role } from './center-domain';
import {renderRoleTree,treeChoices,visibleRoleTree} from './center-role-tree';
import {applyTreeBatch,applyTreeChoice,buildRoleTree,countEffectiveRolePermissions,createRoleTreeState,flattenRoleTree,roleTreePath,selectSavedRolePermissions,treeChanged,treeSelection,type RoleTreeNode} from './center-role-tree-model';
import {bindPermissionCheckboxTree,refreshPermissionTreeChecks} from './permission-checkbox-controls';
import {openMPermissionComparison} from './m-permission-comparison';
import { readProviderState, saveProviderState, currentProviderCanTarget } from './provider-access-store';
import { currentMAccess } from './m-platform-store';
import { PERMISSION_ROLE_LABELS, mActionKey } from './m-platform-catalog';
import { getEnterpriseMerchantSnapshot } from '../config/enterprise-merchant-store';
import { listStaffLoginAccounts } from './enterprise-staff-account-store';
import { providerBindingMatches, providerCanTarget, providerRoleAccess, type ProviderBinding } from './provider-access-domain';
import './provider-access.css';
const prefix='/m-platform/permissions/provider-roles';
const link=(path:string,text:string)=>`<a class="pc-link" href="#${path}">${esc(text)}</a>`;
export function bindProviderAccess(host:HTMLElement,url:string,setLeave:(guard:(()=>boolean)|undefined)=>void,options:{embedded?:boolean;employeePreview?:boolean;workbench?:boolean;actionsHost?:HTMLElement}={}):void {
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
  const treeNodes=roleId||path===prefix?buildRoleTree(catalog):[];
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
  const snap=getEnterpriseMerchantSnapshot();
  const brandOptions=snap.merchants.filter(m=>currentProviderCanTarget(m.merchantId)).map(m=>({id:m.merchantId,title:m.name+' · '+m.bid}));
  const storeOptions=snap.stores.filter(s=>currentProviderCanTarget(s.merchantId,s.storeId)).map(s=>({id:s.storeId,title:s.name+' · '+s.storeId}));
  const mark=()=>{dirty=JSON.stringify({roles:draft.roles,employees:draft.employees})!==JSON.stringify({roles:saved.roles,employees:saved.employees});setLeave(dirty?()=>{const destination=location.hash;modal('放弃未保存的修改？','<p>尚未保存的授权修改将被丢弃。</p>',()=>{dirty=false;setLeave(undefined);location.hash=destination;},'放弃修改');return false;}:undefined);};
  const error=(e:unknown)=>{const el=host.querySelector('[data-provider-error]');if(el)el.textContent=(e as Error).message;};
  const memberIds=(id:string)=>uniqueRoleEmployeeIds(draft.employees.filter(e=>e.bindings.some(b=>b.roleId===id)).map(e=>e.employeeId));
  const members=(id:string)=>memberIds(id).length;
  function persist(action:string,object:string,next=draft):void {saved=saveProviderState(next,saved.revision,object,action);draft=structuredClone(saved);mark();}
  function modal(title:string,body:string,save:(form:HTMLFormElement)=>void,button='保存'):void {
    const el=document.createElement('dialog');el.className='pc-dialog provider-dialog';
    el.innerHTML=`<form class="pc" novalidate><h2>${esc(title)}</h2><div class="pc-form">${body}</div><p class="pc-error" role="alert"></p><footer><button type="button" data-cancel>取消</button><button type="submit" class="primary">${esc(button)}</button></footer></form>`;
    document.body.append(el);el.addEventListener('close',()=>el.remove());
    el.querySelector('[data-cancel]')!.addEventListener('click',()=>el.close());
    el.querySelector('form')!.onsubmit=ev=>{ev.preventDefault();try{save(ev.currentTarget as HTMLFormElement);el.close();render();}catch(e){el.querySelector('.pc-error')!.textContent=(e as Error).message;}};
    el.showModal();
  }
  function roleDialog(id?:string,copy=false):void {
    const original=draft.roles.find(r=>r.id===id);
    modal(copy?'复制角色':original?'编辑角色':'新建角色',`<label>角色名称<input name="name" maxlength="30" value="${esc(copy?'':original?.name??'')}" required></label><label>描述<textarea name="description" maxlength="160">${esc(original?.description??'')}</textarea></label>`,form=>{
      if(!canEdit())throw Error('暂无授权管理权限。');
      const fd=new FormData(form),name=String(fd.get('name')??'').trim(),description=String(fd.get('description')??'').trim();
      if(original&&!copy)Object.assign(draft.roles.find(r=>r.id===id)!,{name,description});
      else draft.roles.push({id:crypto.randomUUID(),name,description,system:false,grants:copy?{...original!.grants}:{}});
      try{persist(copy?'复制访问角色':original?'编辑访问角色':'新建访问角色',name);}catch(e){draft=structuredClone(saved);throw e;}
    });
  }
  const bindings=():ProviderBinding[]=>draft.employees.find(e=>e.employeeId===employeeId)?.bindings??[];
  function bindingDialog(id?:string):void {
    const old=bindings().find(b=>b.id===id);let mode: 'brands'|'stores'=old?.scope.mode??'stores';
    const selected=new Set(old?.scope.ids??[]);
    modal(old?'编辑商户访问范围':'添加商户访问授权',`<label>访问角色<select name="role" required><option value="">请选择角色</option>${draft.roles.map(r=>`<option value="${esc(r.id)}" ${old?.roleId===r.id?'selected':''}>${esc(r.name)}</option>`).join('')}</select></label><label>范围类型<select name="mode"><option value="stores" ${mode==='stores'?'selected':''}>指定门店</option><option value="brands" ${mode==='brands'?'selected':''}>指定品牌（含新增门店）</option></select></label><label>查找品牌／门店<input data-scope-search placeholder="名称、BID 或 MID"></label><div class="provider-choices" data-scope-choices></div>`,form=>{
      const fd=new FormData(form),roleId=String(fd.get('role')??'');
      if(!roleId||!selected.size)throw Error('请选择访问角色和至少一个品牌／门店。');
      let employee=draft.employees.find(e=>e.employeeId===employeeId);
      if(!employee){employee={employeeId,bindings:[]};draft.employees.push(employee);}
      const b:ProviderBinding={id:old?.id??crypto.randomUUID(),roleId,scope:{mode,ids:[...selected]}};
      if(old)employee.bindings=employee.bindings.map(x=>x.id===old.id?b:x);else employee.bindings.push(b);
      mark();
    },'加入待保存配置');
    const el=document.querySelector<HTMLDialogElement>('dialog.provider-dialog:last-of-type')!,form=el.querySelector('form')!;
    const draw=()=>{const q=(form.querySelector('[data-scope-search]') as HTMLInputElement).value.trim().toLowerCase();const options=mode==='brands'?brandOptions:storeOptions;
      form.querySelector('[data-scope-choices]')!.innerHTML=options.filter(o=>!q||o.title.toLowerCase().includes(q)).map(o=>`<label><input type="checkbox" data-scope-id="${esc(o.id)}" ${selected.has(o.id)?'checked':''}>${esc(o.title)}</label>`).join('')||'<p>没有可授权的对象</p>';};
    (form.elements.namedItem('mode') as HTMLSelectElement).onchange=ev=>{
      if(selected.size&&!confirm('切换范围类型将清空已选对象，是否继续？')){(ev.target as HTMLSelectElement).value=mode;return;}
      mode=(ev.target as HTMLSelectElement).value as typeof mode;selected.clear();draw();
    };
    form.addEventListener('change',ev=>{const input=ev.target as HTMLInputElement;if(input.dataset.scopeId){if(input.checked)selected.add(input.dataset.scopeId);else selected.delete(input.dataset.scopeId);}});
    form.querySelector('[data-scope-search]')!.addEventListener('input',draw);draw();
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
      const targetRoles=saved.systemEmployeeIds.includes(employeeId)?'系统管理员':saved.employees.find(e=>e.employeeId===employeeId)?.bindings.filter(b=>providerBindingMatches(b.scope,{brandId,storeId})).map(b=>saved.roles.find(r=>r.id===b.roleId)?.name??'失效角色').filter((name,index,list)=>list.indexOf(name)===index).join('、')||'未配置';
      body=targets.length?`<p class="pc-muted">当前对象角色：${esc(targetRoles)}</p><label>预览品牌／门店<select data-provider-target>${targets.map(o=>`<option value="${esc(o.id)}" ${target===o.id?'selected':''}>${esc(o.title)}</option>`).join('')}</select></label><p class="pc-muted">展示已保存角色在所选对象的生效权限；受品牌和门店已开通菜单限制。</p>${renderPermissionEditor({catalog,page,group,preview:true,readonly:true,staff:true,effectiveOnly:true,search:query,own:value,value,emptyMessage:account.enabled?'当前对象暂无可访问菜单':'账号已停用，商户访问权限不生效'})}`:'<p class="pc-empty">该员工暂无可预览的商户访问范围</p>';
    }else if(employeeId){
      title='商户访问授权 · '+(account?.employeeName??employeeId);
      if(!account){host.innerHTML='<p class="pc-empty">员工不存在</p>';return;}
      body=`${options.embedded?'':`<p class="pc-muted">${esc(account.loginEmail)} · ${account.enabled?'已启用':'已停用，授权不生效'}</p>`}${draft.systemEmployeeIds.includes(employeeId)?'<p class="pc-notice">系统管理员：全部品牌／门店，按商户菜单上限访问。</p>':`${options.workbench?'':`<button type="button" data-provider-add-binding ${readOnly?'disabled':''}>添加访问授权</button>`}<table><thead><tr><th>访问角色</th><th>适用范围</th><th>操作</th></tr></thead><tbody>${bindings().map(b=>`<tr><td>${esc(draft.roles.find(r=>r.id===b.roleId)?.name??'角色失效')}</td><td>${b.scope.mode==='brands'?'品牌（含新增门店）':'指定门店'}<br>${b.scope.ids.map(id=>esc((b.scope.mode==='brands'?snap.merchants.map(m=>({id:m.merchantId,name:m.name})):snap.stores.map(s=>({id:s.storeId,name:s.name}))).find(o=>o.id===id)?.name??id)).join('、')}</td><td><button type="button" data-provider-binding="${esc(b.id)}" ${readOnly?'disabled':''}>编辑</button> <button type="button" data-provider-remove="${esc(b.id)}" ${readOnly?'disabled':''}>移除</button></td></tr>`).join('')||'<tr><td colspan="3">未配置商户访问权限</td></tr>'}</tbody></table>`}`;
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
      body=renderRoleListTable(draft.roles.filter(r=>r.name.toLowerCase().includes(roleQuery.trim().toLowerCase())).map(r=>`<tr><td><strong>${esc(r.name)}</strong></td><td>${esc(r.description)||'—'}</td><td>${link(prefix+'/edit/'+encodeURIComponent(r.id)+'?view=effective',countEffectiveRolePermissions(catalog,treeNodes,r)+' 项')}</td><td>${renderRoleMemberCount(members(r.id),`data-provider-members="${esc(r.id)}"`,r.name)}</td><td>${renderRoleActions({
        permissions:link(prefix+'/edit/'+encodeURIComponent(r.id),'编辑权限'),
        edit:`<button type="button" data-provider-info="${esc(r.id)}" ${readOnly?'disabled':''}>${ROLE_ACTION_LABELS.edit}</button>`,
        copy:`<button type="button" data-provider-copy="${esc(r.id)}" ${readOnly?'disabled':''}>${ROLE_ACTION_LABELS.copy}</button>`,
        changes:`<button type="button" data-role-audit-open="${esc(r.id)}">${ROLE_ACTION_LABELS.changes}</button>`,
        delete:`<button type="button" data-provider-delete="${esc(r.id)}" ${readOnly?'disabled':''}>${ROLE_ACTION_LABELS.delete}</button>`,
      })}</td></tr>`).join(''),!!roleQuery.trim());
    }
    if(options.actionsHost)options.actionsHost.innerHTML=!options.employeePreview&&employeeId&&!readOnly&&!draft.systemEmployeeIds.includes(employeeId)?`<button type="button" class="primary" data-provider-save ${!dirty||readOnly?'disabled':''}>${employeeId?'保存商户访问授权':'保存授权'}</button>`:'';
    const roleActions=roleId?(roleView?(readOnly?'':link(path,'编辑权限')):
      `<button type="button" data-provider-preview>${preview?'返回编辑':'查看菜单效果'}</button>${preview||readOnly?'':link(prefix,'取消')+`<button type="button" class="primary" data-provider-save ${dirty?'':'disabled'}>保存更改</button>`}`):'';
    host.innerHTML=`<div class="provider-access ${path===prefix?'provider-role-list':''} ${roleId?'provider-editor':''}">${!options.embedded&&(employeeId||roleId)?renderStandalonePageHeader({className:'pc-heading',titleHtml:esc(title),backHtml:link(employeeId?'/m-platform/permissions/staff':prefix,'返回列表'),subtitleHtml:roleId?`<span class="pc-tag">${roleView?'查看权限':'编辑权限'}</span>`:undefined,actionsHtml:`${options.workbench&&employeeId&&!options.employeePreview&&!draft.systemEmployeeIds.includes(employeeId)?`<button type="button" data-provider-add-binding ${readOnly?'disabled':''}>添加授权</button>`:roleActions}${!roleId&&!options.employeePreview?`<button type="button" class="primary" data-provider-save ${!dirty||readOnly?'disabled':''}>保存商户访问授权</button>`:''}` }):`<header class="pc-heading ${path===prefix?'permission-role-list-heading':''}"><div class="provider-title">${(!options.embedded&&(employeeId||roleId))?link(employeeId?'/m-platform/permissions/staff':prefix,'返回列表'):''}${options.embedded?`<h2>${options.employeePreview?'商户访问权限':'商户访问授权'}</h2>`:`<h1>${esc(title)}</h1>`}</div>${options.workbench&&employeeId&&!options.employeePreview&&!draft.systemEmployeeIds.includes(employeeId)?`<button type="button" data-provider-add-binding ${readOnly?'disabled':''}>添加授权</button>`:roleActions}</header>`}<p class="pc-error" data-provider-error role="alert"></p>${path===prefix?`<div class="pc-toolbar mp-list-toolbar"><input data-provider-role-search aria-label="搜索角色" placeholder="搜索角色名称" value="${esc(roleQuery)}"><button type="button" class="primary" data-provider-new ${readOnly?'disabled':''}>${ROLE_LIST_CREATE_LABEL}</button></div>`:''}<div class="provider-body">${body}</div>${(!options.employeePreview&&(employeeId||roleId)&&(!options.workbench||!readOnly&&!draft.systemEmployeeIds.includes(employeeId)))?`<footer class="pc-footer"><span>${options.workbench?(dirty?'有未保存的修改':'无未保存修改'):(dirty?'有未保存的修改':roleId?roleSaveNotice||'所有修改已保存':'商户访问授权已保存')}</span>${(!options.embedded&&(employeeId||roleId)||options.actionsHost)?'':`<button type="button" class="primary" data-provider-save ${!dirty||readOnly?'disabled':''}>${employeeId?'保存商户访问授权':'保存授权'}</button>`}</footer>`:''}</div>`;
    if(isEditingRole())refreshPermissionTreeChecks(host,treeNodes,visibleNodes(),treeState);
    for(const [id,top]of positions){const el=host.querySelector<HTMLElement>(`[data-scroll="${id}"]`);if(el)el.scrollTop=top;}
  }
  const handleClick=(ev:Event)=>{
    const b=(ev.target as Element).closest<HTMLElement>('button');if(!b||b.hasAttribute('disabled'))return;
    try{
      if(b.dataset.page){page=b.dataset.page;group='';render();return;}
      if(b.dataset.group){group=b.dataset.group;render();return;}
      if(b.hasAttribute('data-provider-preview')){preview=!preview;render();return;}
      if(b.dataset.roleAuditOpen){const r=draft.roles.find(r=>r.id===b.dataset.roleAuditOpen);if(r)openRoleAuditPanel('provider',r.id,r.name,b);return;}
      if(b.dataset.providerMembers){const r=draft.roles.find(r=>r.id===b.dataset.providerMembers);if(r)openRoleMembersDialog(r.name,memberIds(r.id),accounts,b);return;}
      if(!canEdit())throw Error('暂无授权管理权限。');
      if(b.hasAttribute('data-provider-new')){roleDialog();return;}
      if(b.dataset.providerInfo){roleDialog(b.dataset.providerInfo);return;}
      if(b.dataset.providerCopy){roleDialog(b.dataset.providerCopy,true);return;}
      if(b.dataset.providerDelete){const id=b.dataset.providerDelete;if(members(id))throw Error('此角色仍有员工绑定，请先解除绑定。');modal('删除访问角色','<p>删除后无法恢复。</p>',()=>{draft.roles=draft.roles.filter(r=>r.id!==id);persist('删除访问角色',id);},'确认删除');return;}
      if(b.hasAttribute('data-provider-add-binding')){bindingDialog();return;}
      if(b.dataset.providerBinding){bindingDialog(b.dataset.providerBinding);return;}
      if(b.dataset.providerRemove){const employee=draft.employees.find(e=>e.employeeId===employeeId);if(employee)employee.bindings=employee.bindings.filter(x=>x.id!==b.dataset.providerRemove);mark();render();return;}
      if(b.hasAttribute('data-provider-save')){
        if(!dirty)return;
        if(roleId){
          if(!isEditingRole())return;
          const previous=originalRole(),current=role()!;
          openMPermissionComparison({title:'确认保存更改',summary:`${current.name} · 影响 ${members(roleId)} 位已关联员工`,rows:treeRows(previous,current),
            save:()=>persist('更新访问角色权限',current.name),onSaved:()=>savedRoleSelection(previous)});
        }else modal('保存授权','<p>保存后将按新的角色及范围计算该员工访问权限。</p>',()=>persist('更新商户访问范围',account?.employeeName??employeeId),'确认保存');
      }
    }catch(e){error(e);}
  };
  host.addEventListener('click',handleClick);
  options.actionsHost?.addEventListener('click',handleClick);
  host.addEventListener('input',ev=>{const el=ev.target as HTMLInputElement;if(!el.matches('[data-menu-search],[data-provider-role-search]'))return;const selector=el.matches('[data-provider-role-search]')?'[data-provider-role-search]':'[data-menu-search]';if(selector==='[data-provider-role-search]')roleQuery=el.value;else query=el.value;const pos=el.selectionStart;render();const input=host.querySelector<HTMLInputElement>(selector);input?.focus();input?.setSelectionRange(pos,pos);});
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
