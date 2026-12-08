import { MENU_IMAGES_PATH } from './menu-images-route';
import { canCorrectBrandAdminInvitation, wasOpenedByEmail } from './brand-access-domain';
import {currentProviderCanTarget as requireProviderBrandTarget} from '../permissions/provider-access-store';
import {currentMAccount} from '../permissions/m-platform-store';
import {readProviderState,canProviderEnter,currentProviderAccess} from '../permissions/provider-access-store';
import {demoBrandAccess,demoActivatedAdminScenarios,demoPendingAdminInvitation} from './brand-store-demo-presets';
import {DEMO_LOGIN_PASSWORD} from '../auth/login';
import {getUiLocale} from '../i18n';
import {brandMenuRouteVersion} from './enterprise-merchant-services';
import type {AdminAuditContext,BrandChangeFacts} from './brand-audit-types';
import { installBrandAccessRuntime } from '../auth/brand-access-runtime';
import { getPublishedSubscriptionRouteCatalog } from './subscription-published-menu-tree';
import { centerKeysForRaw } from './brand-menu-catalog';
export { centerKeysForRaw } from './brand-menu-catalog';
import { buildCenterCatalog, actionKey, pageKey, settingKey, type Catalog } from '../permissions/center-catalog';
import { additionalPageActions } from '../permissions/center-actions';
import { type Resource, type Access, type Store } from '../permissions/center-domain';
import { buildPermissionResourceIndex } from './permission-registry';
import { buildMerchantServiceTreeIndex, brandStoreSelectableCeiling, inheritedPaidBrandMenuKeys, resolveMerchantServiceProductLine } from './enterprise-merchant-services';
import { getEnterpriseMerchantSnapshot, recordMerchantFirstLogin, getMerchantById, getMerchantCapability, getMerchantStores, getMerchantRegions, getStoreCapability } from './enterprise-merchant-store';
import { getAuthenticatedEmail } from '../auth/login';
import { readActiveImpersonation } from './enterprise-merchant-impersonate';
import { assertBrandVersion, brandAccountStores, resolveBrandAccess, type BrandAccessState, type BrandAccount } from './brand-access-domain';
import { validateCenterState } from '../permissions/center-persistence';
import type { UserSessionContext } from '../auth/session-permissions';
import { isMerchantServiceCenterPath, isNavHomePath } from './app-routes';
import { getModuleSettingsBasePath } from './module-settings-catalog';

export const BRAND_ACCESS_KEY = 'menusifu:brand-access:v1:';
export const brandAccessKey = (id: string) => BRAND_ACCESS_KEY + id;
export const brandIdentity=(id:string)=>{const merchant=getMerchantById(id);return merchant?{name:merchant.name,groupId:merchant.groupId,regions:getMerchantRegions(id)}:null;};
export function wasReplacedAdminEmail(state:BrandAccessState,email:string):boolean {
  return state.logs.some(log=>log.facts?.title==='换绑管理员邮箱'&&
    log.facts.fields.some(field=>field.name==='登录账号'&&field.before.toLowerCase()===email.toLowerCase()));
}
export function brandPrimaryAdminEmail(id:string):string {
  const state=readBrandAccess(id),m=getMerchantById(id),explicit=state.accounts.find(a=>a.admin&&a.enabled);if(explicit)return explicit.email;return !m?.accountProvisioningRequired&&m?.primaryAdminEmail&&!wasReplacedAdminEmail(state,m.primaryAdminEmail)&&!state.accounts.some(a=>a.email.toLowerCase()===m.primaryAdminEmail!.toLowerCase())?m.primaryAdminEmail:'';
}
export const brandStores = (id: string): Store[] => getMerchantStores(id).map(s => ({id:s.storeId,title:s.name,brand:id,region:s.regionId}));

export function readBrandAccess(id: string): BrandAccessState {
  const raw = localStorage.getItem(brandAccessKey(id));
  if (!raw) {const merchant=getMerchantById(id),demo=merchant&&demoBrandAccess(merchant,DEMO_LOGIN_PASSWORD);return demo??{schema:1,employeeAuthorization:'roles-only',merchantId:id,version:0,accounts:[],roles:[],employees:[],logs:[]};}
  const state = JSON.parse(raw) as BrandAccessState;
  if (state.schema !== 1 || state.merchantId !== id || !Array.isArray(state.accounts) || !Array.isArray(state.roles) || !Array.isArray(state.employees)) throw Error('品牌账号数据无法读取，原数据已保留。');
  if(id==='merchant-zhangji'){
    const merchant=getMerchantById(id);
    if(merchant){
      const demoAccounts=demoActivatedAdminScenarios(merchant,DEMO_LOGIN_PASSWORD);
      state.accounts.push(...demoAccounts.filter(demo=>!state.accounts.some(account=>
        account.id===demo.id||account.email.toLowerCase()===demo.email
      )));
      const pending=demoPendingAdminInvitation(merchant,state.accounts);
      if(pending)state.accounts.push(pending);
    }
  }
  return state;
}

