import { enhanceRegionSelect, mountRegionColumns, positionRegionPanel } from './brand-region-picker';
import { revealAdminContent } from '../ui/admin-motion';
import { regionPath, regionDescendants, regionTreeRows } from './brand-region-tree';
import { getMerchantRegions, setBrandStoreRegions } from './enterprise-merchant-store';
import { renderPageStoreFilter } from "../ui/page-store-filter";
import { canCorrectBrandAdminInvitation, wasOpenedByEmail } from './brand-access-domain';
import { storeBusinessStatusFilter } from './store-business-status-filter';
import {brandChangeDemo} from './brand-change-demo';
import {renderBrandMoreActions,bindBrandMoreActions,renderBrandUnavailableAction,bindBrandUnavailableAction} from './brand-more-actions';
import {canEditBrandBasicInfo,getStoreOperatingStatus,saveBrandBasicInfo,setStoreServicePauseMark} from './enterprise-merchant-store';
import {validateBrandCreationFields} from './brand-create-validation';
import {renderStandalonePageHeader} from '../ui/standalone-page-header';
import {bindFlatBusinessPresets} from './flat-business-presets';
import {brandServiceVersion,brandServiceReadiness,brandServiceImpact,transitionBrandService,type BrandServiceAction} from './brand-service-lifecycle';
import {bindBusinessTemplateToolbar,templateSourceFor} from './business-menu-template-ui';
import {resolveBrandMenuScene,type BrandMenuSceneOptions} from './brand-menu-scene';
import { historicalAdminFacts } from './brand-audit-history';
import { bindBrandChangeLog } from './brand-change-log';
import { bindOpenedBrandMenuTree } from './brand-menu-read-tree';
import { compactBrandMenuRows } from './brand-menu-presentation';
import { brandStorePerspectiveCeiling, brandMenuRouteVersion } from './enterprise-merchant-services';
import './brand-access-ui.css';
import { esc } from '../permissions/center-editor';
import { buildCenterCatalog, type Catalog } from '../permissions/center-catalog';
import { roleAccess, type Role, type Binding, type Access } from '../permissions/center-domain';
import { type BrandAccessState, type BrandAccount, updateMenuKeys, brandAccountStores } from './brand-access-domain';
import { authorizeBrandManagement, brandCatalog, brandMenuChoices, brandRawMenuKeys, brandStores, currentBrandPrincipal, readBrandAccess, saveBrandAccess, wasReplacedAdminEmail, type MenuChoice } from './brand-access-store';
import { ensureBrandCreationDemoStores, associateBrandStores, canRemoveBrandStore, removeBrandStore, brandConfigurationVersion, createMerchant, getBusinessTypeOptions, getMerchantById, getMerchantCapability, getMerchantChangelog, getMerchantStores, getProductLineOptions, getStoreCapability, getStoreStatusLabel, listBrandAssociationCandidates, saveBrandStoreMenus, saveExplicitBrandMenus } from './enterprise-merchant-store';
import { merchantDetailHref } from './enterprise-merchant-scope';
import { showAppToast } from '../ui/app-toast';
import { isMenuVisibleToAllMerchants } from './subscription-service-runtime';
import { bindPaidMenuStatusHelp, createPaidMenuStatusRenderer } from './brand-paid-menu-status';

type Source='m-platform'|'merchant';
const button=(text:string,action:string,primary=false)=>`<button type="button" class="ba-btn ${primary?'ba-primary':''}" data-ba="${action}">${text}</button>`;
const storeListIcon='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10l2-6h12l2 6v2a2.5 2.5 0 0 1-5 0 3 3 0 0 1-6 0 2.5 2.5 0 0 1-5 0zm2 4v6h12v-6m-8 6v-5h4v5"/></svg>';
const storeSearchIcon='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg>';
const storeConfigDate=new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const date=(value:string)=>new Date(value).toLocaleString('zh-CN');

/** A native dialog supplies focus containment, Escape handling and focus restoration. */
function dialog(title:string,subtitle:string,body:string,onSave:(form:HTMLFormElement,review:HTMLElement)=>boolean|void,options:{action?:string;destructive?:boolean;blocked?:boolean;compact?:boolean;topActions?:boolean}={}):HTMLDialogElement {
  const d=document.createElement('dialog');d.className=`ba ba-modal ${options.compact?'ba-admin-dialog':''}`;d.setAttribute('aria-label',title);
  const closeButton='<button type="button" class="ba-btn" data-close aria-label="关闭">×</button>';
  const submitButton=`<button type="submit" class="ba-btn ${options.destructive?'ba-danger':'ba-primary'}" ${options.blocked?'disabled':''}>${esc(options.action??'预览变更')}</button>`;
  const heading=`<div><h2>${esc(title)}</h2>${subtitle?`<p class="ba-muted">${esc(subtitle)}</p>`:''}</div>`;
  if(options.topActions)d.classList.add('brand-design-modal','brand-form-modal');
  d.innerHTML=`<form><header class="ba-dialog-header">${options.topActions?closeButton+heading+submitButton:heading+closeButton}</header>
    <section class="ba-dialog-body">${body}<div class="ba-review" data-review hidden></div><p role="alert" class="ba-error" data-error hidden></p></section>
    ${options.topActions?'':`<footer class="ba-footer">${options.action?'':'<span class="ba-muted">保存前可核对变更；取消不会写入</span>'}<div class="ba-actions"><button type="button" class="ba-btn" data-close>取消</button>${submitButton}</div></footer>`}</form>`;
  document.body.append(d);d.showModal();
  const form=d.querySelector('form')!,review=d.querySelector<HTMLElement>('[data-review]')!,error=d.querySelector<HTMLElement>('[data-error]')!;
  let dirty=false,busy=false;
  let discardDialog:HTMLDialogElement|null=null;
  const close=()=>{
    if(!dirty){d.close();d.remove();return;}
    if(discardDialog?.open)return;
    const previous=document.activeElement as HTMLElement|null,confirm=document.createElement('dialog');discardDialog=confirm;
    confirm.className='ba ba-modal ba-discard-dialog';confirm.setAttribute('aria-labelledby','ba-discard-title');confirm.setAttribute('aria-describedby','ba-discard-description');
    confirm.innerHTML=`<div class="ba-dialog-inner"><header class="ba-dialog-header"><h2 id="ba-discard-title">放弃修改？</h2><button type="button" class="ba-btn" data-discard-close aria-label="关闭确认">×</button></header><section class="ba-dialog-body"><p id="ba-discard-description">有未保存的修改，是否放弃？</p></section><footer class="ba-footer"><div class="ba-actions">${button('继续编辑','keep')}${button('放弃修改','discard')}</div></footer></div>`;
    confirm.querySelector('[data-ba=keep]')!.addEventListener('click',()=>confirm.close());
    confirm.querySelector('[data-discard-close]')!.addEventListener('click',()=>confirm.close());
    confirm.querySelector('[data-ba=discard]')!.addEventListener('click',()=>{dirty=false;confirm.close();d.close();d.remove();});
    confirm.addEventListener('close',()=>{confirm.remove();if(discardDialog===confirm)discardDialog=null;if(d.open&&previous?.isConnected)previous.focus();},{once:true});
    document.body.append(confirm);confirm.showModal();confirm.querySelector<HTMLButtonElement>('[data-ba=keep]')!.focus();
  };
  d.addEventListener('close',()=>discardDialog?.close(),{once:true});
  d.addEventListener('cancel',e=>{e.preventDefault();close();});
  d.querySelectorAll('[data-close]').forEach(el=>el.addEventListener('click',close));
  form.addEventListener('change',e=>{if((e.target as HTMLElement).matches('[data-menu-search],[data-opened-search],[data-store-search],[data-store-status-filter]'))return;dirty=true;review.hidden=true;if(!form.hasAttribute('data-association-wizard'))form.querySelector<HTMLButtonElement>('[type=submit]')!.textContent=options.action??'预览变更';});
  form.addEventListener('input',e=>{if((e.target as HTMLElement).matches('[data-menu-search],[data-opened-search],[data-store-search],[data-store-status-filter]'))return;dirty=true;review.hidden=true;if(!form.hasAttribute('data-association-wizard'))form.querySelector<HTMLButtonElement>('[type=submit]')!.textContent=options.action??'预览变更';});
  const unload=(e:BeforeUnloadEvent)=>{if(dirty){e.preventDefault();e.returnValue='';}};
  const originalHash=location.hash;
  const hashGuard=(e:HashChangeEvent)=>{if(location.hash===originalHash)return;if(dirty){e.stopImmediatePropagation();history.replaceState(null,'',originalHash);error.hidden=false;error.textContent='请先保存或关闭当前弹框，修改内容已保留。';}else{d.close();d.remove();}};
  window.addEventListener('hashchange',hashGuard,true);
  window.addEventListener('beforeunload',unload);d.addEventListener('close',()=>{window.removeEventListener('beforeunload',unload);window.removeEventListener('hashchange',hashGuard,true);});
  form.addEventListener('submit',e=>{e.preventDefault();if(busy||options.blocked)return;error.hidden=true;try{busy=true;if(onSave(form,review)===true){dirty=false;d.close();d.remove();}else if(!form.hasAttribute('data-association-wizard'))form.querySelector<HTMLButtonElement>('[type=submit]')!.textContent=options.action??'确认保存';}catch(err){error.textContent=(err as Error).message;error.hidden=false;}finally{busy=false;}});
  return d;
}

export function openBrandServiceTransition(id:string,action:BrandServiceAction,onSaved:()=>void):void {
  authorizeBrandManagement(id,'m-platform');const merchant=getMerchantById(id);if(!merchant)throw Error('品牌不存在。');
  const expected=brandServiceVersion(id),issues=action==='activate'||action==='resume'?brandServiceReadiness(id):[];
  const title={activate:'启用品牌',suspend:'暂停服务',resume:'恢复服务',close:'关闭品牌'}[action];
  const hint=action==='close'?'关闭后无法从本页恢复，商家账号与已有会话停止访问。数据和配置保留。':action==='suspend'?'暂停后，品牌及全部门店的商家后台访问将停止；可按原配置恢复。':'启用后按已有菜单与账号权限提供服务，不额外授予权限。';
  const destructive=action==='suspend'||action==='close';
  const count=getMerchantStores(id).length;
  const warning=action==='suspend'
    ? `暂停品牌及其 ${count} 家门店的后台访问。数据与配置保留，可按原配置恢复。`
    : `关闭品牌及其 ${count} 家门店的后台访问，含现有会话。数据与配置保留，关闭后无法在此恢复。`;
  const reasonLabel=action==='suspend'?'暂停原因':action==='close'?'关闭原因':'操作原因';
  const body=`${destructive?`<p class="brand-modal-warning">${warning}</p>`:`<div class="ba-admin-target"><strong>${esc(merchant.name)}</strong><span>${esc(merchant.bid??id)}</span></div><p class="ba-admin-hint">${hint}</p><p class="ba-muted">影响范围：${esc(brandServiceImpact(id))}</p>`}
    ${issues.length?`<ul class="ba-admin-warning" role="alert">${issues.map(v=>`<li>${esc(v)}</li>`).join('')}</ul>`:''}
    <label class="ba-field">${reasonLabel} *<textarea name="reason" required minlength="2" maxlength="200" rows="3" placeholder="填写原因（2–200 字）"></textarea></label>`;
  const modal=dialog(destructive?title+'？':title,destructive?merchant.name:'',body,form=>{
    transitionBrandService(id,action,String(new FormData(form).get('reason')??''),expected);
    showAppToast(title+'成功',{variant:'success'});onSaved();return true;
  },{compact:true,action:action==='suspend'?'确认暂停':action==='close'?'确认关闭':'确认'+title,destructive,blocked:issues.length>0,topActions:destructive});
  if(destructive){
    const reason=modal.querySelector<HTMLTextAreaElement>('textarea')!;
    const confirm=modal.querySelector<HTMLButtonElement>('[type=submit]')!;
    const sync=()=>confirm.disabled=reason.value.trim().length<2;
    reason.addEventListener('input',sync);sync();
  }
}

export function openBrandBasicInfoEditor(id: string, onSaved: () => void): void {
  const merchant = getMerchantById(id);
  if (!merchant || !canEditBrandBasicInfo(merchant)) throw Error('当前品牌资料不可编辑。');
  const expected = brandConfigurationVersion(id);
  dialog('编辑基本信息', merchant.bid ?? id, `<div class="ba-grid">
    <label class="ba-field"><span>品牌名称 <span class="brand-required" aria-hidden="true">*</span></span>
      <input name="name" value="${esc(merchant.name)}" required maxlength="60" autofocus>
    </label>
    <label class="ba-field">联系人<input name="contactName" value="${esc(merchant.contactName ?? '')}" maxlength="30"></label>
    <label class="ba-field">电话<input name="contactPhone" type="tel" value="${esc(merchant.contactPhone ?? '')}"></label>
  </div>`, form => {
    const data = new FormData(form);
    const changed = saveBrandBasicInfo(id, {
      name: String(data.get('name') ?? ''),
      contactName: String(data.get('contactName') ?? ''),
      contactPhone: String(data.get('contactPhone') ?? ''),
    }, expected);
    if (changed) {
      showAppToast('基本信息已保存', { variant: 'success' });
      onSaved();
      queueMicrotask(() => document.querySelector<HTMLElement>('[data-edit-brand-basic-info]')?.focus());
    }
    return true;
  }, { action: '保存', compact: true, topActions: true });
}

