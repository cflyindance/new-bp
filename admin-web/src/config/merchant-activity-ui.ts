import { storeBusinessStatusFilter } from './store-business-status-filter';
import { activityManagementLinks } from './activity-management-links';
import './merchant-activity.css';
import { brandListBuildingIcon } from './brand-management-list';
import { activityContextPath, splitActivityContext, scopedActivityStores, canonicalActivityContext, type ActivityContext } from './merchant-activity-context';
import { getMerchantById, getStoreById, getStoreOperatingStatus } from './enterprise-merchant-store';
import { merchantDetailHref, storeDetailHref } from './enterprise-merchant-scope';
import { mCanVisit } from '../permissions/m-platform-runtime';
import { MERCHANT_ACTIVITY_TITLE } from '../permissions/m-platform-catalog';
import {
  PRODUCT_LINES, STATUS_LABELS, currentBindings, dateNumber, devicesForScope, periodOrders,
  shiftDate, summarizeActivity, validatePeriod,
  type ActivityMetrics, type ActivityPeriod, type ActivityScope, type ActivityStatus,
} from "./merchant-activity-domain";
import { activityDemoData as data, activityDemoOrders as resolved, refreshActivityDemoData } from "./merchant-activity-data";

import { ACTIVITY_PATH, activityScopeHref, parseActivityScope } from './merchant-activity-drilldown';
export { ACTIVITY_PATH } from './merchant-activity-drilldown';
export function isActivityPath(path: string): boolean { return path === ACTIVITY_PATH || path.startsWith(ACTIVITY_PATH + "/"); }
const state = {
  period: { start: shiftDate(data.asOf, -6), end: data.asOf } as ActivityPeriod,
  quick: "7", merchant: "", query: "", status: "", operatingStatus: "",
  searchDraft: null as string | null,
  rootScroll: 0, drawerScroll: 0, openStoreId: "", returnStoreId: "", returnEntry: "name", focusAfter: "", wasOpen: false,
  inlineScope: null as ActivityScope | null,
  filterDraft: null as Record<string, string> | null, periodDraft: null as Record<string, string> | null,
};
const esc = (value: string) => value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const n = (value: number | null) => value === null ? "—" : value.toLocaleString("zh-CN");
const time = (value: string | null) => value ? esc(value.slice(0, 16).replace("T", " ")) : "—";
let activeContext: ActivityContext | null = null;
let contextKey = '';
let activeEmbedded = false;
let releaseEmbeddedModal: (() => void) | null = null;
// One navigation listener per module; local drawer actions never change the hash.
window.addEventListener('hashchange', () => { state.inlineScope = null; releaseEmbeddedModal?.(); }, true);
function lockEmbeddedModal(dialog: HTMLElement, scrollHost: HTMLElement): () => void {
  const previousOverflow = scrollHost.style.overflow;
  const background: { element: HTMLElement; inert: boolean }[] = [];
  let branch: HTMLElement = dialog.closest<HTMLElement>('.ma-drawer-backdrop') ?? dialog;
  while (branch.parentElement) {
    const parent = branch.parentElement;
    for (const sibling of [...parent.children]) {
      if (sibling === branch || !(sibling instanceof HTMLElement)) continue;
      background.push({ element: sibling, inert: sibling.inert });
      sibling.inert = true;
    }
    if (parent === document.body) break;
    branch = parent;
  }
  scrollHost.style.overflow = 'hidden';
  let locked = true;
  const observer = new MutationObserver(() => {
    if (!dialog.isConnected) { state.inlineScope = null; release(); }
  });
  const release = () => {
    if (!locked) return;
    locked = false; observer.disconnect();
    scrollHost.style.overflow = previousOverflow;
    for (const item of background) item.element.inert = item.inert;
    if (releaseEmbeddedModal === release) releaseEmbeddedModal = null;
  };
  observer.observe(document.body, { childList: true, subtree: true });
  return release;
}
const href = (scope?: ActivityScope) => activityScopeHref(scope, activeContext);
function contextHeader(embedded: boolean): string {
  if (!activeContext) return '';
  const { kind, id } = activeContext;
  const entity = kind === 'brand' ? getMerchantById(id) : getStoreById(id);
  const target = kind === 'brand' ? merchantDetailHref(id, 'usage') : storeDetailHref(id, 'usage');
  const fallbackName = kind === 'brand' ? data.stores.find(s => s.merchantId === id)?.merchantName : data.stores.find(s => s.id === id)?.name;
  return `<section class="ma-context" data-activity-browse><div><strong>${kind === 'brand' ? '品牌' : '门店'}使用情况 · ${esc(entity?.name ?? fallbackName ?? id)}</strong><p>仅统计当前${kind === 'brand' ? '品牌所属门店' : '门店'}，使用与系统使用分析相同的统计口径。</p></div><div class="ma-context-links">${embedded ? `<a class="ma-link" href="${href()}">打开详细分析</a>` : entity && mCanVisit(target.slice(1)) ? `<a class="ma-link" href="${target}">返回${kind === 'brand' ? '品牌' : '门店'}使用情况</a>` : ''}<a class="ma-link" href="#${ACTIVITY_PATH}">查看全局分析</a></div></section>`;
}
const badge = (status: ActivityStatus) => '<span class="ma-badge ma-' + status + '">' + STATUS_LABELS[status] + "</span>";
function neverNote(scope: ActivityScope): string {
  const store = data.stores.find(s => s.id === scope.storeId)!;
  const binding = scope.deviceId ? currentBindings(data, scope)[0] : undefined;
  const start = binding?.from.slice(0, 10) ?? store.openedOn;
  return (scope.deviceId ? "演示绑定 " : "演示开通 ") + (dateNumber(data.asOf) - dateNumber(start)) + " 天，尚未点单";
}
const parsedScope = (path: string) => parseActivityScope(path, data);
export function activityPageTitle(path: string): { title: string; module: string } | null {
  return isActivityPath(path) ? { title: MERCHANT_ACTIVITY_TITLE, module: "系统使用分析" } : null;
}
function metrics(scope: ActivityScope): ActivityMetrics { return summarizeActivity(data, resolved, scope, state.period); }
function summaryCards(items: { label: string; value: string; note: string }[]): string {
  return '<div class="ma-cards">' + items.map(item => '<div class="ma-card"><span>' + item.label +
    '</span><strong>' + item.value + '</strong><small>' + item.note + "</small></div>").join("") + "</div>";
}
function metricCells(m: ActivityMetrics): string {
  return '<td class="ma-number">' + n(m.count) + '</td><td class="ma-number">' + n(m.paid) +
    '</td><td class="ma-number">' + n(m.cancelled) + '</td><td class="ma-number">' + n(m.activeDays) +
    '</td><td class="ma-number">' + (m.dailyAverage === null ? "—" : m.dailyAverage.toFixed(1)) +
    '</td><td class="ma-nowrap">' + time(m.latest) + '</td><td class="ma-number">' + n(m.daysSince) + "</td>";
}
const metricHeaders = '<th class="ma-number">点单数</th><th class="ma-number">支付完成</th><th class="ma-number">取消数</th><th class="ma-number">有订单天数</th><th class="ma-number">日均点单</th><th>最近点单时间</th><th class="ma-number ma-wrap-header">连续无订单天数</th>';
const brandUsage = () => activeEmbedded && activeContext?.kind === "brand";
const usageSearchIcon = '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/></svg>';
const usageCalendarIcon = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4m8-4v4M4 10h16M8 14h3m2 0h3m-8 3h3"/></svg>';