export function brandRawMenuKeys(id: string): Set<string> {
  const cap = getMerchantCapability(id);
  if (!cap) return new Set();
  return new Set(cap.productLineIds.flatMap(pl => [...brandStoreSelectableCeiling(cap, resolveMerchantServiceProductLine([pl]))]));
}


function platformOpenPageKeys(catalog: Catalog): Set<string> {
  const paths = new Set(getPublishedSubscriptionRouteCatalog().filter(node => node.visibleToAllMerchants).map(node => node.path));
  const keys = new Set<string>();
  for (const resource of catalog.resources.values()) {
    if (resource.type !== 'page' || resource.compatibilityOnly || !resource.path || !paths.has(resource.path)) continue;
    keys.add(resource.key);
    if (resource.path === MENU_IMAGES_PATH) {
      for (const action of catalog.resources.values()) {
        if (action.type === 'action' && action.parent === resource.key) keys.add(action.key);
      }
    }
    const parent = resource.parent && catalog.resources.get(resource.parent);
    if (parent && parent.type === 'module') keys.add(parent.key);
  }
  return keys;
}

export function brandCatalog(id: string,catalog:Catalog=buildCenterCatalog()): {catalog: Catalog; ceiling: Set<string>} {
  const derived=mappedRuntimeKeys(brandRawMenuKeys(id),catalog);
  const cap = getMerchantCapability(id);
  const manifest = cap?.menuResourceKeys;
  if (!cap) return { catalog, ceiling: derived };
  const platformOpen = platformOpenPageKeys(catalog);
  if (!manifest) return { catalog, ceiling: new Set([...derived, ...platformOpen]) };
  const inherited = new Set(cap.productLineIds.flatMap(line => [...inheritedPaidBrandMenuKeys(cap, resolveMerchantServiceProductLine([line]))]));
  const inheritedResources = mappedRuntimeKeys(inherited, catalog);
  return { catalog, ceiling: new Set([...derived].filter(key => manifest.includes(key) || inheritedResources.has(key)).concat([...platformOpen])) };
}

export { brandMenuChoices, type MenuChoice } from './brand-menu-choices';
import { brandMenuChoices, type MenuChoice } from './brand-menu-choices';

type Principal={merchantId:string;account:BrandAccount;state:BrandAccessState};
let principalBusy=false;
let principalTick:Principal|null|undefined;
let principalIdentity='';
export function currentBrandPrincipal(): Principal | null {
  if(principalBusy)return null;
  const impersonation=readActiveImpersonation();
  const identity=`${getAuthenticatedEmail()??''}:${impersonation?.sessionId??''}`;
  if(identity!==principalIdentity){principalIdentity=identity;principalTick=undefined;runtimeTick=undefined;}
  if(principalTick!==undefined)return principalTick;
  principalBusy=true;
  try { principalTick=resolveBrandPrincipal();queueMicrotask(()=>{principalTick=undefined;runtimeTick=undefined;});return principalTick; }
  finally {principalBusy=false;}
}
function resolveBrandPrincipal(): Principal | null {
  const impersonation=readActiveImpersonation();
  if(impersonation){
    const operator=currentMAccount(),id=impersonation.operatorEmployeeId??'invalid-legacy-session';
    let state:ReturnType<typeof readProviderState>;try{state=readProviderState();}catch{state={schema:1,revision:0,systemEmployeeIds:[],roles:[],employees:[],logs:[]};}
    const valid=!!operator?.enabled&&operator.employeeId===id&&canProviderEnter(impersonation.merchantId,impersonation.storeId)&&getMerchantById(impersonation.merchantId)?.status==='active';
    const account:BrandAccount={id,name:operator?.employeeName??'服务商员工',email:operator?.loginEmail??impersonation.operatorEmail,enabled:valid,admin:valid&&state.systemEmployeeIds.includes(id),password:''};
    const bindings=state.employees.find(e=>e.employeeId===id)?.bindings??[];
    return {merchantId:impersonation.merchantId,account,state:{schema:1,version:state.revision,employeeAuthorization:'roles-only',merchantId:impersonation.merchantId,accounts:[account],roles:state.roles,employees:[{id,name:account.name,email:account.email,status:valid?'enabled':'disabled',overrides:{},bindings}],logs:[]}};
  }
  const email=(getAuthenticatedEmail()??'').toLowerCase();
  if (!email) return null;
  const snap=getEnterpriseMerchantSnapshot();
  for (const merchant of snap.merchants) {

    const state=readBrandAccess(merchant.merchantId);
    const explicit=state.accounts.find(a=>a.email.toLowerCase()===email);
    const active=merchant.status==='active';
    if (explicit) return {merchantId:merchant.merchantId,account:active?explicit:{...explicit,enabled:false},state};
    // Preserve existing primary Admins. New brands require explicit account provisioning.
    if (!merchant.accountProvisioningRequired && merchant.primaryAdminEmail?.toLowerCase()===email && !wasReplacedAdminEmail(state,email)) return {merchantId:merchant.merchantId,state,account:{id:`admin:${merchant.merchantId}`,name:'品牌 Admin',email,enabled:active,admin:true,password:''}};
  }
  return null;
}

