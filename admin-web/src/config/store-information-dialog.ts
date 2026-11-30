/** Focus containment for the existing in-page store editors; no data or save changes. */
const sessions = new WeakMap<HTMLElement, () => void>();

export function activateStoreDialog(dialog: HTMLElement): void {
  sessions.get(dialog)?.();
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const states: Array<[HTMLElement, boolean]> = [];
  let branch: HTMLElement = dialog;
  while (branch.parentElement) {
    for (const sibling of Array.from(branch.parentElement.children)) {
      if (sibling !== branch && sibling instanceof HTMLElement) {
        states.push([sibling, sibling.inert]); sibling.inert = true;
      }
    }
    branch = branch.parentElement;
    if (branch === document.body) break;
  }
  const controls = () => Array.from(dialog.querySelectorAll<HTMLElement>(
    'button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex="0"]',
  )).filter(item=>item.getClientRects().length>0 && !item.closest('[inert]') && !item.hasAttribute('data-store-dialog-backdrop'));
  const trap = (event: KeyboardEvent) => {
    if (event.key !== "Tab") return;
    const entries=controls(), first=entries[0], last=entries[entries.length-1];
    if (!first) {event.preventDefault(); dialog.focus(); return;}
    if (event.shiftKey && (document.activeElement===first || document.activeElement===dialog)) {event.preventDefault(); last?.focus();}
    else if (!event.shiftKey && document.activeElement===last) {event.preventDefault(); first.focus();}
  };
  dialog.addEventListener("keydown",trap);
  dialog.tabIndex = -1;
  (dialog.querySelector<HTMLElement>("[data-store-dialog-close]") ?? controls()[0] ?? dialog).focus();
  sessions.set(dialog,()=>{
    dialog.removeEventListener("keydown",trap);
    states.forEach(([node,inert])=>{node.inert=inert;});
    if(previous?.isConnected) previous.focus({preventScroll:true});
    sessions.delete(dialog);
  });
}

export function deactivateStoreDialog(dialog: HTMLElement): void { sessions.get(dialog)?.(); }
