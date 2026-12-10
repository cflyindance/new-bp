import { regionDescendants, regionPath, regionTreeRows } from './brand-region-tree';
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
  const collapsed = new Set<string>();
  const render = () => {
    const regions = getMerchantRegions(merchantId);
    const regionIds = new Set(regions.map(region => region.regionId));
    let unassigned = 0;
    const storeCounts = new Map<string, number>();
    for (const store of getMerchantStores(merchantId)) {
      storeCounts.set(store.regionId, (storeCounts.get(store.regionId) ?? 0) + 1);
      if (!regionIds.has(store.regionId)) unassigned++;
    }
    const byId = new Map(regions.map(region => [region.regionId, region]));
    const rows = regionTreeRows(regions);
    const regionIcon = `<span class="brand-region-map-icon" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="m4 8 8-3 8 3 8-3v20l-8 3-8-3-8 3V8Z" fill="currentColor" fill-opacity=".25"/><path d="m4 8 8-3 8 3 8-3v20l-8 3-8-3-8 3V8Zm8-3v20m8-17v20" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="m8 16 5-3 6 5 5-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></span>`;
    const chevron = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m5 7.5 5 5 5-5"/></svg>';
    let groupOpen = false;
    const cards = rows.map(({region, depth}) => {
      let prefix = '';
      if (depth === 0) {
        prefix = `${groupOpen ? '</article>' : ''}<article class="brand-region-group" role="listitem">`;
        groupOpen = true;
      }
      let ancestor = region.parentRegionId;
      const seen = new Set<string>();
      while (ancestor && !seen.has(ancestor)) {
        if (collapsed.has(ancestor)) return prefix;
        seen.add(ancestor);
        ancestor = byId.get(ancestor)?.parentRegionId;
      }
      const descendants = regionDescendants(regions, region.regionId);
      const count = [...descendants].reduce((sum, id) => sum + (storeCounts.get(id) ?? 0), 0);
      const hasChildren = regions.some(item => item.parentRegionId === region.regionId);
      return `${prefix}<div class="brand-region-tree-row${depth === 0 ? ' brand-region-root-row' : ' brand-region-child-row'}" style="--region-depth:${depth}" data-region-row="${esc(region.regionId)}">
        <div class="brand-region-tree-name">
          ${hasChildren ? `<button type="button" class="ba-btn brand-region-toggle" data-region-toggle="${esc(region.regionId)}" aria-expanded="${!collapsed.has(region.regionId)}" aria-label="${collapsed.has(region.regionId) ? '展开' : '收起'}${esc(region.name)}">${chevron}</button>` : '<span class="brand-region-toggle-placeholder"></span>'}
          ${depth === 0 ? regionIcon : ''}
          <div class="brand-region-label"><span title="${esc(regionPath(regions, region.regionId))}">${esc(region.name)}</span>${depth === 0 && hasChildren ? `<small>子区域：${descendants.size - 1}</small>` : ''}</div>
        </div>
        <a class="brand-region-stores-link${count ? '' : ' is-empty'}" href="${merchantDetailHref(merchantId, 'org')}?region=${encodeURIComponent(region.regionId)}" aria-label="查看${esc(regionPath(regions, region.regionId))}及子区域门店"><span>${count} 家门店</span></a>
        ${canEdit ? renderBrandMoreActions(`${esc(region.name)}的更多操作`, `
          ${storeCounts.get(region.regionId) ? `<span title="该区域已有直属门店，不能新增子区域。"><button type="button" class="ba-btn" disabled aria-disabled="true">新建子区域</button></span>` : `<button type="button" class="ba-btn" data-region-child="${esc(region.regionId)}">新建子区域</button>`}
          <button type="button" class="ba-btn" data-region-edit="${esc(region.regionId)}">编辑</button>
          <button type="button" class="ba-btn" data-region-delete="${esc(region.regionId)}" data-brand-more-danger>删除</button>`) : ''}
      </div>`;
    }).join('') + (groupOpen ? '</article>' : '');
    host.innerHTML = `<header class="ba-head"><h2>品牌区域</h2>${
      canEdit ? '<button type="button" class="ba-btn" data-create-brand-region>新增区域</button>' : ''
    }</header>${regions.length || unassigned ? `<div class="brand-region-tree" role="list">${cards}${unassigned ? `<article class="brand-region-group" role="listitem"><div class="brand-region-tree-row brand-region-root-row" style="--region-depth:0"><div class="brand-region-tree-name"><span class="brand-region-toggle-placeholder"></span>${regionIcon}<div class="brand-region-label"><span>未分配区域</span></div></div><a class="brand-region-stores-link" href="${merchantDetailHref(merchantId, 'org')}?region=%40unassigned"><span>${unassigned} 家门店</span></a>${canEdit ? '<span class="brand-region-more-placeholder" aria-hidden="true"></span>' : ''}</div></article>` : ''}</div>` : '<p class="ba-empty">暂无品牌区域</p>'}`;
    bindBrandMoreActions(host);
  };
  host.addEventListener('click', event => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button');
    if (!button || button.disabled) return;
    if (button.dataset.regionToggle) {
      const id = button.dataset.regionToggle;
      if (collapsed.has(id)) collapsed.delete(id); else collapsed.add(id);
      render();
      [...host.querySelectorAll<HTMLButtonElement>('[data-region-toggle]')].find(item => item.dataset.regionToggle === id)?.focus();
      return;
    }
    if (!canEdit) return;
    const id = button.dataset.regionEdit ?? button.dataset.regionDelete;
    const region = getMerchantRegions(merchantId).find(item => item.regionId === id);
    const refresh = () => {
      let parent = button.dataset.regionChild;
      const seen = new Set<string>();
      while (parent && !seen.has(parent)) {
        seen.add(parent);
        collapsed.delete(parent);
        parent = getMerchantRegions(merchantId).find(item => item.regionId === parent)?.parentRegionId;
      }
      render();
      const next = [...host.querySelectorAll<HTMLButtonElement>('[data-region-edit]')].find(item => item.dataset.regionEdit === id);
      (next?.closest('[data-brand-more]')?.querySelector<HTMLElement>('[data-brand-more-trigger]') ??
        host.querySelector<HTMLElement>('[data-create-brand-region]'))?.focus();
    };
    if (button.hasAttribute('data-create-brand-region')) openRegionForm(merchantId, button, refresh);
    else if (button.dataset.regionChild) openRegionForm(merchantId, button, refresh, undefined, false, button.dataset.regionChild);
    else if (region) openRegionForm(merchantId, button, refresh, region, Boolean(button.dataset.regionDelete));
  });
  render();
}