export function authorizeBrandManagement(id:string,source:'m-platform'|'merchant'): string {
  const principal=currentBrandPrincipal();
  if(source==='m-platform'&&!(requireProviderBrandTarget(id)))throw Error('当前员工未获准管理此品牌。');
  if (source==='merchant' && (!principal || principal.merchantId!==id || !principal.account.admin || !principal.account.enabled)) throw Error('仅当前品牌 Admin 可以管理所属门店与账号。');
  if (source==='m-platform' && !location.hash.startsWith('#/m-platform/')) throw Error('请从 M 平台进入品牌管理。');
  return source==='merchant' ? principal!.account.email : getAuthenticatedEmail()??'M 平台运营';
}

export function saveBrandAccess(next:BrandAccessState,expected:number,actor:string,action:string,context?:AdminAuditContext):BrandAccessState {
  const current=readBrandAccess(next.merchantId);
  assertBrandVersion(current.version,expected);
  const {catalog,ceiling}=brandCatalog(next.merchantId);
  validateCenterState(next,catalog.resources);
  const stores=new Set(brandStores(next.merchantId).map(s=>s.id));
  const emails=new Set<string>();
  const merchant=getMerchantById(next.merchantId);
  const legacyAdmin=!merchant?.accountProvisioningRequired && !!merchant?.primaryAdminEmail && !wasReplacedAdminEmail(current,merchant.primaryAdminEmail) && !next.accounts.some(a=>a.email.toLowerCase()===merchant.primaryAdminEmail!.toLowerCase());
  if(next.accounts.some(a=>!a.invitation) && !next.accounts.some(a=>a.admin&&a.enabled) && !legacyAdmin)throw Error('必须保留至少一名已启用的品牌 Admin。');
  for (const account of next.accounts) {
    const before=current.accounts.find(item=>item.id===account.id);
    if(before?.admin&&before.email!==account.email&&
      !(context?.accountId===account.id&&context.operation==='invite-correct')) {
      throw Error('仅可更正已撤销或已过期的邀请邮箱。');
    }
    if (!account.name.trim() || account.name.length>30 || !/^[^\s@]+@menusifu\.(cn|com)$/i.test(account.email)) throw Error('请填写姓名及有效的 Menusifu 邮箱。');
    if (emails.has(account.email.toLowerCase())) throw Error('品牌账号邮箱重复。');
    emails.add(account.email.toLowerCase());
    if(account.invitation&&(account.enabled||!account.admin||account.password))throw Error('邀请账号须在接受邀请后启用。');
    if (!account.invitation&&account.password.length<6) throw Error('账号密码至少 6 位。');
    for (const m of getEnterpriseMerchantSnapshot().merchants) {
      if (m.merchantId===next.merchantId) continue;
      if (m.primaryAdminEmail?.toLowerCase()===account.email.toLowerCase() || readBrandAccess(m.merchantId).accounts.some(a=>a.email.toLowerCase()===account.email.toLowerCase())) throw Error('该邮箱已属于其他品牌，请使用独立账号。');
    }
  }
  for (const role of next.roles) {
    const old=current.roles.find(r=>r.id===role.id);
    for (const [key,value] of Object.entries(role.grants)) if (value!=='hidden' && !ceiling.has(key) && old?.grants[key]!==value) throw Error('角色不能新增品牌未开通的权限。');
  }
  for (const employee of next.employees) for (const b of employee.bindings) if (b.scope.mode!=='stores' || b.scope.ids.some(id=>!stores.has(id))) throw Error('角色生效范围必须为当前品牌所属门店。');
  for (const role of current.roles) if (!next.roles.some(r=>r.id===role.id) && next.employees.some(e=>e.bindings.some(b=>b.roleId===role.id))) throw Error('角色仍被账号使用，不能删除。');
  let facts:BrandChangeFacts|undefined;
  if(context){
    const before=current.accounts.find(a=>a.id===context.accountId),after=next.accounts.find(a=>a.id===context.accountId);
    if(!after)throw Error('管理员不存在。');
    if(['profile','invite-correct'].includes(context.operation)&&merchant?.status==='closed')throw Error('品牌已关闭，无法修改管理员资料。');
    if(context.operation==='profile'&&before&&before.email!==after.email)throw Error('已有账号的登录邮箱为只读。');
    if(context.operation==='invite-correct'&&(!canCorrectBrandAdminInvitation(before)||!after.invitation||after.invitation.revoked||Date.parse(after.invitation.expiresAt)<=Date.now()))throw Error('仅可更正已撤销或已过期的邀请。');

    const fields:BrandChangeFacts['fields']=[];
    if(!before||before.name!==after.name)fields.push({name:'姓名',before:before?.name??'未开通',after:after.name});
    if(!before||before.email!==after.email)fields.push({name:'登录账号',before:before?.email??'未开通',after:after.email});
    const label=(account?:BrandAccount)=>!account?'未开通':account.invitation?account.invitation.revoked?'邀请已撤销':Date.parse(account.invitation.expiresAt)<=Date.now()?'邀请已过期':'待接受邀请':account.enabled?'已启用':'已停用';
    if(label(before)!==label(after))fields.push({name:'账号状态',before:label(before),after:label(after)});
    if(context.operation==='resend'||context.operation==='invite'||context.operation==='invite-correct')fields.push({name:'邀请有效期',before:before?.invitation?.expiresAt?new Date(before.invitation.expiresAt).toLocaleString('zh-CN'):'—',after:new Date(after.invitation!.expiresAt).toLocaleString('zh-CN')});
    if(context.operation==='password'&&before&&wasOpenedByEmail(current,before))throw Error('此账号须通过邮箱重设密码。');
    if(context.operation==='email-reset-request'||context.operation==='email-reset-complete'){
      if(!before||before.invitation||!wasOpenedByEmail(current,before))throw Error('此账号不支持邮箱重置。');
      if(context.operation==='email-reset-request'){
        if(!after.passwordReset||after.password!==before.password)throw Error('重置请求无效。');
        fields.push({name:'邮箱重置请求',before:'—',after:'已创建演示重置请求'});
      }else{
        if(!before.passwordReset||Date.parse(before.passwordReset.expiresAt)<=Date.now()||after.passwordReset)throw Error('重置请求已失效，请重新发送。');
      }
    }
    if(context.operation==='password'||context.operation==='email-reset-complete')fields.push({name:'登录密码',before:'不展示密码',after:'已重设（旧密码失效，不记录密码内容）'});
    if(!fields.length)return current;
    facts={category:'品牌管理员',title:({invite:'创建邮箱邀请',resend:'重发邮箱邀请',revoke:'撤销邮箱邀请',accept:'接受邮箱邀请','email-reset-request':'创建邮箱重置请求','email-reset-complete':'完成邮箱密码重置','invite-correct':'更正并重发邮箱邀请'} as Partial<Record<AdminAuditContext['operation'],string>>)[context.operation]??(context.operation==='create'?'开通管理员':context.operation==='password'?'重设管理员密码':context.operation==='enable'?'启用管理员':context.operation==='disable'?'停用管理员':'修改管理员资料'),source:context.source,target:`${after.name} · ${after.email}`,fields};
  }
  const saved=structuredClone(next);
  saved.version=expected+1;
  saved.logs=[{id:crypto.randomUUID(),at:new Date().toISOString(),actor,objectId:next.merchantId,action,facts,before:JSON.stringify({roles:current.roles.map(r=>({id:r.id,name:r.name,grants:r.grants})),accounts:current.accounts.map(({password,...a})=>a),employees:current.employees}),after:JSON.stringify({roles:next.roles.map(r=>({id:r.id,name:r.name,grants:r.grants})),accounts:next.accounts.map(({password,...a})=>a),employees:next.employees})},...current.logs];
  localStorage.setItem(brandAccessKey(saved.merchantId),JSON.stringify(saved));
  window.dispatchEvent(new CustomEvent('menusifu:brand-access-changed'));
  return saved;
}

