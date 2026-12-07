import { esc } from '../permissions/center-editor';
import { mCanVisit } from '../permissions/m-platform-runtime';
import { merchantDetailHref, storeDetailHref } from './enterprise-merchant-scope';
import { getMerchantStores } from './enterprise-merchant-store';
import './service-entitlement-filters.css';
import './brand-patch-records.css';

const patches = {
  'POS-20261201-01': { name: '修复退款后订单状态不同步', version: '5.12.3.x', description: '同步堂食退款后的订单状态，修复收银端退款成功后仍显示待处理的问题。' },
  'POS-20261204-01': { name: '修复交班报表的退款金额汇总', version: '5.12.3.x', description: '修复跨班次退款在交班报表中重复累计的问题。' },
  'POS-20261205-01': { name: '修复补打小票时的折扣明细', version: '5.12.3.x', description: '修复先整单折扣再补打小票时，小票缺少折扣明细的问题。' },
} as const;

interface StorePosPatch {
  mid: string;
  patch: keyof typeof patches;
}

const posPatchFixtures: Partial<Record<string, StorePosPatch[]>> = {
  'merchant-zhangji': [
    { mid: 'M00000001', patch: 'POS-20261201-01' },
    { mid: 'M00000002', patch: 'POS-20261201-01' },
    { mid: 'M00000002', patch: 'POS-20261205-01' },
    { mid: 'M00000001', patch: 'POS-20261204-01' },
  ],
};

const products = ['POS', 'Kiosk', 'eMenu'] as const;
type Product = typeof products[number];
type VersionReport = Partial<Record<Exclude<Product, 'Kiosk'>, readonly string[] | '未开通'>> & { Kiosk?: string };
type VersionTargets = Partial<Record<Product, string>>;

const versionFixtures: Partial<Record<string, Record<string, VersionReport>>> = {
  'merchant-zhangji': {
    M00000001: { POS: ['5.12.3.1'], Kiosk: '5.8.2', eMenu: ['5.12.2'] },
    M00000002: { POS: ['5.12.2.8'], Kiosk: '未开通', eMenu: ['5.12.2'] },
    M00000003: { POS: ['5.12.3.1'], eMenu: '未开通' },
  },
};

const targetFixtures: Partial<Record<string, VersionTargets>> = {
  'merchant-zhangji': { POS: '5.12.3', Kiosk: '5.8', eMenu: '5.12' },
};

function describeVersion(report: VersionReport[Product]): string {
  if (typeof report === 'string') return report;
  if (!report?.length) return '未上报';
  return report.length > 1 ? `${report.length} 个版本` : report[0]!;
}

export function renderBrandPatchRecords(brandId: string): string {
  return `<section data-brand-patches="${esc(brandId)}"></section>`;
}

