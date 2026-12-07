import {esc} from './center-editor';
import {bindScopePicker,scopePickerOptions} from './center-scope-picker';
import type {Store} from './center-domain';
import type {ProviderScope} from './provider-access-domain';

export interface MerchantScopeDirectory {stores:Store[];brands:{id:string;name:string;bid?:string}[]}
export interface MerchantScopeRow {mode:'brands'|'stores';id:string;name:string;code:string;address:string;postalCode:string;sources?:string[]}
export function merchantScopeRows(scopes:ProviderScope[],directory:MerchantScopeDirectory):MerchantScopeRow[] {
  const rows=new Map<string,MerchantScopeRow>();
  for(const scope of scopes)for(const id of scope.ids){
    const store=scope.mode==='stores'?directory.stores.find(s=>s.id===id):undefined;
    const brand=scope.mode==='brands'?directory.brands.find(b=>b.id===id):undefined;
    rows.set(scope.mode+':'+id,{mode:scope.mode,id,name:store?.title??brand?.name??'已失效商户',code:brand?.bid??id,address:store?.address??'—',postalCode:store?.postalCode??'—'});
  }
  return [...rows.values()];
}
export function merchantScopeCount(scopes:ProviderScope[]):string {
  const brands=new Set(scopes.filter(s=>s.mode==='brands').flatMap(s=>s.ids)).size;
  const stores=new Set(scopes.filter(s=>s.mode==='stores').flatMap(s=>s.ids)).size;
  return [brands?`${brands} 个品牌`:'',stores?`${stores} 家门店`:''].filter(Boolean).join('、')||'0 家';
}
export function mergeMerchantScopes(scopes:ProviderScope[],added:ProviderScope):ProviderScope[] {
  return (['brands','stores'] as const).flatMap(mode=>{
    const ids=[...new Set([...scopes.filter(s=>s.mode===mode).flatMap(s=>s.ids),...(added.mode===mode?added.ids:[])])];
    return ids.length?[{mode,ids}]:[];
  });
}
export function removeMerchantScopes(scopes:ProviderScope[],keys:Set<string>):ProviderScope[] {
  return scopes.map(scope=>({...scope,ids:scope.ids.filter(id=>!keys.has(scope.mode+':'+id))})).filter(scope=>scope.ids.length);
}
function scopeDialog(title:string,trigger?:HTMLElement,workspace=false):HTMLDialogElement {
  const dialog=document.createElement('dialog');
  dialog.className='pc-dialog provider-dialog provider-scope-dialog pc-prototype-workspace-modal';
  dialog.setAttribute('aria-label',title);
  dialog.addEventListener('keydown',event=>{if(event.key==='Escape')event.stopPropagation();});
  dialog.innerHTML=`<form class="pc" novalidate><header class="pc-heading"><div class="pc-prototype-modal-heading"><button type="button" data-provider-scope-close ${workspace?'data-close':''} aria-label="关闭">×</button><h2>${esc(title)}</h2></div><div data-scope-actions></div></header><div class="pc-form" data-scope-body></div><p class="pc-error" data-scope-error role="alert"></p></form>`;
  dialog.querySelector('[data-provider-scope-close]')!.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{dialog.remove();if(trigger?.isConnected)trigger.focus();},{once:true});
  (workspace?trigger?.closest('#m-permission-center')??document.body:document.body).append(dialog);
  return dialog;
}
function bindWorkspaceBrandPicker(dialog:HTMLDialogElement,initial:ProviderScope,directory:MerchantScopeDirectory):()=>ProviderScope {
  const selected=new Set(initial.ids);
  const brands=[...directory.brands,...initial.ids.filter(id=>!directory.brands.some(brand=>brand.id===id)).map(id=>({id,name:'原授权品牌',bid:undefined}))];
  const count=document.createElement('small');
  count.className='pc-muted pc-prototype-count';
  count.setAttribute('aria-live','polite');
  dialog.querySelector('.pc-prototype-modal-heading h2')!.append(count);
  const body=dialog.querySelector<HTMLElement>('[data-scope-body]')!;
  body.innerHTML=`<div class="pc-store-picker-toolbar"><label class="pc-prototype-store-search"><input type="search" aria-label="搜索品牌" placeholder="搜索品牌名称或编号"></label><button type="button" data-store-prototype-reset>重置</button></div>
    <div class="pc-store-picker-scroll"><table class="pc-store-picker-table"><thead><tr><th scope="col"><input type="checkbox" data-brand-scope-all aria-label="全选当前筛选品牌"></th><th scope="col">品牌名称</th><th scope="col">品牌编号 / BID</th></tr></thead><tbody>
    ${brands.map(brand=>`<tr data-brand-scope-row data-search="${esc([brand.name,brand.bid,brand.id].join(' ').toLowerCase())}"><td><input type="checkbox" value="${esc(brand.id)}" aria-label="选择 ${esc(brand.name)}" ${selected.has(brand.id)?'checked':''}></td><td>${esc(brand.name)}</td><td>${esc(brand.bid||brand.id)}</td></tr>`).join('')}
    <tr data-brand-scope-empty hidden><td class="pc-empty" colspan="3">没有匹配品牌</td></tr></tbody></table></div><p class="pc-muted pc-brand-scope-note">授权范围包含品牌下现有及未来新增的门店。</p>`;
  const search=body.querySelector<HTMLInputElement>('input[type=search]')!;
  const all=body.querySelector<HTMLInputElement>('[data-brand-scope-all]')!;
  const rows=[...body.querySelectorAll<HTMLElement>('[data-brand-scope-row]')];
  const visibleBoxes=()=>rows.filter(row=>!row.hidden).map(row=>row.querySelector<HTMLInputElement>('input')!);
  const sync=()=>{
    const query=search.value.trim().toLowerCase();
    rows.forEach(row=>{row.hidden=!row.dataset.search!.includes(query);});
    const visible=visibleBoxes();
    const checked=visible.filter(box=>box.checked).length;
    all.disabled=!visible.length;
    all.checked=!!visible.length&&checked===visible.length;
    all.indeterminate=!!checked&&checked<visible.length;
    body.querySelector<HTMLElement>('[data-brand-scope-empty]')!.hidden=!!visible.length;
    count.innerHTML=`已选 <mark>${selected.size}</mark> 个品牌`;
  };
  search.oninput=sync;
  body.querySelector<HTMLButtonElement>('[data-store-prototype-reset]')!.onclick=()=>{search.value='';sync();search.focus();};
  body.onchange=event=>{
    const target=event.target;
    if(!(target instanceof HTMLInputElement)||target.type!=='checkbox')return;
    for(const box of target===all?visibleBoxes():[target]){
      box.checked=target.checked;
      if(box.checked)selected.add(box.value);else selected.delete(box.value);
    }
    sync();
  };
  sync();
  return ()=>{
    if(!selected.size)throw Error('请选择至少一个品牌');
    return {mode:'brands',ids:[...selected]};
  };
}