export function recordBrandSuccessfulLogin(email:string):void {
 for(const m of getEnterpriseMerchantSnapshot().merchants){
  if(m.status!=='active')continue;const state=readBrandAccess(m.merchantId),a=state.accounts.find(a=>a.email.toLowerCase()===email.trim().toLowerCase());
  if(a?.enabled){a.lastLoginAt=new Date().toISOString();localStorage.setItem(brandAccessKey(m.merchantId),JSON.stringify(state));recordMerchantFirstLogin(m.merchantId);break;}
  if(!a&&!m.accountProvisioningRequired&&m.primaryAdminEmail?.toLowerCase()===email.trim().toLowerCase()&&!wasReplacedAdminEmail(state,email.trim())){recordMerchantFirstLogin(m.merchantId);break;}
 }
}
export function validateBrandLogin(email:string,password:string):string|null|undefined {
  for (const merchant of getEnterpriseMerchantSnapshot().merchants) {
    const state=readBrandAccess(merchant.merchantId);
    const account=state.accounts.find(a=>a.email.toLowerCase()===email.trim().toLowerCase());
    if ((account||merchant.primaryAdminEmail?.toLowerCase()===email.trim().toLowerCase())&&merchant.status!=='active')return merchant.status==='onboarding'||merchant.status==='draft'?'该品牌待启用，请联系平台运营。':merchant.status==='closed'?'该品牌已关闭，无法登录。':'该品牌服务已暂停，请联系平台运营。';
    if (account) {
      if(account.invitation)return '该账号尚未接受邮箱邀请。';
      if (!account.enabled) return '该账号已停用，请联系品牌 Admin。';
      if (merchant.status!=='active') return '该品牌当前状态不允许登录。';
      return account.password===password ? null : '密码不正确';
    }
    if (merchant.accountProvisioningRequired && merchant.primaryAdminEmail?.toLowerCase()===email.trim().toLowerCase()) return '请先在品牌详情开通登录账号。';
  }
  return getEnterpriseMerchantSnapshot().merchants.some(merchant=>wasReplacedAdminEmail(readBrandAccess(merchant.merchantId),email.trim()))?'该邮箱已解除绑定，请使用当前登录邮箱。':undefined;
}

