import {authorizationSelection} from './center-authorization';
import type {Catalog} from './center-catalog';
import type {Access,Role} from './center-domain';
import {readonlyChildDefault} from './center-child-defaults';
import {buildRoleTree,flattenRoleTree,treeSelection,treeEffective,treeRestriction,treeChanged,countEffectiveRolePermissions,roleSelectionTargets,roleSelectionState,roleSelectionKey,roleVisibilityTargets,unselectedRoleMenus,isConcreteRoleAccessTarget,visibleRoleBatchTargets,type RoleTreeNode,type RoleTreeState} from './center-role-tree-model';
import './center-role-tree.css';

const esc=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const kindLabel={directory:'目录',page:'页面',content:'内容',setting:'设置项',action:'操作',object:'业务内容',group:'分组'};
export function treeChoices(n:RoleTreeNode):[Access,string][]{
  return n.kind==='action'?[['hidden','禁止'],['edit','允许']]:n.kind==='page'||n.kind==='setting'||n.kind==='object'?[['hidden','不可见'],['read','可见只读'],['edit','可编辑']]:[['hidden','不可见'],['read','可见']];
}
export interface RoleTreePresentation {
  choice: (node:RoleTreeNode)=>Access;
  effective: (node:RoleTreeNode)=>Access;
  restriction: (node:RoleTreeNode)=>string;
  changed: (node:RoleTreeNode)=>boolean;
  choices?: (node:RoleTreeNode)=>[Access,string][];
  source?: (node:RoleTreeNode)=>string;
  partial?: (node:RoleTreeNode)=>boolean;
  blocked?: (node:RoleTreeNode,choice:Access)=>boolean;
}
function merchantTreePresentation(c:Catalog,role:Role,original:Role):RoleTreePresentation {
  return {
    choice:n=>treeSelection(c,role,n),
    effective:n=>treeEffective(c,role,n),
    restriction:n=>treeRestriction(c,role,n),
    blocked:n=>treeRestriction(c,role,n)==='所需内容不可见',
    changed:n=>treeChanged(c,role,original,n),
    partial:n=>!!(n.authorization&&authorizationSelection(n.authorization,k=>role.grants[k]??'hidden')==='mixed'&&(n.kind!=='action'||n.authorization.editKeys.some(k=>role.grants[k]==='edit'))),
    source:n=>{
      const r=n.key?c.resources.get(n.key):undefined;
      const explicit=!!n.key&&role.grants[n.key]!==undefined;
      return r&&(role.defaultedGrants?.includes(r.key)||readonlyChildDefault(role,r,c.resources)!==undefined&&!explicit)?(n.kind==='action'?'默认禁止':'默认只读'):explicit?'单独设置':'';
    },
  };
}
export function visibleRoleTree(c:Catalog,role:Role,original:Role,s:RoleTreeState) {
  return visiblePermissionCheckboxTree(buildRoleTree(c),s,merchantTreePresentation(c,role,original));
}
export function renderRoleTree(c:Catalog,role:Role,original:Role,s:RoleTreeState,visibility=false):string {
  return renderPermissionCheckboxTree(buildRoleTree(c),s,merchantTreePresentation(c,role,original),true,visibility);
}
export function visiblePermissionCheckboxTree(roots:RoleTreeNode[],s:RoleTreeState,p:Pick<RoleTreePresentation,'effective'|'changed'>,visibility=false):{roots:RoleTreeNode[];category:RoleTreeNode|undefined;nodes:RoleTreeNode[];visibilityChecks:Map<string,{checked:boolean;mixed:boolean}>} {
  const visibilityChecks=new Map<string,{checked:boolean;mixed:boolean}>();
  const collectChecks=(node:RoleTreeNode):{total:number;on:number}=>{
    const visible=p.effective(node)!=='hidden';
    // A page with only separate operations also has its own visibility checkbox.
    const ownPage=!!node.key&&node.kind==='page'&&node.children.every(child=>child.kind==='action');
    let total=ownPage?1:0,on=ownPage&&visible?1:0;
    for(const child of node.children){
      const counts=collectChecks(child);
      total+=counts.total;on+=counts.on;
    }
    visibilityChecks.set(node.id,{checked:total?on===total:visible,mixed:on>0&&on<total});
    return total?{total,on}:{total:node.key?1:0,on:node.key&&visible?1:0};
  };
  if(visibility)for(const root of roots)collectChecks(root);
  const category=roots.find(n=>n.id===s.category)??roots[0],query=s.search.trim().toLowerCase();
  const visit=(n:RoleTreeNode,ancestorMatch=false):RoleTreeNode|undefined=>{
    const match=ancestorMatch||!query||n.title.toLowerCase().includes(query);
    const children=n.children.flatMap(child=>{const next=visit(child,match&&!!query);return next?[next]:[];});
    const effective=p.effective(n);
    const granted=!s.onlyGranted||effective!=='hidden';
    const changed=!s.onlyChanged||p.changed(n);
    const selected=visibility?visibilityChecks.get(n.id)?.checked:s.selected.has(roleSelectionKey(n));
    const status=!s.statusFilter||s.statusFilter===effective;
    const checked=!s.checkedFilter||((!visibility||!!n.key)&&(s.checkedFilter==='selected')===selected);
    return (match&&granted&&changed&&status&&checked)||children.length?{...n,children}:undefined;
  };
  return {roots,category,visibilityChecks,nodes:(query?roots:category?[category]:[]).flatMap(n=>{const next=visit(n);return next?[next]:[];})};
}
export function renderPermissionCheckboxTree(roots:RoleTreeNode[],s:RoleTreeState,p:RoleTreePresentation,prototype=false,visibility=false):string {
  const selecting=!visibility;
  const {category,nodes,visibilityChecks}=visiblePermissionCheckboxTree(roots,s,p,visibility),filtering=!!s.search.trim()||s.onlyGranted||s.onlyChanged||!!s.statusFilter||!!s.checkedFilter;
  const selectable=roleSelectionTargets(nodes),selected=roleSelectionTargets(roots).filter(n=>s.selected.has(roleSelectionKey(n))),currentSelection=roleSelectionState(nodes,s.selected);
  const count=(n:RoleTreeNode)=>{const pages=flattenRoleTree([n]).filter(n=>n.kind==='page');return `${pages.filter(n=>p.effective(n)!=='hidden').length} / ${pages.length}`;};
  const fullNodes=visibility?new Map(flattenRoleTree(roots).map(node=>[node.id,node])):undefined;
  const visibilityCheckbox=(node:RoleTreeNode):string=>{
    const fullNode=fullNodes?.get(node.id)??node;
    const targets=node.kind==='action'?[node]:roleVisibilityTargets(fullNode);
    if(!targets.length)return '';
    const visible=targets.some(target=>p.effective(target)!=='hidden');
    const blocked=!node.children.length&&!visible&&targets.some(target=>p.blocked?.(target,target.kind==='action'?'edit':'read')??p.restriction(target).includes('不可见'));
    const {checked,mixed}=visibilityChecks.get(node.id)??{checked:visible,mixed:false};
    return `<input type="checkbox" data-role-tree-visible="${esc(node.id)}" aria-label="${esc(node.title)}${node.kind==='action'?'可用':'可见'}" ${mixed?'data-role-tree-visibility-mixed aria-checked="mixed"':checked?'checked':''} ${blocked?'disabled':''}>`;
  };
  const parentBatch=(node:RoleTreeNode):string=>{
    if(!visibility||!node.children.length)return "";
    const targets=visibleRoleBatchTargets([fullNodes?.get(node.id)??node],p.effective).filter(item=>(p.choices?.(item)??treeChoices(item)).some(([value])=>value==="edit"));
    const values=new Set(targets.map(p.effective));
    const status=values.size>1?"混合":values.has("edit")?"可编辑":targets.length?"只读":"";
    const id="parent-batch-"+encodeURIComponent(node.id);
    return "<span class=\"pc-parent-batch\"><small>"+status+"</small><button type=\"button\" popovertarget=\""+id+"\" "+(targets.length?"":"disabled")+" aria-label=\""+esc(node.title)+"批量设置\">批量设置</button><div id=\""+id+"\" class=\"pc-rt-choice-options\" popover=\"auto\">"+[["read","设为只读"],["edit","设为可编辑"]].map(([value,label])=>"<button type=\"button\" data-picker-option=\"batch\" data-parent-batch=\""+esc(node.id)+"\" data-value=\""+value+"\">"+label+"</button>").join("")+"</div></span>";
  };
  const row=(n:RoleTreeNode,path:string[],depth:number):string=>{
    const choice=p.choice(n),effective=p.effective(n),restriction=p.restriction(n),collapsed=!filtering&&s.collapsed.has(n.id),choices=p.choices?.(n)??treeChoices(n);
    const source=p.source?.(n)??'';
    const isChanged=p.changed(n),selection=roleSelectionState([n],s.selected);
    const partial=p.partial?.(n)??false;
    const select=n.key&&n.kind!=='group'?`<select data-role-tree-grant="${esc(n.id)}" aria-label="${esc(n.title)}权限">${partial?'<option value="" selected disabled>部分授权</option>':''}${choices.map(([v,label])=>`<option value="${v}" ${!partial&&v===choice?'selected':''} ${v!=='hidden'&&(p.blocked?.(n,v)??restriction.includes('不可见'))?'disabled':''}>${label}</option>`).join('')}</select>`:'<span class="pc-muted">—</span>';
    const key='permission-choice-'+encodeURIComponent(n.id);
    const blocked=(v:Access)=>v!=='hidden'&&(p.blocked?.(n,v)??restriction.includes('不可见'));
    const shown=prototype&&restriction==='受上级不可见限制'?effective:choice;
    const hint=shown!==choice?' title="当前不可见，重新设置可见权限将同时开启上级菜单"':'';
    const accessOptions=visibility&&n.kind!=='action'?choices.filter(([value])=>value!=='hidden').map(([value]):[Access,string]=>[value,value==='read'?'只读':'可编辑']):choices;
    const current=visibility&&n.kind!=='action'?(effective==='edit'?'可编辑':'只读'):partial?'部分授权':(choices.find(([v])=>v===shown)?.[1]??'不可见');
    const canSetVisibility=visibility&&n.key&&n.kind!=='group';
    const visibilityControl=canSetVisibility?visibilityCheckbox(n):'<span class="pc-rt-check-space"></span>';
    const editableTarget=canSetVisibility&&effective!=='hidden'&&isConcreteRoleAccessTarget(n)&&accessOptions.length===2;
    const controls=canSetVisibility&&!editableTarget?parentBatch(n):prototype&&n.key&&n.kind!=='group'?`<span hidden>${select}</span><button type="button" class="pc-rt-current-choice" data-tone="${canSetVisibility?effective:shown}"${canSetVisibility?'':hint} popovertarget="${key}" aria-label="${esc(n.title)}：${current}">${!canSetVisibility&&shown==='hidden'?'<span aria-hidden="true" class="pc-picker-lock"></span> ':''}${current}</button><div class="pc-rt-choice-options" id="${key}" popover="auto" aria-label="${esc(n.title)}权限选项">${accessOptions.map(([v,name])=>`<button type="button" data-role-prototype-choice="${esc(n.id)}" data-value="${v}" aria-pressed="${canSetVisibility?v===effective:!partial&&v===choice}" ${blocked(v)?'disabled':''}>${name}</button>`).join('')}</div>`:select;
    return `<li><div class="pc-rt-row${isChanged?' pc-rt-changed':''}" data-role-tree-row="${esc(n.id)}" style="--permission-depth:${depth}"><div class="pc-rt-name">${n.children.length?`<button type="button" data-role-tree-toggle="${esc(n.id)}" aria-label="${collapsed?'展开':'收起'}${esc(n.title)}" aria-expanded="${!collapsed}" ${filtering?'disabled':''}>${collapsed?'▸':'▾'}</button>`:'<span class="pc-rt-spacer"></span>'}${!selecting?visibilityControl:selection.total?`<input type="checkbox" data-role-tree-select="${esc(n.id)}" aria-label="批量选择${esc(n.title)}" ${selection.checked?'checked':''}>`:'<span class="pc-rt-check-space"></span>'}<div><span>${esc(n.title)}</span><small ${prototype?'hidden':''}>${kindLabel[n.kind]}${isChanged?' · 已修改':''}${source?' · '+source:''}</small>${s.search?`<small class="pc-rt-path">${esc(path.join(' / '))}</small>`:''}</div></div><div class="pc-rt-control">${controls}${restriction&&restriction!=='受页面或上级只读限制'&&(!prototype||restriction!=='受上级不可见限制')?`<small class="pc-rt-restriction">${esc(restriction)}${prototype?'':'；当前'+esc(choices.find(([v])=>v===effective)?.[1]??'不可见')}</small>`:''}</div></div>${n.children.length&&!collapsed?`<ul>${n.children.map(child=>row(child,[...path,n.title],depth+1)).join('')}</ul>`:''}</li>`;
  };
  const selectedCategories=roots.filter(node=>roleSelectionState([node],s.selected).selectedCount>0).length;
  const headingStatus=selected.length
    ? `已选 ${selected.length} 项 · ${selectedCategories} 个分类`
    : `可见页面 ${category?count(category):'0 / 0'}`;
  const headingActions=`<div class="pc-rt-heading-actions">
    <span class="pc-muted" role="status">${headingStatus}</span>
    ${selected.length?'<button type="button" class="pc-rt-clear" data-role-tree-clear>清空选择</button>':''}
    <span class="pc-rt-batch-trigger" ${selected.length?'':'title="请先勾选要设置的项目"'}>
      <select data-role-tree-batch-mode aria-label="批量设置权限" ${selected.length?'':'disabled'}>
        <option value="">批量设置</option>
        <option value="hidden">设为不可见</option>
        <option value="read">设为可见只读</option>
        <option value="edit">设为可编辑</option>
      </select>
    </span>
  </div>`;
  const pickedPages=selected.filter(node=>node.kind==='page').length;
  const menu=(id:string,title:string,options:[string,string][],active='',radio=false,disabled=false)=>{
    const selected=radio?options.find(([value])=>value===active)?.[1]:undefined;
    const caption=selected?title+' · '+selected:title;
    return `<button type="button" class="pc-picker-${radio?'filter':'batch'}" popovertarget="pc-picker-${id}" ${disabled?'disabled':''}>${esc(caption)}${radio?'':' <span aria-hidden="true">⌄</span>'}</button><div id="pc-picker-${id}" class="pc-rt-choice-options pc-picker-options ${radio?'pc-picker-radio':''}" popover="auto" aria-label="${title}">${options.map(([value,label])=>`<button type="button" data-picker-option="${id}" data-value="${value}" aria-pressed="${active===value}">${label}</button>`).join('')}</div>`;
  };
  const batchTargets=visibility?visibleRoleBatchTargets(roots,p.effective).filter(n=>(p.choices?.(n)??treeChoices(n)).some(([value])=>value==='edit')):[];
  const batchMenu=menu('batch',`批量设置 (${batchTargets.length})`,[['read','只读'],['edit','可编辑']],'',false,!batchTargets.length);
  const menuVisibility=visibility?unselectedRoleMenus(roots,p.effective):undefined;
  const prototypeToolbar=prototype?`<div class="pc-rt-prototype-toolbar"><label class="pc-picker-search"><input type="search" data-role-tree-search aria-label="搜索菜单名称" placeholder="搜索菜单名称" value="${esc(s.search)}"></label>${menu('status','权限状态',visibility?[['read','只读'],['edit','可编辑']]:[['hidden','不可见'],['read','可见只读'],['edit','可编辑']],s.statusFilter,true)}${menu('checked','勾选状态',[['selected','已勾选'],['unselected','未勾选']],s.checkedFilter,true)}<button type="button" class="pc-picker-reset" data-role-tree-reset-filters>↻ 重置</button><div class="pc-rt-prototype-batch"> ${visibility?`${batchMenu}<button type="button" class="pc-picker-all" data-role-tree-menu-select-all ${(s.undoSelectAll||menuVisibility?.length)?'':'disabled'}>${s.undoSelectAll?'撤回全选':'全选菜单'}</button>`:`${menu('batch',`批量设置 (${pickedPages})`,[['hidden','设为不可见'],['read','设为可见只读'],['edit','设为可编辑']],'',false,!selected.length)}<button type="button" class="pc-picker-all" data-role-tree-select-global>${roleSelectionState(roots,s.selected).checked?'撤回全选':'全选菜单'}</button>`}</div></div>`:'';
  const displayNodes=prototype&&!s.search.trim()?nodes.flatMap(node=>node.id===category?.id?node.children:[node]):nodes;
  const foldable=displayNodes.flatMap(node=>flattenRoleTree([node])).filter(node=>node.children.length);
  return `${prototypeToolbar}<div class="pc-rt${prototype?' pc-rt-prototype':''}"><aside class="pc-rt-nav" data-scroll="role-categories" aria-label="权限分类"><div class="pc-rt-nav-label" ${prototype?'hidden':''}>菜单分类 <small>已选 / 总项</small></div>${roots.map(n=>{const selection=roleSelectionState([n],s.selected);return `<div class="pc-rt-category${category?.id===n.id?' active':''}">${selecting?`<input type="checkbox" data-role-tree-category-select="${esc(n.id)}" aria-label="批量选择整个${esc(n.title)}" title="选择本分类全部页面和内容；独立操作单独授权" ${selection.checked?'checked':''} ${selection.total?'':'disabled'}>`:visibilityCheckbox(n)}<button type="button" data-role-tree-category="${esc(n.id)}" ${category?.id===n.id?'aria-current="page"':''}><span>${esc(n.title)}</span><small aria-label="${selecting?'已选 '+selection.selectedCount+' 项，共 '+selection.total+' 项':''}">${selecting?selection.selectedCount:roleSelectionTargets([n]).filter(item=>p.effective(item)!=='hidden').length}${prototype?'/':' / '}${selection.total}</small></button></div>`;}).join('')}</aside><section class="pc-rt-pane"><div class="pc-rt-toolbar" ${prototype?'hidden':''}><label class="pc-rt-search"><span class="sr-only">搜索菜单或操作</span><input data-role-tree-search aria-label="搜索菜单或操作" placeholder="搜索菜单或操作" value="${esc(s.search)}"></label><label><input type="checkbox" data-role-tree-filter="granted" ${s.onlyGranted?'checked':''}>仅看已授权</label><label><input type="checkbox" data-role-tree-filter="changed" ${s.onlyChanged?'checked':''}>仅看本次修改</label><div class="pc-rt-expand"><button type="button" data-role-tree-expand="all">展开全部</button><button type="button" data-role-tree-expand="none">收起全部</button></div></div><div class="pc-rt-heading"><div><h2>${s.search?'搜索结果':esc(category?.title??'功能权限')}</h2>${prototype?'':'<p>新增子页面默认可见只读，操作项默认禁止。</p>'}</div>${prototype?`<div class="pc-rt-expand"><button type="button" data-role-tree-expand="all" ${foldable.some(node=>s.collapsed.has(node.id))?'':'disabled'}>全部展开</button><button type="button" data-role-tree-expand="none" ${foldable.some(node=>!s.collapsed.has(node.id))?'':'disabled'}>全部收起</button></div>`:headingActions}</div><div class="pc-rt-table-head" ${prototype?'hidden':''}><label><input type="checkbox" data-role-tree-select-all aria-label="选择当前结果" title="选择当前分类或搜索、筛选结果" ${currentSelection.checked?'checked':''} ${!selectable.length?'disabled':''}> 菜单与功能</label><span>权限设置</span></div><div class="pc-rt-scroll" data-scroll="role-tree">${displayNodes.length?`<ul class="pc-rt-tree">${displayNodes.map(n=>row(n,[],0)).join('')}</ul>`:'<div class="pc-empty" role="status">没有匹配的权限项</div>'}</div></section></div>`;
}

