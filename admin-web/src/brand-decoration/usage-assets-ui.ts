import { brandListResetIcon, brandListSearchIcon, renderBrandListThemeButton } from '../config/brand-management-list';
import { bindUsageTabs, esc, optionHtml, renderUsageFilter, renderUsageTabs } from './usage-analysis-controls';
import { USAGE_CHANNELS, USAGE_PRICING, type UsageRow } from './usage-analysis-domain';
import { aggregateAssetUsage, ASSET_TYPES, assetVersion, type AssetFilters, type AssetStoreUsage, type AssetUsage } from './usage-assets';

const PAGE_SIZE = 8;
const ASSET_FILTER_LABELS = {
  channel: '产线', source: '模板类型', pricing: '收费属性', brand: '品牌', region: '地区',
} satisfies Record<Exclude<keyof AssetFilters, 'keyword'>, string>;
const DETAIL_TABS = [
  ['du-asset-brands', '使用品牌'],
  ['du-asset-stores', '使用门店'],
] as const;
type DetailTab = typeof DETAIL_TABS[number][0];
type OpenStore = (row: UsageRow, back: () => void) => void;

export function renderAssetView(): string {
  return `<section class="du-view" id="du-asset-view" role="tabpanel" aria-labelledby="du-asset-view-tab" hidden>
    <form class="brand-list-filters" aria-label="套件模板筛选">
      <div class="brand-list-toolbar">
        <label class="brand-list-search">${brandListSearchIcon}<span class="sr-only">套件或模板名称</span>
          <input type="search" name="keyword" placeholder="搜索套件或模板名称" autocomplete="off">
        </label>
        <div class="brand-toolbar-actions">
          ${renderBrandListThemeButton()}
        </div>
      </div>
      <div class="brand-list-filter-row">
        ${Object.entries(ASSET_FILTER_LABELS).map(([key, label]) => renderUsageFilter(key, label)).join('')}
        <div class="du-filter-actions">
          <button type="submit" class="brand-create-button">查询</button>
          <button type="reset" class="brand-list-reset">${brandListResetIcon}<span>重置</span></button>
        </div>
      </div>
    </form>
    <section class="du-results" aria-labelledby="du-asset-results-title">
      <header class="du-results-header">
        <h2 id="du-asset-results-title">使用明细</h2>
        <p class="du-data-status"><time data-du-at></time> <span>终端生效待确认</span></p>
      </header>
      <div class="brand-list-table-scroll du-table-wrap" role="region" aria-labelledby="du-asset-results-title" tabindex="0">
        <table class="brand-management-table du-table du-asset-table">
          <colgroup><col class="du-asset-name-col"><col><col><col><col><col></colgroup>
          <thead><tr><th scope="col">套件／模板</th><th scope="col">模板类型</th><th scope="col">产线</th>
            <th scope="col">收费属性</th><th scope="col">使用品牌</th><th scope="col">使用门店</th></tr></thead>
          <tbody data-asset-list></tbody>
        </table>
      </div>
      <div class="du-pagination">
        <span data-asset-count role="status"></span>
        <nav aria-label="套件模板分页">
          <button type="button" class="du-button" data-asset-prev>上一页</button>
          <span data-asset-page></span>
          <button type="button" class="du-button" data-asset-next>下一页</button>
        </nav>
      </div>
    </section>
  </section>`;
}

function renderAssetRow(asset: AssetUsage, index: number): string {
  return `<tr>
    <td><button type="button" class="du-link" data-asset-open="${index}" data-asset-tab="du-asset-brands">${esc(asset.name)}</button></td>
    <td>${ASSET_TYPES[asset.source]}</td><td>${USAGE_CHANNELS[asset.channel]}</td><td>${USAGE_PRICING[asset.pricing]}</td>
    <td><button type="button" class="du-link" data-asset-open="${index}" data-asset-tab="du-asset-brands"
      aria-label="查看${esc(asset.name)}的${asset.brands.length}个使用品牌">${asset.brands.length}</button></td>
    <td><button type="button" class="du-link" data-asset-open="${index}" data-asset-tab="du-asset-stores"
      aria-label="查看${esc(asset.name)}的${asset.stores.length}家使用门店">${asset.stores.length}</button></td>
  </tr>`;
}

const emptyRow = (columns: number, message: string) =>
  `<tr><td colspan="${columns}" class="du-empty"><div class="brand-list-empty">${message}</div></td></tr>`;