interface Runtime {p:Principal;catalog:Catalog;ceiling:Set<string>;all:Store[];storeIds:string[];caps:Map<string,Set<string>>;brandPerspective:boolean;values:Map<string,Access>;session?:UserSessionContext;paths:Map<string,boolean>}
// Cache directory construction only. Account/grant/state evaluation remains per turn.
let runtimeDirectory:{locale:string;catalog:Catalog}|undefined;
const runtimeKeyMaps=new WeakMap<Catalog,Map<string,Set<string>>>();
function runtimeCatalog():Catalog{
 const locale=getUiLocale();if(runtimeDirectory?.locale===locale)return runtimeDirectory.catalog;
 return (runtimeDirectory={locale,catalog:buildCenterCatalog()}).catalog;
}
export function mappedRuntimeKeys(raw:Set<string>,catalog:Catalog):Set<string>{
 let cache=runtimeKeyMaps.get(catalog);if(!cache){cache=new Map();runtimeKeyMaps.set(catalog,cache);}
 const key=brandMenuRouteVersion()+':'+JSON.stringify([...raw].sort());const found=cache.get(key);if(found)return found;
 const result=centerKeysForRaw(raw,catalog);if(cache.size>=128)cache.clear();cache.set(key,result);return result;
}
let runtimeTick:Runtime|undefined;
function brandRuntime():Runtime|undefined {
  const p=currentBrandPrincipal();
  if (!p) return undefined;
  if(runtimeTick)return runtimeTick;
  const {catalog,ceiling}=brandCatalog(p.merchantId,runtimeCatalog());
  const all=brandStores(p.merchantId);
  const perspective=localStorage.getItem('sidebar-nav-layout-preset-v1')==='store' ? 'store' : sessionStorage.getItem('menusifu:chain-data-perspective-v1')??'brand';
  const lockedStore=readActiveImpersonation()?.storeId;
  const store=lockedStore||sessionStorage.getItem('header-scope-filter-store') || sessionStorage.getItem('menusifu:chain-anchor-store-v1');
  const storeIds=store ? [store] : brandAccountStores(p.state,p.account,all);
  const platformOpen = platformOpenPageKeys(catalog);
  const caps=new Map(all.map(s=>{
    const storeKeys = mappedRuntimeKeys(new Set(getStoreCapability(s.id)?.enabledKeys??[]),catalog);
    return [s.id, new Set([...storeKeys, ...platformOpen])];
  }));
  return runtimeTick={p,catalog,ceiling,all,storeIds,caps,brandPerspective:!lockedStore&&perspective!=='store',values:new Map(),paths:new Map()};
}
export function currentBrandAccess(key:string):Access|undefined {
  const ctx=brandRuntime();if(!ctx)return undefined;
  if(ctx.values.has(key))return ctx.values.get(key);
  const {p,catalog,ceiling,all,storeIds,caps,brandPerspective}=ctx;
  let value:Access;
  if(readActiveImpersonation()){
    value=!p.account.enabled||!ceiling.has(key)?'hidden':currentProviderAccess(p.merchantId,brandPerspective?undefined:storeIds[0],key,catalog.resources);
    if(!brandPerspective&&(storeIds.length!==1||!caps.get(storeIds[0])?.has(key)))value='hidden';
  }else value=resolveBrandAccess(p.state,p.account,storeIds,key,all,catalog.resources,ceiling,caps,brandPerspective);
  ctx.values.set(key,value);return value;
}
export function buildBrandSessionContext():UserSessionContext|null {
  const runtime=brandRuntime();if(!runtime)return null;
  if(runtime.session)return runtime.session;
  const {p,catalog}=runtime;
  const selection:UserSessionContext['permissionSnapshot']={};
  for(const node of buildPermissionResourceIndex().byKey.values()){
    const key=node.level===1?`module:${node.moduleId}`:node.level===2&&node.path?pageKey(node.path):node.level===4&&node.path&&node.seq!=null?settingKey(node.path,node.seq):'';
    const value=key&&catalog.resources.has(key)?currentBrandAccess(key):'hidden';
    selection[node.key]={enabled:value!=='hidden',display:value!=='hidden',l4EditMode:value==='edit'?'editable':'display-only'};
  }
  // The brand's store management is an administrative entry, not a business-menu grant.
  selection['brand-store-list']={enabled:p.account.enabled&&!readActiveImpersonation()?.storeId&&(!readActiveImpersonation()||p.account.admin),display:p.account.enabled&&!readActiveImpersonation()?.storeId&&(!readActiveImpersonation()||p.account.admin)};
  return runtime.session={employeeId:p.account.id,employeeName:p.account.name,email:p.account.email,orgTier:'chain',roleIds:p.account.admin?['brand-admin']:p.state.employees.find(e=>e.id===p.account.id)?.bindings.map(b=>b.roleId)??['brand-unassigned'],storeAccess:{mode:'stores',ids:readActiveImpersonation()?.storeId?[readActiveImpersonation()!.storeId!]:brandAccountStores(p.state,p.account,runtime.all)},permissionSnapshot:selection,builtAt:new Date().toISOString()};
}

