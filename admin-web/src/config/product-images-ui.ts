import { merchantMayEditImageRules, merchantMayEditImages, merchantMayReadImages, merchantMenuImageScope, merchantReadableMenuImageScope } from './merchant-menu-images';
import { showAppToast } from '../ui/app-toast';
import { seedProductImageSamples } from './product-images-demo';
import { providerTargetAllowed } from '../auth/provider-access-runtime';
import { listDemoStoreProducts } from '../demo-scenario/adapters/product-demo-adapter';
import { ensureDemoScenario, isMerchantDemoAccount } from '../demo-scenario/demo-scenario-browser';
import { mActionKey, mPageKey } from '../permissions/m-platform-catalog';
import { currentMAccess, requireMAction } from '../permissions/m-platform-store';
import { bindFilterCapsules, renderFilterCapsule } from '../ui/admin-filter-capsules';
import { getMerchantStores, getEnterpriseMerchantSnapshot } from './enterprise-merchant-store';
import { resolveFlowStorePage } from '../marketing-display/flow-views';
import { buildDemoScenarioCatalog } from '../demo-scenario/demo-scenario-catalog';
import type { MenuDishType } from '../demo-scenario/demo-scenario-types';
import { defaultFit, defaultImageOrientation, orientedImageSize, effectiveImageOutput, imageChannels, imageChannelGroups, imageCsv, planImages, type ImageAsset, type ImageChannel,
  DEFAULT_IMAGE_BLUR_STRENGTH, imageBlurPercentOfWidth, type ImageFit, type ImageOutputSpec, type ImageResult, type ImageScope, type ImageSource, type ImageState, type ImageTarget, type ImageTask, type ImageUpdatePlan } from './product-images-domain';
import { readImageState, renderImageVariant, updateImageState } from './product-images-storage';
import { currentImageJob, imageJobsEvent, imageOutputRuleKey as outputRuleKey, keepImageTaskHistory, startImageJobs, type ImageJobsChange } from './product-image-jobs';
import './product-images.css';

const esc = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
const channelName = (id?: ImageChannel) => imageChannels.find(channel => channel.id === id)?.name ?? '';

function renderImageIssueScopes(issues: ImageResult[]): string {
  type StoreIssues = { name: string; channels: Set<ImageChannel>; count: number };
  const byReason = new Map<string, Map<string, StoreIssues>>();
  for (const issue of issues) {
    const stores = byReason.get(issue.reason) ?? new Map<string, StoreIssues>();
    const key = issue.storeId ?? '';
    const store = stores.get(key) ?? { name: issue.store ?? '', channels: new Set<ImageChannel>(), count: 0 };
    if (issue.channel) store.channels.add(issue.channel);
    store.count++;
    stores.set(key, store);
    byReason.set(issue.reason, stores);
  }
  const scopeLink = (count: number, label: string, kind: 'stores' | 'channels') => count
    ? `<button type="button" class="mpi-link" data-issue-scope="${kind}">${count} ${label}</button>` : '—';
  const list = (items: string[]) => items.length
    ? `<ul>${items.map(item => `<li>${esc(item)}</li>`).join('')}</ul>` : '<p>—</p>';
  const rows = [...byReason].flatMap(([reason, stores]) => {
    const scopes = new Map<string, { channels: ImageChannel[]; stores: string[]; count: number }>();
    for (const store of stores.values()) {
      const channels = imageChannels.filter(channel => store.channels.has(channel.id)).map(channel => channel.id);
      const key = JSON.stringify(channels);
      const scope = scopes.get(key) ?? { channels, stores: [], count: 0 };
      if (store.name) scope.stores.push(store.name);
      scope.count += store.count;
      scopes.set(key, scope);
    }
    return [...scopes.values()].map(scope => `<tr>
      <td>${esc(reason)}
        <template data-issue-scope-content>
          <p class="mpi-scope-summary">${esc(reason)} · ${scope.stores.length} 家门店 · ${scope.channels.length} 个渠道 · ${scope.count} 个组合</p>
          <div class="mpi-issue-scope-columns">
            <section data-scope-panel="stores" aria-label="涉及门店">
              <h4 tabindex="-1">涉及门店（${scope.stores.length}）</h4>${list(scope.stores)}
            </section>
            <section data-scope-panel="channels" aria-label="涉及渠道">
              <h4 tabindex="-1">涉及渠道（${scope.channels.length}）</h4>
              ${imageChannelGroups.map(group => {
                const channels = group.channels.filter(channel => scope.channels.includes(channel.id));
                return channels.length ? `<div><h5>${esc(group.name)}</h5>${list(channels.map(channel => channel.name))}</div>` : '';
              }).join('') || '<p>—</p>'}
            </section>
          </div>
        </template>
      </td>
      <td>${scopeLink(scope.stores.length, '家门店', 'stores')}</td>
      <td>${scopeLink(scope.channels.length, '个渠道', 'channels')}</td>
      <td>${scope.count}</td>
    </tr>`);
  });
  return `<div class="mpi-table mpi-image-issue-scopes" tabindex="0" aria-label="可滚动的异常范围">
    <table aria-label="异常范围汇总"><thead><tr><th scope="col">原因</th><th scope="col">涉及门店</th><th scope="col">涉及渠道</th><th scope="col">组合数</th></tr></thead>
    <tbody>${rows.join('')}</tbody></table>
  </div>`;
}
const imageDetailViews = {
  all: '全部明细', stores: '命中门店', channels: '命中渠道', added: '新增', replaced: '覆盖', skipped: '跳过',
} as const;
type ImageDetailView = keyof typeof imageDetailViews;
const imageReviewResults = { matched: '已匹配', partial: '部分匹配', unmatched: '未匹配' } as const;

const scopeKey = (scope: ImageScope) => JSON.stringify([scope.storeId, scope.channel]);
const statusLabel = { ready: '待更新', saved: '已保存', deleted: '已删除', skipped: '已跳过', failed: '未完成' };
const dishTypeLabel: Record<MenuDishType, string> = { regular: '普通菜', 'combo-main': '套餐主菜', 'combo-child': '套餐子菜' };
const imageTypes = new Map([['image/jpeg', 'JPG'], ['image/png', 'PNG'], ['image/webp', 'WebP']]);
const accept = [...imageTypes.keys()].join(',');
const maxBatchImages = 500;
const message = (error: unknown) => error instanceof Error ? error.message : '操作失败，请重试';
type Choice = readonly [string, string];

export function renderProductImages(brandId: string, merchant = false): string {
  return `<section class="mpi" data-product-images="${esc(brandId)}" ${merchant ? 'data-merchant-images' : ''}>
    <p role="status">正在加载商品图片…</p>
  </section>`;
}

export function renderMerchantMenuImages(): string {
  const { brandId } = merchantMenuImageScope();
  return brandId ? `<div class="ba">${renderProductImages(brandId, true)}</div>` : '<p class="text-muted-foreground">请选择品牌后查看菜单图片。</p>';
}

