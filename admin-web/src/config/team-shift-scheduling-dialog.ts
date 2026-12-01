/** Keeps keyboard focus inside scheduling dialogs across full-page remounts. */
let dispose: (() => void) | undefined;
let restoreSelector = "";
const triggers = [
  "data-shift-type-add", "data-shift-list-edit", "data-shift-list-delete",
  "data-shift-open-employee-schedule", "data-shift-cell",
];

export function bindSchedulingDialogs(root: HTMLElement): void {
  dispose?.();
  dispose = undefined;
  root.addEventListener("click", (event) => {
    const trigger = (event.target as HTMLElement).closest<HTMLElement>(triggers.map((attr) => `[${attr}]`).join(","));
    if (!trigger) return;
    const attr = triggers.find((attr) => trigger.hasAttribute(attr))!;
    const value = trigger.getAttribute(attr)!;
    restoreSelector = attr === "data-shift-cell"
      ? `[data-shift-cell][data-shift-employee="${CSS.escape(trigger.getAttribute("data-shift-employee") ?? "")}"][data-shift-date="${CSS.escape(trigger.getAttribute("data-shift-date") ?? "")}"]`
      : `[${attr}="${CSS.escape(value)}"]`;
  }, { capture: true });

  const dialog = root.querySelector<HTMLElement>('[role="dialog"]');
  if (!dialog) {
    if (restoreSelector) {
      const selector = restoreSelector;
      restoreSelector = "";
      requestAnimationFrame(() => document.querySelector<HTMLElement>(selector)?.focus());
    }
    return;
  }
  const clearError = () => {
    const error = dialog.querySelector<HTMLElement>("[data-shift-dialog-error]");
    if (error) error.hidden = true;
  };
  dialog.addEventListener("input", clearError);
  dialog.addEventListener("change", clearError);
  dialog.querySelectorAll<HTMLButtonElement>('button[class*="absolute inset-0"]').forEach((button) => { button.tabIndex = -1; });
  dialog.querySelectorAll<HTMLElement>(".shift-field-label").forEach((label, index) => {
    const control = label.parentElement?.querySelector<HTMLElement>('input:not([type=checkbox]):not([type=radio]),select,[role=combobox]');
    if (control && !control.hasAttribute("aria-label")) {
      label.id = `shift-dialog-label-${index}`;
      control.setAttribute("aria-labelledby", label.id);
    }
  });

  const previous: Array<[HTMLElement, boolean]> = [];
  let child: HTMLElement = dialog;
  while (child.parentElement) {
    for (const sibling of Array.from(child.parentElement.children)) {
      if (sibling !== child && sibling instanceof HTMLElement) {
        previous.push([sibling, sibling.inert]);
        sibling.inert = true;
      }
    }
    child = child.parentElement;
    if (child === document.body) break;
  }
  const focusables = () => Array.from(dialog.querySelectorAll<HTMLElement>(
    'button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex="0"]',
  )).filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0);
  const handler = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      dialog.querySelector<HTMLButtonElement>("[data-shift-form-cancel],[data-shift-edit-cancel],[data-shift-delete-cancel]")?.click();
    } else if (event.key === "Tab") {
      const items = focusables();
      const first = items[0];
      const last = items.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  };
  dialog.addEventListener("keydown", handler);
  requestAnimationFrame(() => {
    if (dialog.isConnected) {
      (dialog.querySelector<HTMLElement>('input:not([type=checkbox]):not([type=hidden]):not([disabled])') ?? focusables()[0])?.focus();
    }
  });
  dispose = () => {
    dialog.removeEventListener("keydown", handler);
    dialog.removeEventListener("input", clearError);
    dialog.removeEventListener("change", clearError);
    for (const [el, inert] of previous) el.inert = inert;
  };
}