function usageStatusOptions(): string {
  const all = brandUsage() ? '活跃状态' : '全部状态';
  return `<option value="">${all}</option>` + (Object.entries(STATUS_LABELS) as [ActivityStatus, string][])
    .filter(([id]) => id !== 'unconfigured')
    .map(([id,label]) => `<option value="${id}"${state.status === id ? ' selected' : ''}>${label}</option>`).join('');
}

function dateControls(): string {
  const quick = [["1", brandUsage() ? "今天" : "今日"], ["7", "近 7 天"], ["30", "近 30 天"]];
  const quickButtons = `<div class="ma-segment" role="group" aria-label="快捷日期">${quick.map(([id,label]) =>
    `<button type="button" data-ma-quick="${id}" aria-pressed="${state.quick === id}">${label}</button>`).join('')}</div>`;
  const dateFields = `<label>开始日期<input aria-label="开始日期" name="start" type="date" min="${shiftDate(data.asOf,-89)}" max="${data.asOf}" value="${state.period.start}" required></label>
    <span class="ma-date-separator" aria-hidden="true">至</span><label>结束日期<input aria-label="结束日期" name="end" type="date" min="${shiftDate(data.asOf,-89)}" max="${data.asOf}" value="${state.period.end}" required></label>
    <button class="ma-primary" type="submit">${!activeEmbedded || brandUsage() ? '应用' : '查询'}</button><p class="ma-form-error" data-ma-date-error role="alert" hidden></p>`;
  const dateMenu = (className: string) => `<details class="${className}" data-ma-date-details>
    <summary aria-label="统计期间 ${state.period.start} 至 ${state.period.end}">${usageCalendarIcon}<span>${state.period.start}</span><span aria-hidden="true">→</span><span>${state.period.end}</span></summary>
    <form class="ma-period" data-ma-form>${dateFields}</form>
  </details>`;
  if (!activeEmbedded) {
    const { start, end } = state.period;
    const sameYear = start.slice(0, 4) === end.slice(0, 4);
    const shortDate = (date: string) => (sameYear ? date.slice(5) : date).replaceAll('-', '/');
    const range = start === end ? shortDate(start) : shortDate(start) + '–' + shortDate(end);
    const preset = quick.find(([id]) => id === state.quick)?.[1];
    const periodLabel = '统计期间 ' + start + ' 至 ' + end;
    return `<button type="button" class="ma-toolbar-trigger ma-toolbar-date" popovertarget="ma-period-panel"
      aria-label="${periodLabel}" title="${periodLabel}">${usageCalendarIcon}
      <span class="ma-date-wide">${preset ? preset + ' · ' : ''}${range}</span>
      <span class="ma-date-short">${preset ?? range}</span>
    </button>
    <div class="ma-toolbar-popover ma-date-popup" id="ma-period-panel" popover="auto">
      ${quickButtons}
      <form class="ma-period" aria-label="自定义统计期间" data-ma-form>${dateFields}</form>
    </div>`;
  }
  if (brandUsage()) return `<div class="brand-usage-filters" data-activity-browse>
    ${dateMenu('brand-usage-date')}
    ${quickButtons}
    <form id="brand-usage-filter-form" data-ma-filter-form>${storeBusinessStatusFilter(state.operatingStatus)}</form>
    <button type="button" class="brand-usage-reset" data-ma-reset><span aria-hidden="true">⟳</span> 重置</button>
  </div>`;
  return `<form class="ma-period" data-ma-form data-activity-browse><span class="ma-field-caption">统计期间</span>${quickButtons}<div class="ma-date-range">${dateFields}</div></form>`;
}

