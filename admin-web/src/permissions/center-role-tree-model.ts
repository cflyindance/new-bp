import type {Catalog,MenuNode} from './center-catalog';
import {authorizationRows,authorizationSelection,applyAuthorization,type AuthorizationRow} from './center-authorization';
import {configuredAccess,roleAccess,type Access,type Role,type Resource} from './center-domain';
import {readonlyChildDefault,withinResource} from './center-child-defaults';
import {applySubmenuMode,pageMode} from './center-page-mode';
import {pagePolicy} from './center-page-policy';
import {applySubmenuVisibility} from './center-submenu-visibility';
import {applyResourceGrant} from './center-employee-pages';
import {settingCategoryGate} from './center-setting-levels';

export interface RoleTreeNode {id:string;title:string;kind:'directory'|'page'|'content'|'setting'|'action'|'object'|'group';key?:string;selectionKey?:string;page?:string;authorization?:AuthorizationRow;children:RoleTreeNode[]}
export interface RoleTreeState {undoSelectAll?:()=>void;category:string;search:string;onlyGranted:boolean;onlyChanged:boolean;statusFilter?:Access;checkedFilter?:'selected'|'unselected';collapsed:Set<string>;selected:Set<string>}
export const createRoleTreeState=():RoleTreeState=>({category:'',search:'',onlyGranted:false,onlyChanged:false,collapsed:new Set(),selected:new Set()});
export function buildRoleTree(c:Catalog):RoleTreeNode[] {
  const feature=(r:Resource,page:string):RoleTreeNode=>({id:r.key,key:r.key,title:r.title,kind:r.type==='action'?'action':r.type==='setting'?'setting':'content',page,children:[]});
  const menu=(m:MenuNode):RoleTreeNode=>{
    const r=m.key?c.resources.get(m.key):undefined;
    const n:RoleTreeNode={id:m.key??m.id,key:r?.key,title:m.title,kind:r?.type==='page'?'page':r?'directory':'group',page:r?.type==='page'?r.key:undefined,children:m.children.map(menu)};
    if(r?.type!=='page')return n;
    const rows=authorizationRows(c,r.key),primary=pagePolicy(c,r.key).row;
    const consumed=new Set(rows.flatMap(a=>[a.contentKey,...(a.additionalContentKeys??[]),...a.editKeys]));
    const byKey=new Map<string,RoleTreeNode>();
    for(const a of rows){
      if(a===primary||a.contentKey===primary?.contentKey){
        const content=c.resources.get(a.contentKey);
        if(content)byKey.set(a.contentKey,{...feature(content,r.key),kind:'object',authorization:a});
        for(const key of a.additionalContentKeys??[]){
          const extra=c.resources.get(key);
          if(extra)byKey.set(key,feature(extra,r.key));
        }
      }else byKey.set(a.contentKey,{id:'authorization:'+a.contentKey,key:a.contentKey,title:a.title,kind:a.mode==='visibility'?'action':'object',page:r.key,authorization:a,children:[]});
    }
    for(const item of c.resources.values())if(item.parent===r.key&&!item.compatibilityOnly&&!consumed.has(item.key)&&!['page','navigation','module'].includes(item.type))byKey.set(item.key,feature(item,r.key));
    // Field permissions stay beneath their owning content.
    for(const item of c.resources.values())if(item.type==='field'&&!item.compatibilityOnly&&byKey.has(item.parent??''))byKey.get(item.parent!)!.children.push(feature(item,r.key));
    const used=new Set<string>();
    for(const group of c.sections?.get(r.key)??c.groups.get(r.key)??[]){
      const children=group.keys.flatMap(k=>{const item=byKey.get(k);if(!item||used.has(k))return [];used.add(k);return [item];});
      if(!children.length)continue;
      const gate=c.resources.get(settingCategoryGate(r.key,group.id));
      // Standalone pages already have a page ceiling; their neutral internal category is not another UI layer.
      if(gate?.defaultAccess==='edit'&&!gate.inheritFrom)n.children.push(...children);
      else n.children.push({id:'category:'+r.key+':'+group.id,key:gate?.key,title:group.title,kind:gate?'setting':'group',page:r.key,children});
    }
    n.children.push(...[...byKey].filter(([key])=>!used.has(key)).map(([,item])=>item));
    const pageModeKey=r.settingPageGate;
    if(pageModeKey?.startsWith('page-mode:')&&n.children.length&&n.children.every(child=>child.kind==='action')){
      n.children.unshift({id:pageModeKey,key:pageModeKey,title:r.title+'内容',kind:'setting',page:r.key,children:[]});
    }
    return n;
  };
  return c.tree.map(menu);
}
export function flattenRoleTree(nodes:RoleTreeNode[]):RoleTreeNode[]{return nodes.flatMap(n=>[n,...flattenRoleTree(n.children)]);}
export const roleSelectionKey=(node:RoleTreeNode):string=>node.selectionKey??node.id;
/** A display-only category delegates visibility to its first permission-bearing menus. */
export function roleVisibilityTargets(node:RoleTreeNode):RoleTreeNode[]{
  if(node.kind==='action')return [];
  return node.key?[node]:node.children.flatMap(roleVisibilityTargets);
}
export function roleSelectionTargets(nodes:RoleTreeNode[]):RoleTreeNode[]{
  return [...new Map(flattenRoleTree(nodes).filter(n=>n.key&&n.kind!=='action'&&n.kind!=='group').map(n=>[roleSelectionKey(n),n])).values()];
}
export function unselectedRoleMenus(nodes:RoleTreeNode[],effective:(node:RoleTreeNode)=>Access):RoleTreeNode[]{
  return roleSelectionTargets(nodes).filter(node=>(node.kind==='directory'||node.kind==='page')&&effective(node)==='hidden');
}