export function bindMenuPicker(host:HTMLElement,choices:MenuChoice[],initial:string[],options:{allowed?:Set<string>;roles?:boolean;grants?:Record<string,Access>;templates?:boolean;simpleControls?:boolean;brandId?:string;scene?:BrandMenuSceneOptions}={}):()=>string[] {
  const available=choices.filter(c=>!options.allowed||options.allowed.has(c.key));
  const selected=new Set(initial),grants=options.grants;
  const platformOpen = new Set(available.filter(choice => !options.roles && choice.isPage && choice.path && isMenuVisibleToAllMerchants(choice.path)).map(choice => choice.key));
  const createPicker=Boolean(options.scene);
  const treePicker=Boolean(options.brandId)||createPicker;
  const simpleControls=treePicker||options.simpleControls;
  const roots=available.filter(c=>c.level===1),byKey=new Map(available.map(c=>[c.key,c]));
  let active=roots[0]?.key??'',query='',selectedOnly=false,reviewAll=false;
  const collapsed=new Set<string>();
  const hiddenByParent=(c:MenuChoice)=>{let parent=c.parent;const seen=new Set<string>();while(parent&&!seen.has(parent)){seen.add(parent);if(collapsed.has(parent))return true;parent=byKey.get(parent)?.parent;}return false;};
  const rootOf=(c:MenuChoice):string=>{let node=c;const seen=new Set<string>();while(node.parent&&byKey.has(node.parent)&&!seen.has(node.key)){seen.add(node.key);node=byKey.get(node.parent)!;}return node.key;};
  const descendants=(key:string)=>available.filter(c=>{let parent=c.parent;const seen=new Set<string>();while(parent&&!seen.has(parent)){if(parent===key)return true;seen.add(parent);parent=byKey.get(parent)?.parent;}return false;});
  const stateOf=(c:MenuChoice)=>{const children=descendants(c.key);return selected.has(c.key)&&children.every(x=>selected.has(x.key))?'已开通':selected.has(c.key)||children.some(x=>selected.has(x.key))?'部分开通':'未开通';};
  const pathOf=(c:MenuChoice)=>{const names:string[]=[];let parent=c.parent;const seen=new Set<string>();while(parent&&byKey.has(parent)&&!seen.has(parent)){seen.add(parent);const node=byKey.get(parent)!;names.unshift(node.title);parent=node.parent;}return names.join(' / ');};
  const render=()=>{
    const paidStatus = options.roles ? () => '' : createPaidMenuStatusRenderer(options.brandId);
    const categoryScroll=host.querySelector('nav')?.scrollTop??0;
    const treeScroll=host.querySelector('.ba-menu-list')?.scrollTop??0;
    const pageCount=(key:string)=>{const pages=descendants(key).filter(c=>c.isPage===true);return `${pages.filter(c=>selected.has(c.key)).length}/${pages.length}`;};
    const filterCategories=simpleControls&&selectedOnly;
    const visibleRoots=filterCategories?roots.filter(root=>descendants(root.key).some(child=>selected.has(child.key))):roots;
    const visibleRootKeys=new Set(visibleRoots.map(root=>root.key));
    if(simpleControls&&!visibleRootKeys.has(active))active=visibleRoots[0]?.key??'';
    const filterSelectedRows=selectedOnly&&!simpleControls;
    const matches=new Set<string>();
    const includeWithParents=(c:MenuChoice)=>{matches.add(c.key);let parent=c.parent;const seen=new Set<string>();while(parent&&!seen.has(parent)){seen.add(parent);matches.add(parent);parent=byKey.get(parent)?.parent;}};
    const filtered=Boolean(query||filterSelectedRows||reviewAll);
    if(filtered)for(const c of available){if(!reviewAll&&rootOf(c)!==active&&!query)continue;if((filterSelectedRows||reviewAll)&&!selected.has(c.key))continue;if(query&&!`${c.title} ${c.path??''} ${pathOf(c)}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()))continue;includeWithParents(c);}
    const displayRows=options.roles?available:compactBrandMenuRows(available),displayKeys=new Set(displayRows.map(c=>c.key));
    const rows=displayRows.filter(c=>(!filterCategories||visibleRootKeys.has(rootOf(c)))&&((reviewAll||query)||rootOf(c)===active)&&(c.level!==1||reviewAll||query)&&(filtered?matches.has(c.key):!hiddenByParent(c)));
    const rowContent=(c:MenuChoice)=>{const children=descendants(c.key).filter(child=>displayKeys.has(child.key)),state=stateOf(c),managed=platformOpen.has(c.key),status=managed?'<span class="ba-tag">平台默认开放</span>':paidStatus(c),type=c.level===1?'目录':c.isPage===true?'页面':c.kind==='setting'?'设置项':'分组';const name=`<div class="ba-tree-name" style="--menu-depth:${Math.max(0,c.level-(reviewAll||query?1:2))}">${children.length?`<button type="button" class="ba-menu-toggle" data-menu-toggle="${esc(c.key)}" aria-expanded="${filtered||!collapsed.has(c.key)}" aria-label="${!filtered&&collapsed.has(c.key)?'展开':'收起'}${esc(c.title)}" ${filtered?'disabled':''}>${!filtered&&collapsed.has(c.key)?'▸':'▾'}</button>`:'<span class="ba-menu-toggle-space" aria-hidden="true"></span>'}<input type="checkbox" data-key="${esc(c.key)}" aria-label="开通${esc(c.title)}" ${managed||selected.has(c.key)?'checked':''} ${managed?'disabled title="由 M 平台管理"':''}><span class="ba-tree-title">${esc(c.title)}</span><span class="ba-tree-type">${type}</span>${query&&pathOf(c)?`<span class="ba-tree-path">${esc(pathOf(c))}</span>`:''}</div>`;const grant=`<div class="ba-tree-grant">${options.roles&&c.kind==='setting'&&selected.has(c.key)?`<select data-edit="${esc(c.key)}" aria-label="${esc(c.title)}编辑权限"><option value="read" ${grants?.[c.key]!=='edit'?'selected':''}>仅查看</option><option value="edit" ${grants?.[c.key]==='edit'?'selected':''}>可编辑</option></select>`:''}${status}${state==='部分开通'?'<span class="ba-tree-partial">部分开通</span>':''}</div>`;return {name,grant};};
    const row=(c:MenuChoice)=>{const {name,grant}=rowContent(c);return `<tr data-menu-row="${esc(c.key)}"><td>${name}</td><td>${grant}</td></tr>`;};
    const editableTree=()=>{
      if(!rows.length)return `<p class="ba-empty">${reviewAll||selectedOnly?'暂无已选菜单':'没有匹配菜单'}</p>`;
      const rowKeys=new Set(rows.map(choice=>choice.key));
      const branches=new Map<string|undefined,MenuChoice[]>();
      for(const choice of rows){
        let parent=choice.parent;
        while(parent&&!rowKeys.has(parent))parent=byKey.get(parent)?.parent;
        const branch=branches.get(parent)??[];
        branch.push(choice);
        branches.set(parent,branch);
      }
      const renderBranch=(parent?:string):string=>{
        const branch=branches.get(parent);
        return branch?`<ul>${branch.map(choice=>{const {name,grant}=rowContent(choice);return `<li data-menu-row="${esc(choice.key)}"><div class="ba-edit-tree-row">${name}${grant}</div>${renderBranch(choice.key)}</li>`;}).join('')}</ul>`:'';
      };
      return `<div class="ba-edit-tree">${renderBranch()}</div>`;
    };
    const treeActions=simpleControls?'':button('展开全部','expand-all')+button('收起全部','collapse-all')+(!reviewAll&&!query?button('全选当前分类','select-module')+button('清空当前分类','clear-module'):'');
    const selectionActions=`<div class="ba-actions ba-menu-selection-actions">
      <label class="ba-tree-select-all"><input type="checkbox" data-only-selected ${selectedOnly?'checked':''}>仅查看已选</label>
      <button type="button" class="ba-btn" data-create-select-all ${available.length?'':'disabled'}>${available.length&&available.every(c=>selected.has(c.key))?'取消全选':'全选菜单'}</button>
    </div>`;
    const createToolbar=`<div class="ba-create-menu-toolbar">
      <div><h3 tabindex="-1">品牌菜单开通</h3><p class="ba-muted">可暂不选择，已选 <strong data-menu-count>${available.filter(c=>c.isPage===true&&selected.has(c.key)).length}</strong> 个页面</p></div>
      ${selectionActions}
    </div><div class="ba-create-menu-search">${storeSearchIcon}<input data-menu-search aria-label="搜索菜单" placeholder="搜索菜单名称" value="${esc(query)}"></div>`;
    host.innerHTML=`${createPicker?createToolbar:`<div class="ba-toolbar ba-menu-picker-toolbar"><input data-menu-search aria-label="搜索菜单" placeholder="搜索菜单名称或路由" value="${esc(query)}"><span class="ba-tag" data-menu-count>已选 ${options.brandId?'':`${roots.filter(c=>selected.has(c.key)||descendants(c.key).some(x=>selected.has(x.key))).length} 个分类 · `}<strong>${available.filter(c=>c.isPage===true&&selected.has(c.key)).length}</strong> 个页面</span>${simpleControls?selectionActions:`<label class="ba-tree-select-all"><input type="checkbox" data-menu-select-all aria-label="全选全部菜单">全选全部菜单</label>${options.brandId?`<label class="ba-tree-select-all"><input type="checkbox" data-only-selected ${selectedOnly?'checked':''}>仅看已选</label>`:`<button type="button" class="ba-btn" data-only-selected aria-pressed="${selectedOnly}">${selectedOnly?'✓ ':''}仅看已选</button>`}<button type="button" class="ba-btn" data-menu-review aria-pressed="${reviewAll}">${reviewAll?'返回配置':'查看已选'}</button>`}</div>`}<div class="ba-menu ba-tree-picker${treePicker?' ba-brand-edit-picker':''}"><nav aria-label="菜单分类">${visibleRoots.map(r=>`<div class="ba-tree-class"><input type="checkbox" data-key="${esc(r.key)}" aria-label="开通整个分类${esc(r.title)}" ${selected.has(r.key)?'checked':''}><button type="button" class="${active===r.key&&!reviewAll?'active':''}" data-module="${esc(r.key)}"><span>${esc(r.title)}</span><span class="ba-tree-nav-count">${pageCount(r.key)}</span></button></div>`).join('')}</nav><div class="ba-tree-pane"><header class="ba-tree-heading"><strong>${reviewAll?'已选菜单核对':query?'搜索结果':esc(byKey.get(active)?.title??'菜单选择')}</strong> ${treeActions?`<div class="ba-actions">${treeActions}</div>`:''}</header><div class="ba-menu-list">${treePicker?editableTree():`<table class="ba-tree-table"><thead><tr><th scope="col">菜单名称</th><th scope="col">${options.roles?'权限':'状态'}</th></tr></thead><tbody>${rows.map(row).join('')||`<tr><td colspan="2" class="ba-empty">${reviewAll||selectedOnly?'暂无已选菜单':'没有匹配菜单'}</td></tr>`}</tbody></table>`}</div></div></div>`;

    if(createPicker){
      host.querySelector('nav')!.scrollTop=categoryScroll;
      host.querySelector('.ba-menu-list')!.scrollTop=treeScroll;
    }
    host.querySelectorAll<HTMLButtonElement>('[data-ba=expand-all],[data-ba=collapse-all]').forEach(button=>{button.disabled=filtered;button.title=filtered?'筛选结果自动显示完整路径':'';});
    host.querySelector('[data-only-selected]')?.addEventListener('click',()=>{selectedOnly=!selectedOnly;render();host.querySelector<HTMLElement>('[data-only-selected]')?.focus({preventScroll:true});});
    host.querySelector('[data-menu-review]')?.addEventListener('click',()=>{reviewAll=!reviewAll;render();});
    host.querySelector('[data-ba=expand-all]')?.addEventListener('click',()=>{for(const c of available.filter(c=>rootOf(c)===active))collapsed.delete(c.key);render();});
    host.querySelector('[data-ba=collapse-all]')?.addEventListener('click',()=>{for(const c of available.filter(c=>rootOf(c)===active&&c.level>1&&descendants(c.key).length))collapsed.add(c.key);render();});
    host.querySelectorAll<HTMLButtonElement>('[data-menu-toggle]').forEach(button=>button.onclick=()=>{const key=button.dataset.menuToggle!,scroll=host.querySelector('.ba-menu-list')!.scrollTop;collapsed.has(key)?collapsed.delete(key):collapsed.add(key);render();host.querySelector('.ba-menu-list')!.scrollTop=scroll;host.querySelectorAll<HTMLButtonElement>('[data-menu-toggle]').forEach(next=>{if(next.dataset.menuToggle===key)next.focus({preventScroll:true});});});
    const search=host.querySelector<HTMLInputElement>('[data-menu-search]')!;
    search.oninput=()=>{const pos=search.selectionStart;query=search.value;render();const next=host.querySelector<HTMLInputElement>('[data-menu-search]')!;next.focus();next.setSelectionRange(pos,pos);};
    host.querySelectorAll<HTMLButtonElement>('[data-module]').forEach(b=>b.onclick=()=>{active=b.dataset.module!;reviewAll=false;render();});
    const toggle=(key:string,on:boolean)=>{
      for(const c of [byKey.get(key)!,...descendants(key)]){if(!c||platformOpen.has(c.key))continue;if(on){selected.add(c.key);if(grants)grants[c.key]=grants[c.key]??'read';}else{selected.delete(c.key);if(grants)grants[c.key]='hidden';}}
      if(on){let p=byKey.get(key)?.parent;while(p){selected.add(p);if(grants)grants[p]='read';p=byKey.get(p)?.parent;}}
      else{let p=byKey.get(key)?.parent;while(p){if(!descendants(p).some(c=>selected.has(c.key))){selected.delete(p);if(grants)grants[p]='hidden';}p=byKey.get(p)?.parent;}}
    };
    const all=host.querySelector<HTMLInputElement>('[data-menu-select-all]');if(all){all.checked=available.length>0&&available.every(c=>selected.has(c.key));all.indeterminate=available.some(c=>selected.has(c.key))&&!all.checked;all.disabled=!available.length;all.onchange=()=>{roots.forEach(root=>toggle(root.key,all.checked));render();host.dispatchEvent(new Event('change',{bubbles:true}));};}
    host.querySelector('[data-create-select-all]')?.addEventListener('click',()=>{
      const select=!available.every(choice=>selected.has(choice.key));
      roots.forEach(root=>toggle(root.key,select));
      render();
      host.querySelector<HTMLButtonElement>('[data-create-select-all]')?.focus({preventScroll:true});
      host.dispatchEvent(new Event('change',{bubbles:true}));
    });
    host.querySelectorAll<HTMLInputElement>('[data-key]').forEach(c=>{c.onchange=()=>{toggle(c.dataset.key!,c.checked);render();host.dispatchEvent(new Event('change',{bubbles:true}));};const children=descendants(c.dataset.key!);c.indeterminate=children.some(x=>selected.has(x.key))&&!children.every(x=>selected.has(x.key));});
    bindPaidMenuStatusHelp(host);
    host.querySelectorAll<HTMLSelectElement>('[data-edit]').forEach(el=>el.onchange=()=>{if(grants)grants[el.dataset.edit!]=el.value as Access;});
    host.querySelector('[data-ba=select-module]')?.addEventListener('click',()=>{toggle(active,true);render();host.dispatchEvent(new Event('change',{bubbles:true}));});
    host.querySelector('[data-ba=clear-module]')?.addEventListener('click',()=>{toggle(active,false);render();host.dispatchEvent(new Event('change',{bubbles:true}));});
  };render();
  if(!options.roles&&options.templates!==false){const apply=(keys:string[])=>{selected.clear();keys.forEach(k=>selected.add(k));render();};if(options.scene)bindFlatBusinessPresets(host,choices,()=>[...selected],apply,options.scene,options.allowed);else bindBusinessTemplateToolbar(host,choices,()=>[...selected],apply,options.allowed);}
  return()=>[...new Set([...initial.filter(key=>platformOpen.has(key)), ...[...selected].filter(key=>!platformOpen.has(key))])];
}

function brandMenuSelectionSummary(keys:string[],choices:MenuChoice[]):string {
  const selected=new Set(keys),all=new Map(choices.map(c=>[c.key,c]));
  const included=new Set(keys);
  for(const key of keys){let parent=all.get(key)?.parent;const seen=new Set<string>();while(parent&&!seen.has(parent)){seen.add(parent);included.add(parent);parent=all.get(parent)?.parent;}}
  const visible=compactBrandMenuRows(choices).filter(c=>included.has(c.key)),visibleKeys=new Set(visible.map(c=>c.key));
  const children=new Map<string,MenuChoice[]>();
  for(const c of visible){let parent=c.parent;const seen=new Set<string>();while(parent&&!visibleKeys.has(parent)&&!seen.has(parent)){seen.add(parent);parent=all.get(parent)?.parent;}const list=children.get(parent??'')??[];list.push(c);children.set(parent??'',list);}
  const render=(c:MenuChoice):string=>{const nested=children.get(c.key)??[],type=c.level===1?'目录':c.isPage?'页面':c.kind==='setting'?'设置项':'分组';const title=`<span>${esc(c.title)}</span><small>${type}${!selected.has(c.key)?' · 路径':''}</small>`;return nested.length?`<li><details open data-review-menu-key="${esc(c.key)}"><summary>${title}</summary><ul>${nested.map(render).join('')}</ul></details></li>`:`<li class="ba-review-tree-leaf" data-review-menu-key="${esc(c.key)}">${title}</li>`;};
  return `<section class="ba-selection-summary"><h3>已选菜单</h3>${visible.length?`<ul class="ba-review-tree" aria-label="已选菜单结构">${(children.get('')??[]).map(render).join('')}</ul>`:'<p class="ba-muted">未选择功能菜单</p>'}</section>`;
}

function openStoreEffectiveMenus(id:string,storeId:string,source:Source):void {
  authorizeBrandManagement(id,source);
  const store=getMerchantStores(id).find(s=>s.storeId===storeId);if(!store)throw Error('门店不属于当前品牌。');
  const cap=getStoreCapability(storeId),choices=brandMenuChoices(getMerchantCapability(id)?.productLineIds),keys=new Set(cap?.enabledKeys??[]);
  const d=document.createElement('dialog');d.className='ba ba-modal ba-store-effective';d.setAttribute('aria-label','门店生效菜单');
  d.innerHTML=`<div class="ba-dialog-inner"><header class="ba-dialog-header"><h2>门店生效菜单</h2><button type="button" class="ba-btn" data-effective-close aria-label="关闭生效菜单">×</button></header><section class="ba-dialog-body"><h3>${esc(store.name)}</h3><p class="ba-muted">${esc(store.storeId)} · ${cap?.menuMode==='inherit'?'继承品牌菜单':cap?'独立配置':'未配置菜单'}</p><p class="ba-muted">当前已保存配置 · ${choices.filter(c=>c.isPage&&keys.has(c.key)).length} 个页面</p><div data-effective-tree></div></section><footer class="ba-footer"><button type="button" class="ba-btn" data-effective-close>关闭</button></footer></div>`;
  d.querySelectorAll('[data-effective-close]').forEach(b=>b.addEventListener('click',()=>d.close()));d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);bindOpenedBrandMenuTree(d.querySelector<HTMLElement>('[data-effective-tree]')!,choices,keys,{emptyText:'该门店当前没有生效菜单。'});d.showModal();
}

export function openBrandStoreMenuEditor(id:string,storeIds:string[],source:Source,onSaved:()=>void):void {
  authorizeBrandManagement(id,source);
  const cap=getMerchantCapability(id),version=brandConfigurationVersion(id),stores=getMerchantStores(id).filter(s=>storeIds.includes(s.storeId));
  if(!cap||!stores.length)return;
  const choices=brandMenuChoices(cap.productLineIds),inherited=brandStorePerspectiveCeiling(cap),ceiling=new Set([...brandRawMenuKeys(id)].filter(k=>inherited.has(k)));
  const initial=stores.length===1?(getStoreCapability(stores[0].storeId)?.enabledKeys??[]).filter(k=>ceiling.has(k)):[];
  const defaultMode=stores.length===1?(getStoreCapability(stores[0].storeId)?.menuMode==='inherit'?'inherit':'replace'):'add';
  let read=()=>initial,preview:HTMLDialogElement|null=null;
  const d=dialog(stores.length===1?`配置菜单`:`批量配置 ${stores.length} 家门店`,'',`<ul class="brand-menu-store-cards" aria-label="已选门店">${stores.map(store=>`<li>
    <div class="brand-store-identity">${storeListIcon}<div><strong>${esc(store.name)}</strong><small>${esc(store.storeId)}</small></div></div>
    <dl><dt>地址</dt><dd>${esc(store.address?.trim()||'—')}</dd><dt>邮编</dt><dd>${esc(store.postalCode?.trim()||'—')}</dd></dl>
  </li>`).join('')}</ul><label class="ba-field">菜单配置方式<select name="mode"><option value="inherit" ${defaultMode==='inherit'?'selected':''}>继承品牌菜单</option><option value="replace" ${defaultMode==='replace'?'selected':''}>独立配置${stores.length>1?'：替换所选门店菜单':''}</option>${stores.length>1?'<option value="add" selected>独立配置：增量开通</option>':''}</select></label><p class="ba-muted" style="margin:12px 0" data-inherit-note>仅继承品牌已开通且门店视角可见的菜单，品牌菜单增减自动同步。切换为独立配置后按本店设置生效。</p><div data-inherit-preview></div><div data-menu-picker></div>`,(form)=>{
    if(preview?.open)return;
    if(brandConfigurationVersion(id)!==version)throw Error('品牌或门店配置已更新，请保留选择，刷新后重新编辑。');
    const mode=new FormData(form).get('mode') as 'inherit'|'add'|'replace',selected=mode==='inherit'?[]:[...read()];
    const plans=stores.map(store=>{const before=getStoreCapability(store.storeId)?.enabledKeys??[],after=mode==='inherit'?[...inherited]:updateMenuKeys(before,selected,mode,ceiling);return{store,before,after,added:after.filter(k=>!before.includes(k)),removed:before.filter(k=>!after.includes(k))};});
    const current=document.createElement('dialog');preview=current;current.className='ba ba-modal ba-store-menu-preview';current.setAttribute('aria-label','门店菜单配置预览');
    current.innerHTML=`<div class="ba-dialog-inner"><header class="ba-dialog-header"><h2>门店菜单配置预览</h2><button type="button" class="ba-btn" data-store-preview-close aria-label="关闭预览">×</button></header><section class="ba-dialog-body"><div class="ba-section-title"><strong>${mode==='inherit'?'继承品牌菜单':mode==='add'?'独立配置 · 增量开通':'独立配置 · 替换菜单'}</strong><span class="ba-muted">${stores.length} 家门店</span></div>${stores.length>1?`<details data-preview-stores><summary>查看涉及门店（${stores.length} 家）</summary><ul>${stores.map(store=>`<li>${esc(store.name)} · ${esc(store.storeId)}<br>${brandStoreLocation(store)}</li>`).join('')}</ul></details><p class="ba-muted" data-preview-common></p><div class="page-store-filter-toolbar" data-preview-store-field hidden>${renderPageStoreFilter(stores.map(store=>`<option value="${esc(store.storeId)}">${esc(store.name)} · ${esc(store.storeId)}</option>`).join(''),{label:"预览门店",attributes:"data-preview-store"})}</div>`:`<p class="ba-muted">${esc(stores[0].name)} · ${esc(stores[0].storeId)}<br>${brandStoreLocation(stores[0])}</p>`}<div class="ba-preview-metrics" data-preview-metrics></div><div class="ba-actions ba-preview-filters" aria-label="预览菜单范围"><button type="button" class="ba-btn" data-preview-filter="added">本次新增</button><button type="button" class="ba-btn" data-preview-filter="removed">本次关闭</button></div><div data-store-preview-tree></div><p class="ba-error" data-store-preview-error hidden role="alert"></p></section><footer class="ba-footer"><span class="ba-muted">${mode==='inherit'?'保存后随品牌菜单自动同步':'保存后按门店独立配置生效'}</span><div class="ba-actions"><button type="button" class="ba-btn" data-store-preview-close>返回修改</button><button type="button" class="ba-btn ba-primary" data-store-preview-save>确认保存</button></div></footer></div>`;
    let activeStore=stores[0].storeId,filter:'added'|'removed'='added',saving=false;
    const sameKeys=(field:'added'|'removed')=>{const first=new Set(plans[0][field]);return plans.every(plan=>plan[field].length===first.size&&plan[field].every(key=>first.has(key)));};
    const renderTree=()=>{
      const field=filter,common=sameKeys(field),storeField=current.querySelector<HTMLElement>('[data-preview-store-field]'),note=current.querySelector<HTMLElement>('[data-preview-common]');
      if(storeField)storeField.hidden=common;
      if(note)note.textContent=common?`本页菜单适用于全部 ${stores.length} 家门店`:'各门店菜单存在差异，请按门店查看';
      const plan=plans.find(p=>p.store.storeId===activeStore)!;
      const count=(field:'added'|'removed')=>!common||sameKeys(field)?String(plan[field].length):'各店不同';
      current.querySelector('[data-preview-metrics]')!.innerHTML=`<span>新增 <strong>${count('added')}</strong>${count('added')==='各店不同'?'':' 项'}</span><span>关闭 <strong>${count('removed')}</strong>${count('removed')==='各店不同'?'':' 项'}</span>`;
      current.querySelectorAll<HTMLButtonElement>('[data-preview-filter]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.previewFilter===filter)));
      const keys=filter==='added'?plan.added:plan.removed;
      bindOpenedBrandMenuTree(current.querySelector<HTMLElement>('[data-store-preview-tree]')!,choices,new Set(keys),{emptyText:filter==='added'?'本次没有新增菜单。':'本次没有关闭菜单。'});
    };
    current.querySelector<HTMLSelectElement>('[data-preview-store]')?.addEventListener('change',event=>{activeStore=(event.target as HTMLSelectElement).value;renderTree();});
    current.querySelectorAll<HTMLButtonElement>('[data-preview-filter]').forEach(button=>button.onclick=()=>{filter=button.dataset.previewFilter as typeof filter;renderTree();});
    current.querySelectorAll('[data-store-preview-close]').forEach(button=>button.addEventListener('click',()=>current.close()));
    current.addEventListener('close',()=>{current.remove();if(preview===current)preview=null;if(d.isConnected)d.querySelector<HTMLButtonElement>('[type=submit]')?.focus();},{once:true});
    current.querySelector<HTMLButtonElement>('[data-store-preview-save]')!.onclick=()=>{
      if(saving||!current.open)return;const error=current.querySelector<HTMLElement>('[data-store-preview-error]')!,save=current.querySelector<HTMLButtonElement>('[data-store-preview-save]')!;error.hidden=true;
      try{saving=true;save.disabled=true;saveBrandStoreMenus(id,storeIds,selected,mode,version,authorizeBrandManagement(id,source),source==='merchant'?'品牌 Admin':'M 平台运营');current.close();d.close();d.remove();showAppToast('门店菜单已保存',{variant:'success'});onSaved();}
      catch(err){error.hidden=false;error.textContent=(err as Error).message;}finally{saving=false;save.disabled=false;}
    };
    document.body.append(current);current.showModal();
  },{action:'确定',topActions:true});
  d.classList.add('brand-menu-edit-modal');
  d.addEventListener('close',()=>{preview?.close();},{once:true});
  read=bindMenuPicker(d.querySelector('[data-menu-picker]')!,choices,initial,{allowed:ceiling,templates:false,simpleControls:true});
  bindOpenedBrandMenuTree(d.querySelector<HTMLElement>('[data-inherit-preview]')!,choices,inherited);
  const sync=()=>{const inherit=d.querySelector<HTMLSelectElement>('[name=mode]')!.value==='inherit';d.querySelector<HTMLElement>('[data-inherit-preview]')!.hidden=!inherit;d.querySelector<HTMLElement>('[data-menu-picker]')!.hidden=inherit;d.querySelector<HTMLElement>('[data-template-toolbar]')!.hidden=inherit;d.querySelector<HTMLElement>('[data-inherit-note]')!.hidden=!inherit;};
  d.querySelector('[name=mode]')!.addEventListener('change',sync);sync();
}

function openBrandMenus(id:string,onSaved:()=>void):void {
  const cap=getMerchantCapability(id)!;const version=brandConfigurationVersion(id),before=[...brandRawMenuKeys(id)];
  const choices=brandMenuChoices(cap.productLineIds);let read=()=>before,preview:HTMLDialogElement|null=null;
  const d=dialog('编辑品牌菜单','继承模式的门店自动同步；独立配置的门店按本店设置生效。','<div data-menu-picker></div>',()=>{
    if(preview?.open)return;
    if(brandConfigurationVersion(id)!==version)throw Error('品牌或门店配置已更新，请保留选择，刷新后重新编辑。');
    const next=[...read()],added=next.filter(k=>!before.includes(k)),removed=before.filter(k=>!next.includes(k));
    const impacted=getMerchantStores(id).filter(s=>(getStoreCapability(s.storeId)?.enabledKeys??[]).some(k=>removed.includes(k)));
    const current = document.createElement('dialog');
    preview = current;
    current.className = 'ba ba-modal brand-design-modal ba-brand-menu-preview';
    current.setAttribute('aria-label', '品牌菜单配置预览');
    const byKey = new Map(choices.map(choice => [choice.key, choice]));
    const menuName = (key: string) => {
      const names: string[] = [];
      const seen = new Set<string>();
      for (let choice = byKey.get(key); choice && !seen.has(choice.key); choice = choice.parent ? byKey.get(choice.parent) : undefined) {
        seen.add(choice.key);
        names.unshift(choice.title);
      }
      return names.join(' / ') || key;
    };
    const rows = [
      ...added.map(key => ({ key, before: '未开通', after: '已开通' })),
      ...removed.map(key => ({ key, before: '已开通', after: '未开通' })),
    ];
    const summary = [
      added.length ? `新增 ${added.length} 项` : '',
      removed.length ? `关闭 ${removed.length} 项` : '',
    ].filter(Boolean).join(' · ');
    current.innerHTML = `<div class="ba-dialog-inner">
      <header class="ba-dialog-header">
        <button type="button" class="ba-btn" data-close data-brand-preview-close aria-label="返回修改" autofocus>×</button>
        <div class="ba-brand-preview-heading">
          <h2>品牌菜单配置预览</h2>
          <p class="ba-muted">${esc(getMerchantById(id)?.name ?? id)} · 保存后，继承品牌菜单的门店将自动同步。</p>
        </div>
        <button type="button" class="ba-btn ba-primary" data-brand-preview-save>确认保存</button>
      </header>
      <section class="ba-dialog-body">
        <div class="brand-modal-card">
          ${rows.length ? `<h3>${summary}</h3>
            <div class="ba-brand-preview-table"><table>
              <thead><tr><th scope="col">变更菜单</th><th scope="col">修改前</th><th scope="col">修改后</th></tr></thead>
              <tbody>${rows.map(row => `<tr><td>${esc(menuName(row.key))}</td><td>${row.before}</td><td>${row.after}</td></tr>`).join('')}</tbody>
            </table></div>` : '<p class="ba-empty">本次未调整品牌菜单。</p>'}
          ${impacted.length ? `<details class="ba-brand-preview-impact"><summary>受关闭影响的门店（${impacted.length} 家）</summary>
            <ul>${impacted.map(store => `<li><strong>${esc(store.name)}</strong> · ${esc(store.storeId)}<br>${brandStoreLocation(store)}</li>`).join('')}</ul>
          </details>` : ''}
          <p class="ba-error" role="alert" data-brand-preview-error hidden></p>
        </div>
      </section>
    </div>`;
    let saving = false;
    current.querySelectorAll('[data-brand-preview-close]').forEach(b=>b.addEventListener('click',()=>current.close()));
    current.addEventListener('close',()=>{current.remove();if(preview===current)preview=null;if(d.isConnected)d.querySelector<HTMLButtonElement>('[type=submit]')?.focus();},{once:true});
    current.querySelector<HTMLButtonElement>('[data-brand-preview-save]')!.onclick=()=>{
      if(saving||!current.open)return;const save=current.querySelector<HTMLButtonElement>('[data-brand-preview-save]')!,error=current.querySelector<HTMLElement>('[data-brand-preview-error]')!;error.hidden=true;
      try{saving=true;save.disabled=true;saveExplicitBrandMenus(id,next,version,authorizeBrandManagement(id,'m-platform'),'M 平台运营');current.close();d.close();d.remove();showAppToast('品牌菜单已保存',{variant:'success'});onSaved();}
      catch(err){error.textContent=(err as Error).message;error.hidden=false;}finally{saving=false;save.disabled=false;}
    };
    document.body.append(current);current.showModal();
  },{action:'确定',topActions:true});
  d.classList.add('brand-menu-edit-modal');
  d.addEventListener('close',()=>preview?.close(),{once:true});read=bindMenuPicker(d.querySelector('[data-menu-picker]')!,choices,before,{brandId:id,templates:false});
}

function brandStoreLocation(store:{address?:string;postalCode?:string}|undefined):string {
  return `<small>地址 ${esc(store?.address?.trim()||'—')} · 邮编 ${esc(store?.postalCode?.trim()||'—')}</small>`;
}

function renderStoreIdentityAndStatus(store:Parameters<typeof getStoreOperatingStatus>[0],detail:boolean,merchantList=false):string {
  const operating=getStoreOperatingStatus(store);
  const statusLabel=detail&&operating.status==='open'?'营业中':detail&&operating.status==='terminated'?'关店':operating.label;
  const tone=operating.status==='open'?'success':operating.status==='closed'?'warning':operating.status==='terminated'?'danger':'neutral';
  return `
    <td><div class="brand-store-identity">${detail?storeListIcon:''}<div><strong>${esc(store.name)}</strong><small${merchantList?' data-mb-list-muted':''}>${esc(store.storeId)}</small>${detail&&store.servicePauseMarked?'<span class="brand-store-service-mark">服务已暂停</span>':''}</div></div></td>
    <td><span class="ba-tag ba-create-store-status" data-status="${esc(operating.status)}"${merchantList?` data-mb-list-status="${tone}"`:''} title="${esc(operating.label)}">${esc(statusLabel)}</span></td>
  `;
}

function renderStoreFields(store:Parameters<typeof getStoreOperatingStatus>[0],choices:MenuChoice[],detail:boolean,merchantList=false):string {
  const capability=getStoreCapability(store.storeId);
  const mode=capability?.menuMode;
  const menuKeys=new Set(capability?.enabledKeys);
  const configured=!!mode||menuKeys.size>0;
  const configuredCount=choices.filter(choice=>choice.isPage===true&&menuKeys.has(choice.key)).length;
  const menuLabel=configured?`${mode==='inherit'?'继承品牌 · ':mode==='independent'?'独立配置 · ':''}${configuredCount} 个页面`:'未开通';
  const updatedAt=capability?.updatedAt;
  const timestamp=updatedAt&&Number.isFinite(Date.parse(updatedAt))?(detail?storeConfigDate.format(new Date(updatedAt)):date(updatedAt)):'—';
  return `
    ${renderStoreIdentityAndStatus(store,detail,merchantList)}
    <td><span class="ba-tag ${detail?'brand-store-menu-label':menuKeys.size?'active':''}">${menuLabel}</span></td>
    <td class="brand-store-date">${esc(timestamp)}${!detail&&capability?.updatedBy?`<br><small>${esc(capability.updatedBy)}</small>`:''}</td>
  `;
}

function openAssociation(id:string,onSaved:()=>void,editingStoreIds?:string[]):void {
  const merchant=getMerchantById(id)!;
  const version=brandConfigurationVersion(id);
  const editIds = editingStoreIds ? new Set(editingStoreIds) : undefined;
  const candidates=editIds ? getMerchantStores(id).filter(store=>editIds.has(store.storeId))
    : listBrandAssociationCandidates(undefined,merchant.enterpriseId).filter(store=>store.merchantId!==id);
  const candidateById = new Map(candidates.map(store => [store.storeId, store]));
  const regions = regionTreeRows(getMerchantRegions(id)).map(row => row.region);
  const options = '<option value="">未分配区域</option>' + regions.map(region =>
    `<option value="${esc(region.regionId)}">${esc(regionPath(regions, region.regionId))}</option>`).join('');
  let step = editingStoreIds ? 2 : 1;
  const assignments: Record<string, string> = {};
  const bulkSelected = new Set<string>(editingStoreIds);
  if (editingStoreIds) candidates.forEach(store=>{assignments[store.storeId]=store.regionId;});
  const rows=candidates.map(store=>`<tr data-candidate="${esc(store.name+' '+store.storeId)}">
    <td><input type="checkbox" name="storeIds" value="${esc(store.storeId)}" aria-label="选择${esc(store.name)}" ${editingStoreIds ? 'checked' : ''}></td>
    ${renderStoreIdentityAndStatus(store,true)}
    <td class="brand-store-address">${esc(store.address?.trim()||'—')}</td>
    <td>${esc(store.postalCode?.trim()||'—')}</td>

  </tr>`).join('');
  const d=dialog('添加新门店','',`

    <section data-association-pick>
    <div class="ba-toolbar"><div class="brand-store-search">${storeSearchIcon}<input type="search" data-store-search placeholder="搜索门店名称 / MID" aria-label="搜索门店"></div>${storeBusinessStatusFilter('',true)}</div>
    <div class="ba-table-wrap brand-store-table"><table><thead><tr>
      <th scope="col"><input type="checkbox" data-select-candidates aria-label="选择全部可见门店"></th>
      <th scope="col">门店名称 / MID</th><th scope="col">营业状态</th><th scope="col">地址</th><th scope="col">邮编</th>
    </tr></thead><tbody>${rows}<tr data-candidate-empty ${rows?'hidden':''}><td colspan="5" class="ba-empty">${rows?'没有符合条件的门店':'暂无可添加的门店'}</td></tr></tbody></table></div></section>
    <section data-association-assign hidden>
      <button type="button" class="ba-btn" data-association-back>上一步</button>
    <div class="ba-toolbar brand-association-bulk-bar"><div class="brand-association-search-bar"><div class="brand-store-search">${storeSearchIcon}<input type="search" data-assignment-search placeholder="搜索门店名称 / MID / 地址" aria-label="搜索待设置区域的门店"></div><span class="ba-muted" data-association-count>已选 0 家门店</span></div>
      <div class="brand-association-bulk">
        <button type="button" class="ba-btn" data-association-bulk-trigger aria-expanded="false">统一设置区域 ▾</button>
        <div class="brand-association-bulk-panel" data-association-bulk-panel popover="manual">
          <div data-bulk-region-columns></div>
          <fieldset class="brand-association-region-options" hidden style="display:none"><legend>统一设置区域</legend>
            ${[['', '未分配区域'], ...regions.map(region => [region.regionId, regionPath(regions, region.regionId)])].map(([value, name]) =>
              `<label><input type="radio" name="bulkRegion" value="${esc(value!)}"><span>${esc(name!)}</span></label>`).join('')}
          </fieldset>
          <div class="brand-association-bulk-actions"><button type="button" class="ba-btn" data-association-cancel>取消</button>
            <button type="button" class="ba-btn ba-primary" data-association-apply disabled>应用</button></div>
        </div>
      </div></div>
      <div class="ba-table-wrap"><table><thead><tr><th><input type="checkbox" data-association-select-all aria-label="选择全部待设区门店"></th><th>门店名称 / MID</th><th>地址</th><th>所属区域</th><th>操作</th></tr></thead>
      <tbody data-association-selected></tbody><tbody data-assignment-empty hidden><tr><td colspan="5" class="ba-empty">没有符合条件的门店</td></tr></tbody></table></div>
    </section>
  `,form=>{
    if (step === 1) {
      step = 2;
      renderAssignments();
      return false;
    }
  const ids=new FormData(form).getAll('storeIds').map(String);
    if(!ids.length)throw Error('请至少选择一家门店。');
    if(editingStoreIds) {
      const changes=candidates.filter(store=>ids.includes(store.storeId)&&store.regionId!==assignments[store.storeId])
        .map(store=>({storeId:store.storeId,before:store.regionId,after:assignments[store.storeId]??''}));
      if(!changes.length)return false;
      setBrandStoreRegions(id,changes);
    } else associateBrandStores(id,ids,version,authorizeBrandManagement(id,'m-platform'),assignments);
    onSaved();
    return true;
  }, {action:'确认保存',topActions:true});
  d.classList.add('brand-associate-modal', 'brand-add-stores-modal');
  d.querySelector('form')!.setAttribute('data-association-wizard','');
  const search=d.querySelector<HTMLInputElement>('[data-store-search]')!;
  const submit=d.querySelector<HTMLButtonElement>('button[type=submit]')!;
  const selectAll=d.querySelector<HTMLInputElement>('[data-select-candidates]')!;
  const empty=d.querySelector<HTMLTableRowElement>('[data-candidate-empty]')!;
  const checks=Array.from(d.querySelectorAll<HTMLInputElement>('[name=storeIds]'));
  let batchValue: string | undefined;
  const radios=[...d.querySelectorAll<HTMLInputElement>('[name=bulkRegion]')];
  const apply=d.querySelector<HTMLButtonElement>('[data-association-apply]')!;
  const bulkTrigger=d.querySelector<HTMLButtonElement>('[data-association-bulk-trigger]')!;
  if(editingStoreIds) {
    bulkTrigger.textContent='统一调整门店区域 ▾';
    d.querySelector('.brand-association-region-options legend')!.textContent='统一调整门店区域';
  }
  const bulkPanel=d.querySelector<HTMLElement>('[data-association-bulk-panel]')!;
  const closeBulk=()=>{
    if(bulkPanel.matches(':popover-open'))bulkPanel.hidePopover();
    bulkTrigger.setAttribute('aria-expanded','false');
  };
  bulkTrigger.onclick=()=>{
    if(bulkPanel.matches(':popover-open')){closeBulk();return;}
    mountRegionColumns(bulkPanel.querySelector<HTMLElement>('[data-bulk-region-columns]')!, regions, batchValue ?? '', (value) => {
      batchValue=value;radios.forEach(radio=>radio.checked=radio.value===value);updateSelectAll();
      if(bulkPanel.matches(':popover-open'))positionRegionPanel(bulkPanel,bulkTrigger);
    });
    bulkPanel.showPopover();
    const anchor=bulkTrigger.getBoundingClientRect();
    const panel=bulkPanel.getBoundingClientRect();
    bulkPanel.style.left=Math.max(8,Math.min(anchor.right-panel.width,innerWidth-panel.width-8))+'px';
    bulkPanel.style.top=Math.max(8,Math.min(anchor.bottom+8,innerHeight-panel.height-8))+'px';
    bulkTrigger.setAttribute('aria-expanded','true');
    bulkPanel.querySelector<HTMLButtonElement>('.brand-region-option.is-current, .brand-region-option')?.focus();
  };
  d.addEventListener('click',event=>{if(!event.composedPath().includes(bulkPanel)&&!(event.target as Element).closest('.brand-association-bulk'))closeBulk();});
  bulkPanel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeBulk();bulkTrigger.focus();}});

  d.addEventListener('close',closeBulk);
  d.addEventListener('scroll',event=>{if(!bulkPanel.contains(event.target as Node))closeBulk();},true);
  const back=d.querySelector<HTMLButtonElement>('[data-association-back]')!;
  submit.before(back);
  back.hidden=true;
  const renderAssignments=()=>{
    const heading=step===1?'添加新门店':editingStoreIds?'调整门店区域':'设置门店区域';
    d.querySelector('.ba-dialog-header h2')!.textContent=heading;
    d.setAttribute('aria-label',heading);
    d.querySelector<HTMLElement>('[data-association-pick]')!.hidden=step!==1;
    d.querySelector<HTMLElement>('[data-association-assign]')!.hidden=step!==2;
    closeBulk();
    back.hidden=step===1||!!editingStoreIds;
    const body=d.querySelector<HTMLElement>('[data-association-selected]')!;
    body.innerHTML=checks.filter(input=>input.checked).map(input=>{
      const store=candidateById.get(input.value)!;
      return `<tr data-assignment-row="${esc(store.name+' '+store.storeId+' '+(store.address??''))}"><td><input type="checkbox" data-association-bulk-store="${esc(store.storeId)}" aria-label="为${esc(store.name)}统一设置区域" ${bulkSelected.has(store.storeId) ? 'checked' : ''}></td><td>${esc(store.name)}<br><small class="ba-muted">${esc(store.storeId)}</small></td>
        <td class="brand-store-address">${esc(store.address?.trim() || '—')}</td>
        <td><select data-association-region="${esc(store.storeId)}" aria-label="${esc(store.name)}所属区域">${options}</select></td>
        <td><button type="button" class="ba-btn" data-association-remove="${esc(store.storeId)}">移除</button></td></tr>`;
    }).join('');
    body.querySelectorAll<HTMLInputElement>('[data-association-bulk-store]').forEach(input=>{
      input.onchange=()=>{
        if(input.checked)bulkSelected.add(input.dataset.associationBulkStore!);
        else bulkSelected.delete(input.dataset.associationBulkStore!);
        updateSelectAll();
      };
    });
    const bulkAll=d.querySelector<HTMLInputElement>('[data-association-select-all]')!;
    bulkAll.onchange=()=>{
      [...body.querySelectorAll<HTMLInputElement>('[data-association-bulk-store]')].filter(input=>!input.closest('tr')!.hidden).forEach(input=>{
        input.value=input.dataset.associationBulkStore!;
        if(bulkAll.checked)bulkSelected.add(input.value);else bulkSelected.delete(input.value);
      });
      body.querySelectorAll<HTMLInputElement>('[data-association-bulk-store]').forEach(input=>{
        input.checked=bulkSelected.has(input.dataset.associationBulkStore!);
      });
      updateSelectAll();
    };
    body.querySelectorAll<HTMLSelectElement>('[data-association-region]').forEach(select=>{
      select.value=assignments[select.dataset.associationRegion!]??'';
      select.onchange=()=>{assignments[select.dataset.associationRegion!]=select.value;updateSelectAll();};
      enhanceRegionSelect(select,regions);
    });
    body.querySelectorAll<HTMLButtonElement>('[data-association-remove]').forEach(button=>{
      button.onclick=()=>{
        checks.find(input=>input.value===button.dataset.associationRemove)!.checked=false;
        if(!editingStoreIds&&!checks.some(input=>input.checked))step=1;
        renderAssignments();
      };
    });
    filterAssignments();
  };
  d.querySelector<HTMLButtonElement>('[data-association-back]')!.onclick=()=>{step=1;renderAssignments();};
  apply.onclick=()=>{
    if(batchValue===undefined)return;
    checks.filter(input=>input.checked&&bulkSelected.has(input.value)).forEach(input=>{
      assignments[input.value]=batchValue!;
    });
    d.querySelectorAll<HTMLSelectElement>('[data-association-region]').forEach(select=>{
      if(bulkSelected.has(select.dataset.associationRegion!)){select.value=assignments[select.dataset.associationRegion!]??'';select.dispatchEvent(new Event('change'));}
    });
    closeBulk();
    updateSelectAll();
  };
  radios.forEach(radio=>radio.onchange=()=>{batchValue=radio.value;updateSelectAll();});
  d.querySelector('[data-association-cancel]')!.addEventListener('click',()=>{closeBulk();bulkTrigger.focus();});
  const visible=()=>checks.filter(input=>!input.closest('tr')!.hidden);
  const updateSelectAll=()=>{
    const shown=visible();
    const count=shown.filter(input=>input.checked).length;
    const selected=checks.filter(input=>input.checked).length;
    submit.disabled=!selected||!!editingStoreIds&&!candidates.some(store=>checks.some(input=>input.checked&&input.value===store.storeId)&&store.regionId!==(assignments[store.storeId]??''));
    submit.textContent=editingStoreIds?'确认保存':step===1?`下一步（${selected}）`:`确认添加（${selected}）`;
    d.querySelector('[data-association-count]')!.textContent=`已选 ${selected} 家门店`;
    const bulkCount=checks.filter(input=>input.checked&&bulkSelected.has(input.value)).length;
    apply.disabled=!bulkCount||batchValue===undefined;
    bulkTrigger.disabled=!bulkCount;
    apply.textContent=`应用到 ${bulkCount} 家门店`;
    d.querySelector('[data-association-count]')!.textContent=editingStoreIds?`${selected} 家门店 · 已勾选 ${bulkCount} 家`:`待添加 ${selected} 家门店 · 已勾选 ${bulkCount} 家`;
    const bulkAll=d.querySelector<HTMLInputElement>('[data-association-select-all]')!;
    const assignmentVisible=[...d.querySelectorAll<HTMLInputElement>('[data-association-bulk-store]')].filter(input=>!input.closest('tr')!.hidden);
    const assignmentChecked=assignmentVisible.filter(input=>input.checked).length;
    bulkAll.checked=assignmentVisible.length>0&&assignmentChecked===assignmentVisible.length;
    bulkAll.indeterminate=assignmentChecked>0&&assignmentChecked<assignmentVisible.length;
    bulkAll.disabled=!assignmentVisible.length;
    selectAll.disabled=shown.length===0;
    selectAll.checked=count>0&&count===shown.length;
    selectAll.indeterminate=count>0&&count<shown.length;
  };
  const assignmentSearch=d.querySelector<HTMLInputElement>('[data-assignment-search]')!;
  const filterAssignments=()=>{
    const query=assignmentSearch.value.trim().toLowerCase();
    const rows=[...d.querySelectorAll<HTMLTableRowElement>('[data-assignment-row]')];
    rows.forEach(row=>row.hidden=!row.dataset.assignmentRow!.toLowerCase().includes(query));
    d.querySelector<HTMLElement>('[data-assignment-empty]')!.hidden=rows.some(row=>!row.hidden);
    updateSelectAll();
  };
  assignmentSearch.oninput=filterAssignments;
  const status=d.querySelector<HTMLSelectElement>('[data-store-status-filter]')!;
  const filterStores=()=>{
    const query=search.value.trim().toLowerCase();
    checks.forEach(input=>{
      const row=input.closest('tr')!;
      row.hidden=!row.dataset.candidate!.toLowerCase().includes(query)||!!status.value&&row.querySelector<HTMLElement>('[data-status]')?.dataset.status!==status.value;
    });
    empty.hidden=visible().length>0;
    updateSelectAll();
  };
  search.oninput=filterStores;
  status.onchange=filterStores;
  selectAll.onchange=()=>{
    visible().forEach(input=>{input.checked=selectAll.checked;});
    updateSelectAll();
  };
  checks.forEach(input=>{input.onchange=updateSelectAll;});
  if(editingStoreIds)renderAssignments();
  else updateSelectAll();
}

function openStoreRegionEditor(id: string, storeIds: string[], onSaved: () => void): void {
  openAssociation(id, onSaved, storeIds);
}

function openStoreServicePauseMark(merchantId: string, storeId: string, onSaved: () => void): void {
  const store = getMerchantStores(merchantId).find(item => item.storeId === storeId);
  if (!store) throw Error('该门店不在当前品牌的管理范围内。');
  const paused = !store.servicePauseMarked;
  const title = paused ? '暂停服务' : '取消暂停标记';
  dialog(title, '', `
    <div class="brand-modal-warning">${paused ? '确认后仅标记此门店为「服务已暂停」。门店营业、菜单配置及商家后台访问照常。'
      : '确认后将清除此门店的服务暂停标记。'}</div>
    <div class="brand-store-identity">${storeListIcon}<div><strong>${esc(store.name)}</strong><small>${esc(store.storeId)}</small></div></div>
  `, () => {
    setStoreServicePauseMark(merchantId, storeId, paused);
    onSaved();
    showAppToast(paused ? '已添加服务暂停标记' : '已取消服务暂停标记', { variant: 'success' });
    return true;
  }, { action: paused ? '确认标记' : '确认取消标记', topActions: true });
}

function openStoreRemoval(merchantId:string,storeId:string,onSaved:()=>void):void {
  const merchant=getMerchantById(merchantId);
  const store=getMerchantStores(merchantId).find(item=>item.storeId===storeId);
  if(!merchant||!store||!canRemoveBrandStore(merchant,store))throw Error('该门店无法恢复为独立门店。');
  const version=brandConfigurationVersion(merchantId);
  dialog('移除门店？','',`
    <div class="brand-modal-warning">门店将恢复为独立门店，保留原 MID，并按独立门店原归属生效菜单。</div>
    <div class="brand-store-identity">${storeListIcon}<div><strong>${esc(store.name)}</strong><small>${esc(store.storeId)}</small>${brandStoreLocation(store)}</div></div>
  `,()=>{
    removeBrandStore(merchantId,storeId,version,authorizeBrandManagement(merchantId,'m-platform'));
    onSaved();
    showAppToast('门店已移除',{variant:'success'});
    return true;
  },{action:'确认移除',destructive:true,topActions:true});
}

function resourceChoices(catalog:Catalog,ceiling:Set<string>):MenuChoice[]{
  return [...catalog.resources.values()].filter(r=>ceiling.has(r.key)&&!r.compatibilityOnly&&r.type!=='action').map(r=>({key:r.key,title:r.title,parent:r.parent,level:r.type==='module'?1:r.type==='page'||r.type==='navigation'?2:r.type==='setting'?4:3,path:r.path,kind:r.type==='setting'?'setting':'menu'}));
}

function openRole(id:string,roleId:string|undefined,source:Source,onSaved:()=>void):void {
  const state=readBrandAccess(id),draft=structuredClone(state),existing=draft.roles.find(r=>r.id===roleId);
  const role:Role=existing??{id:crypto.randomUUID(),name:'',description:'',system:false,grants:{}};
  const {catalog,ceiling}=brandCatalog(id);let read=()=>[] as string[];
  const actions=[...catalog.resources.values()].filter(r=>r.type==='action'&&ceiling.has(r.key));
  const d=dialog(existing?'编辑角色':'新建角色','角色在品牌内复用；为账号分配角色时，再选择各自生效的门店。',`<div class="ba-grid"><label class="ba-field">角色名称 *<input name="name" required maxlength="30" value="${esc(role.name)}"></label><label class="ba-field">描述<input name="description" maxlength="160" value="${esc(role.description)}"></label></div><br><div data-menu-picker></div><details class="ba-card" style="margin-top:16px"><summary>页面操作权限（${actions.length} 项）</summary><p class="ba-muted">仅在对应页面已授权且门店已开通时生效。</p><div class="ba-checks">${actions.map(a=>`<label><input type="checkbox" name="actions" value="${esc(a.key)}" ${role.grants[a.key]==='edit'?'checked':''}>${esc(catalog.resources.get(a.parent??'')?.title)} · ${esc(a.title)}</label>`).join('')}</div></details>`,(form,review)=>{
    const fd=new FormData(form);role.name=String(fd.get('name')??'').trim();role.description=String(fd.get('description')??'');
    const chosen=new Set(read());for(const c of resourceChoices(catalog,ceiling)){if(!chosen.has(c.key))role.grants[c.key]='hidden';else role.grants[c.key]=role.grants[c.key]==='edit'&&c.kind==='setting'?'edit':'read';}
    for(const a of actions)role.grants[a.key]=fd.getAll('actions').includes(a.key)?'edit':'hidden';
    if(review.hidden){review.textContent=`角色「${role.name}」：已选 ${chosen.size} 个菜单及内容项，允许 ${fd.getAll('actions').length} 项页面操作。角色变更对所有绑定账号生效。`;review.hidden=false;return;}
    if(!draft.roles.some(r=>r.id===role.id))draft.roles.push(role);saveBrandAccess(draft,state.version,authorizeBrandManagement(id,source),'保存角色');onSaved();return true;
  });read=bindMenuPicker(d.querySelector('[data-menu-picker]')!,resourceChoices(catalog,ceiling),Object.keys(role.grants).filter(k=>role.grants[k]!=='hidden'),{roles:true,grants:role.grants});
}

function newBrandAdminInvitation():NonNullable<BrandAccount['invitation']> {
  const now=Date.now();
  return {sentAt:new Date(now).toISOString(),expiresAt:new Date(now+72*60*60*1000).toISOString()};
}

function changeBrandAdminInvitation(id:string,accountId:string,operation:'resend'|'revoke',onSaved:()=>void):void {
  const actor=authorizeBrandManagement(id,'m-platform'),state=readBrandAccess(id),draft=structuredClone(state);
  const account=draft.accounts.find(entry=>entry.id===accountId);
  if(!account?.invitation)throw Error('邀请不存在或已接受。');
  const title=operation==='resend'?'重发演示邀请':'撤销邀请';
  dialog(title,'',`<p>${esc(account.name)} · ${esc(account.email)}</p>`,()=>{
    account.invitation=operation==='resend'?newBrandAdminInvitation():{...account.invitation!,revoked:true};
    saveBrandAccess(draft,state.version,actor,title,{source:'M 平台运营（演示）',accountId,operation});
    onSaved();return true;
  },{action:title,compact:true,topActions:true});
}

function openAdminInviteCorrection(state:BrandAccessState,account:BrandAccount,actor:string,onSaved:()=>void):void {
  const accountId=account.id;
  const title='更正并重发邀请';
  dialog('管理品牌 Admin','',`<div class="ba-grid">
    <label class="ba-field">姓名 *<input required name="name" maxlength="30" value="${esc(account.name)}"></label>
    <label class="ba-field">邀请邮箱 *<input required type="email" name="email" value="${esc(account.email)}"></label>
    <p class="ba-muted">保存后将向填写的邮箱重新发起演示邀请。</p>
  </div>`,form=>{
    const fields=new FormData(form),draft=structuredClone(state),next=draft.accounts.find(item=>item.id===accountId)!;
    next.name=String(fields.get('name')??'').trim();
    next.email=String(fields.get('email')??'').trim().toLowerCase();
    next.invitation=newBrandAdminInvitation();
    const employee=draft.employees.find(item=>item.id===accountId);
    if(employee)Object.assign(employee,{email:next.email,name:next.name});
    saveBrandAccess(draft,state.version,actor,title,{source:'M 平台运营（演示）',accountId,operation:'invite-correct'});
    showAppToast('已创建更正后的演示邀请',{variant:'success'});
    onSaved();
    return true;
  },{action:'更正并重发（演示）',compact:true,topActions:true});
}

function openBrandAdminEmailReset(id:string,accountId:string,onSaved:()=>void,complete=false):void {
  const actor=authorizeBrandManagement(id,'m-platform'),state=readBrandAccess(id);
  const account=state.accounts.find(item=>item.id===accountId);
  if(!account?.admin||account.invitation||!wasOpenedByEmail(state,account))throw Error('此账号不支持邮箱重置。');
  const title=complete?'演示完成密码重置':'邮箱重置密码';
  const target=`<div class="ba-admin-target"><strong>${esc(account.name)}</strong><span>${esc(account.email)}</span></div>`;
  const body=complete?`${target}<fieldset class="ba-grid">
    <label class="ba-field">新密码 *<input required type="password" name="password" minlength="6" autocomplete="new-password"></label>
    <label class="ba-field">确认密码 *<input required type="password" name="confirmPassword" minlength="6" autocomplete="new-password"></label>
  </fieldset>`:`${target}<p class="ba-admin-hint">在 Demo 中模拟向登录邮箱发送重置邮件。完成重置前，原密码仍可使用。</p>`;
  dialog(title,'',body,form=>{
    const draft=structuredClone(state),next=draft.accounts.find(item=>item.id===accountId)!;
    next.openedVia='email';
    if(complete){
      const fields=new FormData(form),password=String(fields.get('password')??'');
      if(password!==fields.get('confirmPassword'))throw Error('两次输入的登录密码不一致。');
      next.password=password;
      delete next.passwordReset;
    }else{
      const now=Date.now();
      next.passwordReset={requestedAt:new Date(now).toISOString(),expiresAt:new Date(now+60*60*1000).toISOString()};
    }
    saveBrandAccess(draft,state.version,actor,title,{source:'M 平台运营（演示）',accountId,operation:complete?'email-reset-complete':'email-reset-request'});
    showAppToast(complete?'密码已重置':'已创建演示重置请求',{variant:'success'});
    onSaved();
    return true;
  },{action:complete?'确认重置密码':'发送重置邮件（演示）',compact:true,topActions:true});
}

function openBrandAdmin(id:string,accountId:string|undefined,onSaved:()=>void,mode:'profile'|'password'|'status'|'accept'='profile'):void {
  const actor=authorizeBrandManagement(id,'m-platform'),state=readBrandAccess(id),existing=state.accounts.find(a=>a.id===accountId);
  if(accountId&&!existing?.admin)throw Error('只能管理品牌 Admin。');
  if(mode==='password'&&existing&&wasOpenedByEmail(state,existing)){openBrandAdminEmailReset(id,existing.id,onSaved);return;}
  const initialAccount:BrandAccount=existing??{id:crypto.randomUUID(),name:'',email:getMerchantById(id)?.primaryAdminEmail??'',password:'',enabled:true,admin:true,createdAt:new Date().toISOString()};
  const accepting=mode==='accept', creating=!existing;
  if(existing&&mode==='profile'){
    if(getMerchantById(id)?.status==='closed')throw Error('品牌已关闭，无法修改管理员资料。');
    if(canCorrectBrandAdminInvitation(existing)){openAdminInviteCorrection(state,existing,actor,onSaved);return;}
  }
  if(existing?.invitation&&!accepting&&mode!=='profile')throw Error('请先接受邮箱邀请。');
  if(accepting&&(!initialAccount.invitation||initialAccount.invitation.revoked||Date.parse(initialAccount.invitation.expiresAt)<=Date.now()))throw Error('邀请已失效，请重新邀请。');
  const nextEnabled=!initialAccount.enabled;
  const title=accepting?'演示接受邀请':mode==='password'?'重设管理员密码':mode==='status'?(initialAccount.enabled?'停用品牌 Admin':'启用品牌 Admin'):existing?'管理品牌 Admin':'开通品牌 Admin';
  const blocked=mode==='status'&&initialAccount.enabled&&!state.accounts.some(a=>a.id!==initialAccount.id&&a.admin&&a.enabled);
  const action=mode==='status'?(initialAccount.enabled?'确认停用':'确认启用'):mode==='password'?'确认重设密码':accepting?'设置密码并启用':existing?'保存修改':'创建邀请';
  const target=`<div class="ba-admin-target"><strong>${esc(initialAccount.name)}</strong><span>${esc(initialAccount.email)}</span></div>`;
  const hint=mode==='status'?(initialAccount.enabled?'停用后，该账号将无法登录商家后台，已有会话将不再获得品牌权限。账号资料保留，可重新启用。':'启用后，该账号可使用原登录账号和密码登录，恢复品牌 Admin 管理范围。'):mode==='password'?'重设后旧密码立即失效，请使用新密码登录。':'可修改管理员姓名，登录账号与管理员身份保持不变。';
  const passwordFields=`<fieldset class="ba-grid" data-brand-admin-passwords>
    <label class="ba-field">登录密码 *<input required type="password" name="password" minlength="6" autocomplete="new-password"></label>
    <label class="ba-field">确认密码 *<input required type="password" name="confirmPassword" minlength="6" autocomplete="new-password"></label>
  </fieldset>`;
  const methods=creating?`<fieldset class="brand-admin-method"><legend>开通方式</legend>
    <label><input type="radio" name="method" value="invite" checked>邮箱邀请</label>
    <label><input type="radio" name="method" value="password">设置密码</label>
  </fieldset>`:'';
  const body=mode==='status'?`${target}<p class="ba-admin-hint">${hint}</p>${blocked?'<p class="ba-admin-warning" role="status">请先开通另一名管理员后再停用。</p>':''}`
    :mode==='password'?`${target}<p class="ba-admin-hint">${hint}</p><label class="ba-field">新密码 *<input required type="password" name="password" minlength="6" autocomplete="new-password"></label>`
    :accepting?`${target}${passwordFields}`
    :`${methods}<div class="ba-grid"><label class="ba-field">姓名 *<input required name="name" maxlength="30" value="${esc(initialAccount.name)}" placeholder="请输入管理员姓名"></label>
      <label class="ba-field">登录邮箱${creating?' *':''}<input type="email" name="email" placeholder="name@menusifu.cn" value="${esc(initialAccount.email)}" ${creating?'required':'disabled'}></label>
      ${creating?passwordFields:''}
    </div>`;
  const modal=dialog(title,'',body,form=>{
    const draft=structuredClone(state);
    const account=structuredClone(initialAccount);
    const fd=new FormData(form), inviting=creating&&fd.get('method')==='invite';
    if((creating&&!inviting||accepting)&&fd.get('password')!==fd.get('confirmPassword'))throw Error('两次输入的登录密码不一致。');
    if(creating)account.openedVia=inviting?'email':'password';
    if(accepting){
      account.openedVia='email';
      if(Date.parse(account.invitation!.expiresAt)<=Date.now())throw Error('邀请已过期，请重新邀请。');
      delete account.invitation;
      account.enabled=true;
      account.password=String(fd.get('password')??'');
    }
    if(mode==='status')account.enabled=nextEnabled;
    else if(mode==='password')account.password=String(fd.get('password')??'');
    else if(!accepting){account.name=String(fd.get('name')??'').trim();if(!existing)account.email=String(fd.get('email')??'').trim().toLowerCase();if(!existing)account.password=String(fd.get('password')??'');}
    if(inviting){
      const merchant=getMerchantById(id);
      if(!merchant?.accountProvisioningRequired&&merchant?.primaryAdminEmail?.toLowerCase()===account.email)throw Error('该邮箱已有品牌管理员登录资格。');
      const pending=draft.accounts.find(entry=>entry.email.toLowerCase()===account.email&&entry.invitation);
      if(pending)throw Error('该邮箱已有邀请，请在管理员列表使用「重发演示邀请」。');
      account.enabled=false;
      account.invitation=newBrandAdminInvitation();
    }
    account.admin=true;
    if(mode==='status'&&!account.enabled&&!draft.accounts.some(a=>a.id!==account.id&&a.admin&&a.enabled))throw Error('请先开通另一名品牌 Admin，再停用最后一名管理员。');
    if(!account.name||!account.email.includes('@'))throw Error('请填写姓名与有效登录邮箱。');
    if(!account.invitation&&account.password.length<6)throw Error('账号密码至少 6 位。');
    const index=draft.accounts.findIndex(a=>a.id===account.id);
    if(index<0)draft.accounts.push(account);else draft.accounts[index]=account;
    if(!inviting){
      const employee=draft.employees.find(e=>e.id===account.id);
      if(employee)Object.assign(employee,{name:account.name,email:account.email,status:account.enabled?'enabled':'disabled'});
      else if(!account.invitation)draft.employees.push({id:account.id,name:account.name,email:account.email,status:account.enabled?'enabled':'disabled',bindings:[],overrides:{}});
    }
    saveBrandAccess(draft,state.version,actor,title,{source:'M 平台运营',accountId:account.id,operation:inviting?'invite':accepting?'accept':!existing?'create':mode==='password'?'password':mode==='status'?(nextEnabled?'enable':'disable'):'profile'});showAppToast(inviting?'已创建演示邀请':`${title}成功`,{variant:'success'});onSaved();return true;
  },{action,destructive:mode==='status'&&initialAccount.enabled,blocked,compact:true,topActions:mode==='profile'||accepting});
  if(creating){
    const passwordPanel=modal.querySelector<HTMLFieldSetElement>('[data-brand-admin-passwords]')!;
    const sync=()=>{
      const invite=modal.querySelector<HTMLInputElement>('[name=method]:checked')!.value==='invite';
      passwordPanel.disabled=invite;
      passwordPanel.hidden=invite;
      modal.querySelector<HTMLButtonElement>('[type=submit]')!.textContent=invite?'创建邀请':'开通账号';
    };
    modal.querySelector('form')!.addEventListener('change',sync);
    modal.querySelector('form')!.addEventListener('input',sync);
    sync();
  }
}

function openAccount(id:string,accountId:string|undefined,source:Source,onSaved:()=>void):void {
  const state=readBrandAccess(id),draft=structuredClone(state),existing=draft.accounts.find(a=>a.id===accountId),merchant=getMerchantById(id)!;
  const account:BrandAccount=existing??{id:crypto.randomUUID(),name:'',email:state.accounts.length?'':merchant.primaryAdminEmail??'',password:'',enabled:true,admin:!state.accounts.length};
  const bindings:Binding[]=structuredClone(draft.employees.find(e=>e.id===account.id)?.bindings??[]),stores=brandStores(id);
  const d=dialog(existing?'管理登录账号':'开通登录账号','品牌 Admin 管理全品牌；普通账号按每次角色分配的门店范围生效。',`<div class="ba-grid"><label class="ba-field">姓名 *<input required name="name" maxlength="30" value="${esc(account.name)}"></label><label class="ba-field">登录邮箱 *<input required type="email" name="email" value="${esc(account.email)}" placeholder="name@menusifu.cn" ${existing?'readonly':''}></label><label class="ba-field">${existing?'重设密码（留空不修改）':'登录密码 *'}<input type="password" name="password" minlength="6" autocomplete="new-password" ${existing?'':'required'}></label><label class="ba-field">账号身份<select name="admin"><option value="false" ${!account.admin?'selected':''}>普通账号</option><option value="true" ${account.admin?'selected':''}>品牌 Admin</option></select></label></div><p class="ba-muted" style="margin:12px 0">当前为本地演示登录，与项目现有登录方式一致。</p><label class="ba-actions"><input type="checkbox" name="enabled" ${account.enabled?'checked':''}>启用账号</label><section data-binding-panel style="margin-top:18px"><div class="ba-section-title"><h3>角色与生效门店</h3>${button('添加角色分配','add-binding')}</div><div data-bindings></div></section><p class="ba-note" data-admin-note>品牌 Admin 自动覆盖该品牌全部门店及后续新加入的门店；不影响具体门店的菜单开通状态。</p>`,(form,review)=>{
    const fd=new FormData(form);Object.assign(account,{name:String(fd.get('name')??'').trim(),email:String(fd.get('email')??'').trim().toLowerCase(),password:String(fd.get('password')??'')||account.password,enabled:fd.get('enabled')==='on',admin:fd.get('admin')==='true'});
    if(account.admin && !account.enabled && draft.accounts.filter(a=>a.admin&&a.enabled&&a.id!==account.id).length===0)throw Error('请先开通另一名品牌 Admin，再停用最后一名管理员。');
    if(!account.admin && bindings.length===0)throw Error('普通账号至少需要一次角色与门店分配。');
    if(review.hidden){review.textContent=`${account.name} · ${account.email} · ${account.admin?'品牌 Admin（全部品牌门店）':`${bindings.length} 次角色分配`} · ${account.enabled?'启用':'停用'}。`;review.hidden=false;return;}
    if(!draft.accounts.some(a=>a.id===account.id))draft.accounts.push(account);
    const employee={id:account.id,name:account.name,email:account.email,status:account.enabled?'enabled' as const:'disabled' as const,bindings:account.admin?[]:bindings,overrides:{}};
    draft.employees=draft.employees.filter(e=>e.id!==account.id);draft.employees.push(employee);
    saveBrandAccess(draft,state.version,authorizeBrandManagement(id,source),'保存账号及角色门店范围');onSaved();return true;
  });
  const form=d.querySelector('form')!;
  const storeProfiles=new Map(getMerchantStores(id).map(store=>[store.storeId,store]));
  const renderBindings=()=>{
    d.querySelector('[data-bindings]')!.innerHTML=bindings.map((b,i)=>`<div class="ba-binding"><div class="ba-actions"><label class="ba-field" style="flex:1">角色<select data-role="${i}"><option value="">请选择角色</option>${draft.roles.map(r=>`<option value="${esc(r.id)}" ${b.roleId===r.id?'selected':''}>${esc(r.name)}</option>`).join('')}</select></label><button type="button" class="ba-btn" data-remove="${i}">移除</button></div><p class="ba-muted" style="margin-top:10px">该角色仅在以下门店生效</p><div class="ba-checks">${stores.map(s=>`<label><input type="checkbox" data-binding="${i}" value="${esc(s.id)}" ${b.scope.ids.includes(s.id)?'checked':''}><span>${esc(s.title)}<br>${brandStoreLocation(storeProfiles.get(s.id))}</span></label>`).join('')||'<p class="ba-muted">请先添加新门店</p>'}</div></div>`).join('')||'<div class="ba-empty">尚未分配角色；请先创建角色，再添加分配</div>';
    d.querySelectorAll<HTMLSelectElement>('[data-role]').forEach(el=>el.onchange=()=>bindings[Number(el.dataset.role)]!.roleId=el.value);
    d.querySelectorAll<HTMLInputElement>('[data-binding]').forEach(el=>el.onchange=()=>{const b=bindings[Number(el.dataset.binding)]!;b.scope.ids=el.checked?[...b.scope.ids,el.value]:b.scope.ids.filter(x=>x!==el.value);});
    d.querySelectorAll<HTMLButtonElement>('[data-remove]').forEach(el=>el.onclick=()=>{bindings.splice(Number(el.dataset.remove),1);renderBindings();form.dispatchEvent(new Event('change',{bubbles:true}));});
  };renderBindings();
  d.querySelector('[data-ba=add-binding]')?.addEventListener('click',()=>{bindings.push({id:crypto.randomUUID(),roleId:'',scope:{mode:'stores',ids:[]}});renderBindings();form.dispatchEvent(new Event('change',{bubbles:true}));});
  const sync=()=>{const admin=(form.elements.namedItem('admin') as HTMLSelectElement).value==='true';d.querySelector<HTMLElement>('[data-binding-panel]')!.hidden=admin;d.querySelector<HTMLElement>('[data-admin-note]')!.hidden=!admin;};
  form.querySelector('[name=admin]')!.addEventListener('change',sync);sync();
}

export function renderBrandWorkspace(id:string,tab:string,source:Source='m-platform'):string {
  return `<section class="ba" data-brand-workbench data-brand="${esc(id)}" data-tab="${esc(tab)}" data-source="${source}"${source==='merchant'&&(tab==='org'||tab==='accounts')?' data-mb-list="section"':''}><div class="ba-empty">正在加载品牌配置…</div></section>`;
}

export function bindBrandWorkspaces(storeDetails?: {canView:(brandId:string,storeId:string)=>boolean; open:(brandId:string,storeId:string)=>void}):void {
  document.querySelectorAll<HTMLElement>('[data-brand-workbench]').forEach(root=>{
    if(root.dataset.bound)return;root.dataset.bound='true';
    const id=root.dataset.brand!,tab=root.dataset.tab!,source=root.dataset.source as Source;
    const render=()=>{
      const merchant=getMerchantById(id);if(!merchant){root.innerHTML='<p class="ba-error">品牌不存在</p>';return;}
      const state=readBrandAccess(id),cap=getMerchantCapability(id),stores=getMerchantStores(id).filter(s=>{const p=currentBrandPrincipal();return source==='m-platform'||p?.account.admin||!!p&&brandAccountStores(p.state,p.account,brandStores(id)).includes(s.storeId);}),keys=brandRawMenuKeys(id),choices=brandMenuChoices(cap?.productLineIds);
      const admin=source==='m-platform'||(currentBrandPrincipal()?.merchantId===id&&currentBrandPrincipal()?.account.admin);
      const pageCount=choices.filter(c=>c.isPage===true&&keys.has(c.key)).length;
      const stats=`<div class="ba-stats"><div class="ba-stat"><span class="ba-muted">品牌开通页面</span><strong>${pageCount}<small> 个</small></strong></div><div class="ba-stat"><span class="ba-muted">品牌门店</span><strong>${stores.length}<small> 家</small></strong></div><div class="ba-stat"><span class="ba-muted">已配置门店菜单</span><strong>${stores.filter(s=>{const c=getStoreCapability(s.storeId);return !!c?.menuMode||!!c?.enabledKeys.length;}).length}<small> 家</small></strong></div></div>`;
      if(tab==='capabilities'){
        const detail = !!root.closest('[data-brand-detail-tab]');
        root.innerHTML=`<header class="ba-head"${detail&&pageCount?' hidden':''}><h2>品牌菜单</h2>${source==='m-platform'?button('编辑品牌菜单','edit-menu',true):'<span class="ba-tag">品牌菜单由 M 平台开通</span>'}</header>${detail?'':stats}<div data-menu-read></div>`;
        const menu = root.querySelector<HTMLElement>('[data-menu-read]')!;
        bindOpenedBrandMenuTree(menu, choices, keys, { paidStatusBrandId: source === 'm-platform' ? id : undefined });
        if (detail) {
          const toolbar = menu.querySelector('.ba-toolbar');
          const edit = root.querySelector('[data-ba=edit-menu]');
          if (toolbar && edit) toolbar.append(edit);
          else root.querySelector<HTMLElement>('.ba-head')!.hidden = false;
        }
      }else if(tab==='accounts'){
        if(source==='m-platform'){
          const administrators=state.accounts.filter(a=>a.admin),legacy=!merchant.accountProvisioningRequired&&merchant.primaryAdminEmail&&!wasReplacedAdminEmail(state,merchant.primaryAdminEmail)&&!state.accounts.some(a=>a.email.toLowerCase()===merchant.primaryAdminEmail?.toLowerCase());
          const detail = !!root.closest('[data-brand-detail-tab]');
          const accountStatuses=['已启用','已停用','待接受邀请','邀请已过期','邀请已撤销','品牌服务未启用'];
          const openingMethods=['邮箱邀请','设置密码'] as const;
          const toolbar = `${detail?'':'<header class="ba-head"><h2>品牌管理员</h2></header>'}
            <div class="ba-toolbar ba-store-toolbar">
              <div class="brand-store-search">${storeSearchIcon}<input type="search" data-admin-query aria-label="搜索管理员姓名或账号" placeholder="搜索管理员姓名或账号"></div>
              <select class="brand-admin-status-filter" data-admin-status-filter aria-label="账号状态"><option value="">账号状态</option>${accountStatuses.map(status=>`<option>${status}</option>`).join('')}</select>
              <select class="brand-admin-method-filter" data-admin-method-filter aria-label="开通方式"><option value="">开通方式</option>${openingMethods.map(method=>`<option>${method}</option>`).join('')}</select>
              <div class="ba-actions">${button('开通品牌 Admin','new-admin',true)}</div>
            </div>`;
          const adminRows = administrators.map(account => {
            const invite=account.invitation;
            const openedByEmail=wasOpenedByEmail(state,account);
            const openedVia=openingMethods[openedByEmail?0:1];
            const expired=!!invite&&Date.parse(invite.expiresAt)<=Date.now();
            const label=invite?invite.revoked?'邀请已撤销':expired?'邀请已过期':'待接受邀请':account.enabled?'已启用':'已停用';
            const actions=invite
              ? button('重发演示邀请',`invite-resend:${account.id}`)+(merchant.status!=='closed'?button('编辑品牌 Admin',`admin:${account.id}`):'')
                +(invite.revoked?'':button('撤销邀请',`invite-revoke:${account.id}`))
                +(invite.revoked||expired?'':button('演示接受邀请',`invite-accept:${account.id}`))
              : (merchant.status!=='closed'?button('编辑品牌 Admin',`admin:${account.id}`):'')+button(openedByEmail?'邮箱重置密码':'重设密码',`admin-password:${account.id}`)+(account.passwordReset&&Date.parse(account.passwordReset.expiresAt)>Date.now()?button('演示完成密码重置',`admin-email-reset:${account.id}`):'')+button(account.enabled?'停用':'启用',`admin-status:${account.id}`);
            return `<tr data-brand-admin="${esc(account.id)}" data-admin-method="${openedVia}" data-admin-status="${label}" data-admin-search="${esc(account.name+' '+account.email)}">
              <td><span class="brand-admin-identity"><span aria-hidden="true">${esc(Array.from(account.name.trim())[0]??'')}</span>${esc(account.name)}</span>${account.id.startsWith('demo-admin-scenario:')?' <span class="ba-tag">演示</span>':''}</td>
              <td>${esc(account.email)}</td><td>${openedVia}</td>
              <td><span class="ba-create-store-status" data-status="${invite?'preparing':account.enabled?'open':'terminated'}">${label}</span>${invite?`<br><small>有效至 ${esc(date(invite.expiresAt))}</small>`:''}</td>
              <td>${invite?`邀请于 ${esc(date(invite.sentAt))}`:account.createdAt?esc(date(account.createdAt)):'—'}</td>
              <td>${account.lastLoginAt?esc(date(account.lastLoginAt)):'—'}</td>
              <td>${detail?renderBrandMoreActions(esc(account.name)+'的更多操作',actions):`<div class="ba-actions">${actions}</div>`}</td>
            </tr>`;
          }).join('');
          const legacyStatus=merchant.status==='active'?'已启用':'品牌服务未启用';
          const legacyRow = legacy ? `<tr data-legacy-admin data-admin-method="${openingMethods[0]}" data-admin-status="${legacyStatus}" data-admin-search="既有品牌管理员 ${esc(merchant.primaryAdminEmail)}"><td>既有品牌管理员</td><td>${esc(merchant.primaryAdminEmail)}</td><td>${openingMethods[0]}</td><td>${legacyStatus}</td><td>—</td><td>—</td><td><span class="ba-muted">原登录方式</span></td></tr>` : '';
          root.innerHTML = `${toolbar}<div class="ba-table-wrap ba-admin-table"><table><thead><tr><th>管理员</th><th>登录账号</th><th>开通方式</th><th>账号状态</th><th>开通时间</th><th>最近真实登录</th><th>操作</th></tr></thead><tbody>
            ${adminRows}${legacyRow}<tr data-admin-empty${adminRows||legacyRow?' hidden':''}><td colspan="7" class="ba-empty">尚未开通品牌 Admin</td></tr>
          </tbody></table></div>`;
          const search=root.querySelector<HTMLInputElement>('[data-admin-query]')!;
          const status=root.querySelector<HTMLSelectElement>('[data-admin-status-filter]')!;
          const method=root.querySelector<HTMLSelectElement>('[data-admin-method-filter]')!;
          const filterAdmins=()=>{
            const query=search.value.trim().toLowerCase();
            const rows=[...root.querySelectorAll<HTMLElement>('[data-admin-search]')];
            rows.forEach(row=>{
              const matchesQuery=row.dataset.adminSearch!.toLowerCase().includes(query);
              const matchesStatus=!status.value||row.dataset.adminStatus===status.value;
              const matchesMethod=!method.value||row.dataset.adminMethod===method.value;
              row.hidden=!(matchesQuery&&matchesStatus&&matchesMethod);
            });
            const empty=root.querySelector<HTMLElement>('[data-admin-empty]')!;
            empty.hidden=rows.some(row=>!row.hidden);
            empty.querySelector('td')!.textContent=query||status.value||method.value?'没有符合条件的管理员':'尚未开通品牌 Admin';
          };
          search.addEventListener('input',filterAdmins);
          status.addEventListener('change',filterAdmins);
          method.addEventListener('change',filterAdmins);
        }else{

        root.innerHTML=`<header class="ba-head" data-mb-list-toolbar><div><h2>账号与角色</h2></div>${admin?`<div class="ba-actions">${button('新建角色','new-role')}${button('开通账号','new-account',true)}</div>`:''}</header><section class="ba-card"><h3 style="margin-bottom:16px">登录账号 <span class="ba-tag">${state.accounts.length}</span></h3><div class="ba-table-wrap" data-mb-list-scroll><table data-mb-list-table><thead><tr><th>账号</th><th>身份</th><th>角色与生效门店</th><th>状态</th><th data-mb-list-actions>操作</th></tr></thead><tbody>${state.accounts.map(a=>{const e=state.employees.find(e=>e.id===a.id);return `<tr><td>${esc(a.name)}<br><small data-mb-list-muted>${esc(a.email)}</small></td><td><span class="ba-tag ${a.admin?'active':''}">${a.admin?'品牌 Admin':'普通账号'}</span></td><td>${a.admin?'全部品牌门店（含新增门店）':e?.bindings.map(b=>`${esc(state.roles.find(r=>r.id===b.roleId)?.name??'角色缺失')} · ${b.scope.ids.length} 家门店`).join('<br>')||'未分配'}</td><td><span data-mb-list-status="${a.enabled?'success':'neutral'}">${a.enabled?'已启用':'已停用'}</span></td><td data-mb-list-actions>${admin?button('管理账号',`account:${a.id}`):'—'}</td></tr>`;}).join('')||`<tr><td colspan="5" class="ba-empty">尚未单独开通账号${merchant.accountProvisioningRequired?'，请先开通品牌 Admin':'；已有品牌管理员继续使用原登录方式'}</td></tr>`}</tbody></table></div></section><section class="ba-card"><h3>品牌角色 <span class="ba-tag">${state.roles.length}</span></h3>${state.roles.map(r=>`<div class="ba-role-line"><div><strong>${esc(r.name)}</strong><p class="ba-muted">${esc(r.description)||'未填写描述'} · ${state.employees.filter(e=>e.bindings.some(b=>b.roleId===r.id)).length} 个账号使用</p></div>${admin?button('编辑权限',`role:${r.id}`):''}</div>`).join('')||'<p class="ba-empty">尚未创建角色。建议按店长、财务等岗位建立，再分配给账号。</p>'}</section>`;
        }
      }else if(tab==='changelog'){
        bindBrandChangeLog(root,[...state.logs.map((l,i)=>({id:`access-${i}`,merchantId:id,at:l.at,operatorEmail:l.actor,action:`access:${l.action}`,detail:l.action,facts:l.facts??historicalAdminFacts(l)})),...getMerchantChangelog(id),...(source==='m-platform'?brandChangeDemo(id,merchant.name,stores):[])],choices,stores);
      }else{
        const detail = !!root.closest('[data-brand-detail-tab]');
        const merchantList = source === 'merchant';
        const showRegion = detail && source === 'm-platform';
        const regionList = getMerchantRegions(id);
        const regions = new Map(regionTreeRows(regionList).map(({region}) => [region.regionId, regionPath(regionList, region.regionId)]));
        const regionFilter = showRegion ? `<select class="brand-store-status-filter" data-store-region-filter aria-label="筛选所属区域">
          <option value="">全部区域</option>${[...regions].map(([key, name]) => `<option value="${esc(key)}">${esc(name)}</option>`).join('')}
          <option value="@unassigned">未分配区域</option></select>` : '';

        const batchAction = detail && source === 'm-platform'
          ? renderBrandUnavailableAction('批量配置菜单', 'brand-batch-menu-unavailable')
          : button('批量配置菜单','batch',true);
        const storeActions = `${showRegion&&canEditBrandBasicInfo(merchant)?'<button type="button" class="ba-btn" data-region-edit-batch disabled>调整门店区域</button>':''}${admin?batchAction:''}${source==='m-platform'?button('添加新门店','associate'):''}`;
        const rows = stores.map(store=>{
          const canViewDetails=source==='m-platform'&&!!storeDetails?.canView(id,store.storeId);
          const configAction = source === 'm-platform' && detail
            ? renderBrandUnavailableAction('配置菜单', `store-menu-tip-${store.storeId}`)
            : button('配置菜单',`store:${store.storeId}`);
          const actions=(canViewDetails?`<button type="button" class="ba-btn" data-brand-store-details data-ba="details:${esc(store.storeId)}">门店详情</button>`:'')
            +(admin?button('查看生效菜单',`effective:${store.storeId}`) + configAction:'')
            +(showRegion&&canEditBrandBasicInfo(merchant)?button('调整门店区域',`store-region:${store.storeId}`):'')
            +(source==='m-platform'&&detail&&canEditBrandBasicInfo(merchant)?button(store.servicePauseMarked?'取消暂停标记':'暂停服务',`store-service-mark:${esc(store.storeId)}`):'')
            +(source==='m-platform'&&canRemoveBrandStore(merchant,store)?`<button type="button" class="ba-btn" data-ba="remove-store:${esc(store.storeId)}">移除门店</button>`:'');
          return `<tr data-store-region="${esc(regions.has(store.regionId) ? store.regionId : '@unassigned')}" data-store-row="${esc(store.name+' '+store.storeId)}">
            <td><input type="checkbox" data-store-id="${esc(store.storeId)}" aria-label="选择${esc(store.name)}"></td>
            ${renderStoreFields(store,choices,detail,merchantList)}
            ${showRegion ? `<td class="brand-store-region">${esc(regions.get(store.regionId) ?? '未分配区域')}</td>` : ''}
            <td class="brand-store-address">${esc(store.address?.trim()||'—')}</td><td>${esc(store.postalCode?.trim()||'—')}</td>
            <td class="brand-store-action-cell"${merchantList?' data-mb-list-actions':''}>${!actions?'—':detail?renderBrandMoreActions(esc(store.name)+'的更多操作',actions):`<div class="ba-actions">${actions}</div>`}</td>
          </tr>`;
        }).join('');
        const search=`<input type="search" data-store-query placeholder="搜索门店名称 / MID" aria-label="搜索品牌门店">`;
        root.innerHTML=`${detail?'':`<header class="ba-head"><h2>品牌门店</h2><div class="ba-actions">${storeActions}</div></header>`}
          ${stats}<div class="ba-toolbar ba-store-toolbar"${merchantList?' data-mb-list-toolbar':''}>${detail?`<div class="brand-store-search">${storeSearchIcon}${search}</div><div class="brand-store-filters">${storeBusinessStatusFilter('',true)}${regionFilter}</div><div class="ba-actions">${storeActions}</div>`:merchantList?`<div class="brand-store-search" data-mb-list-search>${storeSearchIcon}${search}</div><label data-mb-list-filter>${storeBusinessStatusFilter()}</label><span class="ba-muted">门店归属由 M 平台维护；菜单可由品牌 Admin 配置</span>`:`${search}${storeBusinessStatusFilter()}<span class="ba-muted">新添加的门店默认继承品牌菜单，可切换独立配置</span>`}</div>
          <div class="ba-table-wrap ${detail?'brand-store-table':''}"${merchantList?' data-mb-list-scroll':''}><table${merchantList?' data-mb-list-table':''}><thead><tr>
            <th scope="col"><input type="checkbox" data-select-all aria-label="选择全部可见门店"></th><th scope="col">门店名称 / MID</th>
            <th scope="col">${detail?'营业状态':'经营状态（近30天）'}</th><th scope="col">菜单配置</th><th scope="col">最近配置</th>${showRegion ? '<th scope="col">所属区域</th>' : ''}<th scope="col">地址</th><th scope="col">邮编</th><th scope="col" class="brand-store-action-cell"${merchantList?' data-mb-list-actions':''}>操作</th>
          </tr></thead><tbody>
            ${rows||`<tr><td colspan="${showRegion ? 9 : 8}" class="ba-empty">暂无品牌门店，请先添加新门店。</td></tr>`}
            <tr data-store-empty hidden><td colspan="${showRegion ? 9 : 8}" class="ba-empty">没有符合条件的门店</td></tr>
          </tbody></table></div>`;
        const query=root.querySelector<HTMLInputElement>('[data-store-query]')!;
        const all=root.querySelector<HTMLInputElement>('[data-select-all]')!;
        const boxes=[...root.querySelectorAll<HTMLInputElement>('[data-store-id]')];
        const visible=()=>boxes.filter(box=>!box.closest('tr')!.hidden);
        root.querySelector<HTMLButtonElement>('[data-region-edit-batch]')?.addEventListener('click',()=>{
          openStoreRegionEditor(id,boxes.filter(box=>box.checked).map(box=>box.dataset.storeId!),render);
        });
        const sync=()=>{
          const shown=visible(), checked=shown.filter(box=>box.checked).length;
          const regionButton=root.querySelector<HTMLButtonElement>('[data-region-edit-batch]');
          if(regionButton){const selected=boxes.filter(box=>box.checked);regionButton.disabled=!selected.length;regionButton.textContent=selected.length?`调整门店区域（${selected.length}）`:'调整门店区域';}
          all.disabled=!shown.length;
          all.checked=shown.length>0&&checked===shown.length;
          all.indeterminate=checked>0&&!all.checked;
          const batch=root.querySelector<HTMLButtonElement>('[data-ba=batch]');
          if(detail&&batch)batch.disabled=!boxes.some(box=>box.checked);
        };
        const status=root.querySelector<HTMLSelectElement>('[data-store-status-filter]')!;
        const regionSelect=root.querySelector<HTMLSelectElement>('[data-store-region-filter]');
        const requestedRegion = new URLSearchParams(location.hash.split('?')[1]).get('region');
        if (regionSelect && requestedRegion && [...regionSelect.options].some(option => option.value === requestedRegion)) {
          regionSelect.value = requestedRegion;
        }
        const filterStores=()=>{
          const search=query.value.trim().toLowerCase();
          const selectedRegionIds = regionSelect?.value ? regionDescendants(regionList, regionSelect.value) : new Set<string>();
          boxes.forEach(box=>{const row=box.closest('tr')!;row.hidden=!row.dataset.storeRow!.toLowerCase().includes(search)||!!status.value&&row.querySelector<HTMLElement>('[data-status]')?.dataset.status!==status.value||!!regionSelect?.value&&(regionSelect.value === '@unassigned' ? row.dataset.storeRegion !== '@unassigned' : !selectedRegionIds.has(row.dataset.storeRegion!));});
          root.querySelector<HTMLElement>('[data-store-empty]')!.hidden=!boxes.length||visible().length>0;
          sync();
        };
        query.oninput=filterStores;
        status.onchange=filterStores;
        if (regionSelect) { regionSelect.onchange=filterStores; enhanceRegionSelect(regionSelect,regionList,true); }
        all.onchange=()=>{visible().forEach(box=>box.checked=all.checked);sync();};
        boxes.forEach(box=>box.onchange=sync);
        filterStores();
      }
      bindBrandMoreActions(root);
      root.querySelectorAll<HTMLButtonElement>('.ba-store-toolbar [data-brand-unavailable]').forEach(button => {
        bindBrandUnavailableAction(button);
      });
      root.querySelectorAll<HTMLButtonElement>('[data-ba]').forEach(b=>b.onclick=()=>{try{
        const action=b.dataset.ba!;
        if(source==='m-platform'&&(action==='new-role'||action==='new-account'||action.startsWith('role:')||action.startsWith('account:')))throw Error('员工账号与角色请在商家后台管理。');
        if(source==='m-platform'&&action.startsWith('invite-accept:'))openBrandAdmin(id,action.slice(14),render,'accept');
        if(source==='m-platform'&&action.startsWith('invite-resend:'))changeBrandAdminInvitation(id,action.slice(14),'resend',render);
        if(source==='m-platform'&&action.startsWith('invite-revoke:'))changeBrandAdminInvitation(id,action.slice(14),'revoke',render);
        if(source==='m-platform'&&action==='new-admin')openBrandAdmin(id,undefined,render);
        if(source==='m-platform'&&action.startsWith('admin:'))openBrandAdmin(id,action.slice(6),render);
        if(source==='m-platform'&&action.startsWith('admin-email-reset:'))openBrandAdminEmailReset(id,action.slice('admin-email-reset:'.length),render,true);
        if(source==='m-platform'&&action.startsWith('admin-password:'))openBrandAdmin(id,action.slice(15),render,'password');
        if(source==='m-platform'&&action.startsWith('admin-status:'))openBrandAdmin(id,action.slice(13),render,'status');
        if(action==='edit-menu')openBrandMenus(id,render);
        if(action==='associate')openAssociation(id,render);
        if(source==='m-platform'&&action.startsWith('store-region:'))openStoreRegionEditor(id,[action.slice('store-region:'.length)],render);
        if(source==='m-platform'&&action.startsWith('store-service-mark:'))openStoreServicePauseMark(id,action.slice('store-service-mark:'.length),render);
        if(source==='m-platform'&&action.startsWith('remove-store:'))openStoreRemoval(id,action.slice('remove-store:'.length),render);
        if(action==='new-account')openAccount(id,undefined,source,render);
        if(action==='new-role')openRole(id,undefined,source,render);
        if(action.startsWith('account:'))openAccount(id,action.slice(8),source,render);
        if(action.startsWith('role:'))openRole(id,action.slice(5),source,render);
        if(source==='m-platform'&&action.startsWith('details:'))storeDetails?.open(id,action.slice(8));
        if(action.startsWith('effective:'))openStoreEffectiveMenus(id,action.slice(10),source);
        if(action.startsWith('store:'))openBrandStoreMenuEditor(id,[action.slice(6)],source,render);
        if(action==='batch'){const ids=[...root.querySelectorAll<HTMLInputElement>('[data-store-id]:checked')].map(c=>c.dataset.storeId!);if(!ids.length)throw Error('请先选择需要配置的门店。');openBrandStoreMenuEditor(id,ids,source,render);}
      }catch(e){showAppToast((e as Error).message,{variant:'error'});}});
    };try{render();}catch(e){root.innerHTML=`<p class="ba-error">${esc((e as Error).message)}</p>`;}
  });
}

export function renderBrandCreateWizard():string {return '<section class="ba ba-create" data-brand-create></section>';}

export function bindBrandCreateWizard():void {
  const root=document.querySelector<HTMLElement>('[data-brand-create]');if(!root||root.dataset.bound)return;root.dataset.bound='true';
  const business=getBusinessTypeOptions(),lines=getProductLineOptions();
  root.innerHTML=`${renderStandalonePageHeader({
    className:'ba-head',level:2,titleHtml:'新增品牌',
    backHtml:'<a href="#/m-platform/merchants">返回品牌管理</a>',
    subtitleHtml:'完成品牌资料、门店和菜单配置后，可继续开通品牌 Admin',
    actionsHtml:`<div class="ba-actions">${button('上一步','prev')}<button type="submit" form="standalone-brand-create-form" class="ba-btn ba-primary" data-next>下一步</button></div>`
  })}
  <progress class="ba-create-progress" max="3" value="1" aria-label="品牌创建进度"></progress>
  <form id="standalone-brand-create-form">
    <div class="ba-create-body">
      <p class="ba-error" data-create-error hidden role="alert"></p>
      <div data-panel="0">
        <section class="ba-card">
          <h3>基本信息</h3>
          <div class="ba-grid">
            <label class="ba-field ba-create-name"><span>品牌名称 <b aria-hidden="true">*</b></span><input name="name" maxlength="60" required></label>
            <label class="ba-field">联系人<input name="contactName" maxlength="30"></label>
            <label class="ba-field">联系电话<input name="contactPhone" type="tel"></label>
          </div>
        </section>
        <section class="ba-card">
          <h3>经营范围</h3>
          <fieldset><legend>经营业态 <b aria-hidden="true">*</b></legend><div class="ba-checks">${business.map(b=>`<label><input type="checkbox" name="businessTypeIds" value="${esc(b.id)}">${esc(b.label)}</label>`).join('')}</div></fieldset>
          <fieldset><legend>产线 <b aria-hidden="true">*</b></legend><div class="ba-checks">${lines.map(l=>`<label><input type="checkbox" name="productLineIds" value="${esc(l.id)}" ${l.id==='pos'?'checked':''}>${esc(l.label)}</label>`).join('')}</div></fieldset>
        </section>
      </div>
      <section data-panel="1" class="ba-card" hidden>
        <div class="ba-create-section-head ba-create-store-head"><div><h3 tabindex="-1">选择门店</h3><p class="ba-muted">可暂不选择，已选 <output data-store-count aria-live="polite">0</output> 家门店</p></div>
        <div class="ba-create-store-filters"><label class="brand-store-search">${storeSearchIcon}<input type="search" data-create-store-search aria-label="搜索可选门店" placeholder="搜索门店名称、MID、地址或邮编"></label>${storeBusinessStatusFilter()}</div></div>
        <div data-create-stores></div>
      </section>
      <section data-panel="2" hidden>
        <div class="ba-create-menu-layout"><div class="ba-card ba-create-menu-card" data-create-picker></div></div>
      </section>
    </div>
  </form>`;
  const routeVersion=brandMenuRouteVersion();
  const form=root.querySelector('form')!;let step=0,read=()=>[] as string[],menuKeys:string[]=[],dirty=false,reviewDialog:HTMLDialogElement|null=null;
  const error=root.querySelector<HTMLElement>('[data-create-error]')!;
  const scrollBody=root.querySelector<HTMLElement>('.ba-create-body')!;
  const setStep=(next:number)=>{
    const previous = step;
    step=next;
    root.querySelectorAll<HTMLElement>('[data-panel]').forEach(panel=>panel.hidden=Number(panel.dataset.panel)!==step);
    root.querySelector<HTMLProgressElement>('progress')!.value=step+1;
    root.querySelector<HTMLButtonElement>('[data-ba=prev]')!.hidden=step===0;
    root.querySelector('[data-next]')!.textContent=step===2?'保存':'下一步';
    error.hidden=true;
    scrollBody.scrollTop=0;
    if (previous !== step) {
      revealAdminContent(root.querySelector<HTMLElement>(`[data-panel="${step}"]`), "step", step > previous ? 1 : -1);
    }
    root.querySelector<HTMLElement>(`[data-panel="${step}"] ${step===0?'[name=name]':step===2?'[data-create-picker] h3':'h3'}`)?.focus({preventScroll:true});
  };
  const selections=()=>new FormData(form);
  const validate=()=>{if(brandMenuRouteVersion()!==routeVersion)throw Error('菜单路由已更新，请刷新后重新选择。');const fd=selections();validateBrandCreationFields({name:String(fd.get('name')??''),contactName:String(fd.get('contactName')??''),businessTypeIds:fd.getAll('businessTypeIds').map(String),productLineIds:fd.getAll('productLineIds').map(String)});};
  const storeBoxes=()=>Array.from(form.querySelectorAll<HTMLInputElement>('[name=storeIds]'));
  const visibleStoreBoxes=()=>storeBoxes().filter(box=>!box.closest('tr')!.hidden);
  const updateStoreCount=()=>{
    const visible=visibleStoreBoxes(),checked=visible.filter(box=>box.checked).length;
    const all=form.querySelector<HTMLInputElement>('[data-create-store-all]')!;
    all.disabled=!visible.length;
    all.checked=checked>0&&checked===visible.length;
    all.indeterminate=checked>0&&!all.checked;
    form.querySelector<HTMLOutputElement>('[data-store-count]')!.value=String(storeBoxes().filter(box=>box.checked).length);
  };
  const filterStores=()=>{
    const query=form.querySelector<HTMLInputElement>('[data-create-store-search]')!.value.trim().toLocaleLowerCase();
    const status=form.querySelector<HTMLSelectElement>('[data-store-status-filter]')!.value;
    form.querySelectorAll<HTMLElement>('[data-candidate-search]').forEach(row=>row.hidden=!row.dataset.candidateSearch!.includes(query)||!!status&&row.querySelector<HTMLElement>('[data-status]')?.dataset.status!==status);
    updateStoreCount();
  };
  const refreshStores=()=>{
    ensureBrandCreationDemoStores();
    const candidates=listBrandAssociationCandidates();
    const rows=candidates.map(store=>{
      const status=getStoreOperatingStatus(store);
      const searchable=[store.name,store.storeId,store.address??'',store.postalCode??''].join(' ').toLocaleLowerCase();
      return `<tr data-candidate-search="${esc(searchable)}">
        <td><input type="checkbox" name="storeIds" value="${esc(store.storeId)}" aria-label="选择${esc(store.name)}"></td>
        <td><strong>${esc(store.name)}</strong><small>${esc(store.storeId)}</small></td>
        <td>${esc(store.address?.trim()||'—')}</td><td>${esc(store.postalCode?.trim()||'—')}</td>
        <td><span class="ba-create-store-status" data-status="${esc(status.status)}">${esc(status.label)}</span></td>
      </tr>`;
    }).join('');
    form.querySelector('[data-create-stores]')!.innerHTML=`<div class="ba-table-wrap"><table><thead><tr>
      <th scope="col"><input type="checkbox" data-create-store-all aria-label="全选当前搜索结果"></th>
      <th scope="col">门店名称 / MID</th><th scope="col">地址</th><th scope="col">邮编</th><th scope="col">经营状态（近30天）</th>
      </tr></thead><tbody>${rows||'<tr><td colspan="5" class="ba-empty">暂无可添加的门店。</td></tr>'}</tbody></table></div>`;
    const all=form.querySelector<HTMLInputElement>('[data-create-store-all]')!;
    all.onchange=()=>{visibleStoreBoxes().forEach(box=>box.checked=all.checked);updateStoreCount();};
    updateStoreCount();
  };
  form.querySelector('[data-create-store-search]')!.addEventListener('input',filterStores);
  form.querySelector('[data-store-status-filter]')!.addEventListener('change',filterStores);

  const refreshPicker=()=>{menuKeys=read();read=bindMenuPicker(root.querySelector('[data-create-picker]')!,brandMenuChoices(selections().getAll('productLineIds').map(String)),menuKeys,{scene:{read:()=>resolveBrandMenuScene(selections().getAll('businessTypeIds').map(String),business),edit:()=>setStep(0)}});};
  root.querySelectorAll('[name=businessTypeIds]').forEach(el=>el.addEventListener('change',()=>root.querySelector('[data-create-picker]')!.dispatchEvent(new Event('business-template-context-change'))));
  root.querySelectorAll('[name=productLineIds]').forEach(el=>el.addEventListener('change',refreshPicker));refreshPicker();refreshStores();
  form.addEventListener('change',e=>{const target=e.target as HTMLElement;if(target.matches('[data-create-store-search],[data-store-status-filter]'))return;if(target.matches('[name=storeIds]'))updateStoreCount();dirty=true;});
  form.addEventListener('input',e=>{if(!(e.target as HTMLElement).matches('[data-menu-search],[data-create-store-search]'))dirty=true;});
  const unload=(e:BeforeUnloadEvent)=>{if(dirty){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',unload);
  const original=location.hash;
  const guard=(e:HashChangeEvent)=>{if(!root.isConnected){window.removeEventListener('hashchange',guard,true);window.removeEventListener('beforeunload',unload);return;}if(dirty&&location.hash!==original&&!confirm('有未保存的品牌配置，是否放弃并离开？')){e.stopImmediatePropagation();history.replaceState(null,'',original);}else if(location.hash!==original){dirty=false;reviewDialog?.close();window.removeEventListener('beforeunload',unload);window.removeEventListener('hashchange',guard,true);}};window.addEventListener('hashchange',guard,true);
  root.querySelector<HTMLElement>('[data-ba=prev]')!.hidden=true;
  root.querySelector('[data-ba=prev]')!.addEventListener('click',()=>setStep(Math.max(0,step-1)));
  const openReview=()=>{
    if(reviewDialog?.open)return;
    const fd=selections(),selectedKeys=read(),choices=brandMenuChoices(fd.getAll('productLineIds').map(String));
    const stores=listBrandAssociationCandidates().filter(store=>fd.getAll('storeIds').includes(store.storeId));
    const value=(name:string)=>esc(String(fd.get(name)??'').trim()||'—');
    const field=(title:string,content:string)=>`<div><dt>${title}</dt><dd>${content}</dd></div>`;
    const templateSource=templateSourceFor(root.querySelector('[data-create-picker]'));
    const selectedPages=choices.filter(choice=>choice.isPage===true&&selectedKeys.includes(choice.key)).length;
    const d=document.createElement('dialog');reviewDialog=d;d.className='ba ba-modal brand-design-modal ba-create-confirm';d.setAttribute('aria-labelledby','brand-create-review-title');
    d.innerHTML=`<form>
      <header class="ba-dialog-header">
        <button type="button" class="ba-btn" data-close aria-label="关闭核对创建信息">×</button>
        <h2 id="brand-create-review-title">核对创建信息</h2>
        <button type="submit" class="ba-btn ba-primary" data-confirm-create>确认创建品牌</button>
      </header>
      <div class="ba-dialog-body">
        <section class="brand-modal-card">
          <h3>品牌信息</h3>
          <dl class="ba-create-summary">
            ${field('品牌名称',value('name'))}${field('联系人',value('contactName'))}
            ${field('联系电话',value('contactPhone'))}
            ${field('经营业态',esc(business.filter(item=>fd.getAll('businessTypeIds').includes(item.id)).map(item=>item.label).join('、')||'—'))}
            ${field('产线',esc(lines.filter(item=>fd.getAll('productLineIds').includes(item.id)).map(item=>item.label).join('、')||'—'))}
          </dl>
        </section>
        <section class="brand-modal-card">
          <h3>品牌门店（${stores.length} 家）</h3>
          ${stores.length?`<div class="ba-table-wrap"><table><thead><tr><th scope="col">门店名称 / MID</th><th scope="col">地址</th><th scope="col">邮编</th></tr></thead><tbody>
            ${stores.map(store=>`<tr><td><div class="brand-store-identity">${storeListIcon}<div><strong>${esc(store.name)}</strong><small>${esc(store.storeId)}</small></div></div></td><td>${esc(store.address?.trim()||'—')}</td><td>${esc(store.postalCode?.trim()||'—')}</td></tr>`).join('')}
          </tbody></table></div>`:'<p class="ba-muted">未选择门店</p>'}
        </section>
        <section class="brand-modal-card">
          <h3>品牌菜单（${selectedPages} 个页面）</h3>
          ${templateSource?`<p class="ba-muted ba-create-review-template">${esc(templateSource)}</p>`:''}
          ${brandMenuSelectionSummary(selectedKeys,choices)}
        </section>
        <p class="ba-error" data-confirm-error hidden role="alert"></p>
      </div>
    </form>`;
    d.querySelector('[data-close]')?.addEventListener('click',()=>d.close());
    d.addEventListener('close',()=>{d.remove();if(reviewDialog===d)reviewDialog=null;if(root.isConnected)root.querySelector<HTMLButtonElement>('[data-next]')?.focus();},{once:true});
    let saving=false;
    d.querySelector('form')!.addEventListener('submit',event=>{event.preventDefault();if(saving)return;const error=d.querySelector<HTMLElement>('[data-confirm-error]')!,confirmButton=d.querySelector<HTMLButtonElement>('[data-confirm-create]')!;error.hidden=true;
      try{saving=true;confirmButton.disabled=true;validate();
        const merchant=createMerchant({name:String(fd.get('name')).trim(),orgType:'chain',contactName:String(fd.get('contactName')??''),contactPhone:String(fd.get('contactPhone')??''),primaryAdminEmail:'',businessTypeIds:fd.getAll('businessTypeIds').map(String),productLineIds:fd.getAll('productLineIds').map(String),initialMenuKeys:selectedKeys,initialMenuSource:templateSource,initialStoreIds:fd.getAll('storeIds').map(String),accountProvisioningRequired:true,activateImmediately:false});
        dirty=false;window.removeEventListener('beforeunload',unload);window.removeEventListener('hashchange',guard,true);d.close();location.hash=merchantDetailHref(merchant.merchantId,'accounts');showAppToast('品牌已创建，请继续开通品牌 Admin',{variant:'success'});
      }catch(err){error.hidden=false;error.textContent=(err as Error).message;}finally{saving=false;confirmButton.disabled=false;}
    });
    document.body.append(d);d.showModal();
  };
  form.addEventListener('submit',e=>{e.preventDefault();error.hidden=true;try{validate();if(step<2){setStep(step+1);return;}openReview();}catch(err){error.hidden=false;error.textContent=(err as Error).message;}});
}
