import { openConfirmDialog } from "../ui/app-confirm-dialog";
import { MENU_ORDER_OTHER_SETTINGS_PATH } from "./menu-order-other-settings-navigation";
/**
 * 设置页 · 页脚保存栏
 */
import {
  confirmAndTriggerPageSaveAndDeploy,
  previewPageSaveChanges,
} from "./deployment-page-trigger";
import { getStoreConfigCursor } from "./deployment-store";
import { resolveDomainsForPath } from "./deployment-config-domains";
import { resolveAutoDeploymentScope } from "./deployment-mock-devices";
import {
  getPageSavePendingCount,
  isPageSavePending,
} from "./page-save-registry";
import {
  discardPageDraft,
  initPageSaveSession,
  isPageBatchSavePath,
  listPageDraftFohToggles,
  listPageDraftToggles,
  resolvePageSaveKey,
} from "./page-settings-draft";
import { readFohByLineToggleState } from "./foh-settings-by-line-toggle";
import type { FohLineNavId } from "./foh-settings-line-scope";
import { readModuleSettingToggleOn } from "./module-settings-toggle-ui";

const savedHeaderPages = new Set<string>();
function headerStateKey(pageKey: string): string {
  return `${resolveAutoDeploymentScope()?.storeIds[0] ?? "default"}:${pageKey}`;
}
function headerSaveState(pageKey: string, dirty: boolean): string {
  return dirty ? "" : savedHeaderPages.has(headerStateKey(pageKey)) ? "已保存" : pageKey === MENU_ORDER_OTHER_SETTINGS_PATH ? "" : "暂无待保存修改";
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDeployedHint(pageKey: string): string {
  const scope = resolveAutoDeploymentScope();
  const storeId = scope?.storeIds[0];
  if (!storeId) return "上次下发：—";

  const domains = resolveDomainsForPath(pageKey);
  const domainKey = domains[0]?.domainKey ?? "module.settings";
  const cursor = getStoreConfigCursor(storeId);
  const domain = cursor.domains[domainKey];
  if (!domain?.lastDeployedAt) return "尚未下发";

  try {
    const when = new Date(domain.lastDeployedAt).toLocaleString("zh-CN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
    return `上次下发 v${domain.deployedVersion}（${when}）`;
  } catch {
    return `上次下发 v${domain.deployedVersion ?? "—"}`;
  }
}

export function renderPageSaveBar(
  path: string,
  placement: "footer" | "header" = "footer",
): string {
  const pageKey = resolvePageSaveKey(path);
  if (!isPageBatchSavePath(pageKey)) return "";

  const count = getPageSavePendingCount(pageKey);
  const dirty = count > 0;
  if (placement === "header")
    return `<div class="order-settings-save" data-page-save-bar data-page-save-key="${escapeHtml(pageKey)}"><span role="status" aria-live="polite" data-order-save-state>${headerSaveState(pageKey, dirty)}</span><button type="button" data-page-save-commit ${dirty ? "" : "disabled"}>保存设置</button></div>`;
  const deployedHint = formatDeployedHint(pageKey);
  const classification =
    pageKey === "/operations/queue-call/classification-settings";

  return `
    <div
      class="sticky bottom-0 z-10 shrink-0 border-t border-border bg-card/95 px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] backdrop-blur supports-[backdrop-filter]:bg-card/80"
      data-page-save-bar
      data-page-save-key="${escapeHtml(pageKey)}"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="min-w-0 text-sm text-muted-foreground">
          <button
            type="button"
            data-page-save-preview
            class="rounded-sm text-left hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none"
            ${dirty ? "" : "disabled hidden"}
            ${dirty ? "" : 'aria-hidden="true"'}
          >
            <span data-page-save-count>
              <span class="font-medium text-foreground underline decoration-foreground/30 underline-offset-2" data-page-save-count-num>${count}</span>
              <span class="underline decoration-foreground/30 underline-offset-2">项待保存</span>
            </span>
          </button>
          <span data-page-save-count-sep ${dirty ? "" : 'class="hidden"'}> · </span>
          ${classification ? `<span data-classification-save-state>${dirty ? "修改尚未保存并下发" : "暂无待保存修改"}</span><span> · </span>` : ""}
          <span data-page-save-deployed-hint>${escapeHtml(deployedHint)}</span>
        </div>
        <div class="flex shrink-0 items-center gap-2">
          <button
            type="button"
            data-page-save-discard
            class="rounded-lg border border-border px-3 py-2 text-sm text-card-foreground hover:bg-muted/50 disabled:cursor-not-allowed disabled:opacity-40"
            ${dirty ? "" : "disabled"}
          >
            放弃修改
          </button>
          <button
            type="button"
            data-page-save-commit
            ${classification && !dirty ? 'title="暂无待保存修改"' : ""}
            class="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            ${dirty ? "" : "disabled"}
          >
            保存并下发
          </button>
        </div>
      </div>
    </div>`;
}

export function wrapPageWithSaveBar(path: string, contentHtml: string): string {
  const bar = renderPageSaveBar(path);
  if (!bar) return contentHtml;
  return `<div class="flex min-h-0 flex-1 flex-col">
    <div class="min-h-0 flex-1 overflow-y-auto">${contentHtml}</div>
    ${bar}
  </div>`;
}

function syncPageSaveBarDom(pageKey: string): void {
  const bar = document.querySelector<HTMLElement>(
    `[data-page-save-bar][data-page-save-key="${pageKey}"]`,
  );
  if (!bar) return;

  const count = getPageSavePendingCount(pageKey);
  const dirty = count > 0;

  const countWrap = bar.querySelector<HTMLButtonElement>(
    "[data-page-save-preview]",
  );
  const countNum = bar.querySelector("[data-page-save-count-num]");
  const sep = bar.querySelector("[data-page-save-count-sep]");
  const discardBtn = bar.querySelector<HTMLButtonElement>(
    "[data-page-save-discard]",
  );
  const commitBtn = bar.querySelector<HTMLButtonElement>(
    "[data-page-save-commit]",
  );

  const headerState = bar.querySelector("[data-order-save-state]");
  if (headerState) headerState.textContent = headerSaveState(pageKey, dirty);
  if (dirty) savedHeaderPages.delete(headerStateKey(pageKey));

  if (countNum) countNum.textContent = String(count);
  if (countWrap) {
    countWrap.hidden = !dirty;
    countWrap.classList.toggle("hidden", !dirty);
    countWrap.disabled = !dirty;
    if (dirty) countWrap.removeAttribute("aria-hidden");
    else countWrap.setAttribute("aria-hidden", "true");
  }
  sep?.classList.toggle("hidden", !dirty);
  if (discardBtn) discardBtn.disabled = !dirty;
  if (commitBtn) {
    commitBtn.disabled = !dirty;
    if (bar.querySelector("[data-classification-save-state]"))
      commitBtn.title = dirty
        ? "保存当前分类管理的变更并下发"
        : "暂无待保存修改";
  }
  const classificationState = bar.querySelector(
    "[data-classification-save-state]",
  );
  if (classificationState)
    classificationState.textContent = dirty
      ? "修改尚未保存并下发"
      : "暂无待保存修改";
}

export function refreshPageSaveBar(pageKey?: string): void {
  const key =
    pageKey ??
    document.querySelector<HTMLElement>("[data-page-save-bar]")?.dataset
      .pageSaveKey;
  if (!key) return;
  syncPageSaveBarDom(key);
}

function syncToggleDom(seq: number, on: boolean): void {
  document
    .querySelectorAll<HTMLElement>(`[data-module-setting-toggle="${seq}"]`)
    .forEach((el) => {
      el.setAttribute("aria-checked", on ? "true" : "false");
      const span = el.querySelector("span");
      if (span) {
        span.classList.toggle("translate-x-5", on);
        span.classList.toggle("translate-x-0.5", !on);
      }
    });
}

function revertToggleDomToPersisted(pageKey: string): void {
  for (const { seq } of listPageDraftToggles(pageKey)) {
    syncToggleDom(seq, readModuleSettingToggleOn(seq));
  }
  for (const { seq, lineId } of listPageDraftFohToggles(pageKey)) {
    syncToggleDom(seq, readFohByLineToggleState(seq, lineId as FohLineNavId));
  }
}

let bound = false;

export function bindPageSaveBar(remount: () => void): void {
  if (typeof document === "undefined") return;

  if (!bound) {
    bound = true;

    window.addEventListener("menusifu:page-settings-dirty", () => {
      refreshPageSaveBar();
    });

    document.body.addEventListener("click", (e) => {
      const target = e.target as HTMLElement;

      const previewBtn = target.closest<HTMLElement>(
        "[data-page-save-preview]",
      );
      if (previewBtn) {
        const bar = previewBtn.closest<HTMLElement>("[data-page-save-bar]");
        const pageKey = bar?.dataset.pageSaveKey;
        if (!pageKey || !isPageSavePending(pageKey)) return;
        void previewPageSaveChanges(pageKey);
        return;
      }

      const commitBtn = target.closest<HTMLElement>("[data-page-save-commit]");
      if (commitBtn) {
        const bar = commitBtn.closest<HTMLElement>("[data-page-save-bar]");
        const pageKey = bar?.dataset.pageSaveKey;
        if (!pageKey || !isPageSavePending(pageKey)) return;
        const settings = bar?.parentElement;
        const loadingSlot = settings?.querySelector('[data-lottery-anim-busy="true"]');
        if (loadingSlot) {
          loadingSlot.scrollIntoView({ block: "nearest" });
          return;
        }
        const fields = settings?.querySelectorAll<HTMLInputElement>("[data-page-save-validate]");
        const invalidField = Array.from(fields ?? []).find(
          (input) => !input.closest('[aria-hidden="true"]') && !input.checkValidity(),
        );
        if (invalidField) {
          invalidField.focus();
          return;
        }
        void confirmAndTriggerPageSaveAndDeploy(pageKey).then((batch) => {
          if (batch) {
            savedHeaderPages.add(headerStateKey(pageKey));
            refreshPageSaveBar(pageKey);
            remount();
          }
        });
        return;
      }

      const discardBtn = target.closest<HTMLElement>(
        "[data-page-save-discard]",
      );
      if (discardBtn) {
        const bar = discardBtn.closest<HTMLElement>("[data-page-save-bar]");
        const pageKey = bar?.dataset.pageSaveKey;
        if (!pageKey || !isPageSavePending(pageKey)) return;
        const discard = () => {
          revertToggleDomToPersisted(pageKey);
          discardPageDraft(pageKey);
          window.dispatchEvent(new CustomEvent("menusifu:page-settings-discard", { detail: { pageKey } }));
          refreshPageSaveBar(pageKey);
          remount();
        };
        if (pageKey === "/operations/queue-call/classification-settings") {
          void openConfirmDialog({ title: "放弃修改", message: "放弃当前页未保存的修改？", confirmLabel: "放弃修改", danger: true })
            .then(confirmed => { if (confirmed) discard(); });
        } else if (window.confirm("放弃当前页未保存的修改？")) discard();
      }
    });
  }

  const bar = document.querySelector<HTMLElement>("[data-page-save-bar]");
  const pageKey = bar?.dataset.pageSaveKey;
  if (pageKey) {
    initPageSaveSession(pageKey);
    refreshPageSaveBar(pageKey);
  }
}

export function shouldRenderPageSaveBar(path: string): boolean {
  return isPageBatchSavePath(resolvePageSaveKey(path));
}
