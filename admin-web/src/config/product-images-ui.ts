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
import { defaultFit, defaultImageOrientation, orientedImageSize, defaultImageOutput, kioskImageMaxBytes, imageChannels, imageChannelGroups, imageCsv, planImages, productImageName, type ImageAsset, type ImageChannel,
  DEFAULT_IMAGE_BLUR_STRENGTH, imageBlurPercentOfWidth, type ImageFit, type ImageOutputSpec, type ImageResult, type ImageScope, type ImageSource, type ImageState, type ImageTarget, type ImageTask } from './product-images-domain';
import { readImageState, renderImageVariant, updateImageState } from './product-images-storage';
import './product-images.css';

const esc = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
const channelName = (id?: ImageChannel) => imageChannels.find(channel => channel.id === id)?.name ?? '';
const outputRuleKey = (rule: ImageOutputSpec) =>
  JSON.stringify([rule.width, rule.height, rule.maxBytes, rule.mode ?? defaultFit.mode]);
const scopeKey = (scope: ImageScope) => JSON.stringify([scope.storeId, scope.channel]);
const statusLabel = { ready: '待更新', saved: '已保存', deleted: '已删除', skipped: '已跳过', failed: '未完成' };
const dishTypeLabel: Record<MenuDishType, string> = { regular: '普通菜', 'combo-main': '套餐主菜', 'combo-child': '套餐子菜' };
const imageTypes = new Map([['image/jpeg', 'JPG'], ['image/png', 'PNG'], ['image/webp', 'WebP']]);
const accept = [...imageTypes.keys()].join(',');
const message = (error: unknown) => error instanceof Error ? error.message : '操作失败，请重试';
type Choice = readonly [string, string];

