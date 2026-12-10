import { esc } from '../permissions/center-editor';
import type { MerchantOrgRegion } from './enterprise-merchant-types';
import { regionPath } from './brand-region-tree';
import './brand-region-picker.css';

export type RegionRootChoice = { value: string; label: string };
export function mountRegionColumns(host: HTMLElement, regions: readonly MerchantOrgRegion[], initial: string,
  onSelect: (id: string, final: boolean) => void, roots: RegionRootChoice[] = [{value: '', label: '未分配区域'}]): void {
  const byId = new Map(regions.map(region => [region.regionId, region]));
  const ancestry: string[] = [];
  const seen = new Set<string>();
  let current = byId.get(initial);
  while (current && !seen.has(current.regionId)) { seen.add(current.regionId); ancestry.unshift(current.regionId); current = byId.get(current.parentRegionId || ''); }
  let path = ancestry;
  let selected = initial;
  const children = (parent: string) => regions.filter(region => (region.parentRegionId || '') === parent);
  const render = () => {
    const columns = [''];
    for (const id of path) { if (children(id).length) columns.push(id); else break; }
    host.innerHTML = `<div class="brand-region-columns">${columns.map((parent, depth) => {
      const items = children(parent);
      return `<div class="brand-region-column" role="group" aria-label="第${depth + 1}级区域">${depth === 0 ? roots.map(item => `<button type="button" class="brand-region-option${selected === item.value ? ' is-current' : ''}" data-region-pick="${esc(item.value)}" data-region-final>${esc(item.label)}</button>`).join('') : `<button type="button" class="brand-region-option brand-region-use-parent" data-region-pick="${esc(parent)}" data-region-final>选择「${esc(byId.get(parent)!.name)}」</button>`}${items.map(region => {
        const nested = children(region.regionId).length > 0;
        return `<button type="button" class="brand-region-option${path[depth] === region.regionId ? ' is-current' : ''}" data-region-pick="${esc(region.regionId)}" data-region-depth="${depth}" ${nested ? 'aria-expanded="' + (path[depth] === region.regionId) + '"' : 'data-region-final'} title="${esc(regionPath(regions, region.regionId))}"><span>${esc(region.name)}</span>${nested ? '<span aria-hidden="true">›</span>' : ''}</button>`;
      }).join('')}</div>`;
    }).join('')}</div>`;
    host.querySelectorAll<HTMLButtonElement>('[data-region-pick]').forEach(button => button.onclick = () => {
      const id = button.dataset.regionPick!;
      const final = button.hasAttribute('data-region-final');
      selected = id;
      if (!final) { path = [...path.slice(0, Number(button.dataset.regionDepth)), id]; render(); }
      onSelect(id, final);
    });
    const strip = host.querySelector<HTMLElement>('.brand-region-columns')!;
    strip.scrollLeft = strip.scrollWidth;
  };
  render();
}

export function positionRegionPanel(panel: HTMLElement, trigger: HTMLElement): void {
  const anchor = trigger.getBoundingClientRect(); const rect = panel.getBoundingClientRect();
  panel.style.left = Math.max(8, Math.min(anchor.left, innerWidth - rect.width - 8)) + 'px';
  panel.style.top = Math.max(8, Math.min(anchor.bottom + 8, innerHeight - rect.height - 8)) + 'px';
}

/** Keep the native field as the form/filter source of truth. */
export function enhanceRegionSelect(select: HTMLSelectElement, regions: readonly MerchantOrgRegion[], filter = false): void {
  if (select.dataset.regionEnhanced) return;
  select.dataset.regionEnhanced = 'true';
  select.hidden = true;
  const wrapper = document.createElement('span');
  wrapper.className = `brand-region-select${filter ? ' is-filter' : ''}`;
  const trigger = document.createElement('button');
  trigger.type = 'button'; trigger.className = 'ba-btn brand-region-picker-trigger';
  trigger.setAttribute('aria-haspopup', 'dialog'); trigger.setAttribute('aria-expanded', 'false');
  const panel = document.createElement('div'); panel.className = 'brand-region-picker-panel'; panel.setAttribute('popover', 'auto');
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', select.getAttribute('aria-label') || '选择区域');
  const label = document.createElement('span');
  label.className = 'brand-region-picker-label';
  trigger.append(label);
  const sync = () => {
    const value = select.selectedOptions[0]?.textContent || '选择区域';
    label.textContent = value;
    trigger.title = value;
    trigger.setAttribute('aria-label', (select.getAttribute('aria-label') || '选择区域') + '：' + value);
  };
  sync(); select.addEventListener('change', sync);
  wrapper.append(trigger, panel); select.after(wrapper);
  const close = () => { if (panel.matches(':popover-open')) panel.hidePopover(); };
  trigger.onclick = () => {
    if (panel.matches(':popover-open')) { close(); return; }
    mountRegionColumns(panel, regions, select.value, (id, final) => {
      if (!final) { positionRegionPanel(panel,trigger); return; }
      select.value = id; select.dispatchEvent(new Event('change', {bubbles: true})); close(); trigger.focus();
    }, filter ? [{value: '', label: '全部区域'}, {value: '@unassigned', label: '未分配区域'}] : undefined);
    panel.showPopover();
    positionRegionPanel(panel,trigger);
    panel.querySelector<HTMLButtonElement>('.is-current,button')?.focus();
  };
  panel.addEventListener('toggle', () => trigger.setAttribute('aria-expanded', String(panel.matches(':popover-open'))));
  panel.addEventListener('keydown', event => { if (event.key === 'Escape') {event.preventDefault();event.stopPropagation();close();trigger.focus();} });
}
