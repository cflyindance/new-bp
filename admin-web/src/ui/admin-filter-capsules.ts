import './admin-filter-capsules.css';

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);

export function renderFilterCapsule(
  name: string,
  label: string,
  options: Iterable<readonly [string, string]>,
  value = '',
  attributes = '',
): string {
  const choices = [...options];
  const selected = choices.find(([key]) => key === value && key);
  const text = selected ? `${label}：${selected[1]}` : label;
  return `<div class="admin-filter-capsule" data-filter-capsule data-active="${Boolean(selected)}">
    <label class="admin-filter-capsule-control">
      <span data-filter-label="${escapeHtml(label)}" aria-hidden="true" title="${escapeHtml(text)}">${escapeHtml(text)}</span>
      <span class="admin-filter-chevron" aria-hidden="true"></span>
      <select name="${escapeHtml(name)}" aria-label="${escapeHtml(label)}" ${attributes}>${choices.map(([key, title]) =>
        `<option value="${escapeHtml(key)}"${key === value ? ' selected' : ''}>${escapeHtml(title)}</option>`).join('')}</select>
    </label>
    <button type="button" class="admin-filter-clear" data-filter-clear aria-label="清除${escapeHtml(label)}"${selected ? '' : ' hidden'}>×</button>
  </div>`;
}

export function bindFilterCapsules(form: HTMLFormElement): () => void {
  const updates: Array<() => void> = [];
  form.querySelectorAll<HTMLElement>('[data-filter-capsule]').forEach(capsule => {
    const select = capsule.querySelector('select')!;
    const label = capsule.querySelector<HTMLElement>('[data-filter-label]')!;
    const clear = capsule.querySelector<HTMLButtonElement>('[data-filter-clear]')!;
    const update = () => {
      const text = select.value ? `${label.dataset.filterLabel}：${select.selectedOptions[0]?.textContent ?? ''}` : label.dataset.filterLabel!;
      label.textContent = text;
      label.title = text;
      capsule.dataset.active = String(Boolean(select.value));
      clear.hidden = !select.value;
    };
    updates.push(update);
    select.addEventListener('change', update);
    clear.addEventListener('click', () => {
      select.value = '';
      select.focus();
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
  });
  const sync = () => updates.forEach(update => update());
  sync();
  return sync;
}