type MenuGrants=Pick<Role,'grants'|'readonlyChildren'|'defaultedGrants'>;

export function undoRoleMenuSelection(before:MenuGrants,after:MenuGrants,current:MenuGrants):void {
  function restore<T>(previous:Record<string,T>,selected:Record<string,T>,draft:Record<string,T>):void {
    for(const key of new Set([...Object.keys(previous),...Object.keys(selected)])){
      if(JSON.stringify(previous[key])===JSON.stringify(selected[key])||JSON.stringify(draft[key])!==JSON.stringify(selected[key]))continue;
      if(previous[key]===undefined)delete draft[key];
      else draft[key]=previous[key];
    }
  }
  restore(before.grants,after.grants,current.grants);
  if(current.readonlyChildren)restore(before.readonlyChildren??{},after.readonlyChildren??{},current.readonlyChildren);
  if(current.defaultedGrants){
    const previous=new Set(before.defaultedGrants),selected=new Set(after.defaultedGrants),draft=new Set(current.defaultedGrants);
    for(const key of selected)if(!previous.has(key))draft.delete(key);
    for(const key of previous)if(!selected.has(key))draft.add(key);
    current.defaultedGrants=[...draft];
  }
}
export function isConcreteRoleAccessTarget(node:RoleTreeNode):boolean {
  return !!node.key&&['page','setting','object'].includes(node.kind)
    &&!node.id.startsWith('category:')&&node.children.length===0;
}
export function visibleRoleBatchTargets(nodes:RoleTreeNode[],effective:(node:RoleTreeNode)=>Access):RoleTreeNode[]{
  const visible=roleSelectionTargets(nodes).filter(node=>isConcreteRoleAccessTarget(node)&&effective(node)!=='hidden');
  return [...new Map(visible.map(node=>[node.key,node])).values()];
}
export function roleSelectionState(nodes:RoleTreeNode[],selected:Set<string>):{checked:boolean;indeterminate:boolean;selectedCount:number;total:number} {
  const targets=roleSelectionTargets(nodes);
  const count=targets.filter(n=>selected.has(roleSelectionKey(n))).length;
  return {checked:targets.length>0&&count===targets.length,indeterminate:count>0&&count<targets.length,selectedCount:count,total:targets.length};
}
/** Selection only: branch changes cascade; ancestors derive all/partial state without writing grants. */
export function toggleRoleSelection(tree:RoleTreeNode[],range:RoleTreeNode[],selected:Set<string>,checked:boolean):void {
  for(const n of roleSelectionTargets(range))checked?selected.add(roleSelectionKey(n)):selected.delete(roleSelectionKey(n));
  for(const n of flattenRoleTree(tree).reverse())if(n.key&&n.kind!=='action'&&n.kind!=='group'){
    const children=roleSelectionTargets(n.children);
    if(children.length)children.every(child=>selected.has(roleSelectionKey(child)))?selected.add(roleSelectionKey(n)):selected.delete(roleSelectionKey(n));
  }
}
export function roleTreePath(tree:RoleTreeNode[],id:string,path:string[]=[]):string {
  for(const n of tree){if(n.id===id)return [...path,n.title].join(' / ');const found=roleTreePath(n.children,id,[...path,n.title]);if(found)return found;}return '';
}
export function treeSelection(c:Catalog,role:Role,n:RoleTreeNode):Access {
  const own=(k:string)=>role.grants[k]??(c.resources.has(k)?readonlyChildDefault(role,c.resources.get(k)!,c.resources):undefined);
  if(n.authorization){const a=authorizationSelection(n.authorization,k=>own(k)??'hidden');return a==='mixed'||a==='inherit'?'hidden':n.kind==='action'&&a==='read'?'edit':a;}
  if(!n.key)return 'hidden';
  if(n.kind==='page'){
    // Read raw configuration separately from ancestor/effective ceilings.
    return pageMode(c,n.key,k=>{const r=c.resources.get(k);if(!r)return 'hidden';const v=configuredAccess(r,c.resources,own);if(v!==undefined)return v;const gate=r.settingPageGate?own(r.settingPageGate):undefined;return gate==='read'||gate==='edit'?'read':'hidden';});
  }
  const r=c.resources.get(n.key)!;
  return configuredAccess(r,c.resources,own)??'hidden';
}
export function treeEffective(c:Catalog,role:Role,n:RoleTreeNode):Access {
  const value=(k:string)=>roleAccess(role,k,c.resources);
  if(n.page&&n.key?.startsWith('page-mode:'))return pageMode(c,n.page,value);
  if(n.kind==='page'&&n.key)return pageMode(c,n.key,value);
  if(n.authorization){const a=n.authorization;if(value(a.contentKey)==='hidden')return 'hidden';const editable=a.editKeys.every(k=>value(k)==='edit');return n.kind==='action'?(editable?'edit':'hidden'):editable?'edit':'read';}
  return n.key?value(n.key):'hidden';
}
export function selectSavedRolePermissions(catalog:Catalog,nodes:RoleTreeNode[],selected:Set<string>,saved:Role,previous?:Role):void {
  for(const node of roleSelectionTargets(nodes)){
    const granted=treeEffective(catalog,saved,node)!=='hidden';
    if(previous&&granted===(treeEffective(catalog,previous,node)!=='hidden'))continue;
    if(granted)selected.add(node.id);
    else selected.delete(node.id);
  }
}
export function countEffectiveRolePermissions(catalog:Catalog,nodes:RoleTreeNode[],role:Role):number {
  const granted=new Set<string>();
  for(const node of flattenRoleTree(nodes)){
    if(!node.key||node.kind==='directory'||node.kind==='group'||node.id.startsWith('category:'))continue;
    if(treeEffective(catalog,role,node)!=='hidden')granted.add(node.id);
  }
  return granted.size;
}
export function treeRestriction(c:Catalog,role:Role,n:RoleTreeNode):string {
  if(!n.key)return '';
  const value=(k:string)=>roleAccess(role,k,c.resources),r=c.resources.get(n.key)!;
  let parent=r.parent;const seen=new Set<string>();
  while(parent&&!seen.has(parent)){seen.add(parent);const p=c.resources.get(parent);if(!p)break;
    if(value(parent)==='hidden'&&!(p.type==='page'&&treeSelection(c,role,{id:p.key,key:p.key,title:p.title,kind:'page',children:[]})!=='hidden'))return '受上级不可见限制';parent=p.parent;
  }
  const ownContents=new Set(n.authorization?[n.authorization.contentKey,...(n.authorization.additionalContentKeys??[])]:[]);
  const required=[...(r.requires??[]),...(n.authorization?.editKeys.flatMap(k=>c.resources.get(k)?.requires??[])??[])].filter(k=>!ownContents.has(k));
  if(required.some(k=>value(k)==='hidden'))return '所需内容不可见';
  if(r.ceilingKeys?.some(k=>value(k)==='hidden'))return '受上级不可见限制';
  if(n.kind==='page'&&treeSelection(c,role,n)!=='hidden'&&treeEffective(c,role,n)==='hidden')return '页面内容尚未授权';
  if(treeSelection(c,role,n)!==treeEffective(c,role,n))return '受页面或上级只读限制';
  return '';
}
export function treeChanged(c:Catalog,role:Role,original:Role,n:RoleTreeNode):boolean {
  const keys=[n.key,...(n.authorization?[n.authorization.contentKey,...n.authorization.editKeys,...(n.authorization.additionalContentKeys??[])]:[])].filter((k):k is string=>!!k);
  const signature=(r:Role)=>JSON.stringify([keys.map(k=>[k,r.grants[k],!!r.defaultedGrants?.includes(k)]),n.key?r.readonlyChildren?.[n.key]:null]);
  return signature(role)!==signature(original)||treeSelection(c,role,n)!==treeSelection(c,original,n);
}
/** Initialize only absent entries. Explicit choices, legacy denies and operations are never promoted. */
function activateChildDefaults(c:Catalog,role:Role,parent:string):void {
  if(!role.readonlyChildren?.[parent]){
    role.readonlyChildren={...role.readonlyChildren,[parent]:[...c.resources.keys()].filter(k=>withinResource(c.resources,k,parent))};
  }
  for(const r of c.resources.values())if(r.key!==parent&&withinResource(c.resources,r.key,parent)&&!r.compatibilityOnly&&role.grants[r.key]===undefined){
    role.grants[r.key]=r.type==='action'?'hidden':'read';
    role.defaultedGrants=[...new Set([...(role.defaultedGrants??[]),r.key])];
    if(r.type==='page'&&r.settingPageGate&&role.grants[r.settingPageGate]===undefined)role.grants[r.settingPageGate]='read';
    // Settings with explicit inheritance markers keep that choice.
    if(r.type==='setting'&&r.parentChoiceKey&&role.grants[r.parentChoiceKey]==='read')delete role.grants[r.key];
  }
}
/** Open the resource path without initializing sibling grants or upgrading existing parents. */
function openTreeAncestors(c:Catalog,role:Role,resource:Resource):void {
  const ancestors:Resource[]=[];
  const seen=new Set([resource.key]);
  let parent=resource.parent;
  while(parent&&!seen.has(parent)){
    seen.add(parent);
    const ancestor=c.resources.get(parent);
    if(!ancestor)break;
    ancestors.unshift(ancestor);
    parent=ancestor.parent;
  }
  for(const ancestor of ancestors){
    if(roleAccess(role,ancestor.key,c.resources)!=='hidden')continue;
    if(ancestor.type==='page'&&ancestor.parent){
      applySubmenuVisibility(c,role,ancestor.parent,ancestor.key,'read');
    }else if(ancestor.type==='module'||ancestor.type==='navigation'||ancestor.type==='content'||ancestor.type==='setting'){
      applyResourceGrant(role.grants,ancestor,'read');
    }
  }
}
export function applyTreeChoice(c:Catalog,role:Role,n:RoleTreeNode,choice:Access):boolean {
  if(n.page&&n.key?.startsWith('page-mode:')){
    return applyTreeChoice(c,role,{...n,id:n.page,key:n.page,kind:'page'},choice);
  }
  if(!n.key||!c.resources.has(n.key)||!['hidden','read','edit'].includes(choice))throw Error('请选择有效的权限项');
  if(n.kind==='group'||(n.kind==='directory'||n.kind==='content')&&choice==='edit')throw Error('该项目仅支持不可见／可见');
  if(n.kind==='action'&&choice==='read')throw Error('操作仅支持禁止／允许');
  const before=JSON.stringify(role),candidate=structuredClone(role),r=c.resources.get(n.key)!;
  if(choice!=='hidden'){
    openTreeAncestors(c,candidate,r);
    const restriction=treeRestriction(c,candidate,n);
    if(restriction==='所需内容不可见')throw Error(restriction);
  }
  if(n.authorization){applyAuthorization(candidate.grants,n.authorization,n.kind==='action'&&choice==='edit'?'read':choice);}
  else if(n.kind==='page'){
    const parent=r.parent;
    if(!parent)throw Error('页面缺少上级目录');
    if(r.settingPageGate){
      candidate.grants[r.key]=choice==='hidden'?'hidden':'read';
      // A page ceiling is not a bulk edit of its categories or existing fields.
      if(choice!=='hidden')candidate.grants[r.settingPageGate]=choice;
    }else applySubmenuMode(c,candidate,parent,r.key,choice);
  }else{
    // Directory grants also update the compatibility key for the original page.
    applyResourceGrant(candidate.grants,r,choice);
  }
  if((n.kind==='directory'||n.kind==='page'||n.kind==='setting'&&n.children.length)&&choice!=='hidden')activateChildDefaults(c,candidate,r.key);
  const manuallySet=new Set([r.key,...(r.relatedGrantKeys??[]),...(n.authorization?[n.authorization.contentKey,...n.authorization.editKeys,...(n.authorization.additionalContentKeys??[])]:[])]);
  if(candidate.defaultedGrants)candidate.defaultedGrants=candidate.defaultedGrants.filter(k=>!manuallySet.has(k));
  const after=JSON.stringify(candidate);if(before===after)return false;
  role.grants=candidate.grants;role.readonlyChildren=candidate.readonlyChildren;role.defaultedGrants=candidate.defaultedGrants;return true;
}
/** Explicitly enabling a settings category opts its hidden settings into read access. */
export function applyRoleVisibilityChoice(c:Catalog,role:Role,node:RoleTreeNode,choice:Access):void {
  if(choice==='read'&&node.children.length&&!node.id.startsWith('category:')){
    let next=structuredClone(role);
    if(node.key&&treeEffective(c,next,node)==='hidden')applyTreeChoice(c,next,node,'read');
    const targets=roleSelectionTargets(node.children).filter(item=>treeEffective(c,next,item)==='hidden');
    if(targets.length)applyTreeBatch(c,next,targets,'read');
    const descendants=flattenRoleTree([node]);
    const selectionKeys=descendants.flatMap(child=>[...(child.key?[child.key]:[]),...child.authorization?.editKeys??[]]);
    for(const child of descendants){
      if(child.kind==='action'&&treeEffective(c,next,child)==='hidden'){
        next=prepareRoleActionGrant(c,next,child,selectionKeys).role;
      }
    }
    Object.assign(role,next);
    return;
  }
  if(!node.key){
    const targets=roleVisibilityTargets(node);
    if(targets.length)applyTreeBatch(c,role,targets,choice);
    return;
  }
  if(choice!=='read'||node.kind!=='setting'){
    applyTreeChoice(c,role,node,choice);
    return;
  }
  const next=structuredClone(role);
  if(!node.id.startsWith('category:')){
    const resource=node.key?c.resources.get(node.key):undefined;
    const page=node.page?c.resources.get(node.page):undefined;
    const gates=(resource?.ceilingKeys??[]).filter(key=>key.startsWith('setting-page:')||key.startsWith('setting-category:'));
    const needsAncestors=!!page&&roleAccess(role,page.key,c.resources)==='hidden'||gates.some(key=>roleAccess(role,key,c.resources)==='hidden');
    if(!needsAncestors){
      applyTreeChoice(c,role,node,choice);
      return;
    }
    if(page&&roleAccess(next,page.key,c.resources)==='hidden'){
      openTreeAncestors(c,next,page);
      next.grants[page.key]='read';
    }
    for(const key of gates)if(roleAccess(next,key,c.resources)==='hidden')next.grants[key]='read';
    applyTreeChoice(c,next,node,choice);
    const ownSettings=new Set([node.key,...(resource?.relatedGrantKeys??[])]);
    for(const sibling of c.resources.values()){
      if(sibling.type!=='setting'||sibling.compatibilityOnly||sibling.parent!==page?.key||ownSettings.has(sibling.key)||sibling.relatedGrantKeys?.some(key=>ownSettings.has(key)))continue;
      if(role.grants[sibling.key]===undefined&&roleAccess(role,sibling.key,c.resources)==='hidden'&&roleAccess(next,sibling.key,c.resources)!=='hidden'){
        applyResourceGrant(next.grants,sibling,'hidden');
      }
    }
    Object.assign(role,next);
    return;
  }
  const settings=roleSelectionTargets(node.children).filter(item=>item.kind==='setting'&&!item.id.startsWith('category:'));
  const previous=new Map(settings.map(item=>[item.id,treeSelection(c,role,item)]));
  const hasEditable=settings.some(item=>role.grants[item.key!]==='edit');
  const page=node.page?c.resources.get(node.page):undefined;
  if(page&&roleAccess(next,page.key,c.resources)==='hidden'){
    openTreeAncestors(c,next,page);
    next.grants[page.key]='read';
    if(page.settingPageGate&&next.grants[page.settingPageGate]==='hidden')next.grants[page.settingPageGate]='read';
  }
  applyTreeChoice(c,next,node,hasEditable?'edit':'read');
  for(const item of settings){
    if(previous.get(item.id)==='edit')continue;
    if(previous.get(item.id)==='hidden'||treeEffective(c,next,item)==='hidden'||hasEditable){
      applyTreeChoice(c,next,item,'read');
    }
  }
  Object.assign(role,next);
}