export function isBrandPathAllowed(path:string):boolean {
  const runtime=brandRuntime();
  if (!runtime) return true;
  const {p,catalog}=runtime;
  path=path.split('?')[0]!;
  if(!p.account.enabled)return path==='/login';
  if (isMerchantServiceCenterPath(path)) return p.account.admin;
  if (isNavHomePath(path) || path==='/login' || path==='/onboarding') return true;
  if (path.startsWith('/brand-stores/')&&readActiveImpersonation()&&!p.account.admin)return false;
  if (path.startsWith('/brand-stores/')) return !readActiveImpersonation()?.storeId && p.account.enabled && (p.account.admin || path==='/brand-stores/list' || path==='/brand-stores/overview');
  if(runtime.paths.has(path))return runtime.paths.get(path)!;
  const pages=[...catalog.resources.values()].filter(r=>r.type==='page' && r.path && (path===r.path || path.startsWith(r.path+'/'))).sort((a,b)=>b.path!.length-a.path!.length);
  const allowed=!!pages[0] && currentBrandAccess(pages[0].key)!=='hidden';
  runtime.paths.set(path,allowed);return allowed;
}

export function brandStoresForPath(ids:string[],path:string):string[] {
  const ctx=brandRuntime();if(!ctx)return ids;
  const {p,catalog,all,ceiling,caps}=ctx;
  if(readActiveImpersonation()?.storeId)ids=ids.filter(id=>id===readActiveImpersonation()!.storeId);
  if(p.account.admin)return ids;
  const pages=[...catalog.resources.values()].filter(r=>r.type==='page'&&r.path&&(path===r.path||path.startsWith(r.path+'/'))).sort((a,b)=>b.path!.length-a.path!.length);
  if(path.startsWith('/brand-stores/'))return ids;
  if(!pages[0])return [];
  return ids.filter(id=>resolveBrandAccess(p.state,p.account,[id],pages[0]!.key,all,catalog.resources,ceiling,caps,false)!=='hidden');
}

