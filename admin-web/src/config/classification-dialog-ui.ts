/** 分类管理浮层的键盘、底层隔离和焦点恢复；兼容公共图片来源浮层。 */
const overlaySelectors = [
  "[data-cls-dialog]", "[data-cls-menu-edit-dialog]", "[data-cls-delete-dialog]",
  "[data-image-source-upload-modal]", "[data-image-source-library-modal]", "[data-cls-leave-dialog]", "#app-confirm-dialog",
];
export function bindClassificationDialogAccessibility(root: HTMLElement): void {
  let active: HTMLElement | null = null;
  let trigger: HTMLElement | null = null;
  const trackTrigger = (event: Event) => {
    const target = event.target as HTMLElement;
    if (root.contains(target) || target.closest("[data-page-save-bar]")?.parentElement?.contains(root)) {
      trigger = target.closest<HTMLElement>("button, a, summary") ?? document.activeElement as HTMLElement | null;
    }
  };
  document.addEventListener("click", trackTrigger, true);
  let restoreInert: Array<readonly [HTMLElement, boolean]> = [];
  const origins = new WeakMap<HTMLElement, HTMLElement | null>();
  const controls = (host: HTMLElement) => [...host.querySelectorAll<HTMLElement>(
    'button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), a[href], summary, [tabindex="0"]',
  )].filter(el => el.getClientRects().length && !el.hasAttribute("inert") && !el.matches('[data-cls-dialog-backdrop], [data-cls-menu-edit-backdrop], [data-cls-delete-backdrop], [data-cls-leave-backdrop]'));
  const sync = () => {
    const top = overlaySelectors.map(selector => (selector.startsWith("#") ? document : root).querySelector<HTMLElement>(selector))
      .filter((el): el is HTMLElement => !!el && !el.classList.contains("hidden")).at(-1) ?? null;
    if (top === active) return;
    restoreInert.forEach(([el, inert]) => { el.inert = inert; });
    restoreInert = [];
    const previous = active;
    active = top;
    if (previous && (previous.classList.contains("hidden") || !previous.isConnected)) {
      let origin = origins.get(previous);
      const closedParent = origin?.closest<HTMLElement>("[data-cls-dialog], [data-cls-menu-edit-dialog]");
      if (closedParent?.classList.contains("hidden")) { origin = origins.get(closedParent); origins.delete(closedParent); }
      if (origin && !origin.isConnected) {
        const attribute = ["data-cls-edit", "data-cls-menu-detail", "data-cls-create-header"].find(name => origin!.hasAttribute(name));
        const id = origin.getAttribute("data-cls-id");
        const value = attribute && origin.getAttribute(attribute);
        origin = attribute ? root.querySelector<HTMLElement>(`[${attribute}${value ? `="${CSS.escape(value)}"` : ""}]${id ? `[data-cls-id="${CSS.escape(id)}"]` : ""}`) : null;
      }
      (origin?.isConnected ? origin : root.querySelector<HTMLElement>("[data-cls-create-header]"))?.focus({ preventScroll: true });
      origins.delete(previous);
    }
    if (!top) return;
    if (!origins.has(top)) origins.set(top, trigger && !top.contains(trigger) ? trigger : document.activeElement as HTMLElement | null);
    let branch: HTMLElement = top;
    while (branch.parentElement) {
      const parent = branch.parentElement;
      for (const sibling of parent.children) {
        if (sibling instanceof HTMLElement && sibling !== branch) {
          restoreInert.push([sibling, sibling.inert]);
          sibling.inert = true;
        }
      }
      if (parent === document.body) break;
      branch = parent;
    }
    const preferred = top.querySelector<HTMLElement>("[data-cls-name]") ?? controls(top)[0];
    preferred?.focus({ preventScroll: true });
  };
  const onKey = (event: KeyboardEvent) => {
    if (!root.isConnected) { dispose(); return; }
    if (!active) return;
    if (event.key === "Escape") {
      event.preventDefault(); event.stopImmediatePropagation();
      active.querySelector<HTMLButtonElement>(
        '[data-cls-leave-cancel], [data-cls-delete-cancel], [data-cls-dialog-close], [data-cls-menu-edit-close], [data-image-source-library-close], [data-image-source-upload-close], [data-app-confirm="cancel"]',
      )?.click();
    } else if (event.key === "Tab") {
      const items = controls(active), first = items[0], last = items.at(-1);
      if (!first || !last) { event.preventDefault(); return; }
      if (event.shiftKey && (document.activeElement === first || !active.contains(document.activeElement))) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !active.contains(document.activeElement))) {
        event.preventDefault(); first.focus();
      }
    }
  };
  const observer = new MutationObserver(() => { if (!root.isConnected) dispose(); else sync(); });
  const dispose = () => {
    observer.disconnect(); document.removeEventListener("keydown", onKey, true);
    document.removeEventListener("click", trackTrigger, true);
    bodyObserver.disconnect();
    restoreInert.forEach(([el, inert]) => { el.inert = inert; }); restoreInert = [];
  };
  const bodyObserver = new MutationObserver(() => { if (root.isConnected) sync(); else dispose(); });
  bodyObserver.observe(document.body, { childList: true });
  observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
  // Scope lifetime to the page: route replacement must release its inert state immediately.
  const parentObserver = new MutationObserver(() => { if (!root.isConnected) { dispose(); parentObserver.disconnect(); } });
  parentObserver.observe(root.parentElement ?? document.body, { childList: true });
  document.addEventListener("keydown", onKey, true);
}
