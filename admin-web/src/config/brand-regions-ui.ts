import { esc } from '../permissions/center-editor';
import { showAppToast } from '../ui/app-toast';
import {
  canEditBrandBasicInfo, createMerchantRegion, getMerchantById,
  getMerchantRegions, getMerchantStores,
} from './enterprise-merchant-store';

export function renderBrandRegions(merchantId: string): string {
  return `<section class="brand-regions" data-brand-regions="${esc(merchantId)}"></section>`;
}

export function bindBrandRegions(): void {
  const host = document.querySelector<HTMLElement>('[data-brand-regions]');
  const merchantId = host?.dataset.brandRegions;
  if (!host || !merchantId) return;
  const merchant = getMerchantById(merchantId);
  if (!merchant) return;

  const render = () => {
    const regions = getMerchantRegions(merchantId);
    const storeCounts = new Map<string, number>();
    for (const store of getMerchantStores(merchantId)) {
      storeCounts.set(store.regionId, (storeCounts.get(store.regionId) ?? 0) + 1);
    }
    host.innerHTML = `<header class="ba-head"><h2>品牌区域</h2>${
      canEditBrandBasicInfo(merchant) ? '<button type="button" class="ba-btn ba-primary" data-create-brand-region>新建区域</button>' : ''
    }</header>${regions.length ? `<ul class="brand-region-grid">${regions.map(region => `
      <li class="brand-region-card">
        <h3>${esc(region.name)}</h3>
        <div class="brand-region-card-count"><strong>${storeCounts.get(region.regionId) ?? 0}</strong><span>家门店</span></div>
      </li>`).join('')}</ul>` : '<p class="ba-empty">暂无品牌区域</p>'}`;
    host.querySelector<HTMLButtonElement>('[data-create-brand-region]')?.addEventListener('click', event => {
      openCreateRegion(merchantId, event.currentTarget as HTMLButtonElement, () => {
        render();
        host.querySelector<HTMLElement>('[data-create-brand-region]')?.focus();
      });
    });
  };
  render();
}

function openCreateRegion(merchantId: string, trigger: HTMLButtonElement, onCreated: () => void): void {
  const regionNames = new Map(getMerchantRegions(merchantId).map(region => [region.regionId, region.name]));
  const stores = getMerchantStores(merchantId);
  const dialog = document.createElement('dialog');
  dialog.className = 'ba ba-modal brand-design-modal brand-region-modal';
  dialog.setAttribute('aria-labelledby', 'create-brand-region-title');
  dialog.innerHTML = `<form class="ba-dialog-inner">
    <header class="ba-dialog-header">
      <button type="button" class="ba-btn" data-close aria-label="取消新建区域">×</button>
      <h2 id="create-brand-region-title">新建区域</h2>
      <button type="submit" class="ba-btn ba-primary">保存</button>
    </header>
    <section class="ba-dialog-body">
      <div class="brand-modal-card">
        <label class="ba-field">区域名称<input name="regionName" type="text" maxlength="60" required autofocus></label>
        ${stores.length ? `<fieldset class="brand-region-picker">
          <legend>门店（选填）</legend>
          <p class="ba-muted">保存后，所选门店将移入新区域。</p>
          <div class="ba-table-wrap"><table><thead><tr><th scope="col">门店名称 / MID</th><th scope="col">当前区域</th><th scope="col">地址</th><th scope="col">邮编</th></tr></thead>
          <tbody>${stores.map(store => `<tr><td><label><input type="checkbox" name="storeId" value="${esc(store.storeId)}">
            <span><strong>${esc(store.name)}</strong><small>${esc(store.storeId)}</small></span></label></td>
            <td>${esc(regionNames.get(store.regionId) ?? '未分配区域')}</td>
            <td>${esc(store.address?.trim() || '—')}</td><td>${esc(store.postalCode?.trim() || '—')}</td></tr>`).join('')}</tbody>
          </table></div>
        </fieldset>` : ''}
        <p class="ba-error" role="alert" hidden></p>
      </div>
    </section>
  </form>`;
  const form = dialog.querySelector<HTMLFormElement>('form')!;
  const error = dialog.querySelector<HTMLElement>('[role=alert]')!;
  dialog.querySelector('[data-close]')!.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { dialog.remove(); if (trigger.isConnected) trigger.focus(); }, { once: true });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!dialog.open) return;
    error.hidden = true;
    const data = new FormData(form);
    try {
      createMerchantRegion(merchantId, String(data.get('regionName') ?? ''), data.getAll('storeId').map(String));
    } catch (failure) {
      error.textContent = (failure as Error).message;
      error.hidden = false;
      return;
    }
    dialog.close();
    onCreated();
    showAppToast('品牌区域已创建', { variant: 'success' });
  });
  document.body.append(dialog);
  dialog.showModal();
}