export function applyBrandOperationAccess(path:string):void {
  if (!currentBrandPrincipal()) return;
  for (const [registered,actions] of Object.entries(additionalPageActions)) {
    if (path!==registered && !path.startsWith(registered+'/')) continue;
    for (const action of actions) {
      const value=currentBrandAccess(actionKey(registered,action.id));
      if (value==='edit') continue;
      for (const attr of [action.control,...(action.relatedControls??[])]) {
        if (!/^data-[\w-]+$/.test(attr)) continue;
        document.querySelectorAll<HTMLElement>(`[${attr}]`).forEach(el=>{el.setAttribute('disabled','');el.setAttribute('aria-disabled','true');el.title='暂无操作权限';});
      }
    }
  }
}

let runtimeGuardsBound=false;
export function bindBrandRuntimeGuards():void {
  if(runtimeGuardsBound)return;runtimeGuardsBound=true;
  const guard=(event:Event)=>{
    if(!currentBrandPrincipal())return;
    const target=event.target instanceof Element?event.target:null;if(!target)return;
    const path=location.hash.replace(/^#/,'').split('?')[0]||'/home';
    let denied=!isBrandPathAllowed(path);
    const row=target.closest('[data-module-setting-row-seq]');
    const toggle=target.closest('[data-module-setting-toggle]');
    const seq=Number(toggle?.getAttribute('data-module-setting-toggle')??row?.getAttribute('data-module-setting-row-seq'));
    const base=getModuleSettingsBasePath(path);
    if(base && Number.isFinite(seq) && seq>0 && currentBrandAccess(settingKey(base,seq))!=='edit')denied=true;
    for(const [registered,actions] of Object.entries(additionalPageActions)){
      if(path!==registered&&!path.startsWith(registered+'/'))continue;
      for(const action of actions){
        const attributes=[action.control,...action.relatedControls??[],...(action.relatedSources??[]).map(p=>p.control)].filter(a=>/^data-[\w-]+$/.test(a));
        if(attributes.some(attr=>target.closest(`[${attr}]`))&&currentBrandAccess(actionKey(registered,action.id))!=='edit')denied=true;
      }
    }
    if(denied){event.preventDefault();event.stopImmediatePropagation();}
  };
  document.addEventListener('click',guard,true);
  document.addEventListener('beforeinput',guard,true);
  document.addEventListener('submit',guard,true);
  document.addEventListener('change',guard,true);
}

installBrandAccessRuntime({providerHasAnyMenu,recordBrandSuccessfulLogin,currentBrandPrincipal,buildBrandSessionContext,validateBrandLogin,isBrandPathAllowed,brandStoresForPath,brandStores,brandIdentity,brandPrimaryAdminEmail});

export function providerHasAnyMenu(brandId:string,storeId?:string):boolean {
 try{const catalog=runtimeCatalog(),ceiling=brandCatalog(brandId,catalog).ceiling,storeCeiling=storeId?mappedRuntimeKeys(new Set(getStoreCapability(storeId)?.enabledKeys??[]),catalog):undefined;
 return [...catalog.resources.values()].some(r=>r.type==='page'&&!r.compatibilityOnly&&ceiling.has(r.key)&&(!storeCeiling||storeCeiling.has(r.key))&&currentProviderAccess(brandId,storeId,r.key,catalog.resources)!=='hidden');}catch{return false;}
}