function renderStoreRow({ row, pages }: AssetStoreUsage, index: number): string {
  const labels = [...new Set(pages.map(page => page.label))];
  const versions = [...new Set(pages.map(page => assetVersion(page)).filter(version => version !== undefined))];
  const plans = [...new Set(pages.map(page => `${page.release!.snapshot.name} V${page.release!.version}`))];
  return `<tr>
    <td>${esc(row.brand.name)}</td>
    <td><button type="button" class="du-link" data-asset-store="${index}">${esc(row.store.name)}</button><small>MID ${esc(row.store.mid)}</small></td>
    <td>${esc(row.store.region)}</td><td>${versions.map(version => 'V' + version).join('、') || '—'}</td>
    <td>${labels.length > 3 ? `<details><summary>${labels.length} 个页面</summary><small>${esc(labels.join('、'))}</small></details>`
      : esc(labels.join('、'))}</td>
    <td>${plans.map(plan => `<div>${esc(plan)}</div>`).join('')}</td>
  </tr>`;
}

function showAssetDrawer(
  drawer: HTMLDialogElement,
  asset: AssetUsage,
  initialTab: DetailTab,
  openStore: OpenStore,
  initial = { brand: '', keyword: '' },
) {
  drawer.innerHTML = `<header class="du-drawer-title" data-asset-drawer>
    <button class="du-button" type="button" aria-label="关闭" data-du-close autofocus>×</button>
    <div><h2 id="du-detail-title">${esc(asset.name)}</h2>
      <p>${USAGE_CHANNELS[asset.channel]} · ${ASSET_TYPES[asset.source]} · ${USAGE_PRICING[asset.pricing]}</p></div>
  </header>
  <div class="du-drawer-body">
    ${renderUsageTabs('套件模板使用明细', DETAIL_TABS)}
    <section class="du-drawer-panel" id="du-asset-brands" role="tabpanel" aria-labelledby="du-asset-brands-tab">
      <div class="brand-list-table-scroll du-table-wrap" role="region" aria-label="使用品牌名单" tabindex="0">
        <table class="brand-management-table du-table du-page-table">
          <thead><tr><th scope="col">品牌</th><th scope="col">所属商家</th><th scope="col">使用门店</th></tr></thead>
          <tbody>${asset.brands.map(({ brand, storeCount }) => `<tr>
            <td>${esc(brand.name)}</td><td>${esc(brand.merchant)}</td>
            <td><button type="button" class="du-link" data-asset-brand="${esc(brand.id)}"
              aria-label="查看${esc(brand.name)}的${storeCount}家门店">${storeCount}</button></td></tr>`).join('')}</tbody>
        </table>
      </div>
    </section>
    <section class="du-drawer-panel" id="du-asset-stores" role="tabpanel" aria-labelledby="du-asset-stores-tab" hidden>
      <form class="du-store-filters" aria-label="使用门店筛选">
        <label class="brand-list-search">${brandListSearchIcon}<span class="sr-only">门店名或 MID</span>
          <input type="search" name="keyword" placeholder="搜索门店或 MID" autocomplete="off">
        </label>
        ${renderUsageFilter('brand', '全部品牌')}
        <button type="submit" class="brand-create-button">查询</button>
      </form>
      <div class="brand-list-table-scroll du-table-wrap" role="region" aria-label="使用门店名单" tabindex="0">
        <table class="brand-management-table du-table du-page-table du-asset-store-table">
          <thead><tr><th scope="col">品牌</th><th scope="col">门店／MID</th><th scope="col">地区</th>
            <th scope="col">使用版本</th><th scope="col">使用页面</th><th scope="col">装修方案</th></tr></thead>
          <tbody data-asset-store-list></tbody>
        </table>
      </div>
      <p class="du-store-count" data-asset-store-count role="status"></p>
    </section>
  </div>`;

  const selectTab = bindUsageTabs(drawer.querySelector('[role="tablist"]')!);
  const brandsPanel = drawer.querySelector<HTMLElement>('#du-asset-brands')!;
  const form = drawer.querySelector<HTMLFormElement>('.du-store-filters')!;
  const brandPicker = form.querySelector<HTMLSelectElement>('select[name="brand"]')!;
  const search = form.querySelector<HTMLInputElement>('input[name="keyword"]')!;
  const storeList = drawer.querySelector<HTMLTableSectionElement>('[data-asset-store-list]')!;
  const count = drawer.querySelector<HTMLElement>('[data-asset-store-count]')!;
  const stores = [...asset.stores].sort((a, b) => a.row.brand.name.localeCompare(b.row.brand.name, 'zh-CN')
    || a.row.store.name.localeCompare(b.row.store.name, 'zh-CN'));
  brandPicker.insertAdjacentHTML('beforeend', optionHtml(asset.brands.map(({ brand }) => [brand.id, brand.name] as const)));
  brandPicker.value = initial.brand;
  search.value = initial.keyword;

  let filters = initial;
  const apply = () => {
    filters = { brand: brandPicker.value, keyword: search.value };
    const keyword = filters.keyword.trim().toLocaleLowerCase();
    const matched = stores.map((store, index) => ({ store, index })).filter(({ store: { row } }) =>
      (!filters.brand || row.brand.id === filters.brand)
      && (row.store.name.toLocaleLowerCase().includes(keyword) || row.store.mid.toLocaleLowerCase().includes(keyword)));
    storeList.innerHTML = matched.map(({ store, index }) => renderStoreRow(store, index)).join('')
      || emptyRow(6, '没有符合筛选条件的门店');
    count.textContent = `${matched.length} 家门店`;
  };

  brandsPanel.addEventListener('click', event => {
    const button = (event.target as Element).closest<HTMLButtonElement>('[data-asset-brand]');
    if (!button) return;
    brandPicker.value = button.dataset.assetBrand!;
    search.value = '';
    apply();
    selectTab('du-asset-stores', true);
  });
  form.addEventListener('submit', event => { event.preventDefault(); apply(); });
  brandPicker.addEventListener('change', apply);
  storeList.addEventListener('click', event => {
    const button = (event.target as Element).closest<HTMLButtonElement>('[data-asset-store]');
    const index = Number(button?.dataset.assetStore);
    const store = stores[index];
    if (!store) return;
    openStore(store.row, () => {
      showAssetDrawer(drawer, asset, 'du-asset-stores', openStore, filters);
      drawer.querySelector<HTMLButtonElement>(`[data-asset-store="${index}"]`)?.focus();
    });
  });
  apply();
  selectTab(initialTab);
  if (!drawer.open) drawer.showModal();
}

