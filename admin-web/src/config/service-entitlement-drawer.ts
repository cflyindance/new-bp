import './service-entitlement-drawer.css';
import { adminMotion, afterAdminMotion, playAdminMotion } from '../ui/admin-motion';

const esc = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]!));

let active: { root: HTMLElement; dispose: (restoreFocus?: boolean) => void } | undefined;

/** Move the existing nodes so record-level handlers and permission checks survive. */
export function openEntitlementDrawer(root: HTMLElement, trigger: HTMLButtonElement): void {
  active?.dispose(false);
  const row = trigger.closest('tbody');
  const content = row?.querySelector<HTMLElement>('[data-rights-detail-content]');
  const anchor = content?.parentElement;
  if (!row || !content || !anchor) return;

  const name = row.querySelector('[data-ent-menu],strong')?.textContent ?? '服务';
  let scrollHost = root.parentElement;
  while (scrollHost && !['auto', 'scroll'].includes(getComputedStyle(scrollHost).overflowY)) {
    scrollHost = scrollHost.parentElement;
  }
  scrollHost ??= document.scrollingElement as HTMLElement | null;
  const position = scrollHost?.scrollTop ?? 0;

  const drawer = document.createElement('dialog');
  drawer.className = 'ba ba-modal ba-admin-dialog ba-rights-drawer';
  drawer.dataset.rightsDrawer = '';
  drawer.setAttribute('aria-labelledby', 'rights-drawer-title');
  drawer.innerHTML = `
    <div class="ba-dialog-inner">
      <header class="ba-dialog-header">
        <button type="button" class="ba-btn" data-rights-drawer-close aria-label="关闭历史权益">×</button>
        <div><h2 id="rights-drawer-title">历史权益</h2><p class="ba-muted">${esc(name)}</p></div>
      </header>
      <section class="ba-dialog-body"></section>
    </div>`;
  drawer.querySelector('.ba-dialog-body')!.append(content);
  const inner = drawer.querySelector<HTMLElement>('.ba-dialog-inner')!;
  let disposed = false;
  let closing = false;
  let animation: Animation | null = null;

  const observer = new MutationObserver(() => {
    if (!root.isConnected) dispose(false);
  });
  const onNavigation = () => dispose(false);
  const dispose = (restoreFocus = true): void => {
    if (disposed) return;
    disposed = true;
    observer.disconnect();
    animation?.cancel();
    window.removeEventListener('hashchange', onNavigation);
    document.querySelectorAll<HTMLDialogElement>('dialog[data-rights-drawer-child][open]').forEach(child => child.close());
    if (drawer.open) drawer.close();
    anchor.append(content);
    drawer.remove();
    if (active?.dispose === dispose) active = undefined;
    if (restoreFocus && root.isConnected) {
      if (scrollHost) scrollHost.scrollTop = position;
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
    }
  };

  const close = (): void => {
    if (closing) return;
    closing = true;
    const translate = getComputedStyle(drawer).translate;
    drawer.dataset.drawerClosing = '';
    inner.inert = true;
    animation?.cancel();
    animation = playAdminMotion(drawer, [{ translate }, { translate: '100% 0' }], adminMotion.drawer.exit, true);
    afterAdminMotion([animation], dispose);
  };

  active = { root, dispose };
  drawer.querySelector('[data-rights-drawer-close]')?.addEventListener('click', close);
  drawer.addEventListener('close', () => dispose(), { once: true });
  drawer.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    close();
  });
  drawer.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  drawer.addEventListener('click', (event) => {
    if (event.target !== drawer) return;
    const rect = drawer.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
  });

  document.body.append(drawer);
  drawer.showModal();
  animation = playAdminMotion(drawer, [{ translate: '100% 0' }, { translate: '0 0' }], adminMotion.drawer.enter);
  observer.observe(document.body, { childList: true, subtree: true });
  window.addEventListener('hashchange', onNavigation);
}

/** Successful mutations remount the list; never leave stale record controls open. */
export function closeDetachedEntitlementDrawer(root: HTMLElement): void {
  if (active && (!active.root.isConnected || active.root !== root)) active.dispose(false);
}
