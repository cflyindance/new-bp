import { renderStandalonePageHeader } from '../ui/standalone-page-header';
import type { LoyaltyState, PaidCardGrantInput } from './domain';
import type { BrowserLoyaltyRepository } from './browser-repository';
export const esc = (value: unknown = '') => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const options = (values: readonly (string | readonly [string, string])[], selected = '') => values.map(v => { const [id, label] = typeof v === 'string' ? [v, v] : v; return `<option value="${esc(id)}" ${id === selected ? 'selected' : ''}>${esc(label)}</option>`; }).join('');
const resetIcon = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="M4 11a8 8 0 1 1 2 6m-2-6V5m0 6h6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const searchIcon = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4" stroke-linecap="round"/></svg>';

export function button(label: string, action: string, extra = '', primary = false): string {
  const classes = /class="([^"]*)"/.exec(extra)?.[1] || '';
  const variant = primary ? 'loyalty-primary' : action === 'reset' ? 'loyalty-reset' : '';
  const standard = primary ? 'data-mb-list-primary' : action === 'reset' ? 'data-mb-list-reset' : '';
  return `<button type="button" data-loyalty-action="${action}" ${standard} ${extra.replace(/class="[^"]*"/, '')} class="loyalty-button ${classes} ${variant}">${action === 'reset' ? resetIcon : ''}${esc(label)}</button>`;
}
export const field = (label: string, control: string, help = '') => {
  const required = label.endsWith('*');
  const caption = esc(required ? label.slice(0, -1).trimEnd() : label);
  return `<div class="loyalty-field"><label><span>${caption}${required ? ' <span class="loyalty-required">*</span>' : ''}</span>${control}</label>${help ? `<small>${esc(help)}</small>` : ''}</div>`;
};
export function input(name: string, value = '', type = 'text', extra = ''): string {
  const control = `<input class="loyalty-control" name="${name}" type="${type}" value="${esc(value)}" ${extra}>`;
  return type === 'search' ? `<div class="loyalty-search" data-mb-list-search>${searchIcon}${control}</div>` : control;
}
export const select = (name: string, values: readonly (string | readonly [string, string])[], value = '', extra = '') => {
  const filter = ['type', 'status'].includes(name) ? 'data-mb-list-filter' : '';
  return `<select class="loyalty-control" name="${name}" ${filter} ${extra}>${options(values, value)}</select>`;
};
export const textarea = (name: string, value: string, max: number) => `<textarea class="loyalty-control" name="${name}" maxlength="${max}" rows="4">${esc(value)}</textarea>`;
export const checkbox = (name: string, label: string, checked: boolean, value = 'on') => `<label class="loyalty-choice"><input type="checkbox" name="${name}" value="${esc(value)}" ${checked ? 'checked' : ''}>${esc(label)}</label>`;
export const choices = (name: string, labels: readonly string[], selected: readonly string[]) => `<div class="loyalty-choices">${labels.map(v => checkbox(name, v, selected.includes(v), v)).join('')}</div>`;
export function stepSummary(labels: readonly string[]): string {
  return `<ol class="loyalty-steps" aria-label="配置进度">${labels.map((label, index) => `<li><span class="loyalty-step-number">${index + 1}</span><span>${esc(label)}</span></li>`).join('')}</ol>`;
}
export function setCurrentStep(dialog: HTMLDialogElement, current: number): void {
  dialog.querySelectorAll('.loyalty-steps li').forEach((step, index) => {
    if (current === index) step.setAttribute('aria-current', 'step');
    else step.removeAttribute('aria-current');
  });
}

const numericColumns = new Set([
  '消费次数', '累计消费', '累计小费', '积分余额', '积分变动', '变动积分', '变动后余额', '余额',
  '积分', '倍率', '金额', '数量', '优惠券数量', '有效天数', '售价', '命中会员', '成功发放', '已跳过', '短信送达',
]);

