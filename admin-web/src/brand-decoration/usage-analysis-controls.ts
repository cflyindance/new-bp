const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const esc = (value: string) => value.replace(/[&<>"']/g, char => ESCAPES[char]!);

export function optionHtml(options: Iterable<readonly [string, string]>): string {
  return [...options].map(([key, label]) => `<option value="${esc(key)}">${esc(label)}</option>`).join('');
}

export function renderUsageFilter(name: string, label: string): string {
  return `<label class="brand-filter-pill">
    <span class="sr-only">${label}</span>
    <select name="${name}" aria-label="${label}"><option value="">${label}</option></select>
  </label>`;
}

type UsageTab = readonly [id: string, label: string, icon?: string];

export function renderUsageTabs(label: string, tabs: readonly UsageTab[]): string {
  const className = tabs.some(([, , icon]) => icon) ? 'du-view-switch' : 'du-tabs';
  return `<div class="${className}" role="tablist" aria-label="${label}">
    ${tabs.map(([id, text, icon], index) =>
      `<button type="button" id="${id}-tab" role="tab" aria-selected="${index === 0}"
        aria-controls="${id}" tabindex="${index === 0 ? 0 : -1}"${icon ? ` title="${esc(text)}"` : ''}>
        ${icon ? `${icon}<span class="sr-only">${esc(text)}</span>` : esc(text)}</button>`).join('')}
  </div>`;
}

export function bindUsageTabs(tablist: HTMLElement, onActivate?: (id: string) => void) {
  const tabs = [...tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const targetId = (tab: HTMLButtonElement) => tab.getAttribute('aria-controls')!;
  const activate = (id: string, focus = false) => {
    const restoreFocus = focus || (onActivate && tablist.contains(tablist.ownerDocument.activeElement));
    for (const tab of tabs) {
      const tabTarget = targetId(tab);
      const selected = tabTarget === id;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      const panel = tab.ownerDocument.getElementById(tabTarget);
      if (panel) panel.hidden = !selected;
    }
    onActivate?.(id);
    if (restoreFocus) tabs.find(tab => targetId(tab) === id)?.focus();
  };

  tablist.addEventListener('click', event => {
    const tab = (event.target as HTMLElement).closest<HTMLButtonElement>('[role="tab"]');
    if (tab && tabs.includes(tab)) activate(targetId(tab));
  });
  tablist.addEventListener('keydown', event => {
    const index = tabs.indexOf(event.target as HTMLButtonElement);
    if (index < 0) return;
    const keys = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 };
    const next = keys[event.key as keyof typeof keys];
    if (next === undefined) return;
    event.preventDefault();
    activate(targetId(tabs[next]!), true);
  });

  return activate;
}