function roleGrantedBranches(c:Catalog,role:Role,nodes:RoleTreeNode[]) {
  const visible=(node:RoleTreeNode):RoleTreeNode[]=>{
    const children=node.children.flatMap(visible);
    return children.length||node.key&&treeEffective(c,role,node)!=='hidden'?[{...node,children}]:[];
  };
  return nodes.flatMap(visible).flatMap(node=>{
    const count=countEffectiveRolePermissions(c,[node],role);
    return count?[{node,count}]:[];
  });
}

function roleGrantedRow(effective:(node:RoleTreeNode)=>Access,node:RoleTreeNode,count?:number,expanded=true):string {
  const value=effective(node);
  const status=count!==undefined?`${count} 项`:treeChoices(node).find(([choice])=>choice===value&&value!=='hidden')?.[1];
  const content=`<span>${esc(node.title)}</span>${status?`<small>${esc(status)}</small>`:''}`;
  return node.children.length
    ?`<li><details ${expanded?'open':''}><summary>${content}</summary><ul>${node.children.map(child=>roleGrantedRow(effective,child)).join('')}</ul></details></li>`
    :`<li><div class="pc-role-summary-row">${content}</div></li>`;
}

export function renderRoleGrantedTree(c:Catalog,role:Role,nodes:RoleTreeNode[]):string {
  const branches=roleGrantedBranches(c,role,nodes);
  return branches.length?`<ul class="pc-assignment-permission-tree">${branches.map(({node,count},index)=>roleGrantedRow(item=>treeEffective(c,role,item),node,count,index===0)).join('')}</ul>`:'<p class="pc-empty">未配置</p>';
}