export function renderProductImages(brandId: string): string {
  return `<section class="mpi" data-product-images="${esc(brandId)}">
    <p role="status">正在加载商品图片…</p>
  </section>`;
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
  const allowed = (storeId?: string) => providerTargetAllowed(brandId, storeId)
    && currentMAccess(mPageKey('brands')) !== 'hidden';
  if (!allowed()) { root.textContent = '暂无品牌访问权限。'; return; }
  if (!isMerchantDemoAccount()) { root.textContent = '当前环境未连接门店商品和图片服务。'; return; }

  const edit = () => currentMAccess(mPageKey('brands')) === 'edit'
    && currentMAccess(mActionKey('brands', 'product-images')) === 'edit';
  const stores = getMerchantStores(brandId).filter(store =>
    store.status !== 'archived' && store.status !== 'terminated' && allowed(store.storeId));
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
    }
  };
  window.addEventListener('hashchange', release);

  root.innerHTML = `<div class="mpi-tools mpi-notice" data-mpi-status hidden>
      <span role="status" data-mpi-caption></span><button type="button" class="mpi-link" data-mpi-latest>查看本次结果</button>
    </div>
    <div class="mpi-toolbar">
      <form class="mpi-filters" role="search">
        <input type="search" placeholder="搜索商品名称" aria-label="搜索商品名称" data-mpi-search>
      ${renderFilterCapsule('store', '门店', [['', '全部门店'], ...stores.map((store): Choice => [store.storeId, store.name])])}
      ${renderFilterCapsule('channel', '渠道', [['', '全部渠道'], ...imageChannels.map((channel): Choice => [channel.id, channel.name])])}
      ${renderFilterCapsule('image', '图片状态', [['', '全部状态'], ['yes', '有图'], ['no', '无图']])}
        ${renderFilterCapsule('dish-type', '菜品类型', [['', '全部菜品类型'], ...Object.entries(dishTypeLabel)])}
        <button type="button" class="mpi-reset" data-mpi-reset hidden>重置</button>
      </form>
      <div class="mpi-tools mpi-toolbar-actions">
        ${edit() ? '<button type="button" class="ba-btn mpi-danger" data-mpi-delete>批量删除图片</button>' : ''}
        <details class="mpi-export-menu" data-mpi-export-menu>
          <summary class="ba-btn">导出 <span class="admin-filter-chevron" aria-hidden="true"></span></summary>
          <div class="mpi-export-options">
            <button type="button" class="ba-btn" data-mpi-export>导出商品名称</button>
            <button type="button" class="ba-btn" data-mpi-export-detail>导出范围明细</button>
          </div>
        </details>
        ${edit() ? '<button type="button" class="ba-btn ba-btn-primary" data-mpi-batch>批量上传</button>' : ''}
      </div>
    </div>
    <p role="status" class="mpi-notice" data-mpi-delete-hint hidden></p>
    <div data-mpi-list aria-live="polite">正在加载…</div>`;
  const filter = root.querySelector('form')!;
  const syncFilters = bindFilterCapsules(filter);
  const list = root.querySelector<HTMLElement>('[data-mpi-list]')!;
  const search = root.querySelector<HTMLInputElement>('[data-mpi-search]')!;
  const notice = root.querySelector<HTMLElement>('[data-mpi-status]')!;
  const captionNode = notice.querySelector<HTMLElement>('[data-mpi-caption]')!;
  const latestButton = notice.querySelector<HTMLButtonElement>('[data-mpi-latest]')!;
  const deleteHint = root.querySelector<HTMLElement>('[data-mpi-delete-hint]')!;
  let page = 0;
  const pageSize = 20;

  const originalImageType = (id: string) => {
    const assignment = state.assignments[id];
    return assignment ? state.assets[assignment.assetId]?.original.type ?? '' : '';
  };
  const currentTargets = () => {
    const data = new FormData(filter);
    return targets.filter(row => allowed(row.storeId)
      && (!data.get('store') || row.storeId === data.get('store'))
      && (!data.get('channel') || row.channel === data.get('channel'))
      && (!data.get('image') || Boolean(state.assignments[row.id]) === (data.get('image') === 'yes'))
      && (!data.get('dish-type') || row.dishType === data.get('dish-type'))
      && row.name.toLowerCase().includes(search.value.trim().toLowerCase()));
  };

  function thumbnail(id: string) {
    const entry = state.assignments[id];
    const blob = entry && state.assets[entry.assetId]?.variants[entry.variant];
    return blob ? `<img class="mpi-thumbnail" src="${mediaUrl(blob)}" alt="商品图片">` : '<span class="text-muted-foreground">无图</span>';
  }
  function renderList() {
    const filtered = currentTargets();
    const deletable = filtered.filter(row => state.assignments[row.id]);
    const valid = new Set(filtered.map(row => row.id));
    for (const id of selected) if (!valid.has(id)) selected.delete(id);
    const selectedImages = deletable.filter(row => selected.has(row.id)).length;
    if (selectedImages) deleteHint.hidden = true;
    page = Math.max(0, Math.min(page, Math.ceil(filtered.length / pageSize) - 1));
    const shown = filtered.slice(page * pageSize, (page + 1) * pageSize);
    const selectionColumn = edit() ? `<th scope="col"><div class="mpi-selection-controls">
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
        <th>图片</th><th>图片类型</th><th>商品名称</th><th>菜品类型</th><th>门店</th><th>渠道</th>${edit() ? '<th>操作</th>' : ''}</tr></thead>
      <tbody>${shown.map((row, index) => `<tr>${edit() ? `<td><input type="checkbox" data-mpi-row="${index}" aria-label="选择 ${esc(row.name)}"
        ${selected.has(row.id) ? 'checked' : ''}></td>` : ''}
        <td>${thumbnail(row.id)}</td><td>${imageTypes.get(originalImageType(row.id)) ?? "—"}</td><td>${esc(row.name)}</td><td>${dishTypeLabel[row.dishType]}</td><td>${esc(row.store)}</td><td>${channelName(row.channel)}</td>
        ${edit() ? `<td><button type="button" class="mpi-link" data-mpi-change="${index}">${state.assignments[row.id] ? '换图' : '上传'}</button></td>` : ''}</tr>`).join('')
        || `<tr><td colspan="${edit() ? 8 : 6}" class="mpi-empty">${stores.length ? '没有符合条件的商品' : '当前品牌没有可访问门店'}</td></tr>`}</tbody></table></div>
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

  function showLatestResult(task: ImageTask) {
    const rows = task.results.filter(row => !row.storeId || allowed(row.storeId));
    const failures = rows.filter(row => row.status === 'failed');
    const dialog = openDialog(task.operation === 'delete' ? '本次删除结果' : '本次更新结果', `
      ${failures.length ? '<div class="mpi-tools"><button type="button" class="ba-btn" data-mpi-errors>导出失败明细</button>'
      + (task.operation === 'update' && edit() ? '<button type="button" class="ba-btn" data-mpi-retry>重试失败项</button>' : '') + '</div>' : ''}
      ${task.operation === 'update' ? `<p>已更新 ${rows.filter(row => row.status === 'saved').length} 项 · 跳过 ${rows.filter(row => row.status === 'skipped').length} 项 · 失败 ${failures.length} 项</p>` : ''}
      ${resultTable(rows)}`, '完成');
    dialog.querySelector<HTMLButtonElement>('[data-confirm]')!.onclick = () => dialog.close();
    dialog.querySelector('[data-mpi-errors]')?.addEventListener('click', () => download('商品图片失败明细', csvResults(failures)));
    dialog.querySelector('[data-mpi-retry]')?.addEventListener('click', () => {
      dialog.close();
      openUpload(undefined, failures);
    });
  }

  function resultTable(results: ImageResult[]) {
    return `<div class="mpi-table"><table><thead><tr><th>文件</th><th>商品</th><th>门店</th><th>渠道</th><th>状态</th><th>说明</th></tr></thead>
      <tbody>${results.map(row => `<tr><td>${esc(row.filename || '—')}</td><td>${esc(row.name)}</td><td>${esc(row.store || '—')}</td>
       <td>${channelName(row.channel) || '—'}</td><td>${statusLabel[row.status]}</td><td>${esc(row.reason)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  function openDialog(title: string, body: string, action: string) {
    const dialog = document.createElement('dialog');
    dialog.className = 'mpi-dialog';
    dialog.setAttribute('aria-label', title);
    dialog.innerHTML = `<header><button type="button" class="ba-btn" data-close aria-label="关闭">×</button>
      <h3>${title}</h3><button type="button" class="ba-btn ba-btn-primary" data-confirm>${action}</button></header>
      <div class="mpi-dialog-body">${body}<p role="alert" data-dialog-error></p></div>`;
    root.append(dialog);
    dialog.querySelector<HTMLButtonElement>('[data-close]')!.onclick = () => dialog.close();
    dialog.addEventListener('close', () => { dialog.remove(); }, { once: true });
    dialog.showModal();
    return dialog;
  }

  function assertWrite(storeId: string) {
    requireMAction('brands', 'product-images');
    if (!edit() || !allowed(storeId) || !getMerchantStores(brandId).some(store =>
      store.storeId === storeId && store.status !== 'archived' && store.status !== 'terminated')) throw Error('门店权限或组织范围已变更，请重新打开页面');
  }
  function addTask(draft: ImageState, operation: ImageTask['operation'], results: ImageResult[]) {
    draft.tasks = [{ id: crypto.randomUUID(), time: new Date().toISOString(), operation, results }, ...draft.tasks].slice(0, 30);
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
        deleteHint.hidden = true;
        showAppToast('当前筛选结果没有可删除的商品图片。');
        return;
      }
      deleteHint.textContent = '请勾选要删除图片的商品。';
      deleteHint.hidden = false;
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
    if (!edit() || !allowed()) return;
    const ratios = ['0:0', '5:3', '5:4', '1:1', '4:3', '3:2', '16:9', '3:4', '9:16'];
    const sizes = [0, 100_000, 250_000, 500_000, 1_000_000, 2_000_000, 5_000_000, 10_000_000];
    const baseline = new Map(imageChannels.map(channel => [channel.id, state.outputSpecs?.[channel.id] ?? defaultImageOutput(channel.id)]));
    const rules = openDialog('渠道规则', `<p>规则适用于当前品牌各门店，保存后用于后续图片更新。</p>
      <div class="mpi-table mpi-channel-rules"><table>
        <thead><tr><th scope="col">产线/渠道</th><th scope="col">输出比例</th><th scope="col">大小上限</th><th scope="col">显示方式</th></tr></thead>
        <tbody>${imageChannels.map(channel => {
          const spec = baseline.get(channel.id)!;
          const availableSizes = channel.id === 'kiosk' ? sizes.filter(bytes => bytes > 0 && bytes <= kioskImageMaxBytes) : sizes;
          const availableRatios = [...new Set([...ratios, `${spec.width}:${spec.height}`])];
          return `<tr data-channel-rule="${channel.id}"><th scope="row">${channel.name}</th>
            <td><select data-output-ratio aria-label="${channel.name} 输出比例">${availableRatios.map(ratio =>
              `<option value="${ratio}" ${ratio === `${spec.width}:${spec.height}` ? 'selected' : ''}>${ratio === '0:0' ? '原图比例' : ratio.replace(':', '∶')}</option>`).join('')}</select></td>
            <td><select data-output-max aria-label="${channel.name} 大小上限">${availableSizes.map(bytes =>
              `<option value="${bytes}" ${bytes === spec.maxBytes ? 'selected' : ''}>${bytes ? `${bytes / 1_000_000} MB` : '不限'}</option>`).join('')}</select></td>
            <td><select data-output-mode aria-label="${channel.name} 显示方式" ${spec.width ? '' : 'disabled'}>
              <option value="cover" ${spec.mode !== 'contain' ? 'selected' : ''}>自动裁切</option>
              <option value="contain" ${spec.mode === 'contain' ? 'selected' : ''}>完整显示</option>
            </select></td></tr>`;
        }).join('')}</tbody></table></div>`, '保存规则');
    const fields = Array.from(rules.querySelectorAll<HTMLTableRowElement>('[data-channel-rule]'), row => {
      const channel = row.dataset.channelRule as ImageChannel;
      const ratio = row.querySelector<HTMLSelectElement>('[data-output-ratio]')!;
      const size = row.querySelector<HTMLSelectElement>('[data-output-max]')!;
      const mode = row.querySelector<HTMLSelectElement>('[data-output-mode]')!;
      ratio.onchange = () => { mode.disabled = ratio.value === '0:0'; };
      return { channel, ratio, size, mode };
    });
    guard(rules, async () => {
      const changes = new Map<ImageChannel, ImageOutputSpec>();
      for (const { channel, ratio, size, mode } of fields) {
        const [width, height] = ratio.value.split(':').map(Number);
        const spec: ImageOutputSpec = { width, height, maxBytes: Number(size.value), mode: mode.value === 'contain' ? 'contain' : 'cover' };
        if (outputRuleKey(spec) !== outputRuleKey(baseline.get(channel)!)) changes.set(channel, spec);
      }
      if (!changes.size) { rules.close(); return; }
      state = await updateImageState(brandId, draft => {
        requireMAction('brands', 'product-images');
        if (!edit() || !allowed()) throw Error('品牌权限已变更');
        for (const [channel, spec] of changes) {
          const current = draft.outputSpecs?.[channel] ?? defaultImageOutput(channel);
          if (outputRuleKey(current) !== outputRuleKey(baseline.get(channel)!)) throw Error('渠道规则已在其他窗口变更，请返回后重新打开页面');
          (draft.outputSpecs ??= {})[channel] = spec;
        }
      });
      rules.close();
      onSaved();
      showAppToast('渠道规则已保存');
    });
  }

  function openUpload(single?: ImageTarget, retry?: ImageResult[]) {
    if (!edit() || !scopes.length) return;
    const options = (single ? [single] : scopes).filter(scope =>
      !retry || retry.some(row => !row.storeId || row.storeId === scope.storeId && row.channel === scope.channel));
    const replacingSingle = Boolean(single && state.assignments[single.id]);
    const dialog = openDialog(single ? replacingSingle ? '更换图片' : '上传图片' : retry ? '重试失败项' : '批量上传商品图片', `
      ${single ? `<div class="mpi-single-target">${replacingSingle ? thumbnail(single.id) : ''}
        <div><strong>${esc(single.name)}</strong><p>${esc(single.store)} · ${channelName(single.channel)}</p></div></div>` : ''}
      ${retry ? `<p>请重新选择失败的原图。已保存项不会参与本次重试。</p>${resultTable(retry)}` : ''}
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
            `<tr data-picker-store><td><input type="checkbox" data-pick-store="${esc(store.storeId)}" aria-label="选择 ${esc(store.name)}" ${retry || single ? 'checked' : ''}></td>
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
        <section class="mpi-line-step mpi-upload-panel" aria-label="产线与渠道选项">
        ${imageChannelGroups.map(group => `<fieldset class="mpi-channel-group"><legend>${group.name}</legend>
          <div class="mpi-lines">${group.channels.map(channel => `<label><input type="checkbox" data-pick-line="${channel.id}">
            <strong>${channel.name}</strong><span data-line-coverage="${channel.id}"></span></label>`).join('')}</div></fieldset>`).join('')}
        <div hidden>
          ${options.map(scope => `<input type="checkbox" name="scope" data-store-id="${esc(scope.storeId)}" data-channel="${scope.channel}"
            value="${esc(scopeKey(scope))}" ${retry || single ? 'checked' : ''}>`).join('')}
        </div>
        </section>
      </div>
      <div class="mpi-upload-setup mpi-image-step" data-upload-setup ${single ? '' : 'hidden'}>
        <section class="mpi-upload-inputs" aria-label="图片文件">
          ${single ? '' : `<div class="mpi-batch-toolbar" data-batch-toolbar>
            <div class="mpi-batch-actions mpi-batch-settings" data-batch-settings role="group" aria-label="图片更新设置">
              <div class="mpi-image-policy" role="radiogroup" aria-labelledby="mpi-image-policy-label">
                <span id="mpi-image-policy-label">已有图片</span>
                <label><input type="radio" name="mpi-image-policy" value="false" checked>仅补充无图商品</label>
                <label><input type="radio" name="mpi-image-policy" value="true" data-replace>覆盖已有图片</label>
              </div>
              <button type="button" class="ba-btn mpi-rules-trigger" data-open-channel-rules>渠道规则</button>
            </div>
            <div class="mpi-batch-actions" data-batch-actions role="group" aria-label="文件操作" hidden>
              <p class="mpi-batch-loading" data-batch-loading role="status" hidden>正在读取图片…</p>
              <button type="button" class="ba-btn" data-remove-batch disabled>批量移除</button>
              <details class="mpi-export-menu mpi-batch-export" data-batch-export hidden>
                <summary class="ba-btn">导出 <span aria-hidden="true">▾</span></summary>
                <div class="mpi-export-options">
                  <button type="button" class="ba-btn" data-export-unmatched>未匹配文件名</button>
                  <button type="button" class="ba-btn" data-preview-export>待处理明细</button>
                </div>
              </details>
            </div>
          </div>`}
          <label class="mpi-upload">
            ${single ? '' : '<b data-drop-title>拖拽图片到此处</b>'}
            <strong>选择图片</strong><input type="file" accept="${accept}" ${single ? '' : 'multiple'} data-mpi-files aria-label="选择图片">
            <span>${single ? 'JPG、PNG、WebP' : '文件名须与商品名称一致。支持 JPG、PNG、WebP。'}</span>
          </label>
          <div class="mpi-files" data-files-list></div>
          ${single ? '' : `<div class="mpi-review-controls"><div class="mpi-tools mpi-review-view" data-review-views hidden>
            <button type="button" class="ba-btn" data-show-product-matches aria-pressed="true">商品</button>
            <button type="button" class="ba-btn" data-show-file-matches aria-pressed="false">文件</button>
            <button type="button" class="mpi-link" data-show-unmatched-files hidden></button>
          </div>
            <form class="mpi-filters" data-match-filters role="search" hidden>
            <input type="search" name="match-name" placeholder="搜索商品" aria-label="搜索商品">
            ${renderFilterCapsule('match-result', '匹配结果', [['', '全部'], ['attention', '待核查'], ['ready', '可更新'], ['skipped', '已跳过'], ['missing', '未匹配到图片']])}
            <details class="mpi-match-more">
              <summary class="ba-btn">更多筛选</summary>
              <div class="mpi-filters">
                ${renderFilterCapsule('match-store', '门店', [['', '全部门店']])}
                ${renderFilterCapsule('match-channel', '渠道', [['', '全部渠道']])}
                ${renderFilterCapsule('match-dish', '菜品类型', [['', '全部菜品类型'], ...Object.entries(dishTypeLabel)])}
                ${renderFilterCapsule('match-image', '现用图', [['', '全部'], ['yes', '有图'], ['no', '无图']])}
              </div>
            </details>
          </form>
          </div>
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
    const selectedStores = new Set(options.filter(() => single || retry).map(scope => scope.storeId));
    const back = dialog.querySelector<HTMLButtonElement>('[data-close]')!;
    const heading = dialog.querySelector<HTMLElement>('header h3')!;
    const progress = dialog.querySelector<HTMLElement>('.mpi-batch-progress');
    const selectedRail = storeStep.querySelector<HTMLElement>('.display-reference-selected-card')!;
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
      if (next === 2 || next === 3) (next === 2 ? storeStep : linesStep).append(selectedRail);
      syncHeader();
      dialog.querySelector<HTMLElement>('.mpi-dialog-body')!.scrollTop = 0;
      renderScope();
      if (next === uploadStep) {
        matchView = 'products';
        matchPage = 0;
        updateMatchScopeFilters();
        renderFit();
      }
      renderPreview();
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
    const reviewViews = setup.querySelector<HTMLElement>('[data-review-views]');
    const productsButton = reviewViews?.querySelector<HTMLButtonElement>('[data-show-product-matches]');
    const filesButton = reviewViews?.querySelector<HTMLButtonElement>('[data-show-file-matches]');
    const unmatchedButton = reviewViews?.querySelector<HTMLButtonElement>('[data-show-unmatched-files]');
    let matchView: 'products' | 'files' | 'unmatched' = 'products';
    let matchPage = 0;
    function showMatchView(view: typeof matchView) {
      matchView = view;
      renderPreview();
    }
    productsButton?.addEventListener('click', () => showMatchView('products'));
    filesButton?.addEventListener('click', () => showMatchView('files'));
    unmatchedButton?.addEventListener('click', () => showMatchView('unmatched'));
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
    const openedSources = new Set<string>();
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
    const outputFor = (channel: ImageChannel) => state.outputSpecs?.[channel] ?? defaultImageOutput(channel);
    const resolutions: Record<string, string> = {};
    const excluded = new Set<string>();
    let reading = false;
    let saving = false;
    const draftUrls = new Map<Blob, string>();
    const draftUrl = (blob: Blob) => {
      if (!draftUrls.has(blob)) draftUrls.set(blob, URL.createObjectURL(blob));
      return draftUrls.get(blob)!;
    };
    dialog.addEventListener('close', () => { for (const url of draftUrls.values()) URL.revokeObjectURL(url); });
    const selection = () => new Set(Array.from(dialog.querySelectorAll<HTMLInputElement>('input[name=scope]:checked'), input => selectedStores.has(input.dataset.storeId!) ? input.value : '').filter(Boolean));
    const activeImageScopes = () => {
      const selectedScopes = selection();
      return options.filter(scope => selectedScopes.has(scopeKey(scope)) && allowed(scope.storeId));
    };
    function updateMatchScopeFilters() {
      if (!matchFilters) return;
      const scopes = activeImageScopes();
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
    const getFit = (channel: ImageChannel): ImageFit =>
      singleFit ?? { ...defaultFit, mode: outputFor(channel).mode ?? defaultFit.mode };
    const retryMatches = (source: ImageSource, result: ImageResult) => !retry || retry.some(row =>
      (row.filename === source.filename || row.name === productImageName(source.filename))
      && (!row.storeId || !result.storeId || row.storeId === result.storeId && row.channel === result.channel)
      && (!row.targetId || !result.targetId || row.targetId === result.targetId));
    function getRows() {
      const replace = Boolean(single) || Boolean(dialog.querySelector<HTMLInputElement>('[data-replace]')?.checked);
      const retryTargets = retry?.filter(row => row.targetId);
      const candidates = targets.filter(target => !retryTargets?.length || retry?.some(row => !row.targetId
        && (!row.storeId || row.storeId === target.storeId && row.channel === target.channel) && row.name === target.name)
        || retryTargets.some(row => row.targetId === target.id));
      const activeScopes = activeImageScopes();
      if (!activeScopes.length) return [];
      if (retry) {
        const normalRows = planImages(sources, activeScopes, candidates, state.assignments, replace, undefined, resolutions);
        return sources.flatMap(source => {
          const explicit = retry.filter(row => row.targetId && (source.filename === row.filename || productImageName(source.filename) === row.name));
          const duplicate = sources.some(other => other.id !== source.id && productImageName(other.filename) === productImageName(source.filename));
          const input = duplicate ? { ...source, error: '存在同名图片，请保留一张' } : source;
          const exact = explicit.flatMap(row => candidates.filter(target => target.id === row.targetId)
            .flatMap(target => planImages([input], activeScopes.filter(scope => scopeKey(scope) === scopeKey(target)),
              candidates, state.assignments, false, target.id, resolutions).map(plan => ({ ...plan, source }))));
          const named = normalRows
            .filter(row => row.source.id === source.id && retry.some(failure => !failure.targetId && retryMatches(source, row.result)
              && (failure.filename === source.filename || failure.name === row.result.name)
              && (!failure.storeId || !row.result.storeId || failure.storeId === row.result.storeId && failure.channel === row.result.channel)));
          return [...exact, ...named];
        });
      }
      return planImages(sources, activeScopes, candidates, state.assignments, replace, single?.id, resolutions);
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
        openedSources.delete(source.id);
        selectedSources.delete(source.id);
      }
      sources = remaining;
      renderPreview();
      (preview?.querySelector<HTMLInputElement>('[data-select-all-files]') ?? files).focus();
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
    function renderProductMatches(rows: ReturnType<typeof getRows>, filterValue: string) {
      if (!productMatches) return;
      const activeKeys = new Set(activeImageScopes().map(scopeKey));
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
        const status = !row ? 'missing' : row.result.status === 'failed' ? 'attention' : isIncluded ? 'ready' : 'skipped';
        return { target, index, row, isIncluded, status };
      });
      const values = new FormData(matchFilters!);
      const term = String(values.get('match-name') ?? '').trim().toLowerCase();
      const store = values.get('match-store');
      const channel = values.get('match-channel');
      const dish = values.get('match-dish');
      const image = values.get('match-image');
      const filtered = entries.filter(({ target, status }) =>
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
      const focusedKey = focused instanceof HTMLElement && productMatches.contains(focused)
        ? focused.dataset.productInclude ?? focused.dataset.productResolve : undefined;

      productMatches.innerHTML = `<div class="mpi-table mpi-batch-results"><table aria-label="商品匹配结果">
        <thead><tr><th>商品名称</th><th>门店</th><th>产线/渠道</th><th>现用图</th><th>匹配新图</th><th>匹配结果</th><th>纳入更新</th></tr></thead>
        <tbody>${filtered.slice(matchPage * limit, (matchPage + 1) * limit).map(({ target, index, row, isIncluded, status }) => `<tr>
          <td>${esc(target.name)}</td><td>${esc(target.store)}</td><td>${channelName(target.channel)}</td>
          <td>${thumbnail(target.id)}</td>
          <td>${isIncluded ? `<span data-review-variant="${index}" title="${esc(row!.source.filename)}">生成预览…</span>` : '—'}</td>
          <td>${status === 'missing' ? '未匹配到图片' : status === 'ready' ? state.assignments[target.id] ? '可覆盖' : '可新增'
            : row?.result.status === 'ready' ? '已排除' : esc(row?.result.reason ?? '')}
            ${row?.candidates && row.candidates.length > 1 ? `<select data-product-resolve="${index}" aria-label="选择同名商品">
              <option value="">请选择</option>${row.candidates.map(item => `<option value="${esc(item.id)}" ${item.id === row.target?.id ? 'selected' : ''}>${esc(item.name)} · ${dishTypeLabel[item.dishType]} · ${esc(item.category)} · ${esc(item.productId)}</option>`).join('')}
            </select>` : ''}</td>
          <td>${row?.result.status === 'ready' ? `<input type="checkbox" data-product-include="${index}" aria-label="纳入更新 ${esc(target.name)}" ${isIncluded ? 'checked' : ''} ${saving || reading ? 'disabled' : ''}>` : '—'}</td>
        </tr>`).join('') || '<tr><td colspan="7">没有符合条件的商品</td></tr>'}</tbody>
      </table></div>
      <div class="mpi-tools mpi-review-pagination"><span data-review-count role="status">共 ${filtered.length} 项 · 第 ${matchPage + 1}/${pageCount} 页</span>
        <button type="button" class="ba-btn" data-match-prev ${matchPage === 0 ? 'disabled' : ''}>上一页</button>
        <button type="button" class="ba-btn" data-match-next ${matchPage + 1 >= pageCount ? 'disabled' : ''}>下一页</button>
      </div>`;
      for (const [selector, increment] of [['[data-match-prev]', -1], ['[data-match-next]', 1]] as const) {
        productMatches.querySelector<HTMLButtonElement>(selector)!.onclick = () => {
          matchPage += increment;
          renderProductMatches(rows, filterValue);
          const button = productMatches.querySelector<HTMLButtonElement>(selector)!;
          (button.disabled ? productMatches.querySelector<HTMLButtonElement>(increment === 1 ? '[data-match-prev]' : '[data-match-next]') : button)?.focus();
        };
      }
      for (const input of productMatches.querySelectorAll<HTMLInputElement>('[data-product-include]')) {
        input.onchange = () => {
          const row = rows[Number(input.dataset.productInclude)];
          const key = rowKey(row.source, row.result);
          if (input.checked) excluded.delete(key);
          else excluded.add(key);
          renderPreview();
        };
      }
      for (const select of productMatches.querySelectorAll<HTMLSelectElement>('[data-product-resolve]')) {
        select.onchange = () => {
          const row = rows[Number(select.dataset.productResolve)];
          resolutions[JSON.stringify([row.result.storeId, row.result.channel, row.result.name])] = select.value;
          renderPreview();
        };
      }
      if (focusedKey !== undefined) productMatches.querySelector<HTMLElement>(`[data-product-include="${focusedKey}"],[data-product-resolve="${focusedKey}"]`)?.focus({ preventScroll: true });
      void loadReviewVariants(productMatches, rows);
    }
    function renderPreview() {
      const rows = step === uploadStep ? getRows() : [];
      const ready = rows.filter(row => row.result.status === 'ready' && !excluded.has(rowKey(row.source, row.result)));
      const blocked = saving || reading || (step === 1 ? !sources.some(source => source.original) : step === 2 ? !selectedStores.size : step === 3 ? missingStores().length > 0 : !ready.length);
      confirm.disabled = blocked;
      confirm.dataset.blocked = String(blocked);
      confirm.textContent = single ? '保存图片' : step < uploadStep ? '下一步' : ready.length ? `确认更新 ${ready.length} 项` : '确认更新';
      if ((step !== 1 && step !== uploadStep) || !preview) return;
      const failed = rows.filter(row => row.result.status === 'failed');
      const unmatched = failed.filter(row => row.candidates?.length === 0);
      const toolbar = setup.querySelector<HTMLElement>('[data-batch-toolbar]')!;
      const loading = toolbar.querySelector<HTMLElement>('[data-batch-loading]')!;
      const exportMenu = toolbar.querySelector<HTMLDetailsElement>('[data-batch-export]')!;
      const removeBatch = toolbar.querySelector<HTMLButtonElement>('[data-remove-batch]')!;
      removeBatch.hidden = !sources.length;
      removeBatch.disabled = true;
      const exportUnmatched = exportMenu.querySelector<HTMLButtonElement>('[data-export-unmatched]')!;
      const exportFailed = exportMenu.querySelector<HTMLButtonElement>('[data-preview-export]')!;
      const actions = toolbar.querySelector<HTMLElement>('[data-batch-actions]')!;
      actions.hidden = !sources.length && !reading;
      loading.hidden = !reading;
      exportMenu.onkeydown = event => {
        if (event.key === 'Escape' && exportMenu.open) {
          event.preventDefault();
          event.stopPropagation();
          exportMenu.open = false;
          exportMenu.querySelector('summary')!.focus();
        }
      };
      exportMenu.hidden = !failed.length;
      if (!failed.length) exportMenu.open = false;
      exportUnmatched.hidden = !unmatched.length;
      exportUnmatched.onclick = () => {
        const filenames = [...new Set(unmatched.map(row => row.source.filename))];
        download('未匹配图片文件名', [['文件名'], ...filenames.map(filename => [filename])]);
        exportMenu.open = false;
        exportMenu.querySelector('summary')!.focus();
      };
      exportFailed.onclick = () => {
        download('商品图片待处理明细', csvResults(failed.map(row => row.result)));
        exportMenu.open = false;
        exportMenu.querySelector('summary')!.focus();
      };
      back.disabled = reading || saving;
      files.disabled = reading || saving;
      const dropZone = files.closest('.mpi-upload')!;
      dropZone.classList.toggle('mpi-upload-compact', sources.length > 0);
      if (sources.length && dropZone.parentElement !== actions) actions.prepend(dropZone);
      else if (!sources.length && dropZone.parentElement === actions) toolbar.after(dropZone);
      dropZone.querySelector<HTMLElement>('strong')!.textContent = sources.length ? '继续添加' : '选择图片';
      files.setAttribute('aria-label', sources.length ? '继续添加' : '选择图片');
      const isReview = step === uploadStep;
      const productsVisible = isReview && matchView === 'products';
      const resultFilter = matchFilters!.elements.namedItem('match-result') as HTMLSelectElement;
      const unmatchedIDs = new Set(unmatched.map(row => row.source.id));
      for (const row of rows) if (row.target || row.candidates?.length) unmatchedIDs.delete(row.source.id);
      if (matchView === 'unmatched' && !unmatchedIDs.size) matchView = 'files';
      reviewViews!.hidden = !isReview;
      productsButton!.setAttribute('aria-pressed', String(productsVisible));
      filesButton!.setAttribute('aria-pressed', String(matchView === 'files'));
      unmatchedButton!.hidden = !unmatchedIDs.size;
      unmatchedButton!.setAttribute('aria-pressed', String(matchView === 'unmatched'));
      unmatchedButton!.textContent = `未匹配图片（${unmatchedIDs.size}）`;
      matchFilters!.hidden = !productsVisible;
      productMatches!.hidden = !productsVisible;
      preview.hidden = productsVisible;
      removeBatch.hidden = productsVisible || !sources.length;
      if (productsVisible) {
        preview.replaceChildren();
        renderProductMatches(rows, resultFilter.value);
        return;
      }
      productMatches!.replaceChildren();
      if (!sources.length) {
        preview.replaceChildren();
        return;
      }

      const bySource = new Map<string, { row: typeof rows[number]; index: number }[]>();
      rows.forEach((row, index) => {
        const group = bySource.get(row.source.id) ?? [];
        group.push({ row, index });
        bySource.set(row.source.id, group);
      });
      const readyRows = new Set(ready);
      const status = (row: typeof rows[number]) => readyRows.has(row) ? '可更新'
        : row.result.status === 'skipped' ? '已有图跳过'
        : row.result.status === 'ready' ? '已排除'
        : row.candidates?.length === 0 ? '未匹配'
        : row.candidates?.length ? '同名冲突' : '文件异常';
      const filtered = isReview && matchView === 'unmatched';
      const visibleSources = filtered ? sources.filter(source => unmatchedIDs.has(source.id)) : sources;
      const focused = document.activeElement;
      const restore = focused instanceof HTMLElement && preview.contains(focused)
        ? (['resolve', 'include'] as const).find(key => focused.dataset[key] !== undefined) : undefined;
      const restoreIndex = restore ? (focused as HTMLElement).dataset[restore] : undefined;

      preview.innerHTML = `<div class="mpi-batch-results mpi-table"><table aria-label="图片匹配结果">
        <thead><tr><th scope="col"><input type="checkbox" data-select-all-files aria-label="全选本批图片"></th>
          <th scope="col">图片文件</th><th scope="col">匹配商品名称</th><th scope="col">${step === 1 ? '文件状态' : '商品匹配状态'}</th>
          <th scope="col">未匹配门店／渠道</th><th scope="col">操作</th></tr></thead>
        ${visibleSources.map(source => {
          const entries = bySource.get(source.id) ?? [];
          const totals = new Map<string, number>();
          const missingStores = new Map<string, { name: string; channels: Set<string> }>();
          for (const { row } of entries) {
            const label = status(row);
            totals.set(label, (totals.get(label) ?? 0) + 1);
            const { storeId, store, channel } = row.result;
            if (row.result.status === 'failed' && row.candidates?.length === 0 && storeId && channel) {
              const group = missingStores.get(storeId) ?? { name: store || storeId, channels: new Set<string>() };
              group.channels.add(channelName(channel));
              missingStores.set(storeId, group);
            }
          }
          const name = entries.find(({ row }) => row.target)?.row.target?.name;
          return `<tbody class="mpi-batch-result"><tr>
            <td><input type="checkbox" data-select-file="${source.id}" aria-label="选择图片 ${esc(source.filename)}"></td>
            <td><div class="mpi-batch-file-name">
              ${source.original ? `<img class="mpi-batch-thumb" src="${draftUrl(source.original)}" alt="">` : '<span class="mpi-batch-thumb" aria-hidden="true">—</span>'}
              ${entries.length ? `<button type="button" class="mpi-link" data-file-details="${source.id}" aria-expanded="${openedSources.has(source.id)}"
                aria-controls="mpi-source-${source.id}">${esc(source.filename)}</button>` : `<strong>${esc(source.filename)}</strong>`}
            </div></td>
            <td>${name ? esc(name) : '—'}</td>
            <td><div class="mpi-batch-status">${step === 1 ? esc(source.error || '可核对') : totals.size === 1 && totals.has('未匹配') ? '<span>未找到同名商品</span>'
              : [...totals].map(([label, count]) => `<span>${label} ${count} 项</span>`).join('') || '无匹配明细'}</div></td>
            <td>${missingStores.size ? `<ul class="mpi-unmatched-scope" aria-label="未匹配门店与渠道" data-unmatched-scope>
              ${[...missingStores.values()].map(group => `<li><strong>${esc(group.name)}</strong><span>${[...group.channels].join('、')}</span></li>`).join('')}
              </ul>` : '—'}</td>
            <td><button type="button" class="mpi-link" data-remove="${source.id}" aria-label="移除 ${esc(source.filename)}">移除</button></td>
          </tr>
          ${entries.length ? `<tr class="mpi-batch-details" id="mpi-source-${source.id}" ${openedSources.has(source.id) ? '' : 'hidden'}><td colspan="6">
              <div class="mpi-table"><table><thead><tr><th>门店</th><th>渠道</th><th>菜品类型</th><th>现用图</th><th>更新后</th><th>结果</th><th>纳入更新</th></tr></thead><tbody>
              ${entries.map(({ row, index }) => `<tr><td>${esc(row.result.store || '—')}</td>
                <td>${channelName(row.result.channel) || '—'}</td><td>${row.target ? dishTypeLabel[row.target.dishType] : '—'}</td>
                <td>${row.target ? thumbnail(row.target.id) : '—'}</td>
                <td ${readyRows.has(row) ? `data-review-variant="${index}"` : ''}>${readyRows.has(row) ? '生成预览…' : '—'}</td>
                <td>${esc(row.result.reason)}${row.candidates && row.candidates.length > 1 ? ` <select data-resolve="${index}" aria-label="选择同名商品"><option value="">请选择</option>
                  ${row.candidates.map(item => `<option value="${esc(item.id)}" ${item.id === row.target?.id ? 'selected' : ''}>${esc(item.name)} · ${dishTypeLabel[item.dishType]} · ${esc(item.category)} · ${esc(item.productId)}</option>`).join('')}</select>` : ''}</td>
                <td>${row.result.status === 'ready' ? `<input type="checkbox" data-include="${index}" aria-label="纳入更新" ${readyRows.has(row) ? 'checked' : ''}>` : '—'}</td></tr>`).join('')}
              </tbody></table></div></td></tr>` : ''}
          </tbody>`;
        }).join('') || '<tbody><tr><td colspan="6">没有符合条件的图片</td></tr></tbody>'}</table></div>`;
      const selectAll = preview.querySelector<HTMLInputElement>('[data-select-all-files]')!;
      for (const panel of preview.querySelectorAll<HTMLElement>('.mpi-batch-details:not([hidden])')) void loadReviewVariants(panel, rows);
      const fileChecks = Array.from(preview.querySelectorAll<HTMLInputElement>('[data-select-file]'));
      function syncFileSelection() {
        const count = visibleSources.filter(source => selectedSources.has(source.id)).length;
        selectAll.checked = visibleSources.length > 0 && count === visibleSources.length;
        selectAll.indeterminate = count > 0 && count < visibleSources.length;
        selectAll.disabled = !visibleSources.length || reading || saving;
        removeBatch.disabled = !count || reading || saving;
        removeBatch.onclick = () => removeFiles(new Set(visibleSources.filter(source => selectedSources.has(source.id)).map(source => source.id)));
        selectAll.setAttribute('aria-label', filtered ? '全选筛选结果中的图片' : '全选本批图片');
        for (const check of fileChecks) {
          check.checked = selectedSources.has(check.dataset.selectFile!);
          check.disabled = reading || saving;
        }
      }
      selectAll.onchange = () => {
        for (const source of visibleSources) {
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
      preview.querySelectorAll<HTMLButtonElement>('[data-file-details]').forEach(button => button.onclick = () => {
        const id = button.dataset.fileDetails!;
        const panel = preview.querySelector<HTMLElement>(`#mpi-source-${id}`)!;
        panel.hidden = !panel.hidden;
        button.setAttribute('aria-expanded', String(!panel.hidden));
        if (panel.hidden) openedSources.delete(id);
        else {
          openedSources.add(id);
          void loadReviewVariants(panel, rows);
        }
      });
      preview.querySelectorAll<HTMLButtonElement>('[data-remove]').forEach(button => {
        button.disabled = reading || saving;
        button.onclick = () => removeFiles(new Set([button.dataset.remove!]));
      });
      preview.querySelectorAll<HTMLSelectElement>('[data-resolve]').forEach(select => select.onchange = () => {
        const row = rows[Number(select.dataset.resolve)];
        resolutions[JSON.stringify([row.result.storeId, row.result.channel, row.result.name])] = select.value;
        renderPreview();
      });
      preview.querySelectorAll<HTMLInputElement>('[data-include]').forEach(input => input.onchange = () => {
        const row = rows[Number(input.dataset.include)];
        const key = rowKey(row.source, row.result);
        if (input.checked) excluded.delete(key);
        else excluded.add(key);
        renderPreview();
      });
      if (restore) preview.querySelector<HTMLElement>(`[data-${restore}="${restoreIndex}"]`)?.focus({ preventScroll: true });
    }
    async function addFiles(selectedFiles: FileList | File[]) {
      if (reading || saving || !selectedFiles.length) return;
      reading = true;
      error.textContent = '';
      const inbound = Array.from(selectedFiles).slice(0, single ? 1 : undefined);
      if (inbound.length + (single ? 0 : sources.length) > 50) {
        reading = false;
        error.textContent = '每批最多选择 50 张图片';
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
    const visibleStoreInputs = () => pickerRows.filter(row => !row.hidden).map(row => row.querySelector('input')!);
    const activeInputs = () => scopeInputs.filter(input => selectedStores.has(input.dataset.storeId!));
    const missingStores = () => {
      const covered = new Set(activeInputs().filter(input => input.checked).map(input => input.dataset.storeId));
      return stores.filter(store => selectedStores.has(store.storeId) && !covered.has(store.storeId));
    };
    const availableFor = (line: HTMLInputElement) => activeInputs().filter(input => input.dataset.channel === line.dataset.pickLine);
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
      for (const line of lineInputs) {
        const eligible = availableFor(line);
        const count = eligible.filter(input => input.checked).length;
        line.disabled = !eligible.length;
        line.checked = count > 0 && count === eligible.length;
        line.indeterminate = count > 0 && !line.checked;
        line.closest('label')!.toggleAttribute('data-disabled', line.disabled);
        const channel = line.dataset.pickLine as ImageChannel;
        dialog.querySelector(`[data-line-coverage="${channel}"]`)!.textContent = eligible.length
          ? `${eligible.length}/${selectedStores.size} 家门店可更新` : '所选门店暂无可用产线';
      }
    }
    function updateStore(input: HTMLInputElement) {
      const id = input.dataset.pickStore!;
      if (!input.checked) { selectedStores.delete(id); return; }
      const activeChannels = new Set(activeInputs().filter(item => item.checked).map(item => item.dataset.channel));
      selectedStores.add(id);
      for (const scope of scopeInputs) {
        if (scope.dataset.storeId === id && activeChannels.has(scope.dataset.channel)) scope.checked = true;
      }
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
    renderPickerPage();

    const exports = dialog.querySelector<HTMLDetailsElement>('[data-batch-export]');
    exports?.addEventListener('focusout', event => {
      if (!exports.contains(event.relatedTarget as Node | null)) exports.open = false;
    });
    dialog.querySelector('[data-batch-settings]')?.addEventListener('change', renderPreview);
    dialog.querySelector('[data-open-channel-rules]')?.addEventListener('click', () => openChannelRules(renderPreview));
    guard(dialog, async () => {
      if (step < uploadStep) { changeStep(step + 1); return; }
      const rows = getRows();
      if (reading || !rows.some(row => row.result.status === 'ready' && !excluded.has(rowKey(row.source, row.result)))) return;
      saving = true;
      if (!single) confirm.textContent = '正在更新…';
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
          requireMAction('brands', 'product-images');
          if (!edit() || !allowed()) throw Error('品牌权限已变更');
          for (const { target, assetId, variant, result } of updates) {
            assertWrite(target.storeId);
            const currentRule = draft.outputSpecs?.[target.channel] ?? defaultImageOutput(target.channel);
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
        if (!single) showLatestResult(next.tasks[0]);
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
    const reset = filter.querySelector<HTMLButtonElement>('[data-mpi-reset]')!;
    root.querySelector('[data-mpi-delete]')?.addEventListener('click', openDelete);
    const refresh = () => {
      deleteHint.hidden = true;
      reset.hidden = !search.value && !Array.from(new FormData(filter).values()).some(Boolean);
      page = 0;
      renderList();
    };
    filter.addEventListener('change', refresh);
    filter.addEventListener('submit', event => event.preventDefault());
    search.addEventListener('input', refresh);
    reset.onclick = () => { filter.reset(); syncFilters(); refresh(); search.focus(); };
    const exportMenu = root.querySelector<HTMLDetailsElement>('[data-mpi-export-menu]')!;
    const exportSummary = exportMenu.querySelector('summary')!;
    exportMenu.addEventListener('focusout', event => {
      if (!exportMenu.contains(event.relatedTarget as Node | null)) exportMenu.open = false;
    });
    exportMenu.addEventListener('keydown', event => {
      if (event.key === 'Escape' && exportMenu.open) {
        exportMenu.open = false;
        exportSummary.focus();
        event.stopPropagation();
      }
    });
    exportMenu.addEventListener('click', event => {
      if ((event.target as HTMLElement).closest('button')) {
        exportMenu.open = false;
        exportSummary.focus();
      }
    });
    root.querySelector('[data-mpi-batch]')?.addEventListener('click', () => openUpload());
    const exportRows = () => currentTargets().filter(row => !selected.size || selected.has(row.id));
    root.querySelector('[data-mpi-export]')?.addEventListener('click', () =>
      download('商品名称', [['商品名称'], ...[...new Set(exportRows().map(row => row.name))].map(name => [name])]));
    root.querySelector('[data-mpi-export-detail]')?.addEventListener('click', () => download('商品名称明细', [
      ['商品名称', '菜品类型', '门店', '渠道', '商品编码'],
      ...exportRows().map(row => [row.name, dishTypeLabel[row.dishType], row.store, channelName(row.channel), row.productId]),
    ]));
    renderList();

  }).catch(error => { list.textContent = message(error); });
}
