/** Scoped modal focus and background isolation; shared picker remains responsible for its own state. */
type DialogSession = { trigger: HTMLElement | null; inert: Array<[HTMLElement, boolean]>; onKey: (event: KeyboardEvent) => void; observer: MutationObserver };
const sessions = new WeakMap<HTMLElement, DialogSession>();

export function activateShopDialog(dialog: HTMLElement, trigger?: HTMLElement | null): void {
  if (sessions.has(dialog)) return;
  const previous = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
  const changes: Array<[HTMLElement, boolean]> = [];
  let branch: HTMLElement = dialog;
  while (branch.parentElement && branch.parentElement !== document.documentElement) {
    for (const sibling of branch.parentElement.children) {
      if (!(sibling instanceof HTMLElement) || sibling === branch || sibling.matches('#app-confirm-dialog, [data-image-source-upload-modal], [data-image-source-library-modal]')) continue;
      changes.push([sibling, sibling.inert]); sibling.inert = true;
    }
    branch = branch.parentElement;
    if (branch === document.body) break;
  }
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== "Tab" || !dialog.isConnected || dialog.classList.contains("hidden")) return;
    if (document.getElementById("app-confirm-dialog")) return;
    // Image selection is a nested overlay managed by the existing image-source picker.
    const focused = document.activeElement;
    if (focused instanceof Element && focused.closest('[data-image-source-upload-modal], [data-image-source-library-modal]') && !dialog.matches('[data-image-source-upload-modal], [data-image-source-library-modal]')) return;
    const controls = Array.from(dialog.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href],[tabindex="0"]'))
      .filter((element) => element.getClientRects().length > 0 && !element.closest('[hidden], [inert]') && !element.matches('[data-brand-dialog-backdrop], [data-brand-delete-backdrop], [data-brand-menu-view-backdrop]'));
    const first = controls[0], last = controls[controls.length - 1];
    if (!first) { event.preventDefault(); return; }
    if (!focused || !dialog.contains(focused)) { event.preventDefault(); first.focus(); }
    else if (event.shiftKey && focused === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && focused === last) { event.preventDefault(); first.focus(); }
  };
  const observer = new MutationObserver(() => { if (!dialog.isConnected) releaseShopDialog(dialog); });
  observer.observe(document.body, { childList: true, subtree: true });
  sessions.set(dialog, { trigger: previous, inert: changes, onKey, observer });
  document.addEventListener("keydown", onKey, true);
  dialog.querySelector<HTMLElement>('button:not([aria-label="关闭"])')?.focus();
}

export function releaseShopDialog(dialog: HTMLElement): void {
  const session = sessions.get(dialog); if (!session) return;
  document.removeEventListener("keydown", session.onKey, true);
  session.observer.disconnect();
  for (const [element, previous] of session.inert) element.inert = previous;
  sessions.delete(dialog);
  const target = session.trigger?.isConnected ? session.trigger : document.querySelector<HTMLElement>('[data-brand-create]');
  target?.focus();
}
