import type { Access } from './center-domain';
import { flattenRoleTree, roleSelectionKey, roleSelectionState, roleSelectionTargets, roleVisibilityTargets, toggleRoleSelection, type RoleTreeNode, type RoleTreeState } from './center-role-tree-model';

export function refreshRoleVisibilityChecks(root:HTMLElement):void {
  for(const input of root.querySelectorAll<HTMLInputElement>('[data-role-tree-visibility-mixed]'))input.indeterminate=true;
}

export function refreshPermissionTreeChecks(root:HTMLElement,nodes:RoleTreeNode[],visible:RoleTreeNode[],state:RoleTreeState):void {
  refreshRoleVisibilityChecks(root);
  const byId=new Map(flattenRoleTree(nodes).map(node=>[node.id,node]));
  for(const input of root.querySelectorAll<HTMLInputElement>('[data-role-tree-select],[data-role-tree-select-all],[data-role-tree-category-select]')){
    const id=input.dataset.roleTreeCategorySelect??input.dataset.roleTreeSelect;
    const node=id?byId.get(id):undefined;
    input.indeterminate=roleSelectionState(node?[node]:visible,state.selected).indeterminate;
  }
}

export function initializePermissionTree(nodes:RoleTreeNode[],state:RoleTreeState,effective:(node:RoleTreeNode)=>Access):void {
  for(const node of flattenRoleTree(nodes))if(node.kind==='page'&&node.children.length)state.collapsed.add(node.id);
  selectEffectivePermissions(nodes,state,effective);
}

export function selectEffectivePermissions(nodes:RoleTreeNode[],state:RoleTreeState,effective:(node:RoleTreeNode)=>Access,previous?:(node:RoleTreeNode)=>Access):void {
  for(const node of roleSelectionTargets(nodes)){
    const granted=effective(node)!=='hidden';
    if(previous&&granted===(previous(node)!=='hidden'))continue;
    if(granted)state.selected.add(roleSelectionKey(node));
    else state.selected.delete(roleSelectionKey(node));
  }
}

export function bindPermissionCheckboxTree(options:{
  root:HTMLElement;nodes:RoleTreeNode[];state:RoleTreeState;visible:()=>RoleTreeNode[];render:()=>void;
  setChoice:(node:RoleTreeNode,choice:Access)=>void;batch:(nodes:RoleTreeNode[],choice:Access)=>void;error:(error:unknown)=>void;
  setGroupVisibility?:(node:RoleTreeNode,choice:Access)=>void;
}):void {
  const {root,nodes,state,visible,render,setChoice,batch,error}=options;
  const all=flattenRoleTree(nodes);
  const byId=new Map(all.map(node=>[node.id,node]));
  const rerender=(name:string,value?:string)=>{
    render();
    const selector=value===undefined?`[${name}]`:`[${name}="${CSS.escape(value)}"]`;
    root.querySelector<HTMLElement>(selector)?.focus({preventScroll:true});
  };
  root.addEventListener('click',event=>{
    const control=(event.target as Element).closest<HTMLButtonElement>('button');
    if(!control||control.disabled)return;
    const {roleTreeCategory:category,roleTreeToggle:toggle,roleTreeExpand:expand}=control.dataset;
    if(category){state.category=category;state.search='';rerender('data-role-tree-category',category);}
    else if(toggle){if(state.collapsed.has(toggle))state.collapsed.delete(toggle);else state.collapsed.add(toggle);rerender('data-role-tree-toggle',toggle);}
    else if(expand){for(const n of all)if(expand==='all')state.collapsed.delete(n.id);else state.collapsed.add(n.id);rerender('data-role-tree-expand',expand);}
    else if(control.hasAttribute('data-role-tree-clear')){state.selected.clear();rerender('data-role-tree-select-all');}
  });
  root.addEventListener('input',event=>{
    const input=event.target as HTMLInputElement;
    if(!input.hasAttribute('data-role-tree-search')||(event as InputEvent).isComposing)return;
    state.search=input.value;
    const caret=input.selectionStart;
    rerender('data-role-tree-search');
    root.querySelector<HTMLInputElement>('[data-role-tree-search]')?.setSelectionRange(caret,caret);
  });
  root.addEventListener('change',event=>{
    const input=event.target as HTMLInputElement|HTMLSelectElement;
    const {roleTreeGrant:grant,roleTreeFilter:filter,roleTreeVisible:visibility,roleTreeSelect,roleTreeCategorySelect}=input.dataset;
    try{
      if(input.hasAttribute('data-role-tree-batch-mode')){
        const choice=input.value as Access;input.value='';
        if(choice)batch(roleSelectionTargets(nodes).filter(node=>state.selected.has(roleSelectionKey(node))),choice);
      } else if(visibility){
        const node=byId.get(visibility);
        if(node){
          const choice=(input as HTMLInputElement).checked?(node.kind==='action'?'edit':'read'):'hidden';
          if(node.key)setChoice(node,choice);
          else if(options.setGroupVisibility)options.setGroupVisibility(node,choice);
          else batch(roleVisibilityTargets(node),choice);
          rerender('data-role-tree-visible',visibility);
        }
      } else if(grant){
        const node=byId.get(grant);
        if(node){setChoice(node,input.value as Access);rerender('data-role-tree-grant',grant);}
      } else if(filter){
        if(filter==='granted')state.onlyGranted=(input as HTMLInputElement).checked;
        else state.onlyChanged=(input as HTMLInputElement).checked;
        rerender('data-role-tree-filter',filter);
      } else if(roleTreeSelect||roleTreeCategorySelect){
        const node=byId.get(roleTreeSelect??roleTreeCategorySelect!);
        if(node)toggleRoleSelection(nodes,[node],state.selected,(input as HTMLInputElement).checked);
        rerender(roleTreeSelect?'data-role-tree-select':'data-role-tree-category-select',node?.id);
      } else if(input.hasAttribute('data-role-tree-select-all')){
        toggleRoleSelection(nodes,visible(),state.selected,(input as HTMLInputElement).checked);
        rerender('data-role-tree-select-all');
      }
    }catch(exception){
      if(visibility)rerender('data-role-tree-visible',visibility);
      if(grant)rerender('data-role-tree-grant',grant);
      error(exception);
    }
  });
}