function download(name: string, rows: string[][]) {
  const url = URL.createObjectURL(imageCsv(rows));
  const link = document.createElement('a');
  link.href = url;
  link.download = name + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const csvResults = (results: ImageResult[]) => [
  ['文件名', '商品名称', '门店', '渠道', '状态', '原因'],
  ...results.map(row => [row.filename, row.name, row.store ?? '', channelName(row.channel), statusLabel[row.status], row.reason]),
];

export function bindProductImages(root: HTMLElement): void {
  const brandId = root.dataset.productImages!;
  if (root.dataset.imagesBound === 'true') return;
  root.dataset.imagesBound = 'true';
  const merchant = root.hasAttribute('data-merchant-images');
  const allowed = (storeId?: string) => merchant ? merchantMayReadImages(brandId, storeId) : providerTargetAllowed(brandId, storeId)
    && currentMAccess(mPageKey('brands')) !== 'hidden';
  if (!allowed()) { root.textContent = '暂无品牌访问权限。'; return; }
  if (!isMerchantDemoAccount()) { root.textContent = '当前环境未连接门店商品和图片服务。'; return; }

  const edit = () => merchant ? merchantMayEditImages(brandId) : currentMAccess(mPageKey('brands')) === 'edit'
    && currentMAccess(mActionKey('brands', 'product-images')) === 'edit';
  const editRules = () => merchant ? merchantMayEditImageRules(brandId) : edit() && allowed();
  const requireWrite = () => {
    if (!merchant) requireMAction('brands', 'product-images');
    if (!edit() || !allowed()) throw Error('品牌权限已变更');
  };
  const runJobs = () => startImageJobs(brandId, assertWrite, merchant ? storeId => edit() && allowed(storeId) : undefined);
  const stores = getMerchantStores(brandId).filter(store =>
    store.status !== 'archived' && store.status !== 'terminated' && allowed(store.storeId));
  const readableImageStoreIds = (candidates: Iterable<string>) => new Set(merchant
    ? merchantReadableMenuImageScope(brandId)?.storeIds
    : [...candidates].filter(storeId => allowed(storeId)));
  const listDefaults = {
    store: merchant ? stores[0]?.storeId ?? '' : '',
    channel: merchant ? 'kiosk' : '',
    image: merchant ? 'no' : '',
    'dish-type': '',
  };
  // The project catalog has store-level products but no ordering-channel assignment feed.
  // The experience account uses the store catalog across supported preview channels.
  const scopes = stores.flatMap(store => imageChannels.map(channel =>
    ({ storeId: store.storeId, store: store.name, channel: channel.id })));
  const products = listDemoStoreProducts(ensureDemoScenario(), { brandIds: [brandId], storeIds: stores.map(store => store.storeId) });
  const catalog = buildDemoScenarioCatalog(getEnterpriseMerchantSnapshot()).products;
  const supplementalDishes = [
    { key: 'combo-main', name: '招牌双人套餐', dishType: 'combo-main' },
    { key: 'combo-child', name: '双人套餐 · 时蔬拼盘', dishType: 'combo-child' },
  ] as const;
  const targets: ImageTarget[] = scopes.flatMap(scope => [
    ...products
    .filter(product => product.enabled && product.brandId === brandId && product.storeId === scope.storeId)
    .map(product => ({ ...scope, id: JSON.stringify([scope.storeId, scope.channel, product.productId]),
      productId: product.productId, name: product.name, dishType: catalog[product.productId]?.dishType ?? 'regular', category: product.categoryId.split(':').at(-1) ?? '' })),
    ...supplementalDishes.map(dish => {
      const productId = `${brandId}:image-sample:${dish.key}`;
      return { ...scope, id: JSON.stringify([scope.storeId, scope.channel, productId]), productId, name: dish.name,
        dishType: dish.dishType, category: '套餐' };
    }),
  ]);

  let state: ImageState;
  const selected = new Set<string>();
  const urls = new Map<Blob, string>();
  const mediaUrl = (blob: Blob) => {
    const existing = urls.get(blob);
    if (existing) return existing;
    const url = URL.createObjectURL(blob);
    urls.set(blob, url);
    return url;
  };
  const clearUrls = () => { for (const url of urls.values()) URL.revokeObjectURL(url); urls.clear(); };
  const route = location.hash;
  const release = () => {
    if (!root.isConnected || location.hash !== route) {
      clearUrls();
      window.removeEventListener('hashchange', release);
      window.removeEventListener(imageJobsEvent, onImageJobsChange);
    }
  };
  window.addEventListener('hashchange', release);

  root.innerHTML = `<div class="mpi-tools mpi-notice" data-mpi-status hidden>
      <span role="status" data-mpi-caption></span><button type="button" class="mpi-link" data-mpi-latest>查看本次结果</button>
    </div>
    <div class="mpi-toolbar">
      <form class="mpi-filters" role="search">
        <input type="search" placeholder="搜索商品名称" aria-label="搜索商品名称" data-mpi-search>
      ${renderFilterCapsule('store', '门店', [['', '全部门店'], ...stores.map((store): Choice => [store.storeId, store.name])], listDefaults.store)}
      ${renderFilterCapsule('channel', '渠道', [['', '全部渠道'], ...imageChannels.map((channel): Choice => [channel.id, channel.name])], listDefaults.channel)}
      ${renderFilterCapsule('image', '图片状态', [['', '全部状态'], ['yes', '有图'], ['no', '无图']], listDefaults.image)}
        ${renderFilterCapsule('dish-type', '菜品类型', [['', '全部菜品类型'], ...Object.entries(dishTypeLabel)])}
        <button type="button" class="mpi-reset" data-mpi-reset hidden>重置</button>
      </form>
      <div class="mpi-tools mpi-toolbar-actions">
        <button type="button" class="ba-btn" data-mpi-jobs>更新任务<span data-mpi-job-count hidden></span></button>
        ${edit() ? '<button type="button" class="ba-btn mpi-danger" data-mpi-delete>批量删除图片</button>' : ''}
        <button type="button" class="ba-btn" data-mpi-export>导出商品名称</button>
        ${edit() ? '<button type="button" class="ba-btn ba-btn-primary" data-mpi-batch>批量上传</button>' : ''}
      </div>
    </div>
    <div class="mpi-job-toast" data-mpi-job-toast hidden>
      <span role="status">已提交图片更新任务</span>
      <button type="button" class="mpi-link" data-mpi-toast-jobs>查看任务</button>
    </div>
    <div data-mpi-list aria-live="polite">正在加载…</div>`;
  const filter = root.querySelector('form')!;
  const syncFilters = bindFilterCapsules(filter);
  const list = root.querySelector<HTMLElement>('[data-mpi-list]')!;
  const search = root.querySelector<HTMLInputElement>('[data-mpi-search]')!;
  const notice = root.querySelector<HTMLElement>('[data-mpi-status]')!;
  const captionNode = notice.querySelector<HTMLElement>('[data-mpi-caption]')!;
  const latestButton = notice.querySelector<HTMLButtonElement>('[data-mpi-latest]')!;
  let page = 0;
  const pageSize = 20;

  const originalImageType = (id: string) => {
    const assignment = state.assignments[id];
    return assignment ? state.assets[assignment.assetId]?.original.type ?? '' : '';
  };
  const currentTargets = () => {
    const data = new FormData(filter);
    const store = data.get('store');
    const channel = data.get('channel');
    const image = data.get('image');
    const dishType = data.get('dish-type');
    const term = search.value.trim().toLowerCase();
    const readableStores = readableImageStoreIds(store ? [String(store)] : stores.map(candidate => candidate.storeId));
    return targets.filter(row => (!store || row.storeId === store)
      && readableStores.has(row.storeId)
      && (!channel || row.channel === channel)
      && (!image || Boolean(state.assignments[row.id]) === (image === 'yes'))
      && (!dishType || row.dishType === dishType)
      && (!term || row.name.toLowerCase().includes(term)));
  };

  function thumbnail(id: string) {
    const entry = state.assignments[id];
    const blob = entry && state.assets[entry.assetId]?.variants[entry.variant];
    return blob ? `<img class="mpi-thumbnail" src="${mediaUrl(blob)}" alt="商品图片">` : '<span class="text-muted-foreground">无图</span>';
  }
  function renderList() {
    const filtered = currentTargets();
    const deletable = filtered.filter(row => state.assignments[row.id]);
    if (selected.size) {
      const valid = new Set(filtered.map(row => row.id));
      for (const id of selected) if (!valid.has(id)) selected.delete(id);
    }
    const selectedImages = deletable.filter(row => selected.has(row.id)).length;
    page = Math.max(0, Math.min(page, Math.ceil(filtered.length / pageSize) - 1));
    const shown = filtered.slice(page * pageSize, (page + 1) * pageSize);
    const canEdit = edit();
    const selectionColumn = canEdit ? `<th scope="col"><div class="mpi-selection-controls">
      <input type="checkbox" data-mpi-all aria-label="选择本页商品">
      <details class="mpi-selection-menu mpi-export-menu" ${selected.size ? '' : 'data-inactive inert'}>
        <summary class="ba-btn" aria-label="选择操作" title="选择操作"><span class="admin-filter-chevron" aria-hidden="true"></span></summary>
        <div class="mpi-export-options">
          ${deletable.length > selectedImages ? '<button type="button" class="ba-btn" data-mpi-select-filtered>全选筛选结果中的有图商品</button>' : ''}
          <button type="button" class="ba-btn" data-mpi-clear-selection>清除勾选</button>
        </div>
      </details>
    </div></th>` : '';
    list.innerHTML = `<div class="mpi-table"><table><thead><tr>${selectionColumn}
        <th>图片</th><th>图片类型</th><th>商品名称</th><th>菜品类型</th><th>门店</th><th>渠道</th>${canEdit ? '<th>操作</th>' : ''}</tr></thead>
      <tbody>${shown.map((row, index) => `<tr>${canEdit ? `<td><input type="checkbox" data-mpi-row="${index}" aria-label="选择 ${esc(row.name)}"
        ${selected.has(row.id) ? 'checked' : ''}></td>` : ''}
        <td>${thumbnail(row.id)}</td><td>${imageTypes.get(originalImageType(row.id)) ?? "—"}</td><td>${esc(row.name)}</td><td>${dishTypeLabel[row.dishType]}</td><td>${esc(row.store)}</td><td>${channelName(row.channel)}</td>
        ${canEdit ? `<td><button type="button" class="mpi-link" data-mpi-change="${index}">${state.assignments[row.id] ? '换图' : '上传'}</button></td>` : ''}</tr>`).join('')
        || `<tr><td colspan="${canEdit ? 8 : 6}" class="mpi-empty">${stores.length ? '没有符合条件的商品' : '当前品牌没有可访问门店'}</td></tr>`}</tbody></table></div>
      <div class="mpi-pages"><span>共 ${filtered.length} 项</span><button type="button" class="ba-btn" data-mpi-prev ${page ? '' : 'disabled'}>上一页</button>
      <button type="button" class="ba-btn" data-mpi-next ${(page + 1) * pageSize < filtered.length ? '' : 'disabled'}>下一页</button></div>`;
    const checkable = shown;
    const all = list.querySelector<HTMLInputElement>('[data-mpi-all]');
    if (all) {
      const count = checkable.filter(row => selected.has(row.id)).length;
      all.disabled = !checkable.length;
      all.checked = count > 0 && count === checkable.length;
      all.indeterminate = count > 0 && !all.checked;
      all.onchange = () => {
        for (const row of checkable) all.checked ? selected.add(row.id) : selected.delete(row.id);
        renderList();
      };
    }
    list.querySelectorAll<HTMLInputElement>('[data-mpi-row]').forEach(input => input.onchange = () => {
      const id = shown[Number(input.dataset.mpiRow)].id;
      input.checked ? selected.add(id) : selected.delete(id);
      renderList();
    });
    list.querySelectorAll<HTMLButtonElement>('[data-mpi-change]').forEach(button =>
      button.onclick = () => openUpload(shown[Number(button.dataset.mpiChange)]));

    const selectionMenu = list.querySelector<HTMLDetailsElement>('.mpi-selection-menu');
    selectionMenu?.addEventListener('focusout', event => {
      if (!selectionMenu.contains(event.relatedTarget as Node | null)) selectionMenu.open = false;
    });
    selectionMenu?.addEventListener('keydown', event => {
      if (event.key === 'Escape' && selectionMenu.open) {
        event.preventDefault();
        event.stopPropagation();
        selectionMenu.open = false;
        selectionMenu.querySelector('summary')!.focus();
      }
    });
    list.querySelector('[data-mpi-select-filtered]')?.addEventListener('click', () => {
      for (const row of deletable) selected.add(row.id);
      renderList();
      root.querySelector<HTMLButtonElement>('[data-mpi-delete]')?.focus();
    });
    list.querySelector('[data-mpi-clear-selection]')?.addEventListener('click', () => {
      selected.clear();
      renderList();
      list.querySelector<HTMLInputElement>('[data-mpi-all]')?.focus();
    });
    list.querySelector<HTMLButtonElement>('[data-mpi-prev]')!.onclick = () => { page--; renderList(); };
    list.querySelector<HTMLButtonElement>('[data-mpi-next]')!.onclick = () => { page++; renderList(); };
  }

  const jobsButton = root.querySelector<HTMLButtonElement>('[data-mpi-jobs]')!;
  const jobsCount = jobsButton.querySelector<HTMLElement>('[data-mpi-job-count]')!;
  const jobToast = root.querySelector<HTMLElement>('[data-mpi-job-toast]')!;
  let jobToastTimer: number | undefined;
  let jobsDrawer: HTMLDialogElement | undefined;

  function renderJobs() {
    const tasks = state.tasks.filter(task => task.batch && task.results.some(row => row.storeId && allowed(row.storeId)));
    const queued = tasks.filter(task => task.pending).length;
    jobsCount.hidden = queued === 0;
    jobsCount.textContent = queued ? `（${queued}）` : '';
    if (!jobsDrawer?.open) return;
    const cards = jobsDrawer.querySelector<HTMLElement>('[data-mpi-job-cards]')!;
    const focused = document.activeElement instanceof HTMLElement && cards.contains(document.activeElement)
      ? document.activeElement.dataset.jobDetails : undefined;
    const progress = currentImageJob(brandId);
    cards.innerHTML = tasks.map(task => {
      const rows = task.results.filter(row => !row.storeId || allowed(row.storeId));
      const saved = rows.filter(row => row.status === 'saved').length;
      const failed = rows.filter(row => row.status === 'failed').length;
      const skipped = rows.filter(row => row.status === 'skipped').length;
      const stores = new Set(rows.flatMap(row => row.storeId ? [row.storeId] : []));
      const channels = new Set(rows.flatMap(row => row.channel ? [row.channel] : []));
      const running = task.pending && progress?.id === task.id ? progress : undefined;
      const status = running ? '处理中' : task.pending ? '待处理' : failed ? saved ? '部分失败' : '失败' : '已完成';
      return `<article class="mpi-job-card"><div class="mpi-job-card-heading">
        <strong>批量更新商品图片</strong><span class="mpi-job-status" data-status="${task.pending ? 'pending' : failed ? 'failed' : 'complete'}">${status}</span>
        </div><time datetime="${esc(task.time)}">${esc(new Date(task.time).toLocaleString('zh-CN'))}</time>
        <p>${stores.size} 家门店 · ${channels.size} 个产线/渠道</p>
        ${running ? `<progress value="${running.completed}" max="${running.total}" aria-label="图片处理进度"></progress><span>${running.completed} / ${running.total} 项</span>` : ''}
        ${!task.pending ? `<div class="mpi-job-card-footer"><span>成功 ${saved} · 跳过 ${skipped} · 失败 ${failed}</span>
          <button type="button" class="mpi-link" data-job-details="${task.id}">查看结果</button></div>` : ''}
        </article>`;
    }).join('') || '<p>暂无更新任务</p>';
    if (focused) Array.from(cards.querySelectorAll<HTMLButtonElement>('[data-job-details]'))
      .find(button => button.dataset.jobDetails === focused)?.focus({ preventScroll: true });
  }

  async function showJobs() {
    if (jobsDrawer?.open) return;
    try { state = await readImageState(brandId); }
    catch (error) { showAppToast(message(error), { variant: 'error' }); return; }
    if (!root.isConnected || jobsDrawer?.open) return;
    jobsDrawer = openDialog('更新任务', '<div class="mpi-job-cards" data-mpi-job-cards></div>', '');
    jobsDrawer.classList.add('mpi-jobs-drawer');
    jobsDrawer.querySelector('[data-confirm]')?.remove();
    jobsDrawer.addEventListener('click', event => {
      const id = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-job-details]')?.dataset.jobDetails;
      const task = state.tasks.find(item => item.id === id);
      if (task) showLatestResult(task);
    });
    renderJobs();
    if (edit()) runJobs();
  }

  function onImageJobsChange(event: Event) {
    const detail = (event as CustomEvent<ImageJobsChange>).detail;
    if (detail.brandId !== brandId || !root.isConnected) return;
    if (detail.state) {
      state = detail.state;
      clearUrls();
      renderList();
    }
    if (detail.error) showAppToast(detail.error, { variant: 'error' });
    renderJobs();
  }

  function showJobSubmitted() {
    jobToast.hidden = false;
    window.clearTimeout(jobToastTimer);
    jobToastTimer = window.setTimeout(() => { jobToast.hidden = true; }, 5000);
  }

  const updateResultLabels = { ...statusLabel, saved: '已更新', failed: '失败' } as const;

  function showLatestResult(task: ImageTask) {
    const rows = task.results.filter(row => !row.storeId || allowed(row.storeId));
    const failures = rows.filter(row => row.status === 'failed');
    const isUpdate = task.operation === 'update';
    const actions = failures.length ? `<div class="mpi-tools mpi-result-actions">
      <button type="button" class="ba-btn" data-mpi-errors>导出失败明细</button>
    </div>` : '';
    const buckets = [
      { value: 'all', label: '全部' }, { value: 'saved', label: '已更新' },
      { value: 'skipped', label: '已跳过' }, { value: 'failed', label: '失败' },
    ] as const;
    const dialog = openDialog(isUpdate ? '本次更新结果' : '本次删除结果', isUpdate ? `
      <div class="mpi-result-toolbar">
        <div class="mpi-result-filters" role="group" aria-label="按处理状态筛选">
          ${buckets.map(({ value, label }) => {
            const count = value === 'all' ? rows.length : rows.filter(row => row.status === value).length;
            return `<button type="button" class="mpi-result-filter" data-result-filter="${value}"
              aria-pressed="${value === 'all'}" ${value !== 'all' && !count ? 'disabled' : ''}>${label} <span>${count}</span></button>`;
          }).join('')}
        </div>
        ${actions}
      </div>
      <div class="mpi-result-search"><input type="search" aria-label="搜索图片或商品" placeholder="搜索图片或商品" data-result-search></div>
      <div data-result-table></div>
      <div class="mpi-tools mpi-review-pagination" data-result-pages>
        <span data-review-count role="status"></span>
        <button type="button" class="ba-btn" data-result-prev>上一页</button>
        <button type="button" class="ba-btn" data-result-next>下一页</button>
      </div>` : actions + resultTable(rows), '完成');
    const done = dialog.querySelector<HTMLButtonElement>('[data-confirm]')!;
    if (isUpdate) {
      dialog.classList.add('mpi-update-result');
      done.remove();
      const table = dialog.querySelector<HTMLElement>('[data-result-table]')!;
      const search = dialog.querySelector<HTMLInputElement>('[data-result-search]')!;
      const statusButtons = Array.from(dialog.querySelectorAll<HTMLButtonElement>('[data-result-filter]'));
      const pageInfo = dialog.querySelector<HTMLElement>('[data-review-count]')!;
      const pages = dialog.querySelector<HTMLElement>('[data-result-pages]')!;
      const previous = dialog.querySelector<HTMLButtonElement>('[data-result-prev]')!;
      const next = dialog.querySelector<HTMLButtonElement>('[data-result-next]')!;
      let status = 'all';
      let page = 0;
      const pageSize = 20;
      const render = () => {
        const term = search.value.trim().toLowerCase();
        const visible = rows.filter(row => (status === 'all' || status === row.status)
          && (!term || row.name.toLowerCase().includes(term) || row.filename.toLowerCase().includes(term)));
        const pageCount = Math.max(1, Math.ceil(visible.length / pageSize));
        page = Math.min(page, pageCount - 1);
        for (const button of statusButtons) button.setAttribute('aria-pressed', String(button.dataset.resultFilter === status));
        table.innerHTML = resultTable(visible.slice(page * pageSize, (page + 1) * pageSize), '图片名称', true);
        pageInfo.textContent = `共 ${visible.length} 项 · 第 ${page + 1}/${pageCount} 页`;
        pages.hidden = pageCount === 1;
        previous.disabled = page === 0;
        next.disabled = page + 1 >= pageCount;
      };
      for (const button of statusButtons) button.onclick = () => {
        status = button.dataset.resultFilter!;
        page = 0;
        render();
      };
      search.oninput = () => { page = 0; render(); };
      previous.onclick = () => { page -= 1; render(); if (previous.disabled) next.focus(); };
      next.onclick = () => { page += 1; render(); if (next.disabled) previous.focus(); };
      render();
    } else {
      done.onclick = () => dialog.close();
    }
    dialog.querySelector('[data-mpi-errors]')?.addEventListener('click', () => download('商品图片失败明细', csvResults(failures)));

  }

  function resultTable(results: ImageResult[], fileLabel = '文件', updateResult = false) {
    return `<div class="mpi-table"><table ${updateResult ? 'aria-label="更新结果明细"' : ''}>
      <thead><tr><th>${esc(fileLabel)}</th><th>商品</th><th>门店</th><th>渠道</th><th>状态</th><th>说明</th></tr></thead>
      <tbody>${results.map(row => `<tr><td>${esc(row.filename || '—')}</td><td>${esc(row.name)}</td><td>${esc(row.store || '—')}</td>
       <td>${channelName(row.channel) || '—'}</td><td>${updateResult ? `<span class="mpi-result-status" data-status="${row.status}">${updateResultLabels[row.status]}</span>` : statusLabel[row.status]}</td>
       <td>${esc(row.reason)}</td></tr>`).join('') || (updateResult ? '<tr><td colspan="6" class="mpi-result-empty">没有符合条件的结果</td></tr>' : '')}</tbody></table></div>`;
  }

  function openDialog(title: string, body: string, action?: string) {
    const dialog = document.createElement('dialog');
    dialog.className = 'mpi-dialog';
    dialog.setAttribute('aria-label', title);
    dialog.innerHTML = `<header><button type="button" class="ba-btn" data-close aria-label="关闭">×</button>
      <h3>${title}</h3>${action ? `<button type="button" class="ba-btn ba-btn-primary" data-confirm>${action}</button>` : ''}</header>
      <div class="mpi-dialog-body">${body}<p role="alert" data-dialog-error></p></div>`;
    root.append(dialog);
    dialog.querySelector<HTMLButtonElement>('[data-close]')!.onclick = () => dialog.close();
    dialog.addEventListener('close', () => { dialog.remove(); }, { once: true });
    dialog.showModal();
    return dialog;
  }

  function assertWrite(storeId: string) {
    requireWrite();
    if (!allowed(storeId) || !getMerchantStores(brandId).some(store =>
      store.storeId === storeId && store.status !== 'archived' && store.status !== 'terminated')) throw Error('门店权限或组织范围已变更，请重新打开页面');
  }
  function addTask(draft: ImageState, operation: ImageTask['operation'], results: ImageResult[]) {
    draft.tasks = keepImageTaskHistory([{ id: crypto.randomUUID(), time: new Date().toISOString(), operation, results }, ...draft.tasks]);
  }
  function saved(next: ImageState, caption?: string) {
    state = next;
    selected.clear();
    clearUrls();
    renderList();
    captionNode.textContent = caption ?? '';
    latestButton.onclick = caption ? () => showLatestResult(next.tasks[0]) : null;
    notice.hidden = !caption;
  }
  function guard(dialog: HTMLDialogElement, run: () => Promise<void>) {
    const confirm = dialog.querySelector<HTMLButtonElement>('[data-confirm]')!;
    const close = dialog.querySelector<HTMLButtonElement>('[data-close]')!;
    const error = dialog.querySelector<HTMLElement>('[data-dialog-error]')!;
    dialog.addEventListener('cancel', event => { if (close.disabled) event.preventDefault(); });
    confirm.onclick = async () => {
      confirm.disabled = close.disabled = true;
      error.textContent = '';
      try { await run(); }
      catch (failure) { error.textContent = message(failure); }
      finally { close.disabled = false; confirm.disabled = confirm.dataset.blocked === 'true'; }
    };
    return confirm;
  }

  function openDelete() {
    const rows = currentTargets().filter(row => selected.has(row.id) && state.assignments[row.id]);
    if (!edit()) return;
    if (!rows.length) {
      const hasImages = currentTargets().some(row => state.assignments[row.id]);
      if (!hasImages) {
        showAppToast('当前筛选结果没有可删除的商品图片。');
        return;
      }
      showAppToast('请勾选要删除图片的商品。');
      list.querySelector<HTMLInputElement>('[data-mpi-row]')?.focus();
      return;
    }
    const dialog = openDialog('批量删除图片', `<p>将清除 ${new Set(rows.map(row => row.productId)).size} 个商品的 ${rows.length} 项门店渠道图片。清除后对应记录显示无图。</p>
      ${resultTable(rows.map(row => ({ ...row, filename: '', status: 'ready', reason: '清除商品图片' })))}`, '确认删除');
    dialog.querySelector('[data-confirm]')?.classList.add('mpi-danger-confirm');
    guard(dialog, async () => {
      const next = await updateImageState(brandId, draft => {
        const results: ImageResult[] = rows.map(row => {
          assertWrite(row.storeId);
          const same = draft.assignments[row.id]?.version === state.assignments[row.id]?.version;
          if (same) delete draft.assignments[row.id];
          return { ...row, filename: '', targetId: row.id, status: same ? 'deleted' : 'failed',
            reason: same ? '已清除图片关联' : '图片已被其他页面修改，请重新选择' };
        });
        addTask(draft, 'delete', results);
      });
      dialog.close();
      const count = next.tasks[0].results.filter(row => row.status === 'deleted').length;
      saved(next, `删除 ${count} 项，未完成 ${rows.length - count} 项`);
    });
  }

  function openChannelRules(onSaved: () => void) {
    if (!editRules()) return;
    const baseline = new Map(imageChannels.map(channel => [channel.id, effectiveImageOutput(channel.id, state.outputSpecs?.[channel.id])]));
    const rules = openDialog('渠道规则', `<p>规则适用于当前品牌各门店，保存后用于后续图片更新。</p>
      <div class="mpi-table mpi-channel-rules"><table>
        <thead><tr><th scope="col">产线/渠道</th><th scope="col">产线/渠道比例</th><th scope="col">显示方式</th><th scope="col">输出背景</th></tr></thead>
        ${imageChannelGroups.map(group => `<tbody>
          <tr class="mpi-channel-rule-group"><th scope="rowgroup" colspan="4">${group.name}</th></tr>
          ${group.channels.map(channel => {
          const spec = baseline.get(channel.id)!;
          return `<tr data-channel-rule="${channel.id}"><th scope="row">${channel.name}</th>
            <td>${spec.width ? `${spec.width}∶${spec.height}` : '原图比例'}</td>
            <td><select data-output-mode aria-label="${channel.name} 显示方式" ${spec.width ? '' : 'disabled'}>
              <option value="cover" ${spec.mode !== 'contain' ? 'selected' : ''}>自动裁切</option>
              <option value="contain" ${spec.mode === 'contain' ? 'selected' : ''}>完整显示</option>
            </select></td>
            <td>${spec.width ? `<div class="mpi-background-tools">
              <select data-rule-background aria-label="${channel.name} 输出背景" ${spec.mode === 'contain' ? '' : 'disabled'}>
                <option value="transparent" ${!spec.background ? 'selected' : ''}>透明</option>
                <option value="solid" ${spec.background?.mode === 'solid' ? 'selected' : ''}>纯色</option>
                <option value="blur" ${spec.background?.mode === 'blur' ? 'selected' : ''}>原图模糊</option>
              </select>
              <input type="color" data-rule-color aria-label="${channel.name} 背景颜色"
                value="${esc(spec.background?.mode === 'solid' ? spec.background.color : '#ffffff')}" hidden>
              <label class="mpi-field mpi-blur-strength" data-rule-blur hidden>模糊度
                <input type="range" min="0" max="100" step="1" aria-label="${channel.name} 模糊度"
                  value="${spec.background?.mode === 'blur' ? spec.background.strength : DEFAULT_IMAGE_BLUR_STRENGTH}">
                <output></output>
              </label>
            </div>` : '—'}</td></tr>`;
        }).join('')}</tbody>`).join('')}</table></div>`, '保存规则');
    const fields = Array.from(rules.querySelectorAll<HTMLTableRowElement>('[data-channel-rule]'), row => {
      const channel = row.dataset.channelRule as ImageChannel;
      const mode = row.querySelector<HTMLSelectElement>('[data-output-mode]')!;
      const background = row.querySelector<HTMLSelectElement>('[data-rule-background]');
      const color = row.querySelector<HTMLInputElement>('[data-rule-color]');
      const blurControls = row.querySelector<HTMLLabelElement>('[data-rule-blur]');
      const blur = blurControls?.querySelector<HTMLInputElement>('input');
      if (background && color && blurControls && blur) {
        const sync = () => {
          const canSetBackground = mode.value === 'contain';
          background.disabled = !canSetBackground;
          color.hidden = !canSetBackground || background.value !== 'solid';
          blurControls.hidden = !canSetBackground || background.value !== 'blur';
          blurControls.querySelector('output')!.value = `${blur.value}%`;
        };
        mode.onchange = sync;
        background.onchange = sync;
        blur.oninput = sync;
        sync();
      }
      return { channel, mode, background, color, blur };
    });
    guard(rules, async () => {
      const changes = new Map<ImageChannel, ImageOutputSpec>();
      for (const { channel, mode, background, color, blur } of fields) {
        const spec: ImageOutputSpec = { ...baseline.get(channel)!, mode: mode.value === 'contain' ? 'contain' : 'cover' };
        if (spec.mode === 'contain' && background?.value === 'solid' && color) {
          spec.background = { mode: 'solid', color: color.value };
        } else if (spec.mode === 'contain' && background?.value === 'blur' && blur) {
          spec.background = { mode: 'blur', strength: blur.valueAsNumber };
        } else {
          delete spec.background;
        }
        if (outputRuleKey(spec) !== outputRuleKey(baseline.get(channel)!)) changes.set(channel, spec);
      }
      if (!changes.size) { rules.close(); return; }
      state = await updateImageState(brandId, draft => {
        requireWrite();
        if (!editRules()) throw Error('需要全部门店的管理权限才能保存渠道规则');
        for (const [channel, spec] of changes) {
          const current = effectiveImageOutput(channel, draft.outputSpecs?.[channel]);
          if (outputRuleKey(current) !== outputRuleKey(baseline.get(channel)!)) throw Error('渠道规则已在其他窗口变更，请返回后重新打开页面');
          (draft.outputSpecs ??= {})[channel] = spec;
        }
      });
      rules.close();
      onSaved();
      showAppToast('渠道规则已保存');
    });
  }

  function openUpload(single?: ImageTarget) {
    if (!edit() || !scopes.length) return;
    const options = single ? [single] : scopes;
    const replacingSingle = Boolean(single && state.assignments[single.id]);
    const dialog = openDialog(single ? replacingSingle ? '更换图片' : '上传图片' : '批量上传商品图片', `
      ${single ? `<div class="mpi-single-target">${replacingSingle ? thumbnail(single.id) : ''}
        <div><strong>${esc(single.name)}</strong><p>${esc(single.store)} · ${channelName(single.channel)}</p></div></div>` : ''}
      ${single ? '' : '<div class="mpi-batch-progress" role="progressbar" aria-label="批量上传进度" aria-valuemin="0" aria-valuemax="4" aria-valuenow="1"></div>'}
      <div class="mpi-store-step display-reference-store-layout" data-store-step ${single ? 'hidden' : ''}>
        <section class="display-reference-store-card"><h2>门店列表</h2>
          <div class="display-reference-store-search">
            <div class="display-reference-search-field"><span aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/></svg></span>
              <input class="display-input" type="search" placeholder="门店名称 / MID" aria-label="搜索门店" data-store-picker-search></div>
            <button type="button" class="display-btn" data-picker-reset>重置</button>
          </div>
          <div class="display-reference-store-table"><table><thead><tr>
            <th scope="col"><input type="checkbox" data-store-all aria-label="全选当前页" title="全选当前页"></th>
            <th scope="col">门店名称</th><th scope="col">MID</th><th scope="col">地址</th><th scope="col">邮编</th>
          </tr></thead><tbody>${stores.filter(store => options.some(scope => scope.storeId === store.storeId)).map(store =>
            `<tr data-picker-store><td><input type="checkbox" data-pick-store="${esc(store.storeId)}" aria-label="选择 ${esc(store.name)}" checked></td>
              <td>${esc(store.name)}</td><td>${esc(store.storeId)}</td><td class="display-store-muted">${esc(store.address?.trim() || '—')}</td>
              <td class="display-store-muted">${esc(store.postalCode?.trim() || '—')}</td></tr>`).join('')}
            <tr data-picker-empty hidden><td colspan="5" class="display-store-no-match">无匹配门店，请调整门店名称或 MID</td></tr>
          </tbody></table></div>
          <div class="display-reference-store-footer" data-picker-pages><span data-picker-count></span><nav aria-label="门店分页">
            <button type="button" class="display-btn" data-picker-prev aria-label="门店上一页">‹</button>
            <span data-picker-number aria-current="page"></span><button type="button" class="display-btn" data-picker-next aria-label="门店下一页">›</button>
          </nav></div>
        </section>
        <aside class="display-reference-selected-card"><h2>已选门店 <span data-store-total></span></h2>
          <div class="display-reference-selected-list mpi-selected-rail" data-selected-stores></div></aside>
      </div>
      <div class="mpi-line-layout" data-lines-step hidden>
        <section class="mpi-line-step" aria-label="产线与渠道选项">
        ${imageChannelGroups.map(group => `<section class="mpi-channel-group" role="group" aria-label="${group.name}">
          <div class="mpi-channel-group-head">
            <h4>${group.name}</h4>
            <label class="mpi-line-select-all">
              <input type="checkbox" data-pick-line-group aria-label="全选${group.name}">全选
            </label>
          </div>
          <div class="mpi-lines">${group.channels.map(channel => `<label class="mpi-line-card">
            <span>${channel.name}</span><input type="checkbox" data-pick-line="${channel.id}">
          </label>`).join('')}</div></section>`).join('')}
        <div hidden>
          ${options.map(scope => `<input type="checkbox" name="scope" data-store-id="${esc(scope.storeId)}" data-channel="${scope.channel}"
            value="${esc(scopeKey(scope))}" checked>`).join('')}
        </div>
        </section>
      </div>
      <div class="mpi-upload-setup mpi-image-step" data-upload-setup ${single ? '' : 'hidden'}>
        <section class="mpi-upload-inputs" aria-label="图片文件">
          ${single ? '' : `<div class="mpi-batch-toolbar" data-batch-toolbar>
            <div class="mpi-source-selection" data-source-selection hidden>
              <label><input type="checkbox" data-select-all-files aria-label="全选本批图片">全选</label>
              <span data-selected-file-count role="status"></span>
            </div>
            <div class="mpi-batch-actions mpi-batch-settings" data-batch-settings role="group" aria-label="图片更新设置">
              <label class="mpi-image-policy"><input type="checkbox" data-replace>覆盖已有图片</label>
              ${editRules() ? '<button type="button" class="ba-btn mpi-rules-trigger" data-open-channel-rules>渠道规则</button>' : ''}
            </div>
            <div class="mpi-batch-actions" data-batch-actions role="group" aria-label="文件操作" hidden>
              <p class="mpi-batch-loading" data-batch-loading role="status" hidden>正在读取图片…</p>
              <button type="button" class="ba-btn" data-remove-batch disabled>批量移除</button>
              <button type="button" class="ba-btn" data-export-unmatched-products hidden>导出未匹配商品</button>
            </div>
          </div>`}
          <label class="mpi-upload">
            <strong>选择图片</strong><input type="file" accept="${accept}" ${single ? '' : 'multiple'} data-mpi-files aria-label="选择图片">
            <span>${single ? 'JPG、PNG、WebP' : '也可拖入 JPG、PNG、WebP，文件名须与商品名称一致。'}</span>
          </label>
          <div class="mpi-files" data-files-list></div>
          ${single ? '' : `<section data-batch-review hidden>
            <dl class="mpi-review-summary" data-review-summary aria-label="本次更新摘要"></dl>
            <div class="mpi-tools mpi-review-views">
              <div class="mpi-tools" role="group" aria-label="核对视图" data-review-tabs>
                <button type="button" class="ba-btn" data-review-view="images" aria-pressed="true">按图片核对</button>
                <button type="button" class="ba-btn" data-review-view="issues" aria-pressed="false">异常</button>
                <button type="button" class="ba-btn" data-review-view="products" aria-pressed="false">按商品明细</button>
              </div>
              <form class="mpi-tools" data-review-filters role="search">
                <input type="search" data-review-search placeholder="搜索图片文件名" aria-label="搜索图片文件名">
                <div data-review-result-filter>
                  ${renderFilterCapsule('review-result', '匹配结果', [['', '全部结果'], ...Object.entries(imageReviewResults)])}
                </div>
              </form>
            </div>
            <div data-review-groups></div>
          </section>
          <form class="mpi-filters" data-match-filters role="search" hidden>
            <input type="search" name="match-name" placeholder="搜索商品" aria-label="搜索商品">
            ${renderFilterCapsule('match-result', '匹配状态', [['', '全部'], ['matched', '已匹配'], ['unmatched', '未匹配']])}
            ${renderFilterCapsule('match-store', '门店', [['', '全部门店']])}
            ${renderFilterCapsule('match-channel', '渠道', [['', '全部渠道']])}
            ${renderFilterCapsule('match-dish', '菜品类型', [['', '全部菜品类型'], ...Object.entries(dishTypeLabel)])}
            ${renderFilterCapsule('match-image', '现用图', [['', '全部'], ['yes', '有图'], ['no', '无图']])}
          </form>
          <p class="mpi-match-hint" data-match-hint role="status" hidden></p>
          <div data-product-matches hidden></div><div data-upload-preview></div>`}
        </section>
      </div>
      ${single ? '<div class="mpi-upload-review"><section class="mpi-upload-panel" data-images-fit></section></div>' : ''}`, single ? '确认更新' : '下一步');
    dialog.classList.add(single ? 'mpi-single-upload' : 'mpi-batch-upload');
    const setup = dialog.querySelector<HTMLElement>('[data-upload-setup]')!;
    const confirm = dialog.querySelector<HTMLButtonElement>('[data-confirm]')!;
    const storeStep = dialog.querySelector<HTMLElement>('[data-store-step]')!;
    const linesStep = dialog.querySelector<HTMLElement>('[data-lines-step]')!;
    const uploadStep = 4;
    let step = single ? uploadStep : 1;
    const selectedStores = new Set(options.map(scope => scope.storeId));
    const back = dialog.querySelector<HTMLButtonElement>('[data-close]')!;
    const heading = dialog.querySelector<HTMLElement>('header h3')!;
    const progress = dialog.querySelector<HTMLElement>('.mpi-batch-progress');
    if (!single) {
      dialog.classList.add('display-reference-flow');
      back.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M19 12H5m7-7-7 7 7 7"/></svg>';
      dialog.querySelector('header')!.after(progress!);
    }
    function syncHeader() {
      if (single) return;
      const label = ['选择图片', '选择门店', '选择产线/渠道', '上传与核对'][step - 1];
      heading.textContent = label;
      dialog.setAttribute('aria-label', label);
      dialog.dataset.flowStep = String(step);
      back.setAttribute('aria-label', step === 1 ? '关闭' : '上一步');
      progress!.setAttribute('aria-valuenow', String(step));
      progress!.style.setProperty('--mpi-progress', `${step / uploadStep * 100}%`);
    }
    function changeStep(next: number) {
      step = next;
      storeStep.hidden = next !== 2;
      linesStep.hidden = next !== 3;
      setup.hidden = next !== 1 && next !== uploadStep;
      syncHeader();
      dialog.querySelector<HTMLElement>('.mpi-dialog-body')!.scrollTop = 0;
      renderScope();
      if (next === uploadStep) {
        const reviewScopes = activeImageScopes();
        reviewPage = matchPage = 0;
        reviewView = 'images';
        reviewFilters!.reset();
        syncReviewFilters?.();
        updateMatchScopeFilters(reviewScopes);
        renderFit();
        renderPreview(reviewScopes);
      } else {
        renderPreview();
      }
      if (next === 2) dialog.querySelector<HTMLInputElement>('[data-store-picker-search]')?.focus();
      else if (next === 1 || next === uploadStep) files.focus();
      else back.focus();
    }
    back.onclick = () => {
      if (saving || reading) return;
      if (single || step === 1) dialog.close();
      else changeStep(step - 1);
    };
    syncHeader();
    storeStep.hidden = true;
    setup.hidden = false;
    const files = dialog.querySelector<HTMLInputElement>('[data-mpi-files]')!;
    const fileList = dialog.querySelector<HTMLElement>('[data-files-list]')!;
    const fitHost = dialog.querySelector<HTMLElement>('[data-images-fit]')!;
    const preview = dialog.querySelector<HTMLElement>('[data-upload-preview]');
    const productMatches = setup.querySelector<HTMLElement>('[data-product-matches]');
    let matchPage = 0;
    let reviewView = 'images';
    let reviewPage = 0;
    let imageDetails: { sourceId: string; dialog: HTMLDialogElement; view: ImageDetailView } | undefined;
    const review = setup.querySelector<HTMLElement>('[data-batch-review]');
    const reviewSummary = review?.querySelector<HTMLElement>('[data-review-summary]');
    const reviewTabs = review?.querySelector<HTMLElement>('[data-review-tabs]');
    const reviewFilters = review?.querySelector<HTMLFormElement>('[data-review-filters]');
    const reviewSearch = reviewFilters?.querySelector<HTMLInputElement>('[data-review-search]');
    const reviewResultFilter = reviewFilters?.querySelector<HTMLElement>('[data-review-result-filter]');
    const reviewResultSelect = reviewResultFilter?.querySelector<HTMLSelectElement>('select');
    const syncReviewFilters = reviewFilters && bindFilterCapsules(reviewFilters);
    const reviewGroups = review?.querySelector<HTMLElement>('[data-review-groups]');
    reviewTabs?.querySelectorAll<HTMLButtonElement>('[data-review-view]').forEach(button => {
      button.onclick = () => {
        reviewView = button.dataset.reviewView!;
        reviewPage = matchPage = 0;
        renderPreview();
      };
    });
    const refreshReviewImages = () => {
      reviewPage = matchPage = 0;
      renderPreview();
    };
    reviewFilters?.addEventListener('submit', event => event.preventDefault());
    reviewSearch?.addEventListener('input', refreshReviewImages);
    reviewResultSelect?.addEventListener('change', refreshReviewImages);
    const matchFilters = setup.querySelector<HTMLFormElement>('[data-match-filters]');
    const syncMatchFilters = matchFilters && bindFilterCapsules(matchFilters);
    if (matchFilters) {
      matchFilters.addEventListener('submit', event => event.preventDefault());
      const refreshMatches = () => {
        matchPage = 0;
        renderPreview();
      };
      matchFilters.addEventListener('change', refreshMatches);
      matchFilters.querySelector('[name=match-name]')?.addEventListener('input', refreshMatches);
    }
    const reviewVariants = new WeakMap<Blob, Map<string, Promise<Blob>>>();

    async function loadReviewVariants(container: HTMLElement, rows: ReturnType<typeof getRows>) {
      for (const cell of container.querySelectorAll<HTMLElement>('[data-review-variant]')) {
        if (!cell.isConnected || container.hidden || cell.firstElementChild) continue;
        const { source, result } = rows[Number(cell.dataset.reviewVariant)];
        const original = source.original!;
        const channel = result.channel!;
        const output = outputFor(channel);
        const fit = getFit(channel);
        const key = JSON.stringify([output, fit]);
        const cache = reviewVariants.get(original) ?? new Map<string, Promise<Blob>>();
        reviewVariants.set(original, cache);
        let variant = cache.get(key);
        if (!variant) {
          variant = renderImageVariant(original, output, fit);
          cache.set(key, variant);
        }
        try {
          const blob = await variant;
          if (!cell.isConnected || !dialog.open) continue;
          const img = new Image();
          img.className = 'mpi-thumbnail';
          img.alt = '更新后图片';
          img.src = draftUrl(blob);
          cell.replaceChildren(img);
        } catch {
          if (cell.isConnected) cell.textContent = '无法生成预览';
        }
      }
    }
    const selectedSources = new Set<string>();
    const error = dialog.querySelector<HTMLElement>('[data-dialog-error]')!;
    let sources: ImageSource[] = [];
    let singleFit: ImageFit | undefined;
    const outputFor = (channel: ImageChannel) => effectiveImageOutput(channel, state.outputSpecs?.[channel]);
    const resolutions: Record<string, string> = {};
    const excluded = new Set<string>();
    let reading = false;
    let saving = false;
    const draftUrls = new Map<Blob, string>();
    const draftUrl = (blob: Blob) => {
      if (!draftUrls.has(blob)) draftUrls.set(blob, URL.createObjectURL(blob));
      return draftUrls.get(blob)!;
    };
    dialog.addEventListener('close', () => {
      imageDetails?.dialog.close();
      for (const url of draftUrls.values()) URL.revokeObjectURL(url);
    });
    const selection = () => new Set(Array.from(dialog.querySelectorAll<HTMLInputElement>('input[name=scope]:checked'), input => selectedStores.has(input.dataset.storeId!) ? input.value : '').filter(Boolean));
    const activeImageScopes = () => {
      const selectedScopes = selection();
      const readableStores = readableImageStoreIds(selectedStores);
      return options.filter(scope => selectedScopes.has(scopeKey(scope)) && readableStores.has(scope.storeId));
    };
    function updateMatchScopeFilters(scopes: ImageScope[]) {
      if (!matchFilters) return;
      const stores = new Map(scopes.map(scope => [scope.storeId, scope.store]));
      const channels = new Set(scopes.map(scope => scope.channel));
      const store = matchFilters.elements.namedItem('match-store') as HTMLSelectElement;
      const channel = matchFilters.elements.namedItem('match-channel') as HTMLSelectElement;
      store.replaceChildren(new Option('全部门店', '', true), ...Array.from(stores, ([id, name]) => new Option(name, id)));
      channel.replaceChildren(new Option('全部渠道', '', true), ...Array.from(channels, id => new Option(channelName(id), id)));
      matchFilters.reset();
      syncMatchFilters?.();
    }
    const rowKey = (source: ImageSource, result: ImageResult) => JSON.stringify([source.id, result.targetId]);
    const getFit = (channel: ImageChannel): ImageFit => {
      const output = outputFor(channel);
      return singleFit ?? { ...defaultFit, mode: output.mode ?? defaultFit.mode, background: output.background };
    };
    function getRows(scopes = activeImageScopes()) {
      const replace = Boolean(single) || Boolean(dialog.querySelector<HTMLInputElement>('[data-replace]')?.checked);
      return planImages(sources, scopes, targets, state.assignments, replace, single?.id, resolutions);
    }
    function renderFiles() {
      if (!single) return;
      const source = sources[0];
      fileList.textContent = source ? source.filename + (source.error ? ' · ' + source.error : '') : '';
      fileList.toggleAttribute('data-invalid', Boolean(source?.error));
      dialog.querySelector<HTMLElement>('.mpi-upload strong')!.textContent = source ? '重新选择' : '选择图片';
    }
    function removeFiles(ids: ReadonlySet<string>) {
      if (reading || saving || !ids.size) return;
      const remaining = sources.filter(source => !ids.has(source.id));
      const retained = new Set(remaining.map(source => source.original));
      for (const source of sources) {
        if (!ids.has(source.id)) continue;
        if (source.original && !retained.has(source.original)) {
          const url = draftUrls.get(source.original);
          if (url) URL.revokeObjectURL(url);
          draftUrls.delete(source.original);
        }
        selectedSources.delete(source.id);
      }
      sources = remaining;
      renderPreview();
      const focus = sources.length ? dialog.querySelector<HTMLInputElement>('[data-select-all-files]') : files;
      focus?.focus();
    }
    function renderSingleFit(target: ImageTarget, source: ImageSource) {
      const output = outputFor(target.channel);
      const fit = getFit(target.channel);
      const specs = [output.width ? `${output.width}∶${output.height}` : '原图比例',
        output.maxBytes ? `≤ ${output.maxBytes / 1_000_000} MB` : ''].filter(Boolean).join(' · ');
      fitHost.innerHTML = `<div class="mpi-single-preview-head"><div><h4>新图预览</h4><span>${specs}</span></div>
        ${output.width ? `<div class="mpi-single-modes" role="group" aria-label="显示方式">
          <button type="button" data-single-mode="cover" aria-pressed="${fit.mode === 'cover'}">自动裁切</button>
          <button type="button" data-single-mode="contain" aria-pressed="${fit.mode === 'contain'}">完整显示</button>
        </div>` : ''}</div>
        <div class="mpi-single-preview-frame">
          <div class="mpi-fit-image ${output.width ? 'mpi-single-viewport' : 'mpi-single-raw'}" ${output.width ? `style="aspect-ratio:${output.width}/${output.height};max-width:min(100%,${Math.min(360, 280 * output.width / output.height)}px)"` : ''}>
            ${output.width ? `<div class="mpi-single-backdrop" data-single-backdrop hidden><img src="${draftUrl(source.original!)}" alt="" draggable="false"></div>` : ''}
            <img src="${draftUrl(source.original!)}" alt="新图片预览" data-single-image draggable="false">
            ${output.width ? `<span class="mpi-output-region" aria-hidden="true">${output.width}∶${output.height} 输出区域</span>` : ''}
          </div>
        </div>
        <div class="mpi-single-orient" role="group" aria-label="图片方向">
          <button type="button" class="ba-btn" data-orient="left">左转 90°</button>
          <button type="button" class="ba-btn" data-orient="right">右转 90°</button>
          <button type="button" class="ba-btn" data-orient="horizontal">水平翻转</button>
          <button type="button" class="ba-btn" data-orient="vertical">垂直翻转</button>
        </div>
        ${output.width ? `<div class="mpi-single-zoom" data-single-zoom ${fit.mode === 'cover' ? '' : 'hidden'}>
          <span>拖动图片调整裁切范围</span>
          <button type="button" class="ba-btn" data-zoom-out aria-label="缩小">−</button>
          <label class="mpi-single-zoom-value"><input type="number" inputmode="numeric" min="50" max="300" step="1"
            aria-label="缩放百分比" value="${Math.round((fit.zoom ?? 1) * 100)}"><span aria-hidden="true">%</span></label>
          <button type="button" class="ba-btn" data-zoom-in aria-label="放大">+</button>
          <button type="button" class="mpi-link" data-zoom-reset>重置裁切</button>
        </div>
        <div class="mpi-background-tools"><label class="mpi-field">输出背景 <select data-output-background>
          <option value="transparent">透明</option><option value="solid">纯色</option><option value="blur">原图模糊</option>
        </select></label><input type="color" aria-label="背景颜色" data-background-color value="#ffffff" hidden>
          <label class="mpi-field mpi-blur-strength" data-blur-controls hidden>模糊度
            <input type="range" min="0" max="100" step="1" value="${DEFAULT_IMAGE_BLUR_STRENGTH}">
            <output>${DEFAULT_IMAGE_BLUR_STRENGTH}%</output>
          </label>
        </div>` : ''}`;

      const image = fitHost.querySelector<HTMLImageElement>('[data-single-image]')!;
      const viewport = image.parentElement!;
      const orientedSize = (next: ImageFit) => orientedImageSize(
        image.naturalWidth || output.width || 1, image.naturalHeight || output.height || 1,
        next.orientation ?? defaultImageOrientation,
      );
      // Fit the oriented bounds, then size the original element around the same center.
      function positionImage(layer: HTMLImageElement, next: ImageFit, frameRatio: number,
        widthScale: number, heightScale: number, x: number, y: number) {
        const orientation = next.orientation ?? defaultImageOrientation;
        const swapped = orientation.turns % 2;
        const width = swapped ? heightScale / frameRatio : widthScale;
        const height = swapped ? widthScale * frameRatio : heightScale;
        layer.style.width = `${width * 100}%`;
        layer.style.height = `${height * 100}%`;
        layer.style.left = `${(1 - widthScale) * x + (widthScale - width) * 50}%`;
        layer.style.top = `${(1 - heightScale) * y + (heightScale - height) * 50}%`;
        layer.style.transform = `rotate(${orientation.turns * 90}deg) scaleX(${orientation.mirrored ? -1 : 1})`;
      }
      function update(changes: Partial<ImageFit>) {
        const next = { ...getFit(target.channel), ...changes };
        singleFit = next;
        render(next);
      }
      for (const button of fitHost.querySelectorAll<HTMLButtonElement>('[data-orient]')) {
        button.onclick = () => {
          const current = getFit(target.channel);
          const { turns, mirrored } = current.orientation ?? defaultImageOrientation;
          const { x, y } = current;
          const action = button.dataset.orient;
          if (action === 'left') update({ orientation: { turns: (turns + 3) % 4, mirrored }, x: y, y: 100 - x });
          if (action === 'right') update({ orientation: { turns: (turns + 1) % 4, mirrored }, x: 100 - y, y: x });
          if (action === 'horizontal') update({ orientation: { turns: (4 - turns) % 4, mirrored: !mirrored }, x: 100 - x });
          if (action === 'vertical') update({ orientation: { turns: (6 - turns) % 4, mirrored: !mirrored }, y: 100 - y });
        };
      }
      let render = (next: ImageFit) => {
        const oriented = orientedSize(next);
        const ratio = oriented.width / oriented.height;
        viewport.style.aspectRatio = String(ratio);
        viewport.style.maxWidth = `min(100%, ${Math.min(360, 280 * ratio)}px)`;
        positionImage(image, next, ratio, 1, 1, 50, 50);
      };
      image.onload = () => render(getFit(target.channel));
      if (!output.width) {
        render(fit);
        return;
      }
      const backdrop = fitHost.querySelector<HTMLElement>('[data-single-backdrop]')!;
      const background = fitHost.querySelector<HTMLSelectElement>('[data-output-background]')!;
      const backgroundColor = fitHost.querySelector<HTMLInputElement>('[data-background-color]')!;
      const blurControls = fitHost.querySelector<HTMLElement>('[data-blur-controls]')!;
      const blurInput = blurControls.querySelector<HTMLInputElement>('input')!;
      const blurValue = blurControls.querySelector<HTMLOutputElement>('output')!;
      const modeButtons = fitHost.querySelectorAll<HTMLButtonElement>('[data-single-mode]');
      const controls = fitHost.querySelector<HTMLElement>('[data-single-zoom]')!;
      const zoomOut = controls.querySelector<HTMLButtonElement>('[data-zoom-out]')!;
      const zoomIn = controls.querySelector<HTMLButtonElement>('[data-zoom-in]')!;
      const zoomInput = controls.querySelector<HTMLInputElement>('input')!;
      const clamp = (value: number) => Math.min(100, Math.max(0, value));

      function sync(next: ImageFit) {
        for (const button of modeButtons) {
          button.setAttribute('aria-pressed', String(button.dataset.singleMode === next.mode));
        }
        const cover = next.mode === 'cover';
        const zoom = cover ? next.zoom ?? 1 : 1;
        const x = cover ? next.x : 50;
        const y = cover ? next.y : 50;
        const frameRatio = output.width / output.height;
        const size = orientedSize(next);
        const imageRatio = size.width / size.height;
        const heightScale = (cover ? Math.max(1, frameRatio / imageRatio) : Math.min(1, frameRatio / imageRatio)) * zoom;
        const widthScale = heightScale * imageRatio / frameRatio;
        positionImage(image, next, frameRatio, widthScale, heightScale, x, y);
        viewport.classList.toggle('is-cropping', cover);
        viewport.tabIndex = cover ? 0 : -1;
        const ratio = `${output.width}∶${output.height} 输出区域`;
        viewport.setAttribute('aria-label', cover ? `${ratio}，可拖动或使用方向键调整裁切` : `${ratio}，完整图片预览`);
        controls.toggleAttribute('data-inactive', !cover);
        controls.inert = !cover;
        const selectedBackground = next.background;
        background.value = selectedBackground?.mode ?? 'transparent';
        backdrop.hidden = selectedBackground?.mode !== 'blur';
        blurControls.hidden = backdrop.hidden;
        viewport.classList.toggle('has-transparent-background', !selectedBackground);
        if (selectedBackground?.mode === 'blur') {
          const strength = selectedBackground.strength;
          blurInput.value = String(strength);
          blurInput.setAttribute('aria-valuetext', `${strength}%`);
          blurValue.value = `${strength}%`;
          const radius = imageBlurPercentOfWidth(strength);
          backdrop.style.setProperty('--mpi-blur-radius', `${radius}cqw`);
          const padding = 8 * radius / 100;
          const backdropHeight = Math.max(1 + padding * frameRatio, (1 + padding) * frameRatio / imageRatio);
          positionImage(backdrop.querySelector('img')!, next, frameRatio, backdropHeight * imageRatio / frameRatio, backdropHeight, 50, 50);
        }
        backgroundColor.hidden = selectedBackground?.mode !== 'solid';
        viewport.style.backgroundColor = selectedBackground?.mode === 'solid' ? selectedBackground.color : '';
        if (selectedBackground?.mode === 'solid') backgroundColor.value = selectedBackground.color;
        const percent = Math.round(zoom * 100);
        if (zoomInput.valueAsNumber !== percent) zoomInput.value = String(percent);
        zoomOut.disabled = zoom <= 0.5;
        zoomIn.disabled = zoom >= 3;
      }
      function changeZoom(delta: number) {
        const current = getFit(target.channel).zoom ?? 1;
        update({ zoom: Math.min(3, Math.max(0.5, Math.round((current + delta) * 100) / 100)) });
      }
      function move(deltaX: number, deltaY: number) {
        if (!image.naturalWidth || !image.naturalHeight) return;
        const current = getFit(target.channel);
        if (current.mode !== 'cover') return;
        const width = viewport.clientWidth;
        const height = viewport.clientHeight;
        const size = orientedSize(current);
        const scale = Math.max(width / size.width, height / size.height) * (current.zoom ?? 1);
        const gapX = width - size.width * scale;
        const gapY = height - size.height * scale;
        update({
          x: Math.abs(gapX) > 0.5 ? clamp(current.x + deltaX * 100 / gapX) : current.x,
          y: Math.abs(gapY) > 0.5 ? clamp(current.y + deltaY * 100 / gapY) : current.y,
        });
      }

      render = sync;
      render(fit);
      for (const button of modeButtons) {
        button.onclick = () => update({ mode: button.dataset.singleMode === 'contain' ? 'contain' : 'cover' });
      }
      background.onchange = () => {
        const mode = background.value;
        update({ background: mode === 'solid' ? { mode, color: backgroundColor.value } : mode === 'blur' ? { mode, strength: blurInput.valueAsNumber } : undefined });
      };
      blurInput.oninput = () => update({ background: { mode: 'blur', strength: blurInput.valueAsNumber } });
      backgroundColor.oninput = () => update({ background: { mode: 'solid', color: backgroundColor.value } });
      zoomInput.oninput = () => {
        const percent = zoomInput.valueAsNumber;
        if (Number.isInteger(percent) && percent >= 50 && percent <= 300) update({ zoom: percent / 100 });
      };
      zoomInput.onblur = () => {
        const percent = zoomInput.valueAsNumber;
        if (!Number.isFinite(percent)) { sync(getFit(target.channel)); return; }
        update({ zoom: Math.min(300, Math.max(50, Math.round(percent))) / 100 });
      };
      zoomInput.onkeydown = event => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        zoomInput.blur();
      };
      zoomOut.onclick = () => changeZoom(-0.1);
      zoomIn.onclick = () => changeZoom(0.1);
      controls.querySelector<HTMLButtonElement>('[data-zoom-reset]')!.onclick = () => update({ zoom: 1, x: 50, y: 50 });
      let drag: { id: number; x: number; y: number } | undefined;
      viewport.onpointerdown = event => {
        if (event.button !== 0 || drag || getFit(target.channel).mode !== 'cover') return;
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
        viewport.setPointerCapture(event.pointerId);
      };
      viewport.onpointermove = event => {
        if (drag?.id !== event.pointerId) return;
        move(event.clientX - drag.x, event.clientY - drag.y);
        drag.x = event.clientX;
        drag.y = event.clientY;
      };
      viewport.onlostpointercapture = () => { drag = undefined; };
      const directions: Record<string, readonly [number, number]> = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] };
      viewport.onkeydown = event => {
        const offset = directions[event.key];
        if (!offset) return;
        event.preventDefault();
        move(...offset);
      };
    }
    function renderFit() {
      if (!single) return;
      const source = sources[0];
      if (source?.original) renderSingleFit(single, source);
      else fitHost.replaceChildren();
    }
    function renderProductMatches(rows: ReturnType<typeof getRows>, filterValue: string, activeKeys: ReadonlySet<string>, groupTargets?: ReadonlySet<string>, container = productMatches) {
      if (!container) return;
      const targetRows = new Map<string, number>();
      const issueRows = new Map<string, number>();
      const nameKey = (scope: ImageScope, name: string) => JSON.stringify([scope.storeId, scope.channel, name]);
      rows.forEach((row, index) => {
        if (row.target) targetRows.set(row.target.id, index);
        else if (row.result.storeId && row.result.channel && row.candidates?.length !== 0) {
          issueRows.set(JSON.stringify([row.result.storeId, row.result.channel, row.result.name]), index);
        }
      });
      const entries = targets.filter(target => activeKeys.has(scopeKey(target))).map(target => {
        const index = targetRows.get(target.id) ?? issueRows.get(nameKey(target, target.name));
        const row = index === undefined ? undefined : rows[index];
        const isIncluded = Boolean(row?.result.status === 'ready' && !excluded.has(rowKey(row.source, row.result)));
        const status = row?.target?.id === target.id ? 'matched' : 'unmatched';
        return { target, index, row, isIncluded, status };
      });
      const values = new FormData(matchFilters!);
      const term = String(values.get('match-name') ?? '').trim().toLowerCase();
      const store = values.get('match-store');
      const channel = values.get('match-channel');
      const dish = values.get('match-dish');
      const image = values.get('match-image');
      const filtered = entries.filter(({ target, status }) => groupTargets ? groupTargets.has(target.id) :
        (!filterValue || status === filterValue)
        && target.name.toLowerCase().includes(term)
        && (!store || target.storeId === store)
        && (!channel || target.channel === channel)
        && (!dish || target.dishType === dish)
        && (!image || Boolean(state.assignments[target.id]) === (image === 'yes')));

      const limit = 20;
      const pageCount = Math.max(1, Math.ceil(filtered.length / limit));
      matchPage = Math.min(matchPage, pageCount - 1);
      const focused = document.activeElement;
      const focusedKey = focused instanceof HTMLElement && container.contains(focused)
        ? focused.dataset.productInclude ?? focused.dataset.productResolve : undefined;

      const grouped = groupTargets !== undefined;
      const previousTable = grouped ? container.querySelector<HTMLElement>('[data-detail-scroll]') : null;
      const scrollTop = previousTable?.dataset.detailScroll === String(matchPage) ? previousTable.scrollTop : 0;
      const scrollLeft = previousTable?.scrollLeft ?? 0;
      const pageEntries = filtered.slice(matchPage * limit, (matchPage + 1) * limit);
      const renderRow = ({ target, index, row, isIncluded, status }: typeof pageEntries[number]) => {
        const pending = status === 'matched' && isIncluded;
        const resultLabel = status === 'matched'
          ? pending ? state.assignments[target.id] ? '待覆盖' : '待新增' : row?.result.status === 'skipped' ? '已有图跳过' : '已排除'
          : row?.candidates && row.candidates.length > 1 ? '同名待处理' : '未匹配';
        return `<tr>
          <td>${esc(target.name)}</td>${grouped ? '' : `<td>${esc(target.store)}</td>`}<td>${channelName(target.channel)}</td>
          <td>${thumbnail(target.id)}</td>
          <td>${isIncluded ? `<span data-review-variant="${index}" title="${esc(row!.source.filename)}">生成预览…</span>` : '—'}</td>
          <td>${grouped
            ? `<span class="mpi-result-status" data-status="${pending ? 'ready' : status}" title="${esc(row?.result.reason ?? '未匹配到图片')}">${resultLabel}</span>`
            : `<span title="${esc(row?.result.reason ?? '未匹配到图片')}">${status === 'matched' ? '已匹配' : '未匹配'}</span>
              ${status === 'matched' && !isIncluded ? `<span class="mpi-review-row-note">${resultLabel}</span>` : ''}`}
            ${row?.candidates && row.candidates.length > 1 ? `<select data-product-resolve="${index}" aria-label="选择同名商品">
              <option value="">请选择</option>${row.candidates.map(item => `<option value="${esc(item.id)}" ${item.id === row.target?.id ? 'selected' : ''}>${esc(item.name)} · ${dishTypeLabel[item.dishType]} · ${esc(item.category)} · ${esc(item.productId)}</option>`).join('')}
            </select>` : ''}</td>
          <td>${row?.result.status === 'ready' ? `<input type="checkbox" data-product-include="${index}" aria-label="纳入更新 ${esc(target.name)}" ${isIncluded ? 'checked' : ''} ${saving || reading ? 'disabled' : ''}>` : '—'}</td>
        </tr>`;
      };
      const storeGroups = new Map<string, typeof pageEntries>();
      if (grouped) {
        for (const entry of pageEntries) {
          const storeId = entry.target.storeId;
          const group = storeGroups.get(storeId);
          if (group) group.push(entry);
          else storeGroups.set(storeId, [entry]);
        }
      }
      const body = grouped && storeGroups.size
        ? [...storeGroups.values()].map(group => `<tbody>
          <tr class="mpi-detail-store"><th scope="rowgroup" colspan="6">${esc(group[0].target.store)}</th></tr>
          ${group.map(renderRow).join('')}</tbody>`).join('')
        : `<tbody>${pageEntries.map(renderRow).join('') || `<tr><td colspan="${grouped ? 6 : 7}">没有符合条件的商品</td></tr>`}</tbody>`;

      container.innerHTML = `<div class="mpi-table mpi-batch-results" ${grouped ? `data-detail-scroll="${matchPage}" tabindex="0" aria-label="商品匹配明细表格"` : ''}><table aria-label="商品匹配结果">
        <thead><tr><th>商品名称</th>${grouped ? '' : '<th>门店</th>'}<th>产线/渠道</th><th>现用图</th><th>匹配新图</th><th>${grouped ? '更新结果' : '匹配状态'}</th><th>纳入更新</th></tr></thead>
        ${body}
      </table></div>
      <div class="mpi-tools mpi-review-pagination"><span data-review-count role="status">共 ${filtered.length} 项 · 第 ${matchPage + 1}/${pageCount} 页</span>
        <button type="button" class="ba-btn" data-match-prev ${matchPage === 0 ? 'disabled' : ''}>上一页</button>
        <button type="button" class="ba-btn" data-match-next ${matchPage + 1 >= pageCount ? 'disabled' : ''}>下一页</button>
      </div>`;
      container.querySelector<HTMLElement>('[data-detail-scroll]')?.scrollTo(scrollLeft, scrollTop);
      for (const [selector, increment] of [['[data-match-prev]', -1], ['[data-match-next]', 1]] as const) {
        container.querySelector<HTMLButtonElement>(selector)!.onclick = () => {
          matchPage += increment;
          renderPreview();
          const button = container.querySelector<HTMLButtonElement>(selector)!;
          (button.disabled ? container.querySelector<HTMLButtonElement>(increment === 1 ? '[data-match-prev]' : '[data-match-next]') : button)?.focus();
        };
      }
      for (const input of container.querySelectorAll<HTMLInputElement>('[data-product-include]')) {
        input.onchange = () => {
          const row = rows[Number(input.dataset.productInclude)];
          const key = rowKey(row.source, row.result);
          if (input.checked) excluded.delete(key);
          else excluded.add(key);
          renderPreview();
        };
      }
      for (const select of container.querySelectorAll<HTMLSelectElement>('[data-product-resolve]')) {
        select.onchange = () => {
          const row = rows[Number(select.dataset.productResolve)];
          resolutions[JSON.stringify([row.result.storeId, row.result.channel, row.result.name])] = select.value;
          renderPreview();
        };
      }
      if (focusedKey !== undefined) container.querySelector<HTMLElement>(`[data-product-include="${focusedKey}"],[data-product-resolve="${focusedKey}"]`)?.focus({ preventScroll: true });
      void loadReviewVariants(container, rows);
    }

    function renderBatchReview(rows: ReturnType<typeof getRows>, filterValue: string, scopes: ImageScope[], activeKeys: ReadonlySet<string>) {
      const groups = new Map(sources.map(source => [source.id, {
        source, targets: new Set<string>(), stores: new Map<string, string>(), channels: new Set<ImageChannel>(),
        added: new Set<string>(), replaced: new Set<string>(), skipped: new Set<string>(), missing: [] as ImageResult[], issues: [] as ImageResult[],
      }]));
      for (const row of rows) {
        const group = groups.get(row.source.id)!;
        if (row.target) {
          group.targets.add(row.target.id);
          group.stores.set(row.target.storeId, row.target.store);
          group.channels.add(row.target.channel);
          if (row.result.status !== 'ready' || excluded.has(rowKey(row.source, row.result))) group.skipped.add(row.target.id);
          else if (state.assignments[row.target.id]) group.replaced.add(row.target.id);
          else group.added.add(row.target.id);
        } else {
          for (const candidate of row.candidates ?? []) group.targets.add(candidate.id);
          if (row.candidates?.length === 0) group.missing.push(row.result);
          else group.issues.push(row.result);
        }
      }

      const images = [...groups.values()];
      const reviewImages = images.filter(group => group.issues.length || group.missing.length);
      const pending = images.filter(group => group.issues.length || (!group.stores.size && group.missing.length));
      const totals = images.reduce((sum, group) => ({
        added: sum.added + group.added.size, replaced: sum.replaced + group.replaced.size, skipped: sum.skipped + group.skipped.size,
      }), { added: 0, replaced: 0, skipped: 0 });
      const metrics = [
        ['files', '上传图片', `${images.length} 张`],
        ['scope', '已选范围', `${new Set(scopes.map(scope => scope.storeId)).size} 家门店 · ${new Set(scopes.map(scope => scope.channel)).size} 个渠道`],
        ['ready', '待更新', `${totals.added + totals.replaced} 条`],
        ['added', '新增', `${totals.added} 条`],
        ['replaced', '覆盖', `${totals.replaced} 条`],
        ['skipped', '跳过', `${totals.skipped} 条`],
        ['issues', '待处理异常', `${pending.length} 张`],
      ];
      reviewSummary!.innerHTML = metrics.map(([key, label, value]) => {
        const emphasis = key === 'ready' ? 'primary' : key === 'issues' && pending.length ? 'warning' : '';
        return `<div class="mpi-review-metric" data-metric="${key}" data-emphasis="${emphasis}"><dt>${label}</dt><dd>${value}</dd></div>`;
      }).join('');
      reviewTabs!.querySelectorAll<HTMLButtonElement>('[data-review-view]').forEach(button => {
        const view = button.dataset.reviewView;
        button.setAttribute('aria-pressed', String(view === reviewView));
        if (view === 'issues') button.textContent = `异常（${reviewImages.length}）`;
      });

      const showProducts = reviewView === 'products';
      matchFilters!.hidden = !showProducts;
      reviewGroups!.hidden = showProducts;
      reviewFilters!.hidden = showProducts;
      reviewResultFilter!.hidden = reviewView !== 'images';
      const term = reviewSearch!.value.trim().toLowerCase();
      const selectedResult = reviewView === 'images' ? reviewResultSelect!.value : '';
      const resultOf = (group: typeof images[number]): keyof typeof imageReviewResults =>
        !group.stores.size ? 'unmatched' : group.issues.length || group.missing.length ? 'partial' : 'matched';
      const visible = (reviewView === 'issues' ? reviewImages : images).filter(group =>
        (!selectedResult || resultOf(group) === selectedResult) && group.source.filename.toLowerCase().includes(term));
      const groupLimit = 20;
      const pages = Math.max(1, Math.ceil(visible.length / groupLimit));
      reviewPage = Math.min(reviewPage, pages - 1);
      const pageGroups = visible.slice(reviewPage * groupLimit, (reviewPage + 1) * groupLimit);
      productMatches!.hidden = !showProducts;
      if (showProducts) renderProductMatches(rows, filterValue, activeKeys);
      else productMatches!.replaceChildren();

      if (imageDetails?.dialog.open) {
        const group = groups.get(imageDetails.sourceId);
        if (!group) imageDetails.dialog.close();
        else {
          const detailDialog = imageDetails.dialog;
          const view = imageDetails.view;
          const scopedTargets = view === 'all' ? group.targets
            : view === 'stores' || view === 'channels' ? undefined : group[view];
          detailDialog.classList.toggle('mpi-image-detail-compact', !scopedTargets?.size);
          detailDialog.querySelectorAll<HTMLButtonElement>('[data-image-detail-tab]').forEach(tab => {
            const tabView = tab.dataset.imageDetailTab as ImageDetailView;
            tab.setAttribute('aria-pressed', String(tabView === view));
            const count = tabView === 'all' ? '' : `（${group[tabView].size}）`;
            tab.textContent = imageDetailViews[tabView] + count;
          });
          const summary = detailDialog.querySelector<HTMLElement>('[data-image-detail-summary]')!;
          summary.textContent = group.targets.size
            ? `命中 ${group.stores.size} 家门店 · ${group.channels.size} 个渠道 · 待更新 ${group.added.size + group.replaced.size} 条`
            : group.issues.length ? '图片存在待处理异常' : '未匹配到商品';
          const issues = detailDialog.querySelector<HTMLElement>('[data-image-detail-issues]')!;
          const issueDetails = [...group.issues, ...group.missing];
          const wasOpen = issues.querySelector('details')?.open ?? false;
          const scopeTable = issueDetails.length ? renderImageIssueScopes(issueDetails) : '';
          issues.hidden = view !== 'all';
          if (!scopeTable || !group.targets.size) issues.innerHTML = scopeTable;
          else issues.innerHTML = `<details ${wasOpen ? 'open' : ''}>
            <summary>未命中及异常范围（${issueDetails.length} 个组合）</summary>${scopeTable}
          </details>`;
          const hint = detailDialog.querySelector<HTMLElement>('[data-image-detail-hint]')!;
          hint.hidden = Boolean(group.targets.size || group.issues.length || !group.missing.length);
          const matches = detailDialog.querySelector<HTMLElement>('[data-image-detail-matches]')!;
          if (scopedTargets?.size) renderProductMatches(rows, '', activeKeys, scopedTargets, matches);
          else matches.replaceChildren();

          const viewPanel = detailDialog.querySelector<HTMLElement>('[data-image-detail-panel]')!;
          if (view === 'stores') {
            viewPanel.innerHTML = group.stores.size
              ? `<ul class="mpi-detail-hit-stores" aria-label="命中门店">${[...group.stores.values()].map(name => `<li>${esc(name)}</li>`).join('')}</ul>`
              : '<p>没有命中门店</p>';
          } else if (view === 'channels') {
            viewPanel.innerHTML = group.channels.size ? imageChannelGroups.map(channelGroup => {
              const channels = channelGroup.channels.filter(channel => group.channels.has(channel.id));
              return channels.length ? `<section><h4>${esc(channelGroup.name)}</h4>
                <ul class="mpi-detail-hit-channels">${channels.map(channel => `<li>${esc(channel.name)}</li>`).join('')}</ul>
              </section>` : '';
            }).join('') : '<p>没有命中渠道</p>';
          } else {
            viewPanel.innerHTML = view !== 'all' && !scopedTargets?.size ? `<p>没有${imageDetailViews[view]}记录</p>` : '';
          }
        }
      }
      if (showProducts) return;

      reviewGroups!.innerHTML = `<div class="mpi-table mpi-batch-results"><table aria-label="按图片核对">
        <thead><tr><th>图片</th><th>命中门店</th><th>命中渠道</th><th>新增</th><th>覆盖</th><th>跳过</th><th>匹配结果</th><th>操作</th></tr></thead>
        <tbody>${pageGroups.map(group => {
          const { source } = group;
          const reviewResult = imageReviewResults[resultOf(group)];
          return `<tr><td><span class="mpi-review-file">${source.original ? `<img loading="lazy" src="${draftUrl(source.original)}" alt="">` : ''}<span>${esc(source.filename)}</span></span></td>
            ${(['stores', 'channels', 'added', 'replaced', 'skipped'] as const).map(view =>
              `<td><button type="button" class="mpi-link" data-review-image="${esc(source.id)}" data-image-detail-view="${view}" aria-haspopup="dialog"
                aria-label="${imageDetailViews[view]} ${group[view].size}，查看明细">${group[view].size}</button></td>`).join('')}
            <td>${reviewResult}</td>
            <td><button type="button" class="mpi-link" data-review-image="${esc(source.id)}" aria-haspopup="dialog">查看明细</button></td></tr>`;
        }).join('') || '<tr><td colspan="8">没有符合条件的图片</td></tr>'}</tbody></table></div>
        <div class="mpi-tools mpi-review-pagination"><span>共 ${visible.length} 张 · 第 ${reviewPage + 1}/${pages} 页</span>
          <button type="button" class="ba-btn" data-review-page="-1" ${reviewPage === 0 ? 'disabled' : ''}>上一页</button>
          <button type="button" class="ba-btn" data-review-page="1" ${reviewPage + 1 >= pages ? 'disabled' : ''}>下一页</button>
        </div>`;

      reviewGroups!.querySelectorAll<HTMLButtonElement>('[data-review-image]').forEach(button => {
        button.onclick = () => {
          const sourceId = button.dataset.reviewImage!;
          const initialView = (button.dataset.imageDetailView ?? 'all') as ImageDetailView;
          const group = groups.get(sourceId)!;
          const detailDialog = openDialog('图片匹配明细', `
            <div class="mpi-image-detail-context">
              <div class="mpi-image-detail-identity">
                ${group.source.original ? `<img src="${draftUrl(group.source.original)}" alt="待核对图片">` : ''}
                <div>
                  <p class="mpi-review-detail-name">${esc(group.source.filename)}</p>
                  <p data-image-detail-summary role="status"></p>
                  <p class="mpi-image-issue-hint" data-image-detail-hint hidden>请核对文件名（不含扩展名）是否与所选范围内的商品名称一致。</p>
                </div>
              </div>
              <div class="mpi-tools mpi-detail-tabs" role="group" aria-label="图片明细视图">
                ${Object.entries(imageDetailViews).map(([view, label]) => `<button type="button" class="ba-btn"
                  data-image-detail-tab="${view}" aria-pressed="false">${label}</button>`).join('')}
              </div>
              <div data-image-detail-issues></div>
              <div class="mpi-detail-view-panel" data-image-detail-panel></div>
            </div>
            <div data-image-detail-matches></div>
            <div class="mpi-issue-scope-view" data-issue-scope-view hidden></div>`);
          detailDialog.classList.add('mpi-image-detail-dialog');
          const closeDetail = detailDialog.querySelector<HTMLButtonElement>('[data-close]')!;
          const title = detailDialog.querySelector<HTMLElement>('header h3')!;
          const scopeView = detailDialog.querySelector<HTMLElement>('[data-issue-scope-view]')!;
          const issueHost = detailDialog.querySelector<HTMLElement>('[data-image-detail-issues]')!;
          let origin: { trigger: HTMLButtonElement; rowIndex: number; scrollLeft: number; scrollTop: number } | undefined;
          function closeScopeOrDialog() {
            if (!origin) { detailDialog.close(); return; }
            const { trigger, rowIndex, scrollLeft, scrollTop } = origin;
            origin = undefined;
            scopeView.hidden = true;
            detailDialog.removeAttribute('data-scope-view');
            title.textContent = '图片匹配明细';
            detailDialog.setAttribute('aria-label', '图片匹配明细');
            closeDetail.textContent = '×';
            closeDetail.setAttribute('aria-label', '关闭');
            issueHost.querySelector<HTMLElement>('.mpi-image-issue-scopes')?.scrollTo(scrollLeft, scrollTop);
            const replacement = issueHost.querySelectorAll<HTMLTableRowElement>('tbody tr')[rowIndex]
              ?.querySelector<HTMLButtonElement>(`[data-issue-scope="${trigger.dataset.issueScope}"]`);
            const focusTarget = trigger.isConnected ? trigger : replacement ?? closeDetail;
            focusTarget.focus({ preventScroll: true });
          }
          closeDetail.onclick = closeScopeOrDialog;
          issueHost.addEventListener('click', event => {
            const trigger = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-issue-scope]');
            const row = trigger?.closest('tr');
            const content = row?.querySelector<HTMLTemplateElement>('[data-issue-scope-content]');
            const scroll = issueHost.querySelector<HTMLElement>('.mpi-image-issue-scopes');
            if (!trigger || !row || !content || !scroll) return;
            origin = { trigger, rowIndex: row.sectionRowIndex, scrollLeft: scroll.scrollLeft, scrollTop: scroll.scrollTop };
            scopeView.replaceChildren(content.content.cloneNode(true));
            scopeView.hidden = false;
            detailDialog.setAttribute('data-scope-view', '');
            title.textContent = '影响范围';
            detailDialog.setAttribute('aria-label', '影响范围');
            closeDetail.textContent = '←';
            closeDetail.setAttribute('aria-label', '返回匹配明细');
            scopeView.querySelector<HTMLElement>(`[data-scope-panel="${trigger.dataset.issueScope}"] h4`)?.focus();
          });
          detailDialog.addEventListener('keydown', event => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            event.stopPropagation();
            closeScopeOrDialog();
          });
          imageDetails = { sourceId, dialog: detailDialog, view: initialView };
          matchPage = 0;
          const tabs = detailDialog.querySelectorAll<HTMLButtonElement>('[data-image-detail-tab]');
          tabs.forEach(tab => tab.onclick = () => {
            if (imageDetails?.dialog !== detailDialog) return;
            const view = tab.dataset.imageDetailTab as ImageDetailView;
            if (imageDetails.view === view) return;
            imageDetails.view = view;
            matchPage = 0;
            detailDialog.querySelector<HTMLElement>('[data-detail-scroll]')?.scrollTo(0, 0);
            renderPreview();
          });
          detailDialog.addEventListener('close', () => {
            if (imageDetails?.dialog !== detailDialog) return;
            imageDetails = undefined;
            [...reviewGroups!.querySelectorAll<HTMLButtonElement>('[data-review-image]')]
              .find(item => item.dataset.reviewImage === sourceId && (item.dataset.imageDetailView ?? 'all') === initialView)?.focus();
          }, { once: true });
          renderPreview();
          if (initialView !== 'all') [...tabs].find(tab => tab.dataset.imageDetailTab === initialView)?.focus();
        };
      });
      reviewGroups!.querySelectorAll<HTMLButtonElement>('[data-review-page]').forEach(button => {
        button.onclick = () => {
          reviewPage += Number(button.dataset.reviewPage);
          renderPreview();
          (reviewGroups!.querySelector<HTMLButtonElement>(`[data-review-page="${button.dataset.reviewPage}"]:enabled`)
            ?? reviewGroups!.querySelector<HTMLButtonElement>('[data-review-page]:enabled'))?.focus();
        };
      });

    }

    function renderPreview(scopes = step === uploadStep ? activeImageScopes() : []) {
      const rows = step === uploadStep ? getRows(scopes) : [];
      const ready = rows.filter(row => row.result.status === 'ready' && !excluded.has(rowKey(row.source, row.result)));
      const matched = rows.some(row => Boolean(row.target));
      const canConfirm = single ? ready.length > 0 : matched;
      const blocked = saving || reading || (step === 1 ? !sources.some(source => source.original) : step === 2 ? !selectedStores.size : step === 3 ? missingStores().length > 0 : !canConfirm);
      confirm.disabled = blocked;
      confirm.dataset.blocked = String(blocked);
      confirm.textContent = single ? '保存图片' : step < uploadStep ? '下一步' : ready.length ? `确认更新 ${ready.length} 项` : '确认更新';
      if ((step !== 1 && step !== uploadStep) || !preview) return;
      const toolbar = setup.querySelector<HTMLElement>('[data-batch-toolbar]')!;
      const loading = toolbar.querySelector<HTMLElement>('[data-batch-loading]')!;
      const exportButton = toolbar.querySelector<HTMLButtonElement>('[data-export-unmatched-products]')!;
      const removeBatch = toolbar.querySelector<HTMLButtonElement>('[data-remove-batch]')!;
      removeBatch.hidden = !sources.length;
      removeBatch.disabled = true;
      const actions = toolbar.querySelector<HTMLElement>('[data-batch-actions]')!;
      actions.hidden = !sources.length && !reading;
      loading.hidden = !reading;
      back.disabled = reading || saving;
      files.disabled = reading || saving;
      const dropZone = files.closest('.mpi-upload')!;
      dropZone.classList.toggle('mpi-upload-compact', sources.length > 0);
      if (sources.length && dropZone.parentElement !== actions) actions.prepend(dropZone);
      else if (!sources.length && dropZone.parentElement === actions) toolbar.after(dropZone);
      const addLabel = sources.length ? '添加图片' : '选择图片';
      dropZone.querySelector<HTMLElement>('strong')!.textContent = addLabel;
      files.setAttribute('aria-label', addLabel);
      const isReview = step === uploadStep;
      const hint = setup.querySelector<HTMLElement>('[data-match-hint]')!;
      const hintText = !isReview || reading || saving ? '' : !matched
        ? '没有图片匹配到商品，请检查图片文件名是否与商品名称一致。'
        : !ready.length ? '已有匹配，本次没有待更新图片，确认后可查看跳过结果。' : '';
      hint.textContent = hintText;
      hint.hidden = !hintText;
      const selectionBar = toolbar.querySelector<HTMLElement>('[data-source-selection]')!;
      selectionBar.hidden = isReview || !sources.length;
      exportButton.hidden = !isReview;
      const resultFilter = matchFilters!.elements.namedItem('match-result') as HTMLSelectElement;
      review!.hidden = !isReview;
      matchFilters!.hidden = true;
      productMatches!.hidden = true;
      preview.hidden = isReview;
      removeBatch.hidden = isReview || !sources.length;
      if (isReview) {
        preview.replaceChildren();
        const activeKeys = new Set(scopes.map(scopeKey));
        renderBatchReview(rows, resultFilter.value, scopes, activeKeys);
        const matchedIds = new Set(rows.flatMap(row => row.target ? [row.target.id] : []));
        const unmatched = targets.filter(target => activeKeys.has(scopeKey(target)) && !matchedIds.has(target.id));
        exportButton.disabled = !unmatched.length || reading || saving;
        exportButton.onclick = () => download('未匹配商品', [
          ['商品名称', '门店', '产线/渠道'],
          ...unmatched.map(target => [target.name, target.store, channelName(target.channel)]),
        ]);
        return;
      }
      productMatches!.replaceChildren();
      if (!sources.length) {
        preview.replaceChildren();
        return;
      }

      preview.innerHTML = `<ul class="mpi-source-grid" aria-label="已选图片">
        ${sources.map(source => `<li class="mpi-source-card">
          <div class="mpi-source-media">
            ${source.original ? `<img src="${draftUrl(source.original)}" alt="" loading="lazy">` : ''}
            <label class="mpi-source-check">
              <input type="checkbox" data-select-file="${source.id}" aria-label="选择图片 ${esc(source.filename)}">
            </label>
            <button type="button" class="ba-btn mpi-source-remove" data-remove="${source.id}" aria-label="移除 ${esc(source.filename)}" title="移除">×</button>
          </div>
          <div class="mpi-source-info">
            <span class="mpi-source-name" title="${esc(source.filename)}">${esc(source.filename)}</span>
            ${source.error ? `<p class="mpi-source-error">${esc(source.error)}</p>` : ''}
          </div>
        </li>`).join('')}
      </ul>`;
      const selectAll = selectionBar.querySelector<HTMLInputElement>('[data-select-all-files]')!;
      const selectionCount = selectionBar.querySelector<HTMLElement>('[data-selected-file-count]')!;
      const fileChecks = Array.from(preview.querySelectorAll<HTMLInputElement>('[data-select-file]'));
      function syncFileSelection() {
        const count = selectedSources.size;
        selectionCount.textContent = count ? `已选 ${count} 张` : '';
        selectAll.checked = count === sources.length;
        selectAll.indeterminate = count > 0 && count < sources.length;
        selectAll.disabled = reading || saving;
        removeBatch.disabled = !count || reading || saving;
        removeBatch.onclick = () => removeFiles(new Set(selectedSources));
        for (const check of fileChecks) {
          check.checked = selectedSources.has(check.dataset.selectFile!);
          check.closest('.mpi-source-card')?.toggleAttribute('data-selected', check.checked);
          check.disabled = reading || saving;
        }
      }
      selectAll.onchange = () => {
        for (const source of sources) {
          if (selectAll.checked) selectedSources.add(source.id);
          else selectedSources.delete(source.id);
        }
        syncFileSelection();
      };
      for (const check of fileChecks) {
        check.onchange = () => {
          const id = check.dataset.selectFile!;
          if (check.checked) selectedSources.add(id);
          else selectedSources.delete(id);
          syncFileSelection();
        };
      }
      syncFileSelection();
      preview.querySelectorAll<HTMLButtonElement>('[data-remove]').forEach(button => {
        button.disabled = reading || saving;
        button.onclick = () => removeFiles(new Set([button.dataset.remove!]));
      });
    }
    async function addFiles(selectedFiles: FileList | File[]) {
      if (reading || saving || !selectedFiles.length) return;
      reading = true;
      error.textContent = '';
      const inbound = Array.from(selectedFiles).slice(0, single ? 1 : undefined);
      if (inbound.length + (single ? 0 : sources.length) > maxBatchImages) {
        reading = false;
        error.textContent = `每批最多选择 ${maxBatchImages} 张图片`;
        return;
      }
      renderPreview();
      try {
        const decoded: ImageSource[] = [];
        for (const file of inbound) {
          const row: ImageSource = { id: crypto.randomUUID(), filename: file.name };
          try {
            if (!accept.split(',').includes(file.type) || !/\.(?:jpe?g|png|webp)$/i.test(file.name)) throw Error('图片格式不支持');
            if (file.size > 15 * 1024 * 1024) throw Error('单张图片不能超过 15 MB');
            const bitmap = await createImageBitmap(file);
            const supported = bitmap.width > 0 && bitmap.height > 0 && bitmap.width * bitmap.height <= 32_000_000;
            bitmap.close();
            if (!supported) throw Error('图片像素不能超过 3200 万');
            row.original = file;
          } catch (failure) { row.error = failure instanceof DOMException ? '图片无法读取' : message(failure); }
          decoded.push(row);
        }
        if (dialog.open) {
          if (single) {
            for (const url of draftUrls.values()) URL.revokeObjectURL(url);
            draftUrls.clear();
            singleFit = undefined;
            sources = decoded;
          } else sources = [...sources, ...decoded];
        }
      } finally {
        reading = false;
        files.value = '';
        if (dialog.open) { renderFiles(); renderFit(); renderPreview(); }
      }
    }
    files.onchange = () => { if (files.files) void addFiles(files.files); };
    const dropZone = dialog.querySelector<HTMLElement>('.mpi-upload')!;
    dropZone.ondragover = event => event.preventDefault();
    dropZone.ondrop = event => { event.preventDefault(); if (event.dataTransfer) void addFiles(event.dataTransfer.files); };
    const scopeInputs = Array.from(dialog.querySelectorAll<HTMLInputElement>('input[name=scope]'));
    const onScopeChange = () => { renderScope(); renderFit(); renderPreview(); };
    const picker = dialog.querySelector<HTMLInputElement>('[data-store-picker-search]')!;
    const pickerRows = Array.from(dialog.querySelectorAll<HTMLElement>('[data-picker-store]'));
    const storeAll = dialog.querySelector<HTMLInputElement>('[data-store-all]')!;
    const lineInputs = Array.from(dialog.querySelectorAll<HTMLInputElement>('[data-pick-line]'));
    const lineGroups = Array.from(dialog.querySelectorAll<HTMLInputElement>('[data-pick-line-group]'), input => ({
      input,
      lines: Array.from(input.closest('.mpi-channel-group')!.querySelectorAll<HTMLInputElement>('[data-pick-line]')),
    }));
    const visibleStoreInputs = () => pickerRows.filter(row => !row.hidden).map(row => row.querySelector('input')!);
    const activeInputs = () => scopeInputs.filter(input => selectedStores.has(input.dataset.storeId!));
    const missingStores = () => {
      const covered = new Set(activeInputs().filter(input => input.checked).map(input => input.dataset.storeId));
      return stores.filter(store => selectedStores.has(store.storeId) && !covered.has(store.storeId));
    };
    const availableFor = (line: HTMLInputElement) => activeInputs().filter(input => input.dataset.channel === line.dataset.pickLine);
    function syncScopeCheckbox(input: HTMLInputElement, eligible: HTMLInputElement[]) {
      const selectedCount = eligible.filter(scope => scope.checked).length;
      input.disabled = eligible.length === 0;
      input.checked = selectedCount > 0 && selectedCount === eligible.length;
      input.indeterminate = selectedCount > 0 && !input.checked;
      input.closest('label')!.toggleAttribute('data-disabled', input.disabled);
    }
    function renderScope() {
      const visible = visibleStoreInputs();
      storeAll.disabled = !visible.length;
      storeAll.checked = visible.length > 0 && visible.every(input => input.checked);
      storeAll.indeterminate = !storeAll.checked && visible.some(input => input.checked);
      dialog.querySelector('[data-store-total]')!.textContent = `（${selectedStores.size}）`;
      const selectedList = dialog.querySelector<HTMLElement>('[data-selected-stores]')!;
      selectedList.innerHTML = stores.filter(store => selectedStores.has(store.storeId)).map(store =>
        `<article><div><strong>${esc(store.name)}</strong><small>MID ${esc(store.storeId)}</small></div>
          <button type="button" data-remove-store="${esc(store.storeId)}" aria-label="移除 ${esc(store.name)}">×</button></article>`).join('')
        || '<div class="mpi-picker-empty">暂无已选，请在左侧勾选门店</div>';
      selectedList.querySelectorAll<HTMLButtonElement>('[data-remove-store]').forEach(button => button.onclick = () => {
        const input = pickerRows.map(row => row.querySelector('input')!).find(item => item.dataset.pickStore === button.dataset.removeStore)!;
        input.checked = false;
        updateStore(input);
        onScopeChange();
        selectedList.querySelector<HTMLButtonElement>('button')?.focus();
        if (!selectedList.querySelector('button')) (step === 2 ? picker : back).focus();
      });
      for (const line of lineInputs) syncScopeCheckbox(line, availableFor(line));
      for (const group of lineGroups) syncScopeCheckbox(group.input, group.lines.flatMap(availableFor));
    }
    function updateStore(input: HTMLInputElement) {
      const id = input.dataset.pickStore!;
      if (!input.checked) { selectedStores.delete(id); return; }
      selectedStores.add(id);
    }
    let pickerPage = 1;
    const pickerStores = pickerRows.map(row => {
      const id = row.querySelector('input')!.dataset.pickStore!;
      return { id, name: stores.find(store => store.storeId === id)!.name };
    });
    const pickerPrevious = dialog.querySelector<HTMLButtonElement>('[data-picker-prev]')!;
    const pickerNext = dialog.querySelector<HTMLButtonElement>('[data-picker-next]')!;
    function renderPickerPage() {
      const result = resolveFlowStorePage(pickerStores, picker.value, pickerPage);
      pickerPage = result.page;
      const visibleIds = new Set(result.items.map(item => item.id));
      pickerRows.forEach(row => { row.hidden = !visibleIds.has(row.querySelector('input')!.dataset.pickStore!); });
      dialog.querySelector<HTMLElement>('[data-picker-empty]')!.hidden = result.count > 0;
      dialog.querySelector<HTMLElement>('[data-picker-pages]')!.hidden = !result.count;
      dialog.querySelector('[data-picker-count]')!.textContent = `共 ${result.count} 条`;
      dialog.querySelector('[data-picker-number]')!.textContent = String(result.page);
      pickerPrevious.disabled = result.page <= 1;
      pickerNext.disabled = result.page >= result.pages;
      renderScope();
    }
    const resetPicker = () => { pickerPage = 1; renderPickerPage(); };
    picker.oninput = resetPicker;
    dialog.querySelector<HTMLButtonElement>('[data-picker-reset]')!.onclick = () => { picker.value = ''; resetPicker(); picker.focus(); };
    pickerPrevious.onclick = () => { pickerPage--; renderPickerPage(); };
    pickerNext.onclick = () => { pickerPage++; renderPickerPage(); };
    pickerRows.forEach(row => {
      const input = row.querySelector('input')!;
      input.onchange = () => { updateStore(input); onScopeChange(); };
    });
    storeAll.onchange = () => {
      for (const input of visibleStoreInputs()) {
        if (input.checked === storeAll.checked) continue;
        input.checked = storeAll.checked;
        updateStore(input);
      }
      onScopeChange();
    };
    lineInputs.forEach(line => line.onchange = () => {
      for (const input of availableFor(line)) input.checked = line.checked;
      onScopeChange();
    });
    for (const group of lineGroups) {
      group.input.onchange = () => {
        for (const scope of group.lines.flatMap(availableFor)) scope.checked = group.input.checked;
        onScopeChange();
      };
    }
    renderPickerPage();

    const refreshOpenUpload = (event: Event) => {
      const change = (event as CustomEvent<ImageJobsChange>).detail;
      if (change.brandId === brandId && change.state && dialog.open && !saving) renderPreview();
    };
    window.addEventListener(imageJobsEvent, refreshOpenUpload);
    dialog.addEventListener('close', () => window.removeEventListener(imageJobsEvent, refreshOpenUpload), { once: true });
    dialog.querySelector('[data-batch-settings]')?.addEventListener('change', () => renderPreview());
    dialog.querySelector('[data-open-channel-rules]')?.addEventListener('click', () => openChannelRules(renderPreview));
    guard(dialog, async () => {
      if (step < uploadStep) { changeStep(step + 1); return; }
      const rows = getRows();
      if (reading) return;
      if (single ? !rows.some(row => row.result.status === 'ready') : !rows.some(row => row.target)) return;
      if (!single) {
        const pending: ImageUpdatePlan = { originals: {}, items: [] };
        const results = rows.map(({ result, source, target }, resultIndex) => {
          if (result.status !== 'ready' || !target || !source.original) return result;
          if (excluded.has(rowKey(source, result))) return { ...result, status: 'skipped' as const, reason: '已排除' };
          pending.originals[source.id] = source.original;
          pending.items.push({
            resultIndex, sourceId: source.id, target, output: outputFor(target.channel), fit: getFit(target.channel),
            version: state.assignments[target.id]?.version,
          });
          return result;
        });
        saving = true;
        confirm.textContent = '正在提交…';
        try {
          state = await updateImageState(brandId, draft => {
            for (const item of pending.items) assertWrite(item.target.storeId);
            requireWrite();
            const task: ImageTask = {
              id: crypto.randomUUID(), time: new Date().toISOString(), operation: 'update', results, batch: true,
              pending: pending.items.length ? pending : undefined,
            };
            draft.tasks = keepImageTaskHistory([task, ...draft.tasks]);
          });
          dialog.close();
          renderJobs();
          showJobSubmitted();
          runJobs();
        } finally {
          saving = false;
          if (dialog.open) renderPreview();
        }
        return;
      }
      saving = true;
      const body = dialog.querySelector<HTMLElement>('.mpi-dialog-body')!;
      body.inert = true;
      try {
        const assets = new Map<string, ImageAsset>();
        const updates: { target: ImageTarget; assetId: string; variant: string; result: ImageResult }[] = [];
        for (const row of rows) {
          const { target, result, source } = row;
          if (result.status !== 'ready' || !target || !source.original) continue;
          if (excluded.has(rowKey(source, result))) { result.status = 'skipped'; result.reason = '已排除'; continue; }
          const fit = getFit(target.channel);
          const output = outputFor(target.channel);
          const variant = JSON.stringify([target.channel, output, fit]);
          const asset = assets.get(source.id) ?? { original: source.original, variants: {} };
          assets.set(source.id, asset);
          try {
            asset.variants[variant] ??= await renderImageVariant(source.original, output, fit);
            updates.push({ target, assetId: source.id, variant, result });
          } catch (failure) { result.status = 'failed'; result.reason = message(failure); }
        }
        if (single && !updates.length) throw Error(rows[0]?.result.reason || '无法保存图片');
        const next = await updateImageState(brandId, draft => {
          requireWrite();
          if (!edit() || !allowed()) throw Error('品牌权限已变更');
          for (const { target, assetId, variant, result } of updates) {
            assertWrite(target.storeId);
            const currentRule = effectiveImageOutput(target.channel, draft.outputSpecs?.[target.channel]);
            if (outputRuleKey(currentRule) !== outputRuleKey(outputFor(target.channel))) {
              throw Error('渠道规则已在其他窗口变更，请重新打开页面后更新图片');
            }
            if (draft.assignments[target.id]?.version !== state.assignments[target.id]?.version) {
              if (single) throw Error('图片已在其他窗口变更，请重新打开后重试');
              result.status = 'failed'; result.reason = '图片已在其他窗口变更，请重新预览';
              continue;
            }
            draft.assets[assetId] = assets.get(assetId)!;
            draft.assignments[target.id] = { assetId, variant, version: crypto.randomUUID() };
            result.status = 'saved';
            const variantSize = draft.assets[assetId].variants[variant].size;
            result.reason = `图片已保存 · ${(variantSize / 1000).toFixed(1)} KB`;
          }
          addTask(draft, 'update', rows.map(row => row.result));
        });
        dialog.close();
        saved(next);
      } finally {
        saving = false;
        body.inert = false;
        if (dialog.open) renderPreview();
      }
    });
    renderPreview();
  }

  void readImageState(brandId).then(async value => {
    try { return await seedProductImageSamples(brandId, targets, value); }
    catch { return value; }
  }).then(value => {
    if (!root.isConnected) return;
    state = value;
    jobsButton.onclick = () => { void showJobs(); };
    jobToast.querySelector<HTMLButtonElement>('[data-mpi-toast-jobs]')!.onclick = () => { void showJobs(); };
    window.addEventListener(imageJobsEvent, onImageJobsChange);
    renderJobs();
    if (edit()) runJobs();
    const reset = filter.querySelector<HTMLButtonElement>('[data-mpi-reset]')!;
    root.querySelector('[data-mpi-delete]')?.addEventListener('click', openDelete);
    const refresh = () => {
      const filters = new FormData(filter);
      reset.hidden = !search.value && Object.entries(listDefaults).every(([name, value]) => filters.get(name) === value);
      page = 0;
      renderList();
    };
    filter.addEventListener('change', event => {
      if (event.target !== search) refresh();
    });
    filter.addEventListener('submit', event => event.preventDefault());
    search.addEventListener('input', refresh);
    reset.onclick = () => { filter.reset(); syncFilters(); refresh(); search.focus(); };
    root.querySelector('[data-mpi-batch]')?.addEventListener('click', () => openUpload());
    root.querySelector('[data-mpi-export]')?.addEventListener('click', () => {
      const rows = currentTargets().filter(row => !selected.size || selected.has(row.id));
      const names = new Set(rows.map(row => row.name));
      download('商品名称', [['商品名称'], ...Array.from(names, name => [name])]);
    });
    renderList();

  }).catch(error => { list.textContent = message(error); });
}