export function bindAssetView(panel: HTMLElement, drawer: HTMLDialogElement, rows: UsageRow[], openStore: OpenStore) {
  const form = panel.querySelector('form')!;
  const list = panel.querySelector<HTMLTableSectionElement>('[data-asset-list]')!;
  const count = panel.querySelector<HTMLElement>('[data-asset-count]')!;
  const pageNumber = panel.querySelector<HTMLElement>('[data-asset-page]')!;
  const prev = panel.querySelector<HTMLButtonElement>('[data-asset-prev]')!;
  const next = panel.querySelector<HTMLButtonElement>('[data-asset-next]')!;
  const options = {
    channel: Object.entries(USAGE_CHANNELS),
    source: Object.entries(ASSET_TYPES),
    pricing: Object.entries(USAGE_PRICING),
    brand: new Map(rows.map(({ brand }) => [brand.id, brand.name])),
    region: [...new Set(rows.map(({ store }) => store.region))].map(region => [region, region] as const),
  };
  for (const [key, choices] of Object.entries(options)) {
    form.querySelector(`select[name="${key}"]`)!.insertAdjacentHTML('beforeend', optionHtml(choices));
  }

  let assets: AssetUsage[] = [];
  let page = 0;
  const paint = () => {
    const pageCount = Math.max(1, Math.ceil(assets.length / PAGE_SIZE));
    const offset = page * PAGE_SIZE;
    list.innerHTML = assets.slice(offset, offset + PAGE_SIZE).map((asset, index) => renderAssetRow(asset, offset + index)).join('')
      || emptyRow(6, '没有符合筛选条件的套件或模板');
    count.textContent = `${assets.length} 条套件／模板 × 产线记录`;
    pageNumber.textContent = `${page + 1} / ${pageCount}`;
    prev.disabled = page === 0;
    next.disabled = page === pageCount - 1;
  };
  const query = (values = new FormData(form)) => {
    const read = (key: keyof AssetFilters) => String(values.get(key) ?? '');
    assets = aggregateAssetUsage(rows, {
      keyword: read('keyword'), channel: read('channel'), source: read('source'),
      pricing: read('pricing'), brand: read('brand'), region: read('region'),
    });
    page = 0;
    paint();
  };
  form.addEventListener('submit', event => { event.preventDefault(); query(); });
  form.addEventListener('reset', () => query(new FormData()));
  prev.addEventListener('click', () => { page--; paint(); if (prev.disabled) next.focus(); });
  next.addEventListener('click', () => { page++; paint(); if (next.disabled) prev.focus(); });
  list.addEventListener('click', event => {
    const button = (event.target as Element).closest<HTMLButtonElement>('[data-asset-open]');
    if (!button || drawer.open) return;
    const asset = assets[Number(button.dataset.assetOpen)];
    if (asset) showAssetDrawer(drawer, asset, button.dataset.assetTab === 'du-asset-stores' ? 'du-asset-stores' : 'du-asset-brands', openStore);
  });
  query();
}
