import { bindFilterCapsules, renderFilterCapsule } from '../ui/admin-filter-capsules';
import {packageOnSale} from './service-package-lifecycle-domain';
import {getMerchantById,getMerchants,getStoreById} from './enterprise-merchant-store';
import {subscriptionStatusLabel,type ServicePackage,type MerchantSubscription} from './subscription-service-domain';

export type ListFilter=Record<string,string>;
let packages:ListFilter={},subscriptions:ListFilter={};
const esc=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export const subscriptionMethod=(s:MerchantSubscription)=>s.entitlementKind?({free:'免费开通',trial:'试用',paid:'付费开通',gift:'赠送'})[s.entitlementKind]:'标准订阅';
export const packageCharge=(p:ServicePackage)=>p.commercial?.chargeType??(p.priceMinor===0?'free':'paid');
export const subscriptionBrand=(s:MerchantSubscription)=>s.subjectType==='brand'?getMerchantById(s.subjectId):s.subjectType==='store'?getMerchantById(getStoreById(s.subjectId)?.merchantId??''):undefined;
export function subscriptionRemaining(s:MerchantSubscription,p:ServicePackage|undefined,now=Date.now()):string {
 if(!Number.isFinite(Date.parse(s.startAt))||(s.endAt&&!Number.isFinite(Date.parse(s.endAt))))return '—';
 const status=subscriptionStatusLabel(s,p?.status,new Date(now));
 if(status==='已作废'||status==='已停用'||status==='待生效')return status;
 if(!s.endAt)return '长期';
 const diff=Date.parse(s.endAt)-now;
 if(!Number.isFinite(diff))return '—';
 if(diff<=0)return '已到期';
 return diff<86400000?'今日到期':`剩余${Math.ceil(diff/86400000)}天`;
}
export function matchesPackage(p:ServicePackage,f:ListFilter=packages):boolean {
 return (!f.q||p.name.toLocaleLowerCase().includes(f.q.trim().toLocaleLowerCase()))&&(!f.status||(f.status==='published'?!!p.activeReleaseId:!p.activeReleaseId))&&(!f.sale||(f.sale==='on'?packageOnSale(p):f.sale==='disabled'?p.status==='disabled':p.status==='published'&&p.saleStatus==='off'))&&(!f.charge||packageCharge(p)===f.charge)&&(!f.trial||(f.trial==='yes')===!!p.commercial?.trialEnabled);
}
export function matchesSubscription(s:MerchantSubscription,p:ServicePackage|undefined,f:ListFilter=subscriptions,now=Date.now()):boolean {
 if(s.subjectType!=='brand'&&s.subjectType!=='store')return false;
 const brand=subscriptionBrand(s),store=s.subjectType==='store'?getStoreById(s.subjectId):undefined;
 const hay=[brand?.name,brand?.bid,store?.name,s.subjectId].join(' ').toLocaleLowerCase();
 const end=s.endAt?Date.parse(s.endAt):Infinity;
 const expiry=!f.expiry||(f.expiry==='long'?!s.endAt:f.expiry==='expired'?Number.isFinite(end)&&end<=now:Number.isFinite(end)&&end>now&&end<=now+Number(f.expiry)*86400000);
 return (!f.q||hay.includes(f.q.trim().toLocaleLowerCase()))&&(!f.brand||brand?.merchantId===f.brand)&&(!f.type||s.subjectType===f.type)&&(!f.package||p?.id===f.package)&&(!f.status||subscriptionStatusLabel(s,p?.status,new Date(now))===f.status)&&(!f.method||subscriptionMethod(s)===f.method)&&expiry;
}
const select = (f: ListFilter, name: string, label: string, options: [string, string][]) =>
  renderFilterCapsule(name, label, [['', '全部'], ...options], f[name]);

export function renderListFilters(kind: 'packages' | 'subscriptions', list: ServicePackage[], pageAction = ''): string {
  const filters = kind === 'packages' ? packages : subscriptions;
  const placeholder = kind === 'packages' ? '服务包名称' : '品牌名称 / 门店名称 / BID / MID';
  const brands = kind === 'subscriptions' ? getMerchants({ allEnterprises: true }).map(brand => [brand.merchantId, brand.name] as [string, string]) : [];
  const fields = kind === 'packages' ? [
    select(filters, 'status', '发布状态', [['unpublished', '未发布'], ['published', '已发布']]),
    select(filters, 'sale', '服务状态', [['on', '已上架'], ['off', '已下架'], ['disabled', '已停用']]),
    select(filters, 'charge', '收费类型', [['free', '免费'], ['paid', '收费']]),
    select(filters, 'trial', '试用政策', [['yes', '支持试用'], ['no', '不支持试用']]),
  ] : [
    select(filters, 'brand', '所属品牌', brands),
    select(filters, 'type', '主体类型', [['brand', '品牌'], ['store', '门店']]),
    select(filters, 'package', '服务包', list.map(pkg => [pkg.id, pkg.name])),
    select(filters, 'status', '订阅状态', ['待生效', '生效中', '已到期', '已停用', '已作废'].map(status => [status, status])),
    select(filters, 'method', '开通方式', ['标准订阅', '免费开通', '试用', '付费开通', '赠送'].map(method => [method, method])),
    select(filters, 'expiry', '到期范围', [['7', '未来7天'], ['30', '未来30天'], ['expired', '已到期'], ['long', '长期有效']]),
  ];
  return `<form data-service-list-filter="${kind}" class="admin-list-filters mb-4 rounded-xl border border-border bg-card p-4">
    <div class="admin-list-toolbar">
      <input class="admin-list-search" name="q" type="search" aria-label="搜索" value="${esc(filters.q)}" placeholder="${placeholder}">
      <button type="submit" class="ba-btn ba-primary">查询</button>
      <button type="reset" class="admin-filter-reset">重置</button>
      ${pageAction}
    </div>
    <div class="admin-filter-row">${fields.join('')}<span role="status" data-filter-pending class="text-xs text-muted-foreground" hidden>筛选已更改，待查询</span></div>
  </form>`;
}

export function bindListFilters(onMount: () => void): void {
  const form = document.querySelector<HTMLFormElement>('[data-service-list-filter]');
  if (!form) return;
  bindFilterCapsules(form);
  const isPackages = form.dataset.serviceListFilter === 'packages';
  const applied = isPackages ? packages : subscriptions;
  const collect = () => Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, String(value).trim()]));
  const pending = form.querySelector<HTMLElement>('[data-filter-pending]')!;
  const updatePending = () => { pending.hidden = !Object.entries(collect()).some(([key, value]) => value !== (applied[key] ?? '')); };
  form.addEventListener('input', updatePending);
  form.addEventListener('change', updatePending);
  const set = (value: ListFilter, selector: string) => {
    if (isPackages) packages = value;
    else subscriptions = value;
    onMount();
    document.querySelector<HTMLButtonElement>(`[data-service-list-filter] ${selector}`)?.focus({ preventScroll: true });
  };
  form.addEventListener('submit', event => { event.preventDefault(); set(collect(), '[type=submit]'); });
  form.addEventListener('reset', event => { event.preventDefault(); set({}, '[type=reset]'); });
}