function storeSearchInput(value: string): string {
  return `<input name="query" aria-label="搜索门店或品牌" placeholder="门店名称 / MID / 品牌名称" maxlength="80" value="${esc(value)}">`;
}

function storeSearchControls(): string {
  const query = state.searchDraft ?? state.query;
  return `<form class="brand-list-search ma-toolbar-search" role="search" aria-label="门店搜索" data-ma-search-form>
    ${storeSearchInput(query)}
    <button type="button" data-ma-clear-search aria-label="清除搜索" title="清除搜索"${query || state.query ? '' : ' hidden'}>×</button>
    <button type="submit" aria-label="搜索" title="搜索">${usageSearchIcon}</button>
  </form>`;
}

function filterControls(): string {
  const merchants = [...new Map(data.stores.map(store => [store.merchantId, store.merchantName])).entries()];
  const brand = activeContext ? '' : `<label>所属品牌<select name="merchant" aria-label="所属品牌">
    <option value="">全部品牌</option>${merchants.map(([id, name]) =>
      `<option value="${esc(id)}"${state.merchant === id ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select></label>`;
  const status = `<label>活跃状态<select name="status" aria-label="活跃状态">${usageStatusOptions()}</select></label>`;
  if (activeEmbedded) return `<form class="ma-filters" data-ma-filter-form data-activity-browse>
    ${brand}${status}
    <label class="ma-search">门店／品牌${storeSearchInput(state.query)}</label>
    <button type="submit">筛选</button>
    <button type="button" data-ma-reset><span>重置筛选</span></button>
  </form>`;

  const count = Number(!!state.merchant) + Number(!!state.status);
  return `<button type="button" class="ma-toolbar-trigger ma-toolbar-filter" popovertarget="ma-filter-panel"
    aria-label="${count ? '筛选，已应用 ' + count + ' 项' : '筛选'}">筛选${count ? `<span class="ma-filter-count" aria-hidden="true">${count}</span>` : ''}</button>
    <form class="ma-filters ma-toolbar-popover ma-filter-popup" id="ma-filter-panel" popover="auto" aria-label="门店筛选" data-ma-filter-form>
      ${brand}${status}
      <div class="ma-filter-actions">
        <button type="button" data-ma-clear-filters>清除</button>
        <button type="submit" class="ma-primary">应用</button>
      </div>
    </form>`;
}

function brandUsageCharts(storeIds: Set<string>): string {
  const orders = periodOrders(resolved, state.period).filter(order => storeIds.has(order.storeId));
  const days = new Map<string, number>();
  const channels = new Map<string, number>();
  for (const order of orders) {
    const day = order.submittedAt.slice(0, 10);
    const channel = order.binding?.line;
    days.set(day, (days.get(day) ?? 0) + 1);
    if (channel) channels.set(channel, (channels.get(channel) ?? 0) + 1);
  }
  const range = Array.from({length: dateNumber(state.period.end)-dateNumber(state.period.start)+1}, (_, index) => shiftDate(state.period.start,index));
  const maxDay = Math.max(1,...days.values());
  const maxChannel = Math.max(1,...channels.values());
  const bars = range.map(day => {
    const count = days.get(day) ?? 0;
    return `<span title="${day} · ${count} 单" style="--bar:${count/maxDay*100}%"></span>`;
  }).join("");
  const lines = PRODUCT_LINES.map(line => {
    const count = channels.get(line) ?? 0;
    return `<div><span>${line}</span><i aria-hidden="true" style="--bar:${count/maxChannel*100}%"></i><strong>${count}</strong></div>`;
  }).join("");
  return `<div class="brand-usage-charts">
    <section class="ma-panel"><header><h3>点单趋势</h3><small>${state.period.start} 至 ${state.period.end}</small></header>
      <div class="brand-usage-bars" role="img" aria-label="期间每日点单趋势，共 ${orders.length} 单">${bars}</div>
      <div class="brand-usage-axis"><span>${state.period.start}</span><span>${state.period.end}</span></div>
    </section>
    <section class="ma-panel"><h3>产线点单分布</h3><div class="brand-usage-lines">${lines}</div></section>
  </div>`;
}
function rootPage(): string {
  const brandSummary = brandUsage();
  const candidates = scopedActivityStores(data, activeContext);
  const emptyContext = activeContext && !candidates.length;
  const controls = activeEmbedded
    ? (!brandSummary && !emptyContext ? filterControls() : '')
    : `<div class="ma-toolbar" data-activity-browse>${dateControls()}${emptyContext ? '' : storeSearchControls() + filterControls()}</div>`;
  if (emptyContext) return controls + '<section class="ma-panel ma-empty" data-usage-empty><h3>暂无使用数据</h3><p>当前品牌或门店暂无使用数据。数据接入后，可在此查看活跃情况。</p></section>';
  const operatingStatus = (id:string) => {
    const profile=getStoreById(id);
    return profile?getStoreOperatingStatus(profile).status:'unknown';
  };
  const stores = candidates.filter(s => (!state.merchant || s.merchantId === state.merchant) &&
    (!state.query || (brandSummary ? [s.name,s.id] : [s.name+s.id+s.merchantName]).some(value=>value.toLowerCase().includes(state.query.toLowerCase()))) &&
    (!brandSummary || !state.operatingStatus || operatingStatus(s.id) === state.operatingStatus) &&
    (!state.status || metrics({ storeId: s.id }).status === state.status));
  const rows = stores.map(s => ({ store: s, m: metrics({ storeId: s.id }) }));
  const complete = rows.filter(row => row.m.count !== null);
  const count = complete.reduce((sum, row) => sum + row.m.count!, 0);
  const errors = rows.length - complete.length;
  const active = rows.filter(row => row.m.status === "active").length;
  const follow = rows.filter(row => ["recent", "suspected", "long"].includes(row.m.status)).length;
  const table = rows.map(({ store, m }) => {
    const profile=brandSummary?getStoreById(store.id):undefined;
    const location=brandSummary?`<td class="brand-usage-location">${esc(profile?.address?.trim()||'—')}<small>${esc(profile?.postalCode?.trim()||'—')}</small></td>`:'';
    const name = `<a class="ma-link" data-ma-entry="name" href="${href({ storeId: store.id })}">${esc(store.name)}</a>
      <small>${brandSummary ? '' : esc(store.merchantName) + ' · '}${esc(store.id)}</small>`;
    const identity = activeEmbedded ? name
      : `<div class="ma-identity"><span class="brand-avatar">${brandListBuildingIcon}</span><div>${name}</div></div>`;
    return '<tr data-ma-store="' + store.id + '"><td>' + identity + '</td>' + location + '<td>' +
    badge(m.status) + (m.status === "never" ? '<small>' + neverNote({ storeId: store.id }) + '</small>' : '') + '</td>' + (brandSummary
    ? `<td class="ma-number">${n(m.count)}</td><td class="ma-number">${n(m.paid)} / ${n(m.cancelled)}</td><td class="ma-number">${n(m.activeDays)}</td><td class="ma-number">${m.dailyAverage===null?'—':m.dailyAverage.toFixed(1)}</td><td>${time(m.latest)}</td>`
    : metricCells(m)) + '<td class="ma-number">' + m.boundDevices + ' / ' + n(m.usedDevices) +
    '</td>' + (brandSummary ? '' : '<td><div class="ma-list-actions"><a class="ma-link ma-nowrap" data-ma-entry="detail" href="' + href({ storeId: store.id }) + '">查看详情 →</a>' + activityManagementLinks(store, activeEmbedded ? activeContext?.kind === 'brand' ? 'both' : activeContext?.kind : undefined) + '</div></td>') + '</tr>';}).join("");
  const brandMetrics = brandSummary ? (() => {
    const ids = new Set(complete.map(item => item.store.id));
    const allIds = new Set(rows.map(item => item.store.id));
    const bound = new Set([...allIds].flatMap(storeId=>currentBindings(data,{storeId}).map(binding=>binding.deviceId)));
    const used = new Set(periodOrders(resolved,state.period).filter(order=>ids.has(order.storeId)&&order.binding).map(order=>order.binding!.deviceId));
    return summaryCards([
      { label: "当前筛选门店", value: String(rows.length), note: "" },
      { label: "期间点单数", value: n(count), note: errors ? errors + " 家数据异常未计入" : "" },
      { label: "绑定 / 有订单设备", value: bound.size + " / " + used.size, note: "" },
    ]) + brandUsageCharts(ids);
  })() : summaryCards([
    { label: "门店", value: String(rows.length), note: "当前筛选范围" },
    { label: "活跃门店", value: String(active), note: "最近点单距今 0～6 天" },
    { label: "需关注门店", value: String(follow), note: "最近点单距今 ≥7 天" },
    { label: "期间点单数", value: n(count), note: errors ? "已知合计 · " + errors + " 家数据异常未计入" : "按业务订单去重" },
  ]);
  const storeFilters = `<div class="brand-usage-store-filters" data-activity-browse><select form="brand-usage-filter-form" name="status" aria-label="活跃状态">${usageStatusOptions()}</select><div class="brand-usage-search"><button type="submit" form="brand-usage-filter-form" aria-label="搜索门店">${usageSearchIcon}</button><input type="search" form="brand-usage-filter-form" name="query" aria-label="搜索门店名称或 MID" placeholder="搜索门店名称或 MID" maxlength="80" value="${esc(state.query)}"></div></div>`;
  const headers = brandSummary ? '<th>点单数</th><th>支付 / 取消</th><th>有订单天数</th><th>日均点单</th><th>最近点单</th>' : metricHeaders;
  return controls+brandMetrics+`<section class="ma-panel${brandSummary?' brand-usage-table':''}"><div class="ma-panel-title"><div><h3 data-ma-list-title tabindex="-1">门店使用情况</h3></div>${brandSummary?storeFilters:`<span>${rows.length} 家门店</span>`}</div>
    <div class="ma-table-wrap"><table><thead><tr><th>${brandSummary?'门店':'门店／品牌'}</th>${brandSummary?'<th scope="col">地址 / 邮编</th>':''}<th>当前活跃状态</th>${headers}<th class="ma-number ma-wrap-header">绑定 / 有订单设备</th>${brandSummary?'':'<th>操作</th>'}</tr></thead>
    <tbody>${table||`<tr><td colspan="${brandSummary?9:11}" class="ma-empty">没有符合筛选条件的门店，请调整${activeEmbedded ? '条件或重置筛选' : '关键词或筛选'}。</td></tr>`}</tbody></table></div></section>`;

}
function scopeSummary(scope: ActivityScope): string {
  const m = metrics(scope);
  return summaryCards([
    { label: "当前活跃状态", value: badge(m.status), note: m.status === "never" ? neverNote(scope) : "始终按统计截至日期判断" },
    { label: "期间点单数", value: n(m.count), note: "支付完成 " + n(m.paid) + " · 取消 " + n(m.cancelled) },
    { label: "有订单天数", value: n(m.activeDays), note: "日均 " + (m.dailyAverage === null ? "—" : m.dailyAverage.toFixed(1)) + " 单" },
    { label: "绑定 / 有订单设备", value: m.boundDevices + " / " + n(m.usedDevices), note: "当前绑定中无订单 " + n(m.unusedDevices) + " 台" },
  ]);
}
function lineOverview(scope: ActivityScope): string {
  return '<div class="ma-line-overview" aria-label="各产线使用汇总">' + PRODUCT_LINES.map(line => {
    const row = metrics({ storeId: scope.storeId, line });
    return '<a data-activity-browse class="ma-line-card" href="' + href({ storeId: scope.storeId, line }) + '"><span>' + line + '</span>' + badge(row.status) +
      '<strong>' + n(row.count) + '<small> 点单</small></strong><small>绑定设备 ' + row.boundDevices + ' · 有订单设备 ' + n(row.usedDevices) + '</small></a>';
  }).join('') + '</div>';
}
function devicesPage(scope: ActivityScope): string {
  const selected = { storeId: scope.storeId, line: scope.line };
  const devices = devicesForScope(data, resolved, selected, state.period);
  const rows = devices.map(device => {
    const deviceScope = { ...selected, deviceId: device.id };
    const m = metrics(deviceScope), bindings = currentBindings(data, deviceScope);
    return '<tr><td>' + esc(device.name) + '<small>' + esc(device.id) + '</small></td><td>' +
      (bindings.length ? bindings.map(b => esc(b.licenseId)).join('<br>') : '历史绑定') + '</td><td>' +
      (bindings.length ? [...new Set(bindings.map(b => b.line))].map(esc).join(' / ') : '历史绑定') + '</td><td>' + badge(m.status) + '</td>' + metricCells(m) + '</tr>';
  }).join('');
  return '<section class="ma-panel"><div class="ma-panel-title"><h3>' + (scope.line ? esc(scope.line) + ' · 设备' : '全部产线 · 设备') + '</h3><span>' + devices.length +
    ' 台设备</span></div><div class="ma-table-wrap"><table><thead><tr><th>点单设备／设备 ID</th><th>当前 License</th><th>当前产线</th><th>当前活跃状态</th>' + metricHeaders +
    '</tr></thead><tbody>' + (rows || '<tr><td colspan="11" class="ma-empty">当前范围暂无绑定设备，期间也没有可识别的设备订单。</td></tr>') + '</tbody></table></div></section>';
}
function storeDrawer(scope: ActivityScope): string {
  const store = data.stores.find(s => s.id === scope.storeId)!, m = metrics({ storeId: scope.storeId });
  const selected = { storeId: scope.storeId, line: scope.line };
  const tabs = [undefined, ...PRODUCT_LINES].map(line => '<a role="tab" data-ma-line-tab="' + (line ?? '') + '" aria-selected="' + (scope.line === line) +
    '" aria-controls="ma-drawer-content" href="' + href({ storeId: scope.storeId, line }) + '">' + (line ?? '全部产线') + '</a>').join('');
  return '<div class="ma-drawer-backdrop" data-activity-browse><section class="ma-store-drawer" role="dialog" aria-modal="true" aria-labelledby="ma-drawer-title" tabindex="-1">' +
    '<header class="ma-drawer-heading"><div><p>门店详情</p><h2 id="ma-drawer-title">' + esc(store.name) + '</h2><div class="ma-drawer-context"><span>' + esc(store.merchantName) + '</span>' + badge(m.status) +
    activityManagementLinks(store, activeEmbedded ? activeContext?.kind === 'brand' ? 'both' : activeContext?.kind : undefined) + '<span>最近点单 ' + time(m.latest) + '</span></div><p>统计期间：' + state.period.start + ' 至 ' + state.period.end + '</p></div>' +
    '<button type="button" data-ma-drawer-close aria-label="关闭门店详情">关闭 ×</button></header>' +
    '<div class="ma-drawer-tabs" role="tablist" aria-label="查看产线">' + tabs + '</div><div class="ma-drawer-body" id="ma-drawer-content" role="tabpanel" aria-label="' + (scope.line ?? '全部产线') + '">' +
    (store.quality === 'error' ? '<p class="ma-error-note" role="alert">该门店订单数据不可用，指标显示“—”，不作为真实零订单。</p>' : '') + scopeSummary(selected) +
    (!scope.line ? lineOverview(scope) : '') + devicesPage(scope) + '</div></section></div>';
}
export function renderActivityPage(path: string, embedded = false): string {
  const previousAsOf = data.asOf;
  refreshActivityDemoData();
  if (data.asOf !== previousAsOf && state.quick) {
    state.period = { start: shiftDate(data.asOf, 1 - Number(state.quick)), end: data.asOf };
    state.periodDraft = null;
  }
  const route = splitActivityContext(path);
  const nextContext = canonicalActivityContext(data, route?.context ?? null);
  const nextKey = nextContext ? `${nextContext.kind}:${nextContext.id}` : '';
  if (nextKey !== contextKey) {
    state.filterDraft = null; state.periodDraft = null; state.searchDraft = null; state.merchant = ''; state.status = ''; state.operatingStatus = ''; state.query = '';
    state.rootScroll = 0; state.drawerScroll = 0; state.wasOpen = false; state.openStoreId = ''; state.inlineScope = null; contextKey = nextKey;
  }
  activeContext = nextContext;
  if (activeEmbedded !== embedded) { state.inlineScope = null; state.searchDraft = null; }
  activeEmbedded = embedded;
  let scope = parsedScope(path);
  if (scope !== undefined && embedded) {
    if (state.inlineScope) state.inlineScope = parsedScope(activityScopeHref(state.inlineScope, activeContext).slice(1)) ?? null;
    scope = state.inlineScope;
  }
  if (scope === undefined) return '<section class="ma-page"><h2>未找到演示页面</h2><a class="ma-link" href="' + (route ? href() : '#' + ACTIVITY_PATH) + '">返回分析列表</a></section>';
  return '<div class="ma-page" data-ma-page' + (embedded ? ' data-activity-embedded="true"' : '') + '><div data-ma-background' + (scope ? ' inert' : '') + '>' + contextHeader(embedded) + (embedded ? dateControls() : '') + rootPage() +
    (brandUsage() ? '' : '<section class="ma-rules"><strong>活跃判定</strong><p>最近点单距今 0～6 天：活跃；7～13 天：近期未使用；14～29 天：疑似停用；≥30 天：长期未使用。从未点单：尚未使用。</p>' +
    '<p>点单量按成功提交的业务订单去重，取消单仍计入；草稿不计入。跨设备收款不改变点单来源。状态按截至日期判断，查询期间只影响订单及使用频率指标。</p><p>绑定设备按截至日期统计；有订单设备按查询期间统计，可能包含历史绑定设备。不同产线的设备数可能包含同一台跨产线使用设备，门店总设备数按设备 ID 去重。</p></section>') + '</div>' + (scope ? storeDrawer(scope) : '') + '</div>';
}
export function bindActivityPage(onMount: () => void, pagePath = location.hash.slice(1)): void {
  const root = document.querySelector<HTMLElement>("[data-ma-page]");
  if (!root) return;
  releaseEmbeddedModal?.();
  const embedded = root.dataset.activityEmbedded === 'true';
  const scrollHost = embedded ? root.closest<HTMLElement>('[data-merchant-usage]')?.parentElement ?? root : root.closest<HTMLElement>('[data-activity-scroll-host]') ?? root;
  const searchForm = root.querySelector<HTMLFormElement>('[data-ma-search-form]');
  const searchInput = searchForm?.querySelector<HTMLInputElement>('[name=query]');
  const filterForm = root.querySelector<HTMLFormElement>('[data-ma-filter-form]');
  const saveSearchDraft = () => {
    if (searchInput) state.searchDraft = searchInput.value === state.query ? null : searchInput.value;
  };
  const refresh = (focusSelector: string) => {
    onMount();
    if (!embedded) document.querySelector<HTMLElement>('[data-ma-page] ' + focusSelector)?.focus({ preventScroll: true });
  };
  const dateTrigger = '[popovertarget="ma-period-panel"]';
  const filterTrigger = '[popovertarget="ma-filter-panel"]';
  for (const panel of root.querySelectorAll<HTMLElement>('.ma-toolbar-popover')) {
    const isDate = panel.id === 'ma-period-panel';
    const trigger = root.querySelector<HTMLButtonElement>(isDate ? dateTrigger : filterTrigger);
    panel.addEventListener('beforetoggle', event => {
      if ((event as ToggleEvent).newState === 'closed') {
        if (!isDate) filterForm?.reset();
        return;
      }
      if (!trigger) return;
      const bounds = trigger.getBoundingClientRect();
      const edge = isDate ? bounds.left : window.innerWidth - bounds.right;
      panel.style.setProperty('--ma-popup-edge', Math.max(12, Math.min(edge, window.innerWidth - 200)) + 'px');
      panel.style.setProperty('--ma-popup-top', Math.min(bounds.bottom + 8, window.innerHeight - 140) + 'px');
    });
  }
  if (searchForm && searchInput) {
    const clear = searchForm.querySelector<HTMLButtonElement>('[data-ma-clear-search]')!;
    searchInput.addEventListener('input', () => { clear.hidden = !searchInput.value && !state.query; });
    clear.addEventListener('click', () => { searchInput.value = ''; searchForm.requestSubmit(); });
    searchForm.addEventListener('submit', event => {
      event.preventDefault();
      state.periodDraft = saveDraft('[data-ma-form]');
      state.searchDraft = null;
      state.query = searchInput.value.trim();
      refresh('[data-ma-search-form] input');
    });
  }
  root.querySelector('[data-ma-clear-filters]')?.addEventListener('click', () => {
    filterForm?.querySelectorAll('select').forEach(select => { select.value = ''; });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-ma-quick]").forEach(button => button.addEventListener("click", () => {
    state.periodDraft = null;
    state.quick = button.dataset.maQuick!;
    state.period = { start: shiftDate(data.asOf, 1 - Number(state.quick)), end: data.asOf };
    saveSearchDraft();
    refresh(dateTrigger);
  }));
  root.querySelector<HTMLFormElement>("[data-ma-form]")?.addEventListener("submit", event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget as HTMLFormElement);
    const period = { start: String(form.get("start") ?? ""), end: String(form.get("end") ?? "") };
    const error = validatePeriod(period, data.asOf);
    const note = root.querySelector<HTMLElement>("[data-ma-date-error]")!;
    if (error) { note.hidden = false; note.textContent = error; return; }
    state.periodDraft = null; state.period = period; state.quick = "";
    saveSearchDraft();
    refresh(dateTrigger);
  });
  filterForm?.addEventListener("submit", event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget as HTMLFormElement);
    state.filterDraft = null;
    state.merchant = String(form.get("merchant") ?? "");
    state.status = String(form.get("status") ?? "");
    if (embedded) {
      state.operatingStatus = String(form.get("operatingStatus") ?? "");
      state.query = String(form.get("query") ?? "").trim();
    } else {
      state.periodDraft = saveDraft('[data-ma-form]');
      saveSearchDraft();
    }
    refresh(filterTrigger);
  });
  const brandFilter = root.querySelector<HTMLFormElement>('#brand-usage-filter-form');
  if (brandFilter) {
    for (const field of Array.from(brandFilter.elements)) {
      if (field instanceof HTMLSelectElement) field.addEventListener('change',()=>brandFilter.requestSubmit());
    }
  }
  root.querySelector<HTMLInputElement>('[form="brand-usage-filter-form"][name=query]')?.addEventListener('search',event=>{
    if (!(event.currentTarget as HTMLInputElement).value && state.query) brandFilter?.requestSubmit();
  });
  const dates = root.querySelector<HTMLDetailsElement>('[data-ma-date-details]');
  dates?.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||!dates.open)return;
    event.preventDefault();dates.open=false;dates.querySelector('summary')?.focus();
  });
  root.querySelector("[data-ma-reset]")?.addEventListener("click", () => {
    state.filterDraft = null; state.merchant = ""; state.status = ""; state.operatingStatus = ""; state.query = "";
    if (brandFilter) {
      state.periodDraft = null; state.quick = "7";
      state.period = {start:shiftDate(data.asOf,-6),end:data.asOf};
    }
    onMount();
  });
  const scope = embedded ? state.inlineScope : parsedScope(pagePath);
  const dialog = root.querySelector<HTMLElement>('.ma-store-drawer');
  const body = root.querySelector<HTMLElement>('.ma-drawer-body');
  const restoreDraft = (selector: string, draft: Record<string, string> | null) => {
    if (!draft) return;
    const form = root.querySelector<HTMLFormElement>(selector);
    for (const [name, value] of Object.entries(draft)) {
      const control = form?.elements.namedItem(name);
      if (control instanceof HTMLInputElement || control instanceof HTMLSelectElement) control.value = value;
    }
  };
  if (embedded) restoreDraft('[data-ma-filter-form]', state.filterDraft);
  restoreDraft('[data-ma-form]', state.periodDraft);
  scrollHost.scrollTop = state.rootScroll;
  if (dialog) {
    if (embedded) releaseEmbeddedModal = lockEmbeddedModal(dialog, scrollHost);
    else scrollHost.style.overflow = 'hidden';
  }
  scrollHost.addEventListener('scroll', () => { if (!dialog) state.rootScroll = scrollHost.scrollTop; });
  const saveDraft = (selector: string) => { const form = root.querySelector<HTMLFormElement>(selector); return form ? Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, String(value)])) : null; };
  root.addEventListener('click', event => {
    const anchor = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
    if (!anchor || !anchor.hash.startsWith('#' + ACTIVITY_PATH)) return;
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (!dialog) {
      state.rootScroll = scrollHost.scrollTop;
      if (embedded) state.filterDraft = saveDraft('[data-ma-filter-form]');
      state.periodDraft = saveDraft('[data-ma-form]');
      saveSearchDraft();
      state.returnStoreId = parsedScope(anchor.hash.slice(1))?.storeId ?? '';
      state.returnEntry = anchor.dataset.maEntry ?? 'name';
      state.drawerScroll = 0; state.focusAfter = '';
    } else if (anchor.matches('[data-ma-line-tab],.ma-line-card')) {
      state.drawerScroll = 0;
      const next = parsedScope(anchor.hash.slice(1));
      state.focusAfter = '[data-ma-line-tab="' + CSS.escape(next?.line ?? '') + '"]';
    }
    const target = parsedScope(anchor.hash.slice(1));
    if (embedded && target) {
      event.preventDefault(); event.stopPropagation();
      const checked = parsedScope(activityScopeHref(target, activeContext).slice(1));
      if (!checked) return;
      state.inlineScope = checked;
      onMount();
    }
  });
  const closeDrawer = () => {
    state.focusAfter = '';
    if (embedded) { state.inlineScope = null; onMount(); }
    else location.hash = activityContextPath(activeContext);
  };
  root.querySelector('[data-ma-drawer-close]')?.addEventListener('click', closeDrawer);
  root.querySelector('.ma-drawer-backdrop')?.addEventListener('click', event => {
    if (event.target === event.currentTarget) closeDrawer();
  });
  if (dialog && scope) {
    if (state.openStoreId !== scope.storeId) { state.drawerScroll = 0; state.focusAfter = ''; }
    state.openStoreId = scope.storeId; state.returnStoreId = scope.storeId; state.wasOpen = true;
    if (body) { body.scrollTop = state.drawerScroll; body.addEventListener('scroll', () => { state.drawerScroll = body.scrollTop; }); }
    (state.focusAfter ? dialog.querySelector<HTMLElement>(state.focusAfter) : null)?.focus({ preventScroll: true });
    if (!dialog.contains(document.activeElement)) dialog.querySelector<HTMLElement>('[data-ma-drawer-close]')?.focus({ preventScroll: true });
    dialog.querySelectorAll<HTMLElement>('[role=tab]').forEach(tab => { tab.tabIndex = tab.getAttribute('aria-selected') === 'true' ? 0 : -1; });
    dialog.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeDrawer(); return; }
      const target = event.target as HTMLElement;
      if (target.matches('[role=tab]') && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        const tabs = [...dialog.querySelectorAll<HTMLAnchorElement>('[role=tab]')];
        const index = tabs.indexOf(target as HTMLAnchorElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowLeft' ? -1 : 1) + tabs.length) % tabs.length;
        tabs[next]?.click(); return;
      }
      if (event.key !== 'Tab') return;
      const controls = [...dialog.querySelectorAll<HTMLElement>('a[href],button,input,select,textarea,[tabindex]')]
        .filter(control => control.tabIndex >= 0 && !control.hasAttribute('disabled') && control.getClientRects().length > 0);
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    });
  } else if (state.wasOpen) {
    state.wasOpen = false; state.openStoreId = ''; state.drawerScroll = 0;
    const trigger = root.querySelector<HTMLElement>('[data-ma-store="' + CSS.escape(state.returnStoreId) + '"] [data-ma-entry="' + CSS.escape(state.returnEntry) + '"]') ?? root.querySelector<HTMLElement>('[data-ma-list-title],[data-ma-filter-form] input,[data-ma-form] button');
    trigger?.focus({ preventScroll: true });
  }

}
