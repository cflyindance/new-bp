/** Caller-owned dialog shell; data attributes keep each existing business handler. */
export function renderCategoryDialogHeader(
  titleId: string, title: string, titleAttribute: string, closeAttribute: string,
  confirmAttribute = "", confirmLabel = "确认", submit = false,
): string {
  return `<header class="category-dialog-header">
    <button type="button" class="category-dialog-close" ${closeAttribute} data-category-dialog-close aria-label="关闭"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
    <h3 id="${titleId}" ${titleAttribute}>${title}</h3>
    ${confirmAttribute ? `<button type="${submit ? "submit" : "button"}" class="category-button category-button-primary" ${confirmAttribute}>${confirmLabel}</button>` : ""}
  </header>`;
}

/** Focus/inert lifecycle is shared by this page's existing editable and readonly dialogs. */
export function bindCategoryDialogFocus(root: HTMLElement): void {
  let active: HTMLElement | null = null;
  const openers = new Map<HTMLElement, HTMLElement | null>();
  const inertBefore = new Map<HTMLElement, boolean>();
  const restoreBackground = () => {
    inertBefore.forEach((value, element) => { element.inert = value; });
    inertBefore.clear();
  };
  const focusables = (dialog: HTMLElement) => Array.from(dialog.querySelectorAll<HTMLElement>(
    'button:not([tabindex="-1"]), input:not([type="hidden"]), select, textarea, a[href], [tabindex="0"]',
  )).filter(element => !element.hasAttribute("disabled") && !element.inert && element.getClientRects().length > 0);
  const sync = () => {
    if (!root.isConnected) {
      restoreBackground();
      document.removeEventListener("keydown", onKeydown, true);
      observer.disconnect();
      return;
    }
    const candidates = Array.from(root.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]'))
      .filter(dialog => !dialog.classList.contains("hidden") && dialog.getClientRects().length > 0)
      .sort((left, right) => Number(getComputedStyle(left).zIndex) - Number(getComputedStyle(right).zIndex));
    const next = candidates.at(-1) ?? null;
    if (next === active) return;
    const previous = active;
    restoreBackground();
    active = next;
    if (!next) {
      const opener = previous && openers.get(previous);
      if (opener?.isConnected) opener.focus();
      return;
    }
    if (!openers.has(next) || !previous) openers.set(next, document.activeElement instanceof HTMLElement ? document.activeElement : null);
    const backdrop = next.querySelector<HTMLElement>(":scope > button");
    backdrop?.setAttribute("tabindex", "-1");
    backdrop?.setAttribute("aria-hidden", "true");
    let branch: HTMLElement = next;
    while (branch.parentElement) {
      for (const sibling of Array.from(branch.parentElement.children)) {
        if (sibling instanceof HTMLElement && sibling !== branch && !sibling.matches("script, style")) {
          inertBefore.set(sibling, sibling.inert);
          sibling.inert = true;
        }
      }
      branch = branch.parentElement;
      if (branch === document.body) break;
    }
    const controls = focusables(next);
    const firstInput = controls.find(element => element.matches('input:not([type="checkbox"]):not([type="radio"])'));
    const previousOpener = previous && openers.get(previous);
    (previousOpener && next.contains(previousOpener) ? previousOpener : firstInput ?? controls[0])?.focus();
  };
  const onKeydown = (event: KeyboardEvent) => {
    if (!active) return;
    if (event.key === "Escape") {
      const close = active.querySelector<HTMLElement>("[data-category-dialog-close]");
      if (close) { event.preventDefault(); event.stopImmediatePropagation(); close.click(); }
    }
    if (event.key !== "Tab") return;
    const elements = focusables(active);
    const first = elements[0], last = elements.at(-1);
    if (!first || !last) return;
    if (event.shiftKey && (document.activeElement === first || !active.contains(document.activeElement))) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !active.contains(document.activeElement))) {
      event.preventDefault(); first.focus();
    }
  };
  const observer = new MutationObserver(sync);
  observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "aria-hidden"] });
  document.addEventListener("keydown", onKeydown, true);
}
