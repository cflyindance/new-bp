import {
  brandListBuildingIcon, brandListResetIcon, brandListSearchIcon, renderBrandListThemeButton,
} from '../config/brand-management-list';
import { NAV_MODULE_ICONS } from '../config/nav-module-icons';
import './usage-analysis.css';
import { decorationUsageDemo } from './usage-analysis-demo';
import {
  buildUsageRows, rowCovered, selectUsage, summarizeUsage, usageSchemeKey, USAGE_CHANNELS, USAGE_PRICING, USAGE_SOURCES,
  type UsageFilters, type UsageRow,
} from './usage-analysis-domain';
import type { Release } from './domain';
import { bindUsageTabs, esc, optionHtml, renderUsageFilter, renderUsageTabs } from './usage-analysis-controls';
import { bindAssetView, renderAssetView } from './usage-assets-ui';
import { DECORATION_USAGE_PATH, DECORATION_USAGE_TITLE } from '../permissions/m-platform-catalog';
const PAGE_SIZE = 8;
const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const unique = (values: readonly string[]) => [...new Set(values)];
function formatTime(timestamp: number, timeZone?: string): string {
  const parts = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', timeZone, hourCycle: 'h23',
  }).formatToParts(timestamp);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day} ${values.hour}:${values.minute}`;
}

const primaryFilters = ['channel', 'coverage', 'pricing', 'source'] as const;
const advancedFilters = ['scheme'] as const;
type VisibleFilter = typeof primaryFilters[number] | typeof advancedFilters[number];

const filterLabels: Record<VisibleFilter, string> = {
  channel: '产线', scheme: '装修方案',
  pricing: '收费属性', source: '模板来源', coverage: '装修覆盖',
};

export function isDecorationUsagePath(path: string): boolean {
  return path.split('?')[0] === DECORATION_USAGE_PATH;
}

function renderFilters(keys: readonly VisibleFilter[]): string {
  return keys.map(key => renderUsageFilter(key, filterLabels[key])).join('');
}

export function renderDecorationUsage(): string {
  return `<section class="brand-list-card du-page" data-decoration-usage aria-label="${DECORATION_USAGE_TITLE}">
    <h1 id="main-content" tabindex="-1" class="sr-only">${DECORATION_USAGE_TITLE}</h1>
    <div class="du-view" id="du-brand-view" role="tabpanel" aria-labelledby="du-brand-view-tab">
    <form class="brand-list-filters" aria-label="装修使用筛选">
      <div class="brand-list-toolbar du-brand-toolbar">
        <label class="brand-list-search">${brandListSearchIcon}<span class="sr-only">搜索</span>
          <input name="keyword" type="search" placeholder="商家、品牌、门店或 MID" autocomplete="off">
        </label>
        ${renderFilters(primaryFilters)}
        <button type="button" class="brand-date-trigger du-more-filters" aria-expanded="false" aria-controls="du-advanced-filters" data-du-more-filters>
          <span>更多筛选</span><span class="du-filter-count" data-du-filter-count hidden></span>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        <div class="du-filter-actions">
          <button type="submit" class="brand-create-button">查询</button>
          <button type="reset" class="brand-list-reset">${brandListResetIcon}<span>重置</span></button>
        </div>
        <div class="brand-toolbar-actions">
          ${renderBrandListThemeButton()}
          ${renderUsageTabs('品牌装修视角', [
            ['du-brand-view', '品牌门店', NAV_MODULE_ICONS.storeMgmt],
            ['du-asset-view', '套件模板', NAV_MODULE_ICONS.inventory],
          ])}
        </div>
      </div>
      <div id="du-advanced-filters" class="brand-list-filter-row du-advanced-filters" role="group" aria-label="更多筛选条件" hidden>
        ${renderFilters(advancedFilters)}
      </div>
      <div class="du-applied-filters" data-du-applied-filters role="group" aria-label="已应用的更多筛选" hidden></div>
    </form>
    <section class="du-overview" aria-label="覆盖概览" data-du-overview></section>
    <section class="du-results" aria-labelledby="du-results-title">
      <header class="du-results-header">
        <h2 id="du-results-title">使用明细</h2>
        <p class="du-data-status"><span>演示数据</span> <time data-du-at></time> <span>终端生效待确认</span></p>
      </header>
      <div class="brand-list-table-scroll du-table-wrap" role="region" aria-labelledby="du-results-title" tabindex="0">
        <table class="brand-management-table du-table du-brand-table">
          <colgroup><col><col><col><col><col><col><col></colgroup>
          <thead><tr><th scope="col">品牌</th><th scope="col">门店</th><th scope="col">产线</th>
          <th scope="col">生效状态</th><th scope="col">日常装修</th><th scope="col">当前限时装修</th>
          <th scope="col">使用的套件</th></tr></thead>
          <tbody data-du-rows></tbody>
        </table>
      </div>
      <div class="du-pagination">
        <span data-du-count role="status"></span>
        <nav aria-label="使用明细分页">
          <button type="button" class="du-button" data-du-prev>上一页</button>
          <span data-du-page-number></span>
          <button type="button" class="du-button" data-du-next>下一页</button>
        </nav>
      </div>
    </section>
    </div>
    ${renderAssetView()}
    <dialog class="du-drawer" aria-labelledby="du-detail-title" data-du-drawer></dialog>
  </section>`;
}

function filterOptions(rows: UsageRow[]): Record<VisibleFilter, Iterable<readonly [string, string]>> {
  return {
    channel: Object.entries(USAGE_CHANNELS),
    scheme: new Map(rows.flatMap(row => [row.daily, row.activity].flatMap(release => release
      && row.pages.some(page => page.release === release)
      ? [[usageSchemeKey(row, release), row.brand.name + ' · ' + USAGE_CHANNELS[row.channel] + ' · ' + release.snapshot.name] as const]
      : []))),
    pricing: Object.entries(USAGE_PRICING),
    source: Object.entries(USAGE_SOURCES),
    coverage: [['covered', '使用装修'], ['system', '仅系统默认']],
  };
}

function renderOverview(summary: ReturnType<typeof summarizeUsage>): string {
  const metric = (label: string, count: number) => `<div class="du-metric">
    <h2>${label}</h2><strong>${count}</strong><span class="du-metric-note">${label === '覆盖品牌' ? '个品牌' : '家门店'}</span>
  </div>`;
  return metric('覆盖品牌', summary.brands) + metric('覆盖门店', summary.stores)
    + summary.coverage.map(({ channel, numerator, denominator }) => {
      const rate = denominator ? new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 1 })
        .format(numerator / denominator) : '—';
      const progress = denominator
        ? `<span class="brand-progress-track" aria-hidden="true"><span style="width:${numerator / denominator * 100}%"></span></span>` : '';
      return `<div class="du-metric"><h2>${USAGE_CHANNELS[channel]} 覆盖率</h2>
        <strong>${rate}</strong><span class="du-metric-note">${denominator ? `${numerator} / ${denominator} 家` : '无适用门店'}</span>
        ${progress}
      </div>`;
    }).join('') + metric('收费套件使用', summary.paid) + metric('AI 模板使用', summary.ai)
    + metric('参考图模板使用', summary.reference);
}

function planCell(release?: Release): string {
  return release ? `${esc(release.snapshot.name)}<small>V${release.version}</small>` : '<span class="du-muted">—</span>';
}

function statusMarkup(row: UsageRow): string {
  const covered = rowCovered(row);
  return `<span class="brand-service-status du-status" data-state="${covered ? 'expected' : 'system'}">
    <i aria-hidden="true"></i>${covered ? '按规则应生效' : '仅系统默认'}</span>`;
}

function renderRow(row: UsageRow, index: number): string {
  const suites = unique(row.pages.flatMap(page => page.suite ? [page.suite.name] : []));
  const labels = [
    row.pages.some(page => page.pricing === 'paid') && '收费套件',
    row.pages.some(page => page.source === 'ai') && 'AI 模板',
    row.pages.some(page => page.source === 'reference') && '参考图模板',
  ].filter(Boolean).join(' · ');
  return `<tr><td>
    <span class="brand-name-link"><span class="brand-avatar">${brandListBuildingIcon}</span>
      <span class="brand-name-text"><strong title="${esc(row.brand.name)}">${esc(row.brand.name)}</strong>
        <small>${esc(row.brand.merchant)}</small></span></span>
    </td>
    <td><button type="button" class="du-link" data-du-detail="${index}"
      aria-label="查看${esc(row.store.name)} ${USAGE_CHANNELS[row.channel]} 页面明细">${esc(row.store.name)}</button>
      <small>${esc(row.store.mid)} · ${esc(row.store.region)}</small></td>
    <td>${USAGE_CHANNELS[row.channel]}</td><td>${statusMarkup(row)}</td>
    <td>${planCell(row.daily)}</td><td>${planCell(row.activity)}</td>
    <td>${suites.length ? suites.map(name => `<span class="brand-count du-suite">${esc(name)}</span>`).join('')
      : '<span class="du-muted">—</span>'}${labels ? `<small>${labels}</small>` : ''}</td></tr>`;
}

function detailContent(row: UsageRow, hasBack: boolean): string {
  const { daily, activity } = row;
  const baseSuites = unique([daily, activity].flatMap(release => release?.snapshot.pageSuite
    ? [`${release.snapshot.pageSuite.name} V${release.snapshot.pageSuite.version}`] : []));
  const window = activity?.rules?.starts !== undefined && activity.rules.ends !== undefined
    ? `${formatTime(activity.rules.starts, row.store.timezone)} – ${formatTime(activity.rules.ends, row.store.timezone)}` : '—';
  return `<header class="du-drawer-title">
    ${hasBack ? '<button class="du-button" type="button" aria-label="返回套件模板使用明细" data-du-back-to-assets>←</button>' : ''}
    <button class="du-button" type="button" aria-label="关闭" data-du-close autofocus>×</button>
    <div><h2 id="du-detail-title">${esc(row.store.name)} · ${USAGE_CHANNELS[row.channel]}</h2>
      <p>${esc(row.brand.name)} · MID ${esc(row.store.mid)} · ${esc(row.store.region)}</p></div>
  </header>
  <div class="du-drawer-body">
    <dl class="du-details">
      <div><dt>生效状态</dt><dd>${statusMarkup(row)}</dd></div>
      <div><dt>终端确认</dt><dd>无回执</dd></div>
      <div><dt>日常装修</dt><dd>${planCell(daily)}</dd></div>
      <div><dt>当前限时装修</dt><dd>${planCell(activity)}</dd></div>
      <div><dt>限时有效期（门店时间）</dt><dd>${window}</dd></div>
      <div><dt>基底套件</dt><dd>${esc(baseSuites.join('、') || '—')}</dd></div>
      <div><dt>已授权套件（品牌 × 产线）</dt><dd>${esc(row.entitlements.join('、') || '—')}</dd></div>
    </dl>
    <h3 id="du-detail-pages">页面使用明细</h3>
    <div class="du-table-wrap" role="region" aria-labelledby="du-detail-pages" tabindex="0">
      <table class="brand-management-table du-table du-page-table"><thead><tr><th scope="col">页面</th><th scope="col">方案版本</th>
      <th scope="col">模板来源</th><th scope="col">套件／模板</th><th scope="col">收费属性</th></tr></thead>
      <tbody>${row.pages.map(page => {
        const templateVersion = page.templateVersion ?? page.suite?.version;
        const authorization = page.suite?.authorized === true ? '已获授权' : page.suite?.authorized === false ? '未获授权' : '';
        return `<tr><th scope="row">${esc(page.label)}</th><td>${planCell(page.release)}</td><td>${USAGE_SOURCES[page.source]}</td>
          <td>${esc(page.template)}${templateVersion ? `<small>模板 V${templateVersion}</small>` : ''}</td>
          <td>${page.pricing ? USAGE_PRICING[page.pricing] : '—'}${authorization ? `<small>${authorization}</small>` : ''}</td></tr>`;
      }).join('')}</tbody></table>
    </div>
  </div>`;
}

function readFilters(values: FormData): UsageFilters {
  const value = (key: VisibleFilter | 'keyword') => String(values.get(key) ?? '');
  return {
    keyword: value('keyword'), brand: '', region: '', channel: value('channel'),
    scheme: value('scheme'), suite: '', pricing: value('pricing'), source: value('source'), coverage: value('coverage'),
  };
}

export function bindDecorationUsage(): void {
  const root = document.querySelector<HTMLElement>('[data-decoration-usage]');
  if (!root) return;
  const brandView = root.querySelector<HTMLElement>('#du-brand-view')!;
  const form = brandView.querySelector('form')!;
  const more = form.querySelector<HTMLButtonElement>('[data-du-more-filters]')!;
  const advance = form.querySelector<HTMLElement>('#du-advanced-filters')!;
  const filterCount = more.querySelector<HTMLElement>('[data-du-filter-count]')!;
  const appliedFilters = form.querySelector<HTMLElement>('[data-du-applied-filters]')!;
  const drawer = root.querySelector('dialog')!;
  const overview = root.querySelector<HTMLElement>('[data-du-overview]')!;
  const tbody = brandView.querySelector('tbody')!;
  const count = root.querySelector<HTMLElement>('[data-du-count]')!;
  const pageNumber = root.querySelector<HTMLElement>('[data-du-page-number]')!;
  const prev = root.querySelector<HTMLButtonElement>('[data-du-prev]')!;
  const next = root.querySelector<HTMLButtonElement>('[data-du-next]')!;
  const at = Date.now();
  for (const time of root.querySelectorAll<HTMLTimeElement>('[data-du-at]')) {
    time.dateTime = new Date(at).toISOString();
    time.textContent = `统计时点 ${formatTime(at)}`;
  }
  const rows = buildUsageRows(decorationUsageDemo(at), at);
  for (const [key, choices] of Object.entries(filterOptions(rows))) {
    form.querySelector<HTMLSelectElement>(`select[name="${key}"]`)?.insertAdjacentHTML('beforeend', optionHtml(choices));
  }
  let page = 0;
  let visible: UsageRow[] = [];
  let backToAssets: (() => void) | undefined;
  const openStore = (row: UsageRow, back?: () => void) => {
    backToAssets = back;
    drawer.innerHTML = detailContent(row, !!back);
    if (drawer.open) drawer.querySelector<HTMLButtonElement>('[data-du-back-to-assets]')?.focus();
    else drawer.showModal();
  };

  const paintPage = () => {
    const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
    tbody.innerHTML = visible.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
      .map((row, index) => renderRow(row, page * PAGE_SIZE + index)).join('')
      || '<tr><td colspan="7" class="du-empty"><div class="brand-list-empty">没有符合筛选条件的门店</div></td></tr>';
    count.textContent = `${visible.length} 条门店 × 产线记录`;
    pageNumber.textContent = `${page + 1} / ${pages}`;
    prev.disabled = page === 0;
    next.disabled = page >= pages - 1;
  };
  let applied = readFilters(new FormData(form));
  const advancedField = (key: typeof advancedFilters[number]) =>
    advance.querySelector<HTMLSelectElement>(`select[name="${key}"]`)!;
  const paintAppliedFilters = () => {
    const active = advancedFilters.filter(key => applied[key]);
    filterCount.hidden = !active.length;
    filterCount.textContent = String(active.length);
    appliedFilters.hidden = !advance.hidden || !active.length;
    appliedFilters.innerHTML = active.map(key => {
      const value = [...advancedField(key).options].find(option => option.value === applied[key])?.label ?? applied[key];
      const label = `${filterLabels[key]} · ${value}`;
      return `<button type="button" class="du-applied-filter" data-du-clear-filter="${key}" aria-label="清除${esc(label)}">
        <span>${esc(label)}</span><span aria-hidden="true">×</span></button>`;
    }).join('');
  };
  const setAdvancedOpen = (open: boolean) => {
    if (!open) {
      for (const key of advancedFilters) advancedField(key).value = applied[key];
      if (advance.contains(document.activeElement)) more.focus();
    }
    advance.hidden = !open;
    more.setAttribute('aria-expanded', String(open));
    paintAppliedFilters();
  };
  const query = (filters: UsageFilters) => {
    applied = filters;
    const { eligible, matched } = selectUsage(rows, filters);
    visible = matched;
    page = 0;
    overview.innerHTML = renderOverview(summarizeUsage(eligible, matched, filters));
    paintPage();
    paintAppliedFilters();
  };
  more.addEventListener('click', () => setAdvancedOpen(advance.hidden));
  appliedFilters.addEventListener('click', event => {
    const button = (event.target as Element).closest('[data-du-clear-filter]');
    const key = advancedFilters.find(name => name === button?.getAttribute('data-du-clear-filter'));
    if (!key) return;
    advancedField(key).value = '';
    query({ ...applied, [key]: '' });
    (appliedFilters.querySelector('button') ?? more).focus();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    query(readFilters(new FormData(form)));
    setAdvancedOpen(false);
  });
  form.addEventListener('reset', () => {
    query(readFilters(new FormData()));
    setAdvancedOpen(false);
  });
  prev.addEventListener('click', () => { page--; paintPage(); if (prev.disabled) next.focus(); });
  next.addEventListener('click', () => { page++; paintPage(); if (next.disabled) prev.focus(); });
  tbody.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-du-detail]');
    const row = button && visible[Number(button.dataset.duDetail)];
    if (!row || drawer.open) return;
    openStore(row);
  });
  drawer.addEventListener('click', event => {
    const target = event.target as Element;
    if (target.closest('[data-du-back-to-assets]')) {
      const back = backToAssets;
      backToAssets = undefined;
      back?.();
    } else if (target.closest('[data-du-close]') || target === drawer) drawer.close();
  });
  drawer.addEventListener('close', () => { backToAssets = undefined; });
  const viewSwitch = root.querySelector<HTMLElement>('.du-view-switch')!;
  bindUsageTabs(viewSwitch, id => {
    const actions = root.querySelector(`#${id} .brand-toolbar-actions`)!;
    if (viewSwitch.parentElement !== actions) actions.append(viewSwitch);
  });
  bindAssetView(root.querySelector<HTMLElement>('#du-asset-view')!, drawer, rows, openStore);
  query(applied);
}
