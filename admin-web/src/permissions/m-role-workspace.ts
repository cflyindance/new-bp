import {renderStaffAuthorizationEmpty} from './center-staff-roles';
import {invitationStatus} from './account-opening-ui';
import {esc,renderPermissionEditor} from './center-editor';
import {renderStandalonePageHeader} from '../ui/standalone-page-header';
import {buildCenterCatalog} from './center-catalog';
import {roleAccess,type Role,type Access} from './center-domain';
import {renderRoleTree,renderRoleSummary,renderPermissionCheckboxTree,visibleRoleTree,visiblePermissionCheckboxTree} from './center-role-tree';
import {buildRoleTree,createRoleTreeState,flattenRoleTree,roleSelectionTargets,roleVisibilityTargets,unselectedRoleMenus,undoRoleMenuSelection,visibleRoleBatchTargets,roleSelectionState,toggleRoleSelection,treeEffective,countEffectiveRolePermissions,applyRoleVisibilityChoice,prepareRoleActionGrant,prepareRoleAccessBatch,applyTreeBatch,type RoleTreeNode} from './center-role-tree-model';
import {bindPermissionCheckboxTree,refreshPermissionTreeChecks} from './permission-checkbox-controls';
import {buildMEditorCatalog,renderMRolePermissionEditor} from './m-platform-editor';
import {buildMCheckboxTree,mCheckboxPresentation,applyMCheckboxChoice,prepareMRoleActionGrant,applyMCheckboxBatch} from './m-role-checkbox-tree';
import {readMState,saveMState,currentMAccess} from './m-platform-store';
import {mResolve,mRoleState,type MRole} from './m-platform-domain';
import {mActionKey,mPageKey,PERMISSION_ROLE_LABELS} from './m-platform-catalog';
import {mRoleName,mGrantChanges,openMPermissionComparison} from './m-permission-comparison';
import {readProviderState,saveProviderState,readProviderMerchantDirectory,currentProviderCanTarget} from './provider-access-store';
import {providerRoleScopes,type ProviderRole,type ProviderScope} from './provider-access-domain';
import {openMerchantScopePicker,merchantScopeRows,merchantScopeCount,merchantScopeTable} from './provider-merchant-scopes';
import {listStaffLoginAccounts} from './enterprise-staff-account-store';
import {mRoleRecordsPath} from './permission-audit-domain';
import './center-prototype.css';
import './m-center-alignment.css';

type WorkRole=MRole&{defaultScope?:ProviderScope};
export type MRoleSurface='m'|'provider';
export function mRoleWorkspaceRoute(url:string,type:MRoleSurface){
  const prefix='/m-platform/permissions/'+(type==='m'?'roles':'provider-roles');
  const path=url.split('?')[0];
  if(path===prefix)return {prefix,mode:'list' as const,id:''};
  if(path===prefix+'/new')return {prefix,mode:'new' as const,id:''};
  const match=/^(edit|copy)\/([^/]+)$/.exec(path.slice(prefix.length+1));
  if(!path.startsWith(prefix+'/')||!match)return;
  try{return {prefix,mode:match[1] as 'edit'|'copy',id:decodeURIComponent(match[2])};}catch{return;}
}
export function createMRoleWorkspaceDraft(source?:WorkRole,copy=false):WorkRole {
  return source&&!copy?structuredClone(source):{...(source?structuredClone(source):{}),id:crypto.randomUUID(),name:source?source.name.slice(0,27)+' 副本':'',description:source?.description??'',system:false,grants:structuredClone(source?.grants??{})};
}