function openRegionForm(
  merchantId: string, trigger: HTMLButtonElement, onSaved: () => void, region?: MerchantOrgRegion, deleting = false, initialParent = '',
): void {
  const title = deleting ? '删除区域' : region ? '编辑区域' : initialParent ? '新建子区域' : '新建区域';
  const regions = getMerchantRegions(merchantId);
  const subtree = region ? regionDescendants(regions, region.regionId) : new Set<string>();
  const parentId = region?.parentRegionId || initialParent;
  const parentOptions = regionTreeRows(regions).filter(({region: item}) => !subtree.has(item.regionId) && (!region || item.brandId === region.brandId));
  const regionNames = new Map(regions.map(region => [region.regionId, regionPath(regions, region.regionId)]));
  const affectedCount = region ? getMerchantStores(merchantId).filter(store => subtree.has(store.regionId)).length : 0;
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
        ${deleting ? `<p>确定删除「${esc(region!.name)}」${subtree.size > 1 ? `及其 ${subtree.size - 1} 个子区域` : ''}？</p><p class="ba-muted">${affectedCount ? `这些区域中的 ${affectedCount} 家门店将变为「未分配区域」。` : '该区域当前没有门店。'}` :
          `<label class="ba-field">区域名称<input name="regionName" type="text" maxlength="60" required autofocus value="${esc(region?.name ?? '')}"></label>
          ${region ? `<label class="ba-field">上级区域<input type="search" data-parent-search placeholder="搜索区域名称或路径" aria-label="搜索上级区域"><select name="parentRegionId" aria-label="上级区域"><option value="">无（一级区域）</option>${parentOptions.map(({region: item}) => `<option value="${esc(item.regionId)}" ${item.regionId === parentId ? 'selected' : ''}>${esc(regionPath(regions, item.regionId))}</option>`).join('')}</select></label>` : initialParent ? `<label class="ba-field">上级区域<input type="text" readonly value="${esc(regionPath(regions, initialParent))}"></label>` : ''}`}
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
  dialog.querySelector<HTMLInputElement>('[data-parent-search]')?.addEventListener('input', event => {
    const query = (event.target as HTMLInputElement).value.trim().toLowerCase();
    dialog.querySelectorAll<HTMLOptionElement>('[name=parentRegionId] option').forEach(option => { option.hidden = !!option.value && !option.selected && !option.textContent!.toLowerCase().includes(query); });
  });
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
      const parentRegionId = region ? String(data.get('parentRegionId') ?? '') : initialParent;
      if (!region) createMerchantRegion(merchantId, name, [...selected], parentRegionId);
      else if (deleting) changeMerchantRegion(merchantId, region.regionId, { remove: true });
      else {
        const storeChanges = stores.filter(store => selected.has(store.storeId) !== (store.regionId === region.regionId))
          .map(store => ({ storeId: store.storeId, previousRegionId: store.regionId, include: selected.has(store.storeId) }));
        changeMerchantRegion(merchantId, region.regionId, { name, parentRegionId, storeChanges });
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