export function table(headers: string[], rows: string[][], empty = '暂无数据'): string {
  const kinds = headers.map(title => {
    if (title === '操作') return 'actions';
    if (title.endsWith('ID')) return 'identifier';
    if (numericColumns.has(title)) return 'number';
    if (title === '手机号' || title === '会员卡号' || title === '来源渠道' || title === '时间' || title.endsWith('时间')) return 'compact';
    return 'text';
  });
  const attributes = kinds.map(kind => kind === 'actions'
    ? ' data-mb-list-actions'
    : kind === 'number' ? ' class="text-right"' : ` data-loyalty-column="${kind}"`);
  const body = rows.length
    ? rows.map(row => `<tr>${row.map((cell, i) => {
        const title = kinds[i] === 'identifier' && !cell.includes('<') ? ` title="${cell.replaceAll('"', '&quot;')}"` : '';
        const content = kinds[i] === 'identifier' ? `<span class="loyalty-identifier"${title}>${cell}</span>` : cell;
        return `<td${attributes[i] || ''}>${content}</td>`;
      }).join('')}</tr>`).join('')
    : `<tr><td colspan="${headers.length}" class="loyalty-empty">${esc(empty)}</td></tr>`;
  return `<div class="loyalty-table" data-mb-list-scroll><table data-mb-list-table><thead><tr>${headers.map((title, i) => `<th scope="col"${attributes[i]}>${esc(title)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
}
export const dateText = (value: string) => value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '—';
export const dateKey = (value: string) => value ? new Date(value).toLocaleDateString('sv-SE') : '';
export const money = (value: number) => '$' + value.toFixed(2);
export const statusBadge = (label: string, tone: 'success' | 'warning' | 'neutral' = 'neutral') =>
  `<span class="loyalty-status" data-mb-list-status data-tone="${tone}">${esc(label)}</span>`;

export const statusLabel = { draft: '草稿', active: '可用', stopped: '停用' };
export const lifecycleBadge = (status: keyof typeof statusLabel) =>
  statusBadge(statusLabel[status], status === 'active' ? 'success' : status === 'draft' ? 'warning' : 'neutral');

export interface StoreOption { id: string; name: string }
export interface LoyaltyContext {
  root: HTMLElement; repository: BrowserLoyaltyRepository; state: LoyaltyState; stores: StoreOption[]; canEdit: boolean;
  draw(): void; save(change: (next: LoyaltyState) => void, message?: string): Promise<boolean>;
  grantPaidCard(grant: PaidCardGrantInput): Promise<boolean>;
  command(action: 'publish' | 'stop' | 'execute', id: string, message: string): Promise<boolean>;
  notify(message: string, error?: boolean): void;
}
export function errorIn(form: HTMLFormElement, message: string): void {
  const box = form.querySelector<HTMLElement>('[data-form-error]');
  if (box) { box.textContent = message; box.hidden = !message; box.focus(); }
}
export function formValues(form: HTMLFormElement) { return new FormData(form); }
export const value = (data: FormData, key: string) => String(data.get(key) ?? '').trim();
export const num = (data: FormData, key: string) => Number(value(data, key));
export const checked = (data: FormData, key: string) => data.has(key);
export const allValues = (data: FormData, key: string) => data.getAll(key).map(String);

let activeDialog: HTMLDialogElement | null = null;
let guards: AbortController | null = null;
export function disposeLoyaltyDialog(): void { guards?.abort(); guards = null; activeDialog?.remove(); activeDialog = null; }
export function confirmWithin(parent: HTMLDialogElement, title: string, description: string, yes: () => void): void {
  const prompt = document.createElement('dialog');
  prompt.className = 'loyalty-dialog loyalty-confirm'; prompt.setAttribute('aria-label', title);
  prompt.innerHTML = `<h2>${esc(title)}</h2><p>${esc(description)}</p><div class="loyalty-actions"><button type="button" class="loyalty-button" data-cancel>取消</button><button type="button" class="loyalty-button loyalty-primary" data-confirm>确定</button></div>`;
  parent.append(prompt);
  prompt.querySelector('[data-cancel]')!.addEventListener('click', () => prompt.remove());
  prompt.querySelector('[data-confirm]')!.addEventListener('click', () => { prompt.remove(); yes(); });
  prompt.addEventListener('cancel', e => { e.preventDefault(); prompt.remove(); });
  prompt.showModal();
}
export function openDialog(ctx: LoyaltyContext, title: string, body: string, onSave?: (data: FormData, form: HTMLFormElement) => boolean | Promise<boolean>, wide = false, allowReadOnly = false): HTMLDialogElement {
  const trigger = document.activeElement;
  disposeLoyaltyDialog();
  const dialog = document.createElement('dialog');
  dialog.className = 'loyalty-dialog' + (wide ? ' loyalty-dialog-wide' : '');
  dialog.setAttribute('aria-label', title);
  const interactive = ctx.canEdit || allowReadOnly;
  dialog.innerHTML = `<form>${renderStandalonePageHeader({ titleHtml: esc(title), backHtml: '<button type="button" data-dialog-close aria-label="关闭">关闭</button>', actionsHtml: onSave && interactive ? '<button class="loyalty-button loyalty-primary" type="submit">保存</button>' : '' })}<div class="loyalty-dialog-body"><p data-form-error class="loyalty-error" role="alert" tabindex="-1" hidden></p>${body}</div></form>`;
  ctx.root.append(dialog); activeDialog = dialog;
  const form = dialog.querySelector('form')!;
  if (!interactive && onSave) form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input,select,textarea').forEach(el => el.disabled = true);
  const initial = JSON.stringify([...new FormData(form)]);
  const dirty = () => onSave && interactive && initial !== JSON.stringify([...new FormData(form)]);
  const close = () => { disposeLoyaltyDialog(); if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus(); };
  let submitting = false;
  const requestClose = () => { if (submitting) return; if (form.querySelector('[data-uploading=true]')) { errorIn(form, '图片正在上传，请稍候。'); return; } if (!dirty()) close(); else confirmWithin(dialog, '放弃未保存的修改', '当前内容未保存，确定放弃修改吗？', close); };
  dialog.querySelector('[data-dialog-close]')!.addEventListener('click', requestClose);
  dialog.addEventListener('cancel', e => { e.preventDefault(); requestClose(); });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (submitting || !interactive || !onSave || !form.reportValidity()) return;
    if (form.querySelector('[data-uploading=true]')) { errorIn(form, '图片正在上传，请稍候再保存。'); return; }
    if (form.querySelector('[data-rich-invalid=true]')) { errorIn(form, '富文本内容超出字符限制，请调整后保存。'); return; }
    submitting = true;
    const data = new FormData(form), controls = [...form.querySelectorAll<HTMLButtonElement>('button')].filter(b => !b.disabled);
    controls.forEach(b => b.disabled = true);
    try { if (await onSave(data, form)) close(); } catch (error) { errorIn(form, error instanceof Error ? error.message : '保存失败，请重试。'); }
    finally { submitting = false; controls.forEach(b => b.disabled = false); }
  });
  guards = new AbortController();
  window.addEventListener('beforeunload', e => { if (dirty()) { e.preventDefault(); e.returnValue = ''; } }, { signal: guards.signal });
  document.addEventListener('click', e => {
    const link = (e.target as Element).closest('a[href]');
    if (link instanceof HTMLAnchorElement && !dialog.contains(link) && dirty()) {
      e.preventDefault(); e.stopImmediatePropagation();
      confirmWithin(dialog, '放弃未保存的修改', '当前内容未保存，确定离开吗？', () => { close(); location.href = link.href; });
    }
  }, { capture: true, signal: guards.signal });
  dialog.showModal();
  return dialog;
}
export function confirmAction(ctx: LoyaltyContext, title: string, description: string, action: () => boolean | Promise<boolean>): void {
  openDialog(ctx, title, `<p>${esc(description)}</p>`, () => action());
}
export const storeSelect = (ctx: LoyaltyContext, name: string, selected = '', required = false) => select(name, [['', required ? '请选择门店' : '全部门店'], ...ctx.stores.map(s => [s.id, s.name] as [string, string])], selected, required ? 'required' : '');
export const mergeStoreScope = (ctx: LoyaltyContext, previous: readonly string[], selected: readonly string[]) => [...new Set([...previous.filter(id => !ctx.stores.some(s => s.id === id)), ...selected])];
