import { esc } from './center-editor';
import { M_MODULES, M_RESOURCES, mModuleKey, mPageKey, mActionKey } from './m-platform-catalog';
import type { MRole } from './m-platform-domain';

export interface PermissionChangeRow { label: string; before: string; after: string }

export function mRoleName(id: string, name: string): string {
  return id.startsWith('m-demo-') ? name.replace(/^演示\s*[·：:]\s*/, '') : name;
}

export function mPermissionTitle(key: string): string {
  for (const module of M_MODULES) {
    if (key === mModuleKey(module.id)) return module.pages.some(page=>page.title===module.title) ? module.title+'（目录）' : module.title;
    for (const page of module.pages) {
      const path = module.title === page.title ? page.title : module.title + ' / ' + page.title;
      if (key === mPageKey(page.id)) return module.title===page.title ? path+'（页面）' : path;
      const action = page.actions.find(action => key === mActionKey(page.id, action.id));
      if (action) return path + ' / ' + action.title;
    }
  }
  return key;
}

function accessLabel(key: string, value: string): string {
  const resource = M_RESOURCES.get(key);
  if (resource?.kind === 'action') return value === 'edit' ? '允许' : '禁止';
  if (value === 'edit') return '可编辑';
  if (value === 'read') return resource?.editable ? '可见不可编辑' : '可见';
  return '不可见';
}

export function mGrantChanges(before: MRole['grants'], after: MRole['grants']): PermissionChangeRow[] {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].flatMap(key => {
    const oldValue = before[key] ?? 'hidden', newValue = after[key] ?? 'hidden';
    return oldValue === newValue ? [] : [{
      label: mPermissionTitle(key), before: accessLabel(key, oldValue), after: accessLabel(key, newValue),
    }];
  });
}

export interface PermissionChangeSection { title: string; rows: PermissionChangeRow[]; addedOnly?: boolean }

export function openMPermissionComparison(options: {
  title: string; summary: string; rows: PermissionChangeRow[]; sections?: PermissionChangeSection[]; save?: () => void; confirmLabel?: string; onSaved?: () => void;
}): HTMLDialogElement {
  const {title, summary, rows, save, onSaved, confirmLabel='确认保存'} = options;
  const dialog = document.createElement('dialog');
  const titleId = 'permission-comparison-' + crypto.randomUUID();
  const trigger = document.activeElement;
  dialog.className = 'pc-dialog mp-permission-comparison';
  dialog.setAttribute('aria-labelledby', titleId);
  const tables=(options.sections??[{title:'变更项目',rows}]).filter(group=>group.rows.length).map(group=>`<table class="${group.addedOnly?'mp-audit-added':''}"><thead><tr><th scope="col">${esc(group.title)}</th>${group.addedOnly?'':'<th scope="col">变更前</th>'}<th scope="col">${group.addedOnly?'新增值':'变更后'}</th></tr></thead><tbody>${group.rows.map(row => `<tr><th scope="row">${esc(row.label)}</th>${group.addedOnly?'':`<td>${esc(row.before)}</td>`}<td>${esc(row.after)}</td></tr>`).join('')}</tbody></table>`).join('');
  dialog.innerHTML = `<form class="pc"><header class="mp-comparison-heading"><button type="button" class="mp-comparison-close" aria-label="关闭" data-cancel>×</button><div><h2 id="${titleId}">${esc(title)}</h2><p>${esc(summary)}</p></div>${save ? `<button type="submit" class="primary">${esc(confirmLabel)}</button>` : ''}</header>
    <section class="mp-comparison-body"><p class="pc-error" role="alert"></p>${tables||'<p class="pc-empty">暂无变更明细</p>'}</section></form>`;
  dialog.querySelector('[data-cancel]')!.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
  }, {once:true});
  dialog.querySelector('form')!.addEventListener('submit', event => {
    event.preventDefault();
    if (!save) return;
    try { save(); }
    catch (error) { dialog.querySelector('[role=alert]')!.textContent = (error as Error).message; return; }
    dialog.close();
    onSaved?.();
  });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