/** Shared merchant role workflow with explicit adapters for the two M authorization stores. */
export function bindMRoleWorkspace(host:HTMLElement,url:string,setLeave:(guard:(()=>boolean)|undefined)=>void,type:MRoleSurface):boolean {
  const route=mRoleWorkspaceRoute(url,type);if(!route)return false;
  const {prefix,mode,id}=route;
  const provider=type==='provider',pageId=provider?'provider-roles':'roles';
  let mState=provider?undefined:readMState(),pState=provider?readProviderState():undefined;
  const roles=():WorkRole[]=>mState?.roles??pState!.roles;
  const may=(action='edit')=>currentMAccess(mActionKey(pageId,provider?'manage':action))==='edit';
  const original=roles().find(role=>role.id===id),creation=mode==='new'||mode==='copy';
  let draft=mode==='list'?undefined:original||mode==='new'?createMRoleWorkspaceDraft(original,mode==='copy'):undefined;
  const baseline=draft&&structuredClone(draft);
  const readonly=!may(creation?'create':'edit')||new URLSearchParams(url.split('?')[1]??'').get('view')==='effective';
  let query='',index=0,size=20,category='';
  const catalog=buildCenterCatalog(),mCatalog=provider?undefined:buildMEditorCatalog();
  const nodes=provider?buildRoleTree(catalog):buildMCheckboxTree(mCatalog!);
  const keys=new Set<string>(),shared=new Set<string>();
  for(const node of flattenRoleTree(nodes))if(node.key){if(keys.has(node.key))shared.add(node.key);keys.add(node.key);}
  const directory=provider?readProviderMerchantDirectory():undefined;
  const scopeDirectory={stores:directory?.stores.filter(store=>currentProviderCanTarget(store.merchantId,store.storeId)).map(store=>({id:store.storeId,title:store.name,brand:store.merchantId,region:store.regionId,address:store.address,postalCode:store.postalCode}))??[],brands:directory?.merchants.filter(brand=>currentProviderCanTarget(brand.merchantId)).map(brand=>({id:brand.merchantId,name:brand.name,bid:brand.bid}))??[]};
  const name=(r:WorkRole)=>provider?r.name:mRoleName(r.id,r.name);
  const memberIds=(roleId:string)=>provider?pState!.employees.filter(e=>e.bindings.some(b=>b.roleId===roleId)).map(e=>e.employeeId):mState!.employees.filter(e=>e.roleIds.includes(roleId)).map(e=>e.id);
  const scopes=(r:WorkRole)=>r.defaultScope?[r.defaultScope]:provider?providerRoleScopes(pState!,r.id):[];
  const asRole=(r:WorkRole):Role=>r as Role;
  const count=(r:WorkRole)=>provider?countEffectiveRolePermissions(catalog,nodes,asRole(r)):new Set(flattenRoleTree(nodes).filter(n=>n.key&&n.kind!=='directory'&&mResolve(mRoleState(r),'preview',n.key)!=='hidden').map(n=>n.key)).size;
  const dirty=()=>!!draft&&JSON.stringify(draft)!==JSON.stringify(baseline);
  const guard=()=>setLeave(dirty()?()=>confirm('有未保存的修改，确定放弃并离开？'):undefined);
  const editPath=(roleId:string,section='')=>prefix+'/edit/'+encodeURIComponent(roleId)+(section?'?section='+section:'');
  const link=(label:string,path:string,attrs='')=>`<a ${attrs.includes('class="')?'':'class="pc-link"'} href="#${path}" ${attrs}>${label}</a>`;
  const action=(label:string,attr:string,enabled=true,primary=false)=>`<button type="button" ${attr} ${enabled?'':'disabled'} ${attr.includes('class="')?'':`class="${primary?'primary':''}"`}>${label}</button>`;
  const error=(value:unknown)=>{const target=host.querySelector('[data-workspace-error]');if(target)target.textContent=(value as Error).message;};
  host.classList.add('pc-merchant-aligned');
  host.dataset.mbList=mode==='list'?'page':'detail';
  host.classList.toggle('mp-role-reference-list',mode==='list');

  function dialog(title:string,body:string,submit?:()=>void,submitLabel='确定'):HTMLDialogElement {
    const trigger=document.activeElement as HTMLElement|null,modal=document.createElement('dialog');
    modal.className='pc-dialog pc-prototype-workspace-modal';modal.setAttribute('aria-label',title);
    modal.innerHTML=`<form class="pc"><header class="pc-heading"><div class="pc-prototype-modal-heading"><button type="button" data-close aria-label="关闭">×</button><h2>${esc(title)}</h2></div>${submit?'<button type="submit" class="primary">'+esc(submitLabel)+'</button>':''}</header><div class="pc-form">${body}</div><p class="pc-error" role="alert"></p></form>`;
    modal.querySelector('[data-close]')!.addEventListener('click',()=>modal.close());
    modal.addEventListener('keydown',e=>{if(e.key==='Escape')e.stopPropagation();});
    modal.addEventListener('close',()=>{modal.remove();if(trigger?.isConnected)trigger.focus();},{once:true});
    modal.querySelector('form')!.onsubmit=e=>{e.preventDefault();try{submit?.();modal.close();}catch(error){modal.querySelector('[role=alert]')!.textContent=(error as Error).message;}};
    host.append(modal);modal.showModal();return modal;
  }
  function members(role:WorkRole):void {
    const ids=[...new Set(memberIds(role.id))],accounts=listStaffLoginAccounts();
    const modal=dialog(name(role)+' · 角色成员',`<div class="pc-prototype-search"><input type="search" aria-label="搜索角色成员" placeholder="搜索员工姓名或邮箱"></div><div class="mp-role-member-rows"></div>`);
    modal.classList.add('mp-role-members');
    const count=document.createElement('small');count.className='pc-muted pc-prototype-count';count.textContent='共 '+ids.length+' 人';
    modal.querySelector('h2')!.append(count);
    const search=modal.querySelector<HTMLInputElement>('input')!;
    const rows=modal.querySelector<HTMLElement>('.mp-role-member-rows')!;
    const renderMembers=()=>{
      const needle=search.value.trim().toLowerCase();
      const matching=ids.map(id=>({id,account:accounts.find(a=>a.employeeId===id)})).filter(({id,account})=>[id,account?.employeeName,account?.loginEmail].some(value=>value?.toLowerCase().includes(needle)));
      rows.innerHTML=`<table><thead><tr><th scope="col">员工</th><th scope="col">账号状态</th></tr></thead><tbody>${matching.map(({id,account})=>{
        const label=account?.employeeName||id,status=account?invitationStatus(account):'—';
        return `<tr><td><div class="pc-staff-card-identity"><span class="pc-staff-card-avatar" aria-hidden="true">${esc(Array.from(label)[0])}</span><div><strong>${esc(label)}</strong><br><small class="pc-muted">${esc(account?.loginEmail??'—')}</small></div></div></td><td><span class="pc-staff-status" data-tone="${status==='已启用'?'success':status==='待接受邀请'?'pending':'neutral'}">${esc(status)}</span></td></tr>`;
      }).join('')||'<tr><td colspan="2" class="pc-empty">'+(ids.length?'暂无匹配成员':'暂无角色成员')+'</td></tr>'}</tbody></table>`;
    };
    search.addEventListener('input',renderMembers);renderMembers();
  }
  function remove(role:WorkRole):void {
    if(!may('delete')||role.system)throw Error('暂无删除权限');
    if(memberIds(role.id).length)throw Error('请先解除全部关联员工，再删除角色。');
    dialog('删除角色',`<p>确定删除角色“${esc(name(role))}”？</p>`,()=>{
      if(provider){const next=structuredClone(pState!);next.roles=next.roles.filter(r=>r.id!==role.id);pState=saveProviderState(next,pState!.revision,role.name,'删除访问角色');}
      else{const next=structuredClone(mState!);next.roles=next.roles.filter(r=>r.id!==role.id);mState=saveMState(next,'删除角色',role.name,['roles','delete']);}
      render();
    },'删除');
  }
  function summary(r:WorkRole):string {
    if(provider)return renderRoleSummary(catalog,asRole(r),nodes,category);
    const p=mCheckboxPresentation(r,r,shared);
    const visible=(list:RoleTreeNode[]):RoleTreeNode[]=>list.flatMap(node=>{const children=visible(node.children);return p.effective(node)!=='hidden'||children.length?[{...node,children}]:[];});
    const roots=visible(nodes),active=roots.find(n=>n.id===category)??roots[0];if(!active)return '';
    const row=(node:RoleTreeNode):string=>`<li>${node.children.length?`<details open><summary>${esc(node.title)}</summary><ul>${node.children.map(row).join('')}</ul></details>`:`<div class="pc-role-summary-row"><span>${esc(node.title)}</span><small>${node.kind==='action'?'允许':p.effective(node)==='edit'?'可编辑':'可见只读'}</small></div>`}</li>`;
    return `<div class="pc-role-summary"><nav aria-label="权限分类">${roots.map(node=>action('<span>'+esc(node.title)+'</span><small>'+new Set(flattenRoleTree([node]).filter(item=>item.key&&item.kind!=='directory').map(item=>item.key)).size+'</small>',`data-role-summary-category="${esc(node.id)}" ${node.id===active.id?'aria-current="page"':''}`)).join('')}</nav><section class="pc-role-summary-detail" aria-label="${esc(active.title)}"><header><h3>${esc(active.title)}</h3><div>${action('全部展开','data-role-summary-expand="open"')}${action('全部收起','data-role-summary-expand="close"')}</div></header><ul>${(active.children.length?active.children:[active]).map(row).join('')}</ul></section></div>`;
  }
  function picker():void {
    if(readonly||!draft)return;
    let candidate=structuredClone(draft);
    const tree=createRoleTreeState(),original=structuredClone(candidate);
    const mayDefault=(key:string)=>currentMAccess(key)!=='hidden';
    const p=()=>mCheckboxPresentation(candidate,original,shared,mayDefault);
    for(const node of flattenRoleTree(nodes))if(node.kind==='page'&&node.children.length)tree.collapsed.add(node.id);
    const setChoice=(node:RoleTreeNode,choice:Access)=>{
      if(node.kind==='action'&&choice==='edit'){
        const plan=provider?prepareRoleActionGrant(catalog,asRole(candidate),node):prepareMRoleActionGrant(candidate,node,key=>currentMAccess(key)==='edit',key=>flattenRoleTree(nodes).find(item=>item.key===key)?.title??key);
        if(!plan.dependencies.length||confirm('启用「'+node.title+'」需要将「'+plan.dependencies.join('、')+'」设为可编辑。确定应用到当前草稿？'))candidate=plan.role;
      }else if(provider)applyRoleVisibilityChoice(catalog,asRole(candidate),node,choice);
      else if(node.children.length&&(node.kind==='directory'||node.kind==='group'||node.kind==='page')){
        let next=structuredClone(candidate);
        if(choice==='read'&&node.key&&p().effective(node)==='hidden')applyMCheckboxChoice(next,node,'read',mayDefault,true);
        const after=mCheckboxPresentation(next,original,shared,mayDefault);
        const targets=choice==='read'
          ?roleSelectionTargets(node.children).filter(item=>after.effective(item)==='hidden')
          :roleVisibilityTargets(node);
        applyMCheckboxBatch(next,targets,choice,mayDefault,true);
        if(choice==='read'){
          for(const child of flattenRoleTree(node.children)){
            if(child.kind==='action'&&after.effective(child)==='hidden'){
              next=prepareMRoleActionGrant(next,child,key=>currentMAccess(key)==='edit',key=>flattenRoleTree(nodes).find(item=>item.key===key)?.title??key).role;
            }
          }
        }
        candidate=next;
      }else applyMCheckboxChoice(candidate,node,choice,mayDefault,true);
    };
    const batch=(list:RoleTreeNode[],choice:Access)=>{
      if(provider)applyTreeBatch(catalog,asRole(candidate),list,choice);
      else{
        const next=structuredClone(candidate);
        applyMCheckboxBatch(next,list,choice,mayDefault,true);
        candidate=next;
      }
    };
    const modal=dialog('配置角色权限','<div data-role-picker></div>',()=>{draft=structuredClone(candidate);guard();render();});
    modal.classList.add('pc-role-permission-workspace');
    const area=modal.querySelector<HTMLElement>('[data-role-picker]')!;
    const headerCount=document.createElement('small');
    headerCount.className='pc-muted pc-prototype-count';
    modal.querySelector('h2')?.append(headerCount);
    const visible=()=>provider?visibleRoleTree(catalog,asRole(candidate),asRole(original),tree).nodes:visiblePermissionCheckboxTree(nodes,tree,p()).nodes;
    const effective=(node:RoleTreeNode)=>provider?treeEffective(catalog,asRole(candidate),node):p().effective(node);
    const draw=()=>{
      const presentation=p();
      headerCount.textContent='可见 '+roleSelectionTargets(nodes).filter(node=>node.kind==='page'&&effective(node)!=='hidden').length+' 个页面';
      area.innerHTML=provider?renderRoleTree(catalog,asRole(candidate),asRole(original),tree,true):renderPermissionCheckboxTree(nodes,tree,presentation,true,true);
      refreshPermissionTreeChecks(area,nodes,visible(),tree);
    };
    bindPermissionCheckboxTree({root:area,nodes,state:tree,visible,render:draw,error:e=>{modal.querySelector('[role=alert]')!.textContent=(e as Error).message;},setChoice,setGroupVisibility:setChoice,batch});
    area.addEventListener('click',event=>{
      const button=(event.target as Element).closest<HTMLButtonElement>('button');
      if(!button||button.disabled)return;
      const value=button.dataset.value;
      const access=value==='hidden'||value==='read'||value==='edit'?value:undefined;
      const option=button.dataset.pickerOption;
      const node=flattenRoleTree(nodes).find(item=>item.id===button.dataset.rolePrototypeChoice);
      const selectAll=button.hasAttribute('data-role-tree-menu-select-all');
      if(!option&&!node&&!selectAll&&!button.hasAttribute('data-role-tree-reset-filters')&&!button.hasAttribute('data-role-tree-select-global'))return;
      const focus=button.closest('[popover]')?.id;
      const alert=modal.querySelector<HTMLElement>('[role=alert]')!;
      alert.textContent='';
      try{
        if(option==='status'&&access)tree.statusFilter=tree.statusFilter===access?undefined:access;
        if(option==='checked'&&(value==='selected'||value==='unselected'))tree.checkedFilter=tree.checkedFilter===value?undefined:value;
        if(button.hasAttribute('data-role-tree-reset-filters')){tree.search='';tree.statusFilter=undefined;tree.checkedFilter=undefined;}
        if(button.hasAttribute('data-role-tree-select-global'))toggleRoleSelection(nodes,nodes,tree.selected,!roleSelectionState(nodes,tree.selected).checked);
        if(selectAll){
          if(tree.undoSelectAll){
            tree.undoSelectAll();
            tree.undoSelectAll=undefined;
          }else{
            const targets=unselectedRoleMenus(nodes,effective);
            if(targets.length){
              const before=structuredClone(candidate);
              batch(targets,'read');
              const after=structuredClone(candidate);
              if(JSON.stringify(before)!==JSON.stringify(after)){
                tree.undoSelectAll=()=>undoRoleMenuSelection(before,after,candidate);
              }
            }
          }
        }
        if(node&&access)setChoice(node,access);
        if(option==='batch'&&access){
          const targets=visibleRoleBatchTargets(nodes,effective).filter(item=>provider||p().choices?.(item).some(([value])=>value==='edit'));
          if(!targets.length)throw Error('请先勾选要修改的项目');
          let next=structuredClone(candidate);
          let adjustsParents=false;
          if(provider){
            const plan=prepareRoleAccessBatch(catalog,asRole(candidate),targets,access);
            next=plan.role;
            adjustsParents=plan.dependencies.length>0;
          }else{
            applyMCheckboxBatch(next,targets,access,mayDefault,true);
            const after=mCheckboxPresentation(next,original,shared,mayDefault);
            const blocked=targets.find(item=>after.effective(item)!==access);
            if(blocked)throw Error('「'+blocked.title+'」无法应用目标权限，请检查该项权限依赖');
          }
          const title=access==='read'?'批量设为只读':'批量设为可编辑';
          const prompt='将 '+targets.length+' 个已勾选项目设为'+(access==='read'?'只读':'可编辑')+'。'+(adjustsParents?'所需的上级权限也会设为可编辑。':'');
          button.closest<HTMLElement>('[popover]:popover-open')?.hidePopover();
          const focusBatch=()=>{if(focus)area.querySelector<HTMLElement>('[popovertarget="'+CSS.escape(focus)+'"]')?.focus();};
          focusBatch();
          const confirmation=dialog(title,'<p>'+prompt+'</p>',()=>{
            candidate=next;
            draw();
          },'确认应用');
          confirmation.addEventListener('close',focusBatch,{once:true});
          return;
        }
        draw();
        if(selectAll)area.querySelector<HTMLButtonElement>('[data-role-tree-menu-select-all]')?.focus({preventScroll:true});
        if(focus)area.querySelector<HTMLElement>('[popovertarget="'+CSS.escape(focus)+'"]')?.focus();
      }catch(error){alert.textContent=(error as Error).message;}
    });
    draw();
  }
  function preview():void {
    if(!draft)return;
    let page='',group='',search='';
    const modal=dialog('菜单效果预览','<div data-role-preview></div>');modal.classList.add('pc-role-menu-preview');
    const area=modal.querySelector<HTMLElement>('[data-role-preview]')!;
    const value=(key:string):Access=>provider?roleAccess(asRole(draft!),key,catalog.resources):mResolve(mRoleState(draft!),'preview',key);
    const draw=()=>{if(!provider&&!page)page=[...mCatalog!.resources.values()].find(resource=>resource.type==='page'&&value(resource.key)!=='hidden')?.key??'';area.innerHTML=provider?renderPermissionEditor({catalog,page,group,search,preview:true,readonly:true,staff:false,effectiveOnly:true,hideGenericEdit:true,own:value,value}):renderMRolePermissionEditor({catalog:mCatalog!,selected:page,search,preview:true,readonly:true,own:value,value});};
    area.addEventListener('click',event=>{const control=(event.target as Element).closest<HTMLElement>('[data-page],[data-group]');if(control?.dataset.page){page=control.dataset.page;group='';}if(control?.dataset.group)group=control.dataset.group;draw();});
    area.addEventListener('input',event=>{const input=event.target as HTMLInputElement;if(input.hasAttribute('data-menu-search')){search=input.value;const caret=input.selectionStart;draw();const next=area.querySelector<HTMLInputElement>('[data-menu-search]');next?.focus();next?.setSelectionRange(caret,caret);}});draw();
  }
  function configureScope(trigger:HTMLElement,brandMode=false):void {
    if(!draft||readonly||!provider)return;
    const existing=scopes(draft);
    const initial:ProviderScope=brandMode
      ?{mode:'brands',ids:[...new Set(existing.filter(scope=>scope.mode==='brands').flatMap(scope=>scope.ids))]}
      :{mode:'stores',ids:[...new Set(existing.flatMap(scope=>scope.mode==='stores'?scope.ids:scopeDirectory.stores.filter(store=>scope.ids.includes(store.brand)).map(store=>store.id)))]};
    const scroll=host.querySelector<HTMLElement>('.pc-role-config-scroll')?.scrollTop??0;
    openMerchantScopePicker({
      title:brandMode?'配置授权品牌':'配置授权门店',workspace:true,initial,directory:scopeDirectory,
      allowEmpty:true,submitLabel:'确定',trigger,onSave:scope=>{
        draft!.defaultScope=scope;
        guard();render();
        const body=host.querySelector<HTMLElement>('.pc-role-config-scroll');
        if(body)body.scrollTop=scroll;
        requestAnimationFrame(()=>host.querySelector<HTMLElement>(brandMode?'[data-workspace-brand-scope]':'[data-workspace-scope]')?.focus({preventScroll:true}));
      },
    });
  }
  function removeAuthorizedScope(keys:Set<string>):void {
    if(!provider||readonly||!draft?.defaultScope||!keys.size)return;
    dialog('移除授权范围',`<p>确认移除所选的 ${keys.size} 项授权范围？</p>`,()=>{
      const scope=draft?.defaultScope;
      if(!scope)return;
      draft!.defaultScope={mode:scope.mode,ids:scope.ids.filter(id=>!keys.has(scope.mode+':'+id))};
      const top=host.querySelector<HTMLElement>('.pc-role-config-scroll')?.scrollTop??0;
      guard();render();
      const body=host.querySelector<HTMLElement>('.pc-role-config-scroll');
      if(body)body.scrollTop=top;
      requestAnimationFrame(()=>host.querySelector<HTMLElement>('[data-workspace-scope]')?.focus({preventScroll:true}));
    },'移除');
  }
  const roleScopeBoxes=()=>[...host.querySelectorAll<HTMLInputElement>('#m-role-stores [data-provider-extra-selection]')];
  function syncRoleScopeSelection():void {
    const all=host.querySelector<HTMLInputElement>('#m-role-stores [data-provider-scope-all]');
    const batch=host.querySelector<HTMLButtonElement>('[data-workspace-scope-remove]');
    if(!all||!batch)return;
    const boxes=roleScopeBoxes(),checked=boxes.filter(box=>box.checked).length;
    all.checked=checked===boxes.length;
    all.indeterminate=checked>0&&checked<boxes.length;
    batch.disabled=checked===0;
  }
  function save():void {
    if(!draft||readonly)throw Error('暂无操作权限');
    if(!draft.name.trim()){host.querySelector<HTMLInputElement>('[data-role-name]')?.focus();throw Error('请输入角色名称');}
    const candidate=structuredClone(draft);candidate.name=candidate.name.trim();candidate.description=candidate.description.trim();
    if(!dirty()&&!creation)return;
    const write=()=>{
      if(provider){const next=structuredClone(pState!);if(creation)next.roles.push({...candidate,system:false});else next.roles[next.roles.findIndex(r=>r.id===id)]={...candidate,system:!!candidate.system};pState=saveProviderState(next,pState!.revision,candidate.name,creation?mode==='copy'?'复制访问角色':'新建访问角色':'更新访问角色配置');}
      else{const next=structuredClone(mState!);if(creation)next.roles.push(candidate);else next.roles[next.roles.findIndex(r=>r.id===id)]=candidate;mState=saveMState(next,creation?mode==='copy'?'复制角色':'新建角色':'更新角色配置',candidate.name,['roles',creation?'create':'edit']);}
      setLeave(undefined);location.hash=prefix;
    };
    openMPermissionComparison({title:'确认保存角色',summary:name(candidate),rows:[{label:'角色名称',before:creation?'—':original?.name??'—',after:candidate.name},{label:'描述',before:creation?'—':original?.description||'—',after:candidate.description||'—'},{label:'角色权限',before:creation?'—':`${count(original!)} 项`,after:`${count(candidate)} 项`},...(provider?[{label:'授权范围',before:creation?'—':merchantScopeCount(scopes(original!)),after:merchantScopeCount(scopes(candidate))}]:[]),...(!provider?mGrantChanges(creation?{}:original!.grants,candidate.grants):[])].filter(row=>row.before!==row.after),save:write});
  }
  function render():void {
    if(mode==='list'){
      const matching=roles().filter(r=>(name(r)+' '+r.description).toLowerCase().includes(query.trim().toLowerCase()));
      index=Math.max(0,Math.min(index,Math.ceil(matching.length/size)-1));
      const cards=matching.slice(index*size,(index+1)*size).map(r=>{
        const roleId=esc(r.id),menuId='m-role-menu-'+type+'-'+encodeURIComponent(r.id),members=memberIds(r.id).length;
        return `<li class="pc-role-card"><div class="pc-role-card-main"><span class="pc-role-symbol" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor"><rect x="2" y="4" width="16" height="12" rx="2"/><circle cx="7" cy="9" r="1.5"/><path d="M4 14c0-3 6-3 6 0m2-6h4m-4 4h4"/></svg></span><div class="pc-role-card-heading"><h2>${link(esc(name(r)),editPath(r.id),'class="pc-role-card-title"')}${r.system?'<span class="pc-tag">系统角色</span>':''}</h2><div class="pc-role-card-summary">${link('权限：'+count(r),editPath(r.id,'permissions'))}${action('成员：'+members,`data-workspace-members="${roleId}"`)}${provider?link('授权商户：'+merchantScopeCount(scopes(r)),editPath(r.id,'stores')):''}</div></div></div><div class="pc-card-actions">${action('⋯',`class="pc-card-more" popovertarget="${menuId}" aria-label="${esc(name(r))}的更多操作"`)}<div id="${menuId}" class="pc-card-menu" popover="auto">${link('编辑角色',editPath(r.id))}${link('配置权限',editPath(r.id,'permissions'))}${provider?link('授权门店',editPath(r.id,'stores')):''}${action('查看成员',`data-workspace-members="${roleId}"`)}${may('create')?link('复制角色',prefix+'/copy/'+encodeURIComponent(r.id)):''}${currentMAccess(mPageKey('permission-log'))!=='hidden'?link('变更记录',mRoleRecordsPath(type,r.id)):''}<div class="pc-card-action-divider"></div>${action('删除角色',`data-workspace-delete="${roleId}"`,may('delete')&&!r.system)}</div></div></li>`;
      }).join('');
      host.innerHTML=`<header class="pc-heading"><h1>${provider?PERMISSION_ROLE_LABELS.merchantTitle:PERMISSION_ROLE_LABELS.platformTitle}</h1></header><div class="pc-toolbar pc-prototype-toolbar"><div class="pc-prototype-search mp-role-search"><svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4 4"/></svg><input type="search" data-workspace-query aria-label="搜索角色" placeholder="搜索角色名称或描述" value="${esc(query)}"></div>${may('create')?link('＋ 新建角色',prefix+'/new','class="pc-link primary"'):action('新建角色','',false,true)}</div><p class="pc-error" role="alert" data-workspace-error></p><div class="pc-role-list-scroll"><ul class="pc-role-cards">${cards||'<li class="pc-empty">暂无匹配角色</li>'}</ul></div><nav class="pc-prototype-pagination" aria-label="分页"><span>共 ${matching.length} 条</span><div>${action('‹',`data-workspace-page="${index-1}" aria-label="上一页"`,index>0)}${action(String(index+1),'aria-current="page"')}${action('›',`data-workspace-page="${index+1}" aria-label="下一页"`,(index+1)*size<matching.length)}<select data-workspace-size aria-label="每页条数">${[20,50,100].map(n=>`<option value="${n}" ${n===size?'selected':''}>${n} 条/页</option>`).join('')}</select></div></nav>`;
      return;
    }
    if(!draft){host.innerHTML=renderStandalonePageHeader({titleHtml:'角色不存在',backHtml:link('返回角色列表',prefix)});return;}
    const countValue=count(draft),ranges=provider?scopes(draft).filter(scope=>scope.ids.length):[];
    const scopeRows=merchantScopeRows(ranges,scopeDirectory);
    const removableScope=!readonly&&!!draft.defaultScope;
    host.innerHTML=`<section class="pc-full pc-role-config">${renderStandalonePageHeader({className:'pc-heading',titleHtml:esc(creation?mode==='copy'?'复制角色':'新建角色':name(draft)),backHtml:link('返回角色列表',prefix),actionsHtml:readonly?'':`<span class="pc-muted" role="status" data-role-dirty>${dirty()?'有未保存修改':''}</span>${action('保存','data-workspace-save',creation||dirty(),true)}`})}<p class="pc-error" role="alert" data-workspace-error></p><div class="pc-role-config-scroll"><section class="pc-role-config-surface"><h2>基本信息</h2><div class="pc-role-fields"><label><span>角色名称 <b class="pc-role-required">*</b></span><input data-role-name placeholder="输入角色名称" maxlength="30" value="${esc(draft.name)}" ${readonly?'readonly':'required'}></label><label>描述<textarea data-role-description placeholder="输入角色描述" maxlength="160" ${readonly?'readonly':''}>${esc(draft.description)}</textarea></label></div></section><section class="pc-role-config-surface" id="m-role-permissions"><div class="pc-role-section-heading"><div><h2>角色权限</h2>${countValue?`<p class="pc-role-summary-count">共 <mark>${countValue}</mark> 项</p>`:''}</div><div class="pc-actions">${countValue?action('查看菜单效果','data-workspace-preview'):''}${readonly?'':action(countValue?'配置':'添加','data-workspace-picker')}</div></div>${countValue?summary(draft):'<div class="pc-picker-empty">未配置</div>'}</section>${provider?`<section class="pc-role-config-surface" id="m-role-stores"><div class="pc-role-section-heading"><div><h2>授权门店</h2>${ranges.length?`<p class="pc-muted">${merchantScopeCount(ranges)}</p>`:''}</div>${readonly?'':`<div class="pc-actions">${action('批量移除','data-workspace-scope-remove',false)}${action('按品牌授权','data-workspace-brand-scope')}${action('添加门店','data-workspace-scope')}</div>`}</div>${!draft.defaultScope&&ranges.length?'<p class="pc-muted">按员工原授权</p>':''}${ranges.length?merchantScopeTable(scopeRows,{employeeWorkspace:true,selectable:removableScope,removable:removableScope}):renderStaffAuthorizationEmpty('未配置')}</section>`:''}</div></section>`;
  }
  host.addEventListener('input',event=>{
    const input=event.target as HTMLInputElement;
    if(input.hasAttribute('data-workspace-query')){query=input.value;index=0;render();const next=host.querySelector<HTMLInputElement>('[data-workspace-query]');next?.focus();next?.setSelectionRange(query.length,query.length);}
    if(!readonly&&draft&&(input.hasAttribute('data-role-name')||input.hasAttribute('data-role-description'))){if(input.hasAttribute('data-role-name'))draft.name=input.value;else draft.description=input.value;guard();const status=host.querySelector('[data-role-dirty]');if(status)status.textContent=dirty()?'有未保存修改':'';const saveButton=host.querySelector<HTMLButtonElement>('[data-workspace-save]');if(saveButton)saveButton.disabled=!creation&&!dirty();}
  });
  host.addEventListener('change',event=>{const input=event.target as HTMLSelectElement;if(input.hasAttribute('data-workspace-size')){size=Number(input.value);index=0;render();}});
  host.addEventListener('change',event=>{
    const input=event.target;
    if(!(input instanceof HTMLInputElement)||!input.closest('#m-role-stores'))return;
    if(input.hasAttribute('data-provider-scope-all'))roleScopeBoxes().forEach(box=>{box.checked=input.checked;});
    if(input.matches('[data-provider-scope-all],[data-provider-extra-selection]'))syncRoleScopeSelection();
  });
  host.addEventListener('click',event=>{
    const target=(event.target as Element).closest<HTMLElement>('button');if(!target||target.hasAttribute('disabled'))return;
    try{
      if(target.hasAttribute('data-workspace-page')){index=Number(target.dataset.workspacePage);render();}
      if(target.dataset.workspaceMembers){const r=roles().find(r=>r.id===target.dataset.workspaceMembers);if(r)members(r);}
      if(target.dataset.workspaceDelete){const r=roles().find(r=>r.id===target.dataset.workspaceDelete);if(r)remove(r);}
      if(target.hasAttribute('data-workspace-picker'))picker();
      if(target.hasAttribute('data-workspace-preview'))preview();
      if(target.hasAttribute('data-workspace-scope')||target.hasAttribute('data-workspace-brand-scope'))configureScope(target,target.hasAttribute('data-workspace-brand-scope'));
      if(target.hasAttribute('data-workspace-scope-remove'))removeAuthorizedScope(new Set(roleScopeBoxes().filter(box=>box.checked).map(box=>box.value)));
      if(target.dataset.providerExtraRemove&&target.closest('#m-role-stores'))removeAuthorizedScope(new Set([target.dataset.providerExtraRemove]));
      if(target.hasAttribute('data-workspace-save'))save();
      if(target.dataset.roleSummaryCategory){category=target.dataset.roleSummaryCategory;render();}
      if(target.dataset.roleSummaryExpand)host.querySelectorAll<HTMLDetailsElement>('.pc-role-summary-detail details').forEach(detail=>detail.open=target.dataset.roleSummaryExpand==='open');
    }catch(e){error(e);}
  });
  render();guard();
  const section=new URLSearchParams(url.split('?')[1]??'').get('section');
  if(section)host.querySelector('#m-role-'+section)?.scrollIntoView({block:'start'});
  return true;
}