/** Prepare a single write operation without making dormant sibling grants effective. */
export function prepareRoleActionGrant(c:Catalog,role:Role,node:RoleTreeNode,selectionKeys:string[]=[]):{role:Role;dependencies:string[]} {
  const next=structuredClone(role);
  const resource=c.resources.get(node.key!)!;
  const operations=node.authorization
    ?node.authorization.editKeys.flatMap(key=>c.resources.get(key)??[])
    :[resource];
  const dependencies=new Set<string>();
  const value=(key:string)=>roleAccess(role,key,c.resources);
  for(const key of resource.requires??[]){
    if(value(key)==='hidden')throw Error('请先勾选「'+(c.resources.get(key)?.title??key)+'」');
  }
  for(const operation of operations){
    for(const key of [...operation.ceilingKeys??[],...operation.editRequires??[]]){
      if(value(key)!=='edit'&&!(operation.readonlyAllowed&&value(key)==='read'&&operation.ceilingKeys?.includes(key)))dependencies.add(key);
    }
  }
  // A dependency can itself be capped. Only the explicit prerequisite chain may change.
  for(const key of dependencies){
    const target=c.resources.get(key);
    if(!target||value(key)==='hidden'&&target.type!=='action')throw Error('请先勾选「'+(target?.title??key)+'」');
    for(const ceiling of target.ceilingKeys??[])if(value(ceiling)==='read')dependencies.add(ceiling);
    applyResourceGrant(next.grants,target,'edit');
  }
  applyTreeChoice(c,next,node,'edit');
  if(treeEffective(c,next,node)!=='edit')throw Error('请先配置「'+resource.title+'」所需的编辑权限');
  if(dependencies.size){
    const allowed=new Set([node.key,...selectionKeys,...dependencies,...(resource.relatedGrantKeys??[]),...(node.authorization?.editKeys??[]),...(node.authorization?.additionalContentKeys??[])]);
    for(const key of c.resources.keys()){
      const target=c.resources.get(key)!;
      if(!allowed.has(key)&&!target.compatibilityOnly&&roleAccess(next,key,c.resources)==='edit'&&value(key)!=='edit'){
        throw Error('启用此操作还会使「'+target.title+'」可编辑，请先处理该项权限');
      }
    }
  }
  return {role:next,dependencies:[...new Set([...dependencies].map(key=>c.resources.get(key)!.title))]};
}
/** Atomic bulk operation; action nodes are deliberately excluded. */
export function applyTreeBatch(c:Catalog,role:Role,nodes:RoleTreeNode[],choice:Access):boolean {
  if(!nodes.length)throw Error('请先勾选要修改的项目');
  if(nodes.some(n=>n.kind==='action'))throw Error('独立操作请逐项授权');
  const candidate=structuredClone(role),before=JSON.stringify(role);
  let pending=nodes.map(node=>({node,mode:choice==='edit'&&(node.kind==='directory'||node.kind==='content')?'read' as const:choice}));
  while(pending.length){
    const blocked:typeof pending=[];
    let reason='';
    for(const item of pending){
      try{applyTreeChoice(c,candidate,item.node,item.mode);}
      catch(error){blocked.push(item);if(!reason)reason=item.node.title+'：'+(error as Error).message;}
    }
    if(blocked.length===pending.length)throw Error(reason);
    pending=blocked;
  }
  if(before===JSON.stringify(candidate))return false;
  role.grants=candidate.grants;role.readonlyChildren=candidate.readonlyChildren;role.defaultedGrants=candidate.defaultedGrants;return true;
}