/** Read-only overview of the current role draft, grouped by the same catalog as the picker. */
export function renderRoleSummary(c:Catalog,role:Role,nodes:RoleTreeNode[],selected:string):string {
  return renderGrantedRoleSummary(roleGrantedBranches(c,role,nodes),selected,node=>treeEffective(c,role,node));
}

export function renderGrantedRoleSummary(categories:{node:RoleTreeNode;count:number}[],selected:string,effective:(node:RoleTreeNode)=>Access):string {
  const active=categories.find(({node})=>node.id===selected)??categories[0];
  if(!active)return '';
  const {node}=active,entries=node.children.length?node.children:[node];
  const expandable=entries.some(entry=>entry.children.length);
  return `<div class="pc-role-summary"><nav aria-label="权限分类" data-scroll="role-summary-categories">${categories.map(({node:item,count})=>`<button type="button" data-role-summary-category="${esc(item.id)}" ${item.id===node.id?'aria-current="page"':''}><span>${esc(item.title)}</span><small>${count}</small></button>`).join('')}</nav><section class="pc-role-summary-detail" data-scroll="role-summary-detail" aria-label="${esc(node.title)}"><header><h3>${esc(node.title)}</h3><div><button type="button" data-role-summary-expand="open" ${expandable?'':'disabled'}>全部展开</button><button type="button" data-role-summary-expand="close" ${expandable?'':'disabled'}>全部收起</button></div></header><ul>${entries.map(entry=>roleGrantedRow(effective,entry)).join('')}</ul></section></div>`;
}
