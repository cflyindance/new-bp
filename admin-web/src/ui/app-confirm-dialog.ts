/**
 * 通用二次确认对话框（替代 window.confirm）
 * 视觉对齐「菜单下单限制」确认框规格。
 */

import { adminMotion, afterAdminMotion, playAdminMotion } from "./admin-motion";

export type ConfirmDialogOptions = {
  title: string;
  message: string;
  /** 必须写清具体动作，禁止只写「确定」 */
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  requireText?: string;
};

const DIALOG_ID = "app-confirm-dialog";
let replaceActiveConfirm: (() => HTMLElement | null) | undefined;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function openConfirmDialog(opts: ConfirmDialogOptions): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof document === "undefined") {
      resolve(false);
      return;
    }

    const previouslyFocused = replaceActiveConfirm
      ? replaceActiveConfirm()
      : document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const cancelLabel = opts.cancelLabel ?? "取消";
    const isDanger = Boolean(opts.danger);
    const confirmClass = isDanger
      ? "h-20 min-w-28 rounded-[20px] bg-rose-300 px-7 text-xl font-medium text-white hover:bg-rose-400 disabled:cursor-not-allowed disabled:opacity-50"
      : "rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90";
    const panelClass = isDanger
      ? "w-full max-w-[680px] rounded-[28px] bg-white p-9 shadow-[0_22px_56px_rgba(0,0,0,0.28)]"
      : "w-full max-w-[500px] rounded-2xl border border-border bg-card p-6 shadow-2xl";
    const titleClass = isDanger
      ? "flex items-center gap-4 text-3xl font-bold tracking-tight text-slate-900"
      : "text-lg font-semibold tracking-tight text-card-foreground";
    const messageClass = isDanger
      ? "mt-7 text-xl leading-[1.65] text-slate-900 whitespace-pre-wrap"
      : "mt-2.5 text-sm leading-[22px] text-muted-foreground whitespace-pre-wrap";
    const inputClass = isDanger
      ? "mt-5 h-20 w-full rounded-[20px] border-2 border-slate-200 px-5 text-xl text-slate-900 outline-none placeholder:text-slate-300 focus:border-blue-500"
      : "mt-4 h-10 w-full rounded-xl border border-border px-3 text-sm outline-none";
    const cancelClass = isDanger
      ? "h-20 min-w-28 rounded-[20px] bg-slate-100 px-7 text-xl font-medium text-blue-500 hover:bg-slate-200"
      : "rounded-xl border border-border px-5 py-2.5 text-sm text-card-foreground hover:bg-muted/50";

    const overlay = document.createElement("dialog");
    overlay.id = DIALOG_ID;
    overlay.className = "fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden border-0 bg-transparent p-0";
    overlay.setAttribute("aria-labelledby", "app-confirm-title");
    overlay.setAttribute("aria-describedby", "app-confirm-message");
    overlay.innerHTML = `
      <div class="flex size-full items-center justify-center bg-black/45 p-6" data-app-confirm-shade tabindex="-1">
        <div class="${panelClass} max-h-full overflow-auto" data-app-confirm-panel>
        <h2 id="app-confirm-title" class="${titleClass}">${isDanger ? '<span class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-500 text-xl font-bold text-white">!</span>' : ""}${escapeHtml(opts.title)}</h2>
        <p id="app-confirm-message" class="${messageClass}">${escapeHtml(opts.message)}</p>
        ${opts.requireText ? `<input data-app-confirm-text class="${inputClass}" placeholder="${escapeHtml(opts.requireText)}" autocomplete="off">` : ""}
        <div class="${isDanger ? "mt-12 flex flex-wrap justify-end gap-5" : "mt-[22px] flex flex-wrap justify-end gap-2.5"}">
          <button type="button" data-app-confirm="cancel" class="${cancelClass}">${escapeHtml(cancelLabel)}</button>
          <button type="button" data-app-confirm="ok" class="${confirmClass}">${escapeHtml(opts.confirmLabel)}</button>
        </div>
        </div>
      </div>`;

    const shade = overlay.querySelector<HTMLElement>("[data-app-confirm-shade]")!;
    const panel = overlay.querySelector<HTMLElement>("[data-app-confirm-panel]")!;
    let closed = false;
    let closing = false;
    let animations: Array<Animation | null> = [];

    const finish = (restoreFocus: boolean): void => {
      if (closed) return;
      closed = true;
      replaceActiveConfirm = undefined;
      animations.forEach((animation) => animation?.cancel());
      if (overlay.open) overlay.close();
      overlay.remove();
      if (restoreFocus && previouslyFocused?.isConnected) previouslyFocused.focus({ preventScroll: true });
    };

    const close = (ok: boolean): void => {
      if (closing) return;
      closing = true;
      const opacity = getComputedStyle(shade).opacity;
      const scale = getComputedStyle(panel).scale;
      shade.focus({ preventScroll: true });
      panel.inert = true;
      animations.forEach((animation) => animation?.cancel());
      animations = [
        playAdminMotion(shade, [{ opacity }, { opacity: 0 }], adminMotion.dialog.exit, true),
        playAdminMotion(panel, [{ scale }, { scale: "0.98" }], adminMotion.dialog.exit, true),
      ];
      resolve(ok);
      afterAdminMotion(animations, () => finish(true));
    };

    replaceActiveConfirm = () => {
      finish(false);
      resolve(false);
      return previouslyFocused;
    };
    overlay.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      close(false);
    });
    overlay.addEventListener("cancel", (event) => {
      event.preventDefault();
      close(false);
    });
    overlay.addEventListener("close", () => {
      if (closed) return;
      finish(true);
      resolve(false);
    }, { once: true });

    overlay.addEventListener("click", (event) => {
      if (closing || !(event.target instanceof HTMLElement)) return;
      const target = event.target;
      const action = target.closest<HTMLElement>("[data-app-confirm]")?.dataset.appConfirm;
      if (action === "ok") {
        if (opts.requireText && overlay.querySelector<HTMLInputElement>("[data-app-confirm-text]")?.value !== opts.requireText) return;
        close(true);
        return;
      }
      if (action === "cancel" || target === shade) close(false);
    });

    document.body.appendChild(overlay);
    overlay.showModal();
    overlay.querySelector<HTMLButtonElement>('[data-app-confirm="cancel"]')?.focus({ preventScroll: true });
    animations = [
      playAdminMotion(shade, [{ opacity: 0 }, { opacity: 1 }], adminMotion.dialog.enter),
      playAdminMotion(panel, [{ scale: "0.98" }, { scale: "1" }], adminMotion.dialog.enter),
    ];
  });
}