export function prepareRoleAccessBatch(c:Catalog,role:Role,nodes:RoleTreeNode[],choice:Access) {
  const next=structuredClone(role);
  const dependencies=new Set<string>();
  const targets=new Set<string>();
  const selectedPageModes=new Set<string>();
  const before=(key:string)=>roleAccess(role,key,c.resources);
  for(const node of nodes){
    if(node.key)targets.add(node.key);
    if(node.page&&(node.key?.startsWith('page-mode:')||node.kind==='page'||
      node.authorization&&pagePolicy(c,node.page).row?.contentKey===node.authorization.contentKey)){
      selectedPageModes.add(node.page);
    }
    if(node.authorization){
      targets.add(node.authorization.contentKey);
      for(const key of [...node.authorization.editKeys,...node.authorization.additionalContentKeys??[]])targets.add(key);
    }
  }
  applyTreeBatch(c,next,nodes,choice);
  if(choice==='edit'&&nodes.some(node=>treeEffective(c,next,node)!==choice)){
    const collect=(key:string)=>{
      const resource=c.resources.get(key);
      for(const ceiling of resource?.ceilingKeys??[]){
        if(before(ceiling)==='read'&&!targets.has(ceiling)&&!dependencies.has(ceiling)){
          dependencies.add(ceiling);
          collect(ceiling);
        }
      }
    };
    for(const node of nodes){
      if(treeEffective(c,next,node)==='edit')continue;
      for(const key of node.authorization?.editKeys??(node.key?[node.key]:[]))collect(key);
    }
    for(const key of dependencies)applyResourceGrant(next.grants,c.resources.get(key)!,'edit');
    if(dependencies.size)applyTreeBatch(c,next,nodes,choice);
  }
  const blocked=nodes.find(node=>treeEffective(c,next,node)!==choice);
  if(blocked)throw Error('「'+blocked.title+'」无法设为'+(choice==='edit'?'可编辑':'只读')+'，请检查该项权限依赖');
  if(dependencies.size){
    for(const [key,resource] of c.resources){
      if(targets.has(key)||dependencies.has(key)||resource.compatibilityOnly)continue;
      const previous=before(key),after=roleAccess(next,key,c.resources);
      // A selected page mode may resume operations that were already granted for that page.
      if(resource.type==='action'&&resource.parent&&selectedPageModes.has(resource.parent)&&role.grants[key]==='edit')continue;
      if(after!==previous&&(after==='edit'||previous==='hidden'&&after==='read')){
        throw Error('批量设置还会扩大「'+resource.title+'」的权限，请先单独处理该项权限');
      }
    }
  }
  return {
    role:next,
    dependencies:[...new Set([...dependencies].map(key=>c.resources.get(key)!.title))],
  };
}
