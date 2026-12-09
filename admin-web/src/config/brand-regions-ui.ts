import { merchantDetailHref } from './enterprise-merchant-scope';
import { bindBrandMoreActions, renderBrandMoreActions } from './brand-more-actions';
import type { MerchantOrgRegion } from './enterprise-merchant-types';
import { esc } from '../permissions/center-editor';
import { showAppToast } from '../ui/app-toast';
import {
  canEditBrandBasicInfo, changeMerchantRegion, createMerchantRegion, getMerchantById,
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

  const canEdit = canEditBrandBasicInfo(merchant);
  const render = () => {
    const regions = getMerchantRegions(merchantId);
    const regionIds = new Set(regions.map(region => region.regionId));
    let unassigned = 0;
    const storeCounts = new Map<string, number>();
    for (const store of getMerchantStores(merchantId)) {
      storeCounts.set(store.regionId, (storeCounts.get(store.regionId) ?? 0) + 1);
      if (!regionIds.has(store.regionId)) unassigned++;
    }
    host.innerHTML = `<header class="ba-head"><h2>品牌区域</h2>${
      canEdit ? '<button type="button" class="ba-btn ba-primary" data-create-brand-region>新建区域</button>' : ''
    }</header>${regions.length || unassigned ? `<ul class="brand-region-grid">${regions.map(region => `
      <li class="brand-region-card">
        <div class="brand-region-card-heading"><h3>${esc(region.name)}</h3>${canEdit ? renderBrandMoreActions(
          `${esc(region.name)}的更多操作`, `
            <button type="button" class="ba-btn" data-region-edit="${esc(region.regionId)}">编辑</button>
            <button type="button" class="ba-btn" data-region-delete="${esc(region.regionId)}" data-brand-more-danger>删除</button>`
        ) : ''}</div>
        <a class="brand-region-card-count brand-region-stores-link" href="${merchantDetailHref(merchantId, 'org')}?region=${encodeURIComponent(region.regionId)}" aria-label="查看${esc(region.name)}的门店"><strong>${storeCounts.get(region.regionId) ?? 0}</strong><span>家门店</span><span aria-hidden="true">→</span></a>
      </li>`).join('')}${unassigned ? `
      <li class="brand-region-card"><div class="brand-region-card-heading"><h3>未分配区域</h3></div>
        <a class="brand-region-card-count brand-region-stores-link" href="${merchantDetailHref(merchantId, 'org')}?region=%40unassigned" aria-label="查看未分配区域的门店"><strong>${unassigned}</strong><span>家门店</span><span aria-hidden="true">→</span></a>
      </li>` : ''}</ul>` : '<p class="ba-empty">暂无品牌区域</p>'}`;
    bindBrandMoreActions(host);
  };
  host.addEventListener('click', event => {
    if (!canEdit) return;
    const button = (event.target as Element).closest<HTMLButtonElement>('button');
    if (!button || button.disabled) return;
    const id = button.dataset.regionEdit ?? button.dataset.regionDelete;
    const region = getMerchantRegions(merchantId).find(item => item.regionId === id);
    const refresh = () => {
      render();
      const next = [...host.querySelectorAll<HTMLButtonElement>('[data-region-edit]')].find(item => item.dataset.regionEdit === id);
      (next?.closest('[data-brand-more]')?.querySelector<HTMLElement>('[data-brand-more-trigger]') ??
        host.querySelector<HTMLElement>('[data-create-brand-region]'))?.focus();
    };
    if (button.hasAttribute('data-create-brand-region')) openRegionForm(merchantId, button, refresh);
    else if (region) openRegionForm(merchantId, button, refresh, region, Boolean(button.dataset.regionDelete));
  });
  render();
}

function openRegionForm(
  merchantId: string, trigger: HTMLButtonElement, onSaved: () => void, region?: MerchantOrgRegion, deleting = false,
): void {
  const title = deleting ? '删除区域' : region ? '编辑区域' : '新建区域';
  const regionNames = new Map(getMerchantRegions(merchantId).map(region => [region.regionId, region.name]));
  const affectedCount = region ? getMerchantStores(merchantId).filter(store => store.regionId === region.regionId).length : 0;
  const stores = deleting ? [] : getMerchantStores(merchantId).filter(store => !region || store.brandId === region.brandId);
  const dialog = document.createElement('dialog');
  dialog.className = `ba ba-modal brand-design-modal brand-region-modal${deleting ? '' : ' brand-form-modal brand-associate-modal brand-region-editor'}`;
  dialog.setAttribute('aria-labelledby', 'create-brand-region-title');
  dialog.innerHTML = `<form class="ba-dialog-inner">
    <header class="ba-dialog-header">
      <button type="button" class="ba-btn" data-close aria-label="取消${title}">×</button>
      <h2 id="create-brand-region-title">${title}</h2>
      <button type="submit" class="ba-btn ba-primary${deleting ? ' ba-danger' : ''}">${deleting ? '确认删除' : '保存'}</button>
    </header>
    <section class="ba-dialog-body">
      <div class="brand-modal-card">
        ${deleting ? `<p>确定删除「${esc(region!.name)}」？</p><p class="ba-muted">${affectedCount ? `该区域下的 ${affectedCount} 家门店将变为「未分配区域」。` : '该区域当前没有门店。'}` :
          `<label class="ba-field">区域名称<input name="regionName" type="text" maxlength="60" required autofocus value="${esc(region?.name ?? '')}"></label>`}
        ${stores.length ? `<fieldset class="brand-region-picker">
          <legend>门店（选填）</legend>
          ${region ? '' : '<p class="ba-muted">保存后，所选门店将移入新区域。</p>'}
          <div class="ba-table-wrap brand-store-table"><table><thead><tr><th scope="col" class="brand-region-checkbox-column">选择</th><th scope="col">门店名称 / MID</th><th scope="col">当前区域</th><th scope="col">地址</th><th scope="col">邮编</th></tr></thead>
          <tbody>${stores.map(store => `<tr><td class="brand-region-checkbox-column"><input type="checkbox" aria-label="选择${esc(store.name)}" name="storeId" value="${esc(store.storeId)}" ${region && store.regionId === region.regionId ? 'checked' : ''}>
            </td><td><div class="brand-store-identity"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 10l2-6h12l2 6v2a2.5 2.5 0 0 1-5 0 3 3 0 0 1-6 0 2.5 2.5 0 0 1-5 0zm2 4v6h12v-6m-8 6v-5h4v5"/></svg><div><strong>${esc(store.name)}</strong><small>${esc(store.storeId)}</small></div></div></td>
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
      const name = String(data.get('regionName') ?? '');
      const selected = new Set(data.getAll('storeId').map(String));
      if (!region) createMerchantRegion(merchantId, name, [...selected]);
      else if (deleting) changeMerchantRegion(merchantId, region.regionId, { remove: true });
      else {
        const storeChanges = stores.filter(store => selected.has(store.storeId) !== (store.regionId === region.regionId))
          .map(store => ({ storeId: store.storeId, previousRegionId: store.regionId, include: selected.has(store.storeId) }));
        changeMerchantRegion(merchantId, region.regionId, { name, storeChanges });
      }
    } catch (failure) {
      error.textContent = (failure as Error).message;
      error.hidden = false;
      return;
    }
    dialog.close();
    onSaved();
    showAppToast(deleting ? '区域已删除' : region ? '区域已更新' : '品牌区域已创建', { variant: 'success' });
  });
  document.body.append(dialog);
  dialog.showModal();
}