export function openMerchantScopePicker(options:{title:string;initial:ProviderScope;directory:MerchantScopeDirectory;allowEmpty?:boolean;subject?:string;submitLabel?:string;workspace?:boolean;onSave:(scope:ProviderScope)=>void;trigger?:HTMLElement}):void {
  const dialog=scopeDialog(options.title,options.trigger,options.workspace);
  const initial=structuredClone(options.initial);
  if(options.workspace)dialog.classList.add('pc-role-store-workspace-dialog');
  dialog.querySelector('[data-scope-actions]')!.innerHTML=`<button type="submit" class="primary">${esc(options.submitLabel??'保存')}</button>`;
  let read:ReturnType<typeof bindScopePicker>;
  if(options.workspace&&initial.mode==='brands'){
    dialog.classList.add('pc-brand-authorization-picker');
    read=bindWorkspaceBrandPicker(dialog,initial,options.directory);
  }else{
    const choices=scopePickerOptions(initial).replace('动态品牌（原授权）','指定品牌（含新增门店）')+(initial.mode==='brands'?'':'<option value="brands">指定品牌（含新增门店）</option>');
    dialog.querySelector('[data-scope-body]')!.innerHTML=`${options.subject?`<p>${esc(options.subject)}</p>`:''}${options.workspace?'<select name="mode" hidden aria-hidden="true"><option value="stores">指定门店</option></select>':`<label>范围类型<select name="mode">${choices}</select></label>`}<div data-scope-options></div>`;
    read=bindScopePicker(dialog,initial,options.directory.stores,options.directory.brands,{allowEmptyStores:options.allowEmpty,prototype:true});
  }
  dialog.querySelector('form')!.onsubmit=event=>{event.preventDefault();try{
    const scope=read();if(scope.mode==='regions')throw Error('请选择品牌或门店');
    options.onSave({mode:scope.mode,ids:scope.ids});dialog.close();
  }catch(e){dialog.querySelector('[data-scope-error]')!.textContent=(e as Error).message;}};
  dialog.showModal();
}
export function merchantScopeTable(rows:MerchantScopeRow[],options:{selectable?:boolean;removable?:boolean;source?:boolean;employeeWorkspace?:boolean}={}):string {
  if(options.employeeWorkspace){
    const selectAll=options.selectable?'<th scope="col"><input type="checkbox" data-provider-scope-all aria-label="全选单独授权门店"></th>':'';
    const rowsHtml=rows.map(row=>{
      const key=esc(row.mode+':'+row.id),name=esc(row.name);
      return `<tr>
        ${options.selectable?`<td><input type="checkbox" data-provider-extra-selection value="${key}" aria-label="选择 ${name}"></td>`:''}
        <td><div class="pc-store-picker-name"><svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.1"><path d="M3 7.6v5.6h10V7.6M2.2 5.7 3.6 3h8.8l1.4 2.7v.8a1.5 1.5 0 0 1-2.9.4 1.5 1.5 0 0 1-2.9 0 1.5 1.5 0 0 1-2.9 0 1.5 1.5 0 0 1-2.9-.4v-.8ZM6.5 13.2V9.7h3v3.5"/></svg><span>${name}<br><small>${esc(row.code)}${row.mode==='brands'?' · 品牌（含新增门店）':''}</small></span></div></td>
        <td>${esc(row.address||'—')}</td>
        ${options.removable?`<td><button type="button" class="pc-extra-store-remove" data-provider-extra-remove="${key}" aria-label="移除 ${name}" title="移除"><svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 4h9m-7 0V2.5h5V4m1 0-.5 9h-6l-.5-9m2 2v5m3-5v5"/></svg></button></td>`:''}
      </tr>`;
    }).join('');
    return `<div class="pc-store-picker-scroll"><table class="pc-store-picker-table mp-account-store-table"><thead><tr>${selectAll}<th scope="col">门店</th><th scope="col">地址</th>${options.removable?'<th scope="col" class="mp-remove-heading">操作</th>':''}</tr></thead><tbody>${rowsHtml}</tbody></table></div>`;
  }
  return `<div class="pc-store-picker-scroll"><table class="pc-store-picker-table"><thead><tr>${options.selectable?'<th><input type="checkbox" data-provider-scope-all aria-label="全选当前商户"></th>':''}<th>商户</th><th>类型</th><th>编号</th><th>地址</th><th>邮编</th>${options.source?'<th>授权来源</th>':''}${options.removable?'<th>操作</th>':''}</tr></thead><tbody>${rows.map(row=>`<tr data-merchant-scope-row data-search="${esc([row.name,row.code,row.address,row.postalCode].join(' '))}">${options.selectable?`<td><input type="checkbox" data-provider-extra-selection value="${esc(row.mode+':'+row.id)}" aria-label="选择 ${esc(row.name)}"></td>`:''}<td>${esc(row.name)}</td><td>${row.mode==='brands'?'品牌（含新增门店）':'门店'}</td><td>${esc(row.code)}</td><td>${esc(row.address||'—')}</td><td>${esc(row.postalCode||'—')}</td>${options.source?`<td>${row.sources?.map(esc).join('、')||'—'}</td>`:''}${options.removable?`<td><button type="button" class="danger" data-provider-extra-remove="${esc(row.mode+':'+row.id)}">移除</button></td>`:''}</tr>`).join('')||`<tr><td colspan="${5+Number(options.selectable)+Number(options.source)+Number(options.removable)}" class="pc-empty">暂无授权商户</td></tr>`}</tbody></table></div>`;
}
export function openMerchantScopeList(title:string,rows:MerchantScopeRow[],trigger?:HTMLElement,onRemove?:(keys:Set<string>,dialog:HTMLDialogElement)=>void):void {
  const dialog=scopeDialog(title,trigger);
  if(onRemove)dialog.querySelector('[data-scope-actions]')!.innerHTML='<button type="button" data-provider-scope-batch-remove disabled>批量移除</button>';
  dialog.querySelector('[data-scope-body]')!.innerHTML=`<div class="pc-store-picker-toolbar"><input type="search" data-merchant-scope-search aria-label="搜索商户" placeholder="搜索名称、编号、地址或邮编"></div>${merchantScopeTable(rows,{source:rows.some(r=>r.sources),selectable:!!onRemove,removable:!!onRemove})}<p data-merchant-scope-empty class="pc-empty" hidden>没有匹配商户</p>`;
  dialog.querySelector('form')!.onsubmit=event=>event.preventDefault();
  const boxes=()=>[...dialog.querySelectorAll<HTMLInputElement>('[data-provider-extra-selection]')];
  const selected=()=>new Set(boxes().filter(box=>box.checked).map(box=>box.value));
  const sync=()=>{
    const visible=boxes().filter(box=>!box.closest<HTMLTableRowElement>('tr')!.hidden),count=visible.filter(box=>box.checked).length;
    const all=dialog.querySelector<HTMLInputElement>('[data-provider-scope-all]');
    if(all){all.disabled=!visible.length;all.checked=count>0&&count===visible.length;all.indeterminate=count>0&&count<visible.length;}
    const batch=dialog.querySelector<HTMLButtonElement>('[data-provider-scope-batch-remove]');if(batch)batch.disabled=!selected().size;
  };
  dialog.addEventListener('change',event=>{const input=event.target as HTMLInputElement;if(input.matches('[data-provider-scope-all]'))for(const box of boxes())if(!box.closest<HTMLTableRowElement>('tr')!.hidden)box.checked=input.checked;sync();});
  dialog.addEventListener('click',event=>{
    const button=(event.target as Element).closest<HTMLElement>('button');
    if(button?.dataset.providerExtraRemove)onRemove?.(new Set([button.dataset.providerExtraRemove]),dialog);
    if(button?.hasAttribute('data-provider-scope-batch-remove'))onRemove?.(selected(),dialog);
  });
  dialog.querySelector('[data-merchant-scope-search]')!.addEventListener('input',event=>{
    const query=(event.target as HTMLInputElement).value.trim().toLowerCase();let count=0;
    for(const row of dialog.querySelectorAll<HTMLElement>('[data-merchant-scope-row]')){row.hidden=!(row.dataset.search??'').toLowerCase().includes(query);if(!row.hidden)count++;}
    dialog.querySelector<HTMLElement>('[data-merchant-scope-empty]')!.hidden=!rows.length||count>0;
    sync();
  });
  sync();
  dialog.showModal();
}
