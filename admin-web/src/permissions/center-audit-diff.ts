import {auditDisplayText} from './center-audit-presentation';
import {describeAuditStoreChange} from './center-audit-metadata';
import type { Audit, CenterState, Resource, Store } from './center-domain';

interface Context { state:CenterState; stores:Store[]; brands:{id:string;name:string}[]; resources:Map<string,Resource> }
interface Item { key:string; text:string }
interface Row { group:string; label:string; before:Item[]; after:Item[] }
const labels:Record<string,string>={name:'姓名',email:'登录邮箱',status:'账号状态',description:'角色描述',system:'系统角色',migrationReview:'旧授权待复核',roleId:'角色',mode:'授权范围类型',id:'对象编号',bindings:'角色授权',overrides:'个人例外',grants:'功能权限'};
const statuses:Record<string,string>={unopened:'未开通',pending:'待接受邀请',revoked:'邀请已撤销',enabled:'已启用',disabled:'已停用',hidden:'不可见／未授权',read:'可查看',edit:'可编辑',inherit:'继承',stores:'指定门店',brands:'动态品牌',regions:'动态区域'};
const escape=(value:string)=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const object=(v:unknown):Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
const items=(v:unknown,translate=false):Item[]=>v===undefined||v===null||v===''?[]:[{key:JSON.stringify(v),text:typeof v==='boolean'?(v?'是':'否'):typeof v==='string'?(translate?(statuses[v]??v):v):JSON.stringify(v)}];
const missing=(id:string)=>`名称不可用（${id}）`;
export function renderAuditDiff(log:Audit,ctx:Context,employeeId?:string,prototype=false):string {
  let before:unknown,after:unknown;
  try {before=log.before?JSON.parse(log.before):null;after=log.after?JSON.parse(log.after):null;} catch {
    return `<p class="pc-notice">此历史记录无法解析，暂不能生成变更对照。</p><details><summary>查看原始记录</summary><h3>变更前</h3><pre class="pc-log-json">${escape(auditDisplayText(log.before))}</pre><h3>变更后</h3><pre class="pc-log-json">${escape(auditDisplayText(log.after))}</pre></details>`;
  }
  if((before!==null&&typeof before!=='object')||(after!==null&&typeof after!=='object')||Array.isArray(before)||Array.isArray(after))return '<p class="pc-notice">此历史记录不是角色或员工对象，无法生成业务变更对照。</p>';
  const a=object(before),b=object(after),rows:Row[]=[];
  const isRole='grants' in a||'grants' in b;
  const roleName=(id:string)=>log.names?.roles[id]??ctx.state.roles.find(r=>r.id===id)?.name??missing(id);
  const resourceName=(key:string):string=>{
    const parts:string[]=[],seen=new Set<string>();let r=ctx.resources.get(key);
    if(!r)return missing(key);
    while(r&&!seen.has(r.key)){seen.add(r.key);if(parts[0]!==r.title)parts.unshift(r.title);r=r.parent?ctx.resources.get(r.parent):undefined;}
    return parts.join(' → ');
  };
  const add=(group:string,label:string,left:Item[],right:Item[])=>{
    if(left.length===right.length&&left.every(x=>right.some(y=>x.key===y.key)))return;
    rows.push({group,label,before:left,after:right});
  };
  const scalar=(group:string,label:string,left:unknown,right:unknown,translate=false)=>add(group,label,items(left,translate),items(right,translate));
  const scopeItems=(scope:Record<string,unknown>):Item[]=>Array.isArray(scope.ids)?scope.ids.map(id=>{
    const value=String(id),mode=scope.mode;
    const text=mode==='stores'?(log.names?.stores[value]??ctx.stores.find(s=>s.id===value)?.title):mode==='brands'?(log.names?.brands[value]??ctx.brands.find(b=>b.id===value)?.name):mode==='regions'?value:undefined;
    return {key:`${String(mode)}:${value}`,text:text??missing(value)};
  }):[];
  const displayScopeMode=(scope:Record<string,unknown>)=>scope.mode==='stores'&&Array.isArray(scope.ids)&&!scope.ids.length?'未配置门店':scope.mode;
  const grants=(left:Record<string,unknown>,right:Record<string,unknown>,group:string,prefix='')=>{
    for(const key of new Set([...Object.keys(left),...Object.keys(right)]))scalar(group,prefix+resourceName(key),left[key],right[key],true);
  };
  for(const key of new Set([...Object.keys(a),...Object.keys(b)])){
    if(key==='id'||key==='demoAuthorization'||key==='defaultedGrants')continue;
    if(key==='bindings'){
      const left=Array.isArray(a.bindings)?a.bindings.map(object):[],right=Array.isArray(b.bindings)?b.bindings.map(object):[];
      for(const id of new Set([...left,...right].map(x=>x.id))){
        const old=left.find(x=>x.id===id),next=right.find(x=>x.id===id),name=roleName(String((next??old)?.roleId??''));
        if(!old||!next){
          const binding=next??old!;const scope=object(binding.scope);
          add('角色授权',name+' → 角色分配',old?[{key:'assigned',text:'已分配'}]:[],next?[{key:'assigned',text:'已分配'}]:[]);
          scalar('角色授权',name+' → 授权范围类型',old?displayScopeMode(object(old.scope)):undefined,next?displayScopeMode(scope):undefined,true);
          add('角色授权',name+' → 授权范围',old?scopeItems(object(old.scope)):[],next?scopeItems(scope):[]);
        }else{
          if(old.roleId!==next.roleId)add('角色授权',name+' → 角色',[{key:String(old.roleId),text:roleName(String(old.roleId))}],[{key:String(next.roleId),text:name}]);
          const x=object(old.scope),y=object(next.scope);
          scalar('角色授权',name+' → 授权范围类型',displayScopeMode(x),displayScopeMode(y),true);
          add('角色授权',name+' → 授权范围',scopeItems(x),scopeItems(y));
        }
      }
    }else if(key==='extraStoreIds'||key==='supplementalStoreGrants'){
      continue;
    }else if(key==='extraStoreRoleIds'){
      const left=object(a[key]),right=object(b[key]);
      const roleItems=(value:unknown):Item[]=>Array.isArray(value)?value.map(id=>({key:String(id),text:roleName(String(id))})):[];
      for(const id of new Set([...Object.keys(left),...Object.keys(right)])){
        const store=scopeItems({mode:'stores',ids:[id]})[0]?.text??missing(id);
        add('账号单独授权门店',store+' → 授权角色',roleItems(left[id]),roleItems(right[id]));
      }
    }else if(key==='defaultStoreIds'&&isRole){
      add('角色资料','授权门店',scopeItems({mode:'stores',ids:a[key]}),scopeItems({mode:'stores',ids:b[key]}));
    }else if(key==='readonlyChildren'){
      const left=object(a[key]),right=object(b[key]);
      for(const parent of new Set([...Object.keys(left),...Object.keys(right)]))scalar('新增子项默认权限',resourceName(parent),left[parent]?'可见只读；操作默认禁止':undefined,right[parent]?'可见只读；操作默认禁止':undefined);
    }else if(key==='grants')grants(object(a[key]),object(b[key]),'功能权限');
    else if(key==='overrides'){
      const left=object(a[key]),right=object(b[key]);
      for(const id of new Set([...Object.keys(left),...Object.keys(right)]))grants(object(left[id]),object(right[id]),'个人例外',(ctx.stores.find(s=>s.id===id)?.title??missing(id))+' → ');
    }else scalar(isRole?'角色资料':'账号资料',key==='name'&&isRole?'角色名称':labels[key]??`其他字段（${key}）`,a[key],b[key],key==='status');
  }
  if(!isRole){
    const extraIds=(employee:Record<string,unknown>)=>employee.extraStoreIds??(Array.isArray(employee.supplementalStoreGrants)?employee.supplementalStoreGrants.map(value=>object(value).storeId):[]);
    add('账号资料','额外授权门店',scopeItems({mode:'stores',ids:extraIds(a)}),scopeItems({mode:'stores',ids:extraIds(b)}));
  }
  if(log.account){
    const left=log.account.before,right=log.account.after;
    const method=(value:typeof left)=>value?.method==='email'?'邮箱邀请':value?.method==='password'?'设置密码':undefined;
    const invite=(value:typeof left)=>value?.invitation==='pending'?'待接受邀请':value?.invitation==='expired'?'邀请已过期':value?.invitation==='revoked'?'邀请已撤销':undefined;
    const timeChange=(label:string,from:string|undefined,to:string|undefined)=>{
      const format=(value:string)=>new Date(value).toLocaleString();
      const sameSecond=from&&to&&from!==to&&format(from)===format(to);
      const timestamp=(value:string|undefined):Item[]=>value?[{
        key:value,
        text:sameSecond?new Date(value).toLocaleString(undefined,{hour:'numeric',minute:'2-digit',second:'2-digit',fractionalSecondDigits:3,year:'numeric',month:'numeric',day:'numeric'}):format(value),
      }]:[];
      add('账号开通与邀请',label,timestamp(from),timestamp(to));
    };
    if(method(left)===method(right)&&method(right))rows.push({group:'账号开通与邀请',label:'开通方式',before:items(method(left)),after:items(method(right))});
    else scalar('账号开通与邀请','开通方式',method(left),method(right));
    scalar('账号开通与邀请','邀请状态',invite(left),invite(right));
    timeChange('邀请发送时间',left?.sentAt,right?.sentAt);
    timeChange('邀请有效期',left?.expiresAt,right?.expiresAt);
    if(right?.passwordReset)scalar('账号资料','登录密码',undefined,'已重置');
  }
  const impacts=log.storeChanges?.filter(change=>!employeeId||change.employeeId===employeeId)??[];
  for(const change of impacts){
    for(const store of change.stores){
      const values=(sources:string[])=>sources.map(source=>({key:source,text:source}));
      add('门店授权影响',`${change.employeeName} · ${store.name}（${store.id}） · ${describeAuditStoreChange(store)}`,values(store.before),values(store.after));
    }
  }
  const name=String(b.name??a.name??ctx.state.employees.find(e=>e.id===log.objectId)?.name??ctx.state.roles.find(r=>r.id===log.objectId)?.name??missing(log.objectId));
  const cell=(values:Item[],other:Item[],kind:'added'|'removed')=>values.length?`<ul class="pc-audit-values">${values.map(v=>{const changed=!other.some(x=>x.key===v.key);return `<li${changed?` class="pc-audit-${kind}"`:''}>${escape(auditDisplayText(v.text))}${changed?` <span class="pc-audit-badge">${kind==='added'?'新增':'移除'}</span>`:''}</li>`;}).join('')}</ul>`:'<span class="pc-muted">无</span>';
  const groups=[...new Set(rows.map(row=>row.group))];
  const tables=groups.map(group=>{
    const entries=rows.filter(row=>row.group===group);
    const additionsOnly=prototype&&entries.every(row=>row.before.length===0);
    const removalsOnly=prototype&&entries.every(row=>row.after.length===0);
    const singleColumn=additionsOnly||removalsOnly;
    const heading=prototype?`<th scope="col">${group}</th>`:'<th scope="col">变更项目</th>';
    return `<section class="pc-audit-group">${prototype?'':`<h3>${group}</h3>`}<table><thead><tr>${heading}${singleColumn?`<th scope="col">${additionsOnly?'新增值':'移除值'}</th>`:'<th scope="col">变更前</th><th scope="col">变更后</th>'}</tr></thead><tbody>${entries.map(row=>{
      const label=escape(auditDisplayText(row.label));
      if(singleColumn){
        const values=additionsOnly?row.after:row.before;
        return `<tr><th scope="row">${label}</th><td><ul class="pc-audit-values">${values.map(value=>`<li>${escape(auditDisplayText(value.text))}</li>`).join('')}</ul></td></tr>`;
      }
      return `<tr><th scope="row">${label}</th><td>${cell(row.before,row.after,'removed')}</td><td>${cell(row.after,row.before,'added')}</td></tr>`;
    }).join('')}</tbody></table></section>`;
  }).join('');
  return `${prototype?'':`<p class="pc-audit-object">${isRole?'角色':'员工'}：<strong>${escape(auditDisplayText(name))}</strong></p>`}${rows.length?tables:'<p class="pc-empty">未发现字段变化</p>'}`;
}