export function bindBrandPatchRecords(root: HTMLElement): void {
  const brandId = root.dataset.brandPatches!;
  const accessibleStores = () => getMerchantStores(brandId);
  const stores = new Map(accessibleStores().map(store => [store.storeId, store.name]));
  const patchesByStore = new Map<string, Set<StorePosPatch['patch']>>();
  for (const record of posPatchFixtures[brandId] ?? []) {
    if (!stores.has(record.mid)) continue;
    const storePatches = patchesByStore.get(record.mid) ?? new Set<StorePosPatch['patch']>();
    storePatches.add(record.patch);
    patchesByStore.set(record.mid, storePatches);
  }
  const targets = targetFixtures[brandId] ?? {};
  const reports = versionFixtures[brandId] ?? {};
  const records = [...stores].map(([mid, name]) => {
    const report = reports[mid] ?? {};
    return { mid, name, report,
      patchNumbers: [...(patchesByStore.get(mid) ?? [])].sort((first, second) => second.localeCompare(first)) };
  }).sort((first, second) => first.mid.localeCompare(second.mid));
  root.innerHTML = `
    <div class="rights-filter-toolbar brand-patch-filters" data-patch-browse>
      <div class="brand-store-search">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg>
        <input type="search" name="query" aria-label="搜索门店版本" placeholder="搜索门店、MID 或补丁号">
      </div>
      <select name="mid" aria-label="筛选门店"><option value="">全部门店</option>${[...stores].map(([mid, name]) => `<option value="${esc(mid)}">${esc(name)} · ${esc(mid)}</option>`).join('')}</select>
      <button type="button" class="ba-btn rights-filter-reset" data-patch-reset><span aria-hidden="true">⟳</span> 重置</button>
    </div>
    <div class="ba-table-wrap brand-patch-table" data-mb-list-scroll><table data-mb-list-table>
      <thead><tr><th scope="col">门店名称 / MID</th>${products.map(product => `<th scope="col">${product} 版本</th>`).join('')}
        <th scope="col">POS 补丁</th>
        <th scope="col" data-mb-list-actions>操作</th></tr></thead>
      <tbody data-patch-rows></tbody>
    </table></div>`;
  const fields = [...root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[name]')];
  const values = () => Object.fromEntries(fields.map(field => [field.name, field.value]));
  const rows = root.querySelector<HTMLElement>('[data-patch-rows]')!;
  const render = () => {
    const { query, mid } = values();
    const keyword = query.trim().toLowerCase();
    const visible = records.filter(record => (!mid || mid === record.mid) && (
      !keyword || `${stores.get(record.mid)} ${record.mid}`.toLowerCase().includes(keyword) ||
      record.patchNumbers.some(number => `${number} ${patches[number].name}`.toLowerCase().includes(keyword))
    ));
    rows.innerHTML = visible.map(record => `<tr><td><div class="brand-patch-cell"><strong>${esc(record.name)}</strong>
          <small data-mb-list-muted>${esc(record.mid)}</small></div></td>
        ${products.map(product => `<td>${esc(describeVersion(record.report[product]))}</td>`).join('')}
        <td>${record.patchNumbers.length} 个</td>
        <td data-mb-list-actions><button class="ba-btn brand-patch-detail-action" type="button" data-patch-browse
          data-patch-detail="${esc(record.mid)}">查看详情</button></td></tr>`
    ).join('') || `<tr><td class="ba-empty" colspan="6">${records.length ? '没有符合条件的门店' : '暂无品牌门店'}</td></tr>`;
  };
  fields.forEach(field => field.addEventListener('input', render));
  root.querySelector('[data-patch-reset]')!.addEventListener('click', () => {
    fields.forEach(field => field.value = '');
    render();
  });
  rows.addEventListener('click', event => {
    const trigger = (event.target as Element).closest<HTMLButtonElement>('[data-patch-detail]');
    const record = records.find(item => item.mid === trigger?.dataset.patchDetail);
    if (!record || !mCanVisit(merchantDetailHref(brandId, 'patches').slice(1))) return;
    const store = accessibleStores().find(item => item.storeId === record.mid);
    if (store) openPatchDetail(record.mid, store.name, record.patchNumbers, record.report, targets);
  });
  render();
}

function openPatchDetail(mid: string, storeName: string, patchNumbers: StorePosPatch['patch'][], report: VersionReport, targets: VersionTargets): void {
  const storeHref = storeDetailHref(mid);
  const dialog = document.createElement('dialog');
  dialog.className = 'ba ba-modal brand-design-modal brand-patch-dialog';
  dialog.setAttribute('aria-label', '门店版本详情');
  dialog.setAttribute('data-patch-browse', '');
  dialog.innerHTML = `<div class="ba-dialog-inner">
    <header class="ba-dialog-header"><button type="button" class="ba-btn" aria-label="关闭门店版本详情" data-close>×</button><h2>门店版本详情</h2></header>
    <div class="ba-dialog-body">
      <section class="brand-modal-card"><h3>${mCanVisit(storeHref.slice(1))
        ? `<a href="${storeHref}">${esc(storeName)}</a>` : esc(storeName)}</h3>
        <p class="ba-muted">${esc(mid)}</p>
      </section>
      <section class="brand-modal-card"><h3>版本配套</h3>
        <div class="ba-table-wrap"><table><thead><tr><th scope="col">系统</th><th scope="col">当前版本</th><th scope="col">目标版本</th></tr></thead>
        <tbody>${products.map(product => {
          const current = report[product];
          const target = targets[product];
          return `<tr><td>${product}</td><td>${esc(Array.isArray(current) ? current.join('、') : describeVersion(current))}</td>
            <td>${esc(current === '未开通' ? '—' : target ? target + '.x' : '未配置')}</td></tr>`;
        }).join('')}</tbody></table></div>
      </section>
      <section class="brand-modal-card"><h3>POS 补丁（${patchNumbers.length}）</h3>
      ${patchNumbers.length ? '' : '<p class="ba-muted">暂无 POS 补丁记录</p>'}
      ${patchNumbers.map(number => {
        const patch = patches[number];
        return `<section data-pos-patch-detail>
          <h3>${esc(patch.name)}</h3>
          <p class="ba-muted">${esc(number)} · 适用版本 ${esc(patch.version)}</p>
          <dl><div><dt>补丁说明</dt><dd>${esc(patch.description)}</dd></div></dl>
        </section>`;
      }).join('')}</section>
    </div></div>`;
  dialog.querySelector('[data-close]')!.addEventListener('click', () => dialog.close());
  dialog.querySelector('a')?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
}
