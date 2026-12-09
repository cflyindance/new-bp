import { M_RESOURCES, type MAccess } from './m-platform-catalog';
import { mResolve, mRoleState, type MRole } from './m-platform-domain';
import { mEditorBlocked, mEditorChoices } from './m-platform-editor';
import { mEditorGrantKey, type MEditorCatalog } from './m-editor-tree';
import type { MenuNode } from './center-catalog';
import {flattenRoleTree,type RoleTreeNode} from './center-role-tree-model';
import {renderGrantedRoleSummary,type RoleTreePresentation} from './center-role-tree';

export function buildMCheckboxTree(catalog:MEditorCatalog):RoleTreeNode[] {
  const childrenByPage=new Map<string,RoleTreeNode[]>();
  for(const resource of catalog.resources.values()){
    if(resource.type!=='action'||!resource.parent)continue;
    const key=mEditorGrantKey(catalog,resource.key);
    if(!key)continue;
    const actions=childrenByPage.get(resource.parent)??[];
    actions.push({id:resource.key,key,title:resource.title,kind:'action',children:[]});
    childrenByPage.set(resource.parent,actions);
  }
  const build=(menu:MenuNode):RoleTreeNode=>{
    const id=menu.key??menu.id, key=mEditorGrantKey(catalog,id);
    const resource=key?M_RESOURCES.get(key):undefined;
    const kind=key?(resource?.kind==='page'?'page':'directory'):'group';
    const children=[...menu.children.map(build),...(childrenByPage.get(id)??[])];
    if(key&&kind==='page'&&resource?.editable&&children.length&&children.every(child=>child.kind==='action')){
      children.unshift({id:id+':content',key,selectionKey:id+':content',title:menu.title+'内容',kind:'object',children:[]});
    }
    return {id,key,selectionKey:key,title:menu.title,kind,children};
  };
  return catalog.tree.map(build);
}

function hiddenAncestors(key:string,value:(key:string)=>MAccess):string[] {
  const ancestors:string[]=[];
  let parent=M_RESOURCES.get(key)?.parent;
  while(parent&&value(parent)==='hidden'){
    ancestors.unshift(parent);
    parent=M_RESOURCES.get(parent)?.parent;
  }
  return ancestors;
}

export function mCheckboxPresentation(role:MRole,saved:MRole,sharedKeys:ReadonlySet<string>,mayOpenParent?:(key:string)=>boolean):RoleTreePresentation {
  const value=(key:string)=>mResolve(mRoleState(role),'preview',key);
  const effective=(node:RoleTreeNode):MAccess=>node.key?value(node.key):node.children.some(child=>effective(child)!=='hidden')?'read':'hidden';
  const restriction=(node:RoleTreeNode)=>{
    if(!node.key)return '';
    const parents=hiddenAncestors(node.key,value);
    if(node.kind!=='action'&&parents.length&&mayOpenParent&&parents.every(mayOpenParent))return '';
    return mEditorBlocked(node.key,value);
  };
  return {
    choice:node=>node.key?role.grants[node.key]??'hidden':'hidden',
    effective,
    restriction,
    choices:node=>node.key?mEditorChoices(node.key):[['hidden','不可见'],['read','可见']],
    changed:node=>!!node.key&&(role.grants[node.key]??'hidden')!==(saved.grants[node.key]??'hidden'),
    source:node=>node.key&&sharedKeys.has(node.key)?'多个入口共用':node.key&&Object.hasOwn(role.grants,node.key)?'单独设置':'',
    blocked:node=>!!restriction(node)&&!(mayOpenParent&&node.kind==='action'&&restriction(node)==='页面只读，不能配置写操作'),
  };
}

export function applyMCheckboxChoice(role:MRole,node:RoleTreeNode,choice:MAccess,mayDefault:(key:string)=>boolean,openParents=false):void {
  const key=node.key;
  if(!key||!mEditorChoices(key).some(([value])=>value===choice))throw Error('权限状态与资源类型不匹配');
  const value=(id:string)=>mResolve(mRoleState(role),'preview',id);
  if(choice!=='hidden'){
    const parents=openParents&&node.kind!=='action'?hiddenAncestors(key,value):[];
    if(parents.length&&parents.every(mayDefault)){
      for(const parent of parents)if((role.grants[parent]??'hidden')==='hidden')role.grants[parent]='read';
    }
    const blocked=mEditorBlocked(key,value);
    if(blocked)throw Error(blocked);
  }
  if((role.grants[key]??'hidden')!==choice)role.grants[key]=choice;
  if(node.kind!=='directory'||choice==='hidden')return;
  for(const [child,resource] of M_RESOURCES){
    if(resource.kind==='page'&&resource.parent===key&&role.grants[child]===undefined&&mayDefault(child))role.grants[child]='read';
  }
}

export function prepareMRoleActionGrant(role:MRole,node:RoleTreeNode,mayEdit:(key:string)=>boolean,title:(key:string)=>string,selectedActions:ReadonlySet<string>=new Set()):{role:MRole;dependencies:string[]} {
  const next=structuredClone(role);
  const parent=M_RESOURCES.get(node.key!)?.parent;
  const value=(key:string)=>mResolve(mRoleState(role),'preview',key);
  const needsEdit=!!parent&&!!M_RESOURCES.get(node.key!)?.editable&&value(parent)==='read';
  if(needsEdit){
    if(!mayEdit(parent))throw Error('暂无权限调整「'+title(parent)+'」');
    next.grants[parent]='edit';
  }
  applyMCheckboxChoice(next,node,'edit',mayEdit,true);
  if(needsEdit){
    for(const key of M_RESOURCES.keys()){
      if(key!==node.key&&key!==parent&&!selectedActions.has(key)&&mResolve(mRoleState(next),'preview',key)==='edit'&&value(key)!=='edit'){
        throw Error('启用此操作还会使「'+title(key)+'」可编辑，请先处理该项权限');
      }
    }
  }
  return {role:next,dependencies:needsEdit?[title(parent)]:[]};
}

export function applyMCheckboxBatch(role:MRole,nodes:RoleTreeNode[],choice:MAccess,mayDefault:(key:string)=>boolean,openParents=false):void {
  const ordered=[...nodes].sort((a,b)=>Number(b.kind==='directory')-Number(a.kind==='directory'));
  for(const node of ordered){
    if(!node.key||node.kind==='action')throw Error('独立操作请逐项授权');
    const mode=choice==='edit'&&!mEditorChoices(node.key).some(([value])=>value==='edit')?'read':choice;
    try{applyMCheckboxChoice(role,node,mode,mayDefault,openParents);}
    catch(error){throw Error(node.title+'：'+(error as Error).message);}
  }
}

export function renderMRoleSummary(role:MRole,nodes:RoleTreeNode[],selected:string):string {
  const state=mRoleState(role);
  const effective=(node:RoleTreeNode):MAccess=>node.key?mResolve(state,'preview',node.key):'hidden';
  const visible=(list:RoleTreeNode[]):RoleTreeNode[]=>list.flatMap(node=>{
    const children=visible(node.children);
    return children.length||effective(node)!=='hidden'?[{...node,children}]:[];
  });
  const categories=visible(nodes).flatMap(node=>{
    const count=new Set(flattenRoleTree([node]).filter(item=>item.key&&item.kind!=='directory').map(item=>item.key)).size;
    return count?[{node,count}]:[];
  });
  return renderGrantedRoleSummary(categories,selected,effective);
}
