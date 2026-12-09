import { showAppToast } from "../ui/app-toast";
import { mountProductList } from "./product-list-ui";
import { intervalSeconds, formatIntervalDuration, combineIntervalParts } from "./interval-display";
/**
 * 前厅 · 食客下单限流：seq 590 菜品下单时间间隔。
 * 列表展示规则摘要；【新增规则】/【编辑】打开设置弹框（结构对齐延迟送厨），
 * 适用商品按产线 + 组 / 类 / 菜选择。
 */

import {
  ORDER_INTERVAL_MENU_LINE_OPTIONS as BRAND_MENU_LINE_OPTIONS,
  selectedBrandMenuDishesByLine as selectedAllBrandMenuDishesByLine,
  bindBrandMenuStructurePicker,
  coerceBrandMenuStructureByLine,

  emptyBrandMenuStructureByLine,
  readBrandMenuStructureByLineFromPicker,
  renderBrandMenuStructurePickerHtml,
  type BrandMenuStructureByLine,
} from "./brand-menu-structure-picker-ui";
import {
  readModuleSettingJson,
  writeModuleSettingJson,
} from "./module-settings-form-ui";
import { newRuleId } from "./module-settings-dish-rules-ui";
import { moduleSettingToggleStorageKey } from "./module-settings-toggle-ui";

// Scope product counts, list rows and conflict checks to this setting's five lines.
function selectedBrandMenuDishesByLine(byLine: BrandMenuStructureByLine) {
  return selectedAllBrandMenuDishesByLine(byLine).filter(dish => BRAND_MENU_LINE_OPTIONS.some(line => String(line.id) === dish.lineId));
}
function countBrandMenuStructureDishesByLine(byLine: BrandMenuStructureByLine) {
  return selectedBrandMenuDishesByLine(byLine).length;
}

export const GUEST_MENU_ORDER_INTERVAL_SEQ = 590;

const RULES_STORAGE_ID = "590-menu-order-interval-rules";

const INTERVAL_MIN = 1;
const INTERVAL_MAX = 999;
const INTERVAL_DEFAULT = 5;

const NUMBER_INPUT_CLASS =
  "w-20 h-8 rounded-md border border-input bg-background px-2 text-center text-sm tabular-nums shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const BTN_PRIMARY =
  "inline-flex h-9 shrink-0 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90";

const BTN_GHOST =
  "inline-flex h-9 shrink-0 items-center justify-center rounded-md border border-border bg-background px-4 text-sm font-medium text-foreground shadow-sm hover:bg-muted";

const BTN_DESTRUCTIVE =
  "inline-flex h-9 shrink-0 items-center justify-center rounded-md bg-destructive px-4 text-sm font-medium text-destructive-foreground shadow-sm hover:bg-destructive/90";

const BTN_LINK = "text-sm font-medium text-primary hover:underline";

export type MenuOrderIntervalRule = {
  id: string;
  intervalMinutes: number;
  /** Canonical integer seconds. Legacy minute-only rules remain readable. */
  intervalSeconds?: number;
  /** 按产线的组/类/菜选中节点 key */
  structureByLine: BrandMenuStructureByLine;
};

let toggleMigrated = false;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function normalizeMinutes(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return INTERVAL_DEFAULT;
  return Math.min(INTERVAL_MAX, Math.max(INTERVAL_MIN, Math.round(n)));
}

function ruleSeconds(rule?: Partial<MenuOrderIntervalRule> | null): number {
  return rule?.intervalSeconds != null ? intervalSeconds(rule.intervalSeconds, "seconds", 1, INTERVAL_MAX * 60, INTERVAL_DEFAULT * 60) : normalizeMinutes(rule?.intervalMinutes ?? INTERVAL_DEFAULT) * 60;
}

function normalizeRules(raw: unknown): MenuOrderIntervalRule[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const row = item as Partial<MenuOrderIntervalRule> & {
      structureKeys?: unknown;
      targets?: unknown;
      targetType?: unknown;
    };
    return {
      id: typeof row.id === "string" && row.id ? row.id : newRuleId(),
      intervalMinutes: ruleSeconds(row) / 60,
      intervalSeconds: ruleSeconds(row),
      structureByLine: coerceBrandMenuStructureByLine(
        row.structureByLine,
        row.structureKeys,
      ),
    };
  });
}

export function readGuestMenuOrderIntervalRules(): MenuOrderIntervalRule[] {
  const raw = readModuleSettingJson<unknown>(RULES_STORAGE_ID, []);
  const normalized = normalizeRules(raw);
  /** 旧版强制写入的空占位规则：无 structureByLine 且未选商品 → 视为无数据 */
  if (
    normalized.length === 1 &&
    countBrandMenuStructureDishesByLine(normalized[0].structureByLine) === 0 &&
    Array.isArray(raw) &&
    raw[0] &&
    typeof raw[0] === "object" &&
    !("structureByLine" in (raw[0] as object))
  ) {
    writeGuestMenuOrderIntervalRules([]);
    return [];
  }
  return normalized;
}

export function writeGuestMenuOrderIntervalRules(
  rules: MenuOrderIntervalRule[],
): void {
  writeModuleSettingJson(RULES_STORAGE_ID, rules);
}

function readLegacyToggleOn(): boolean {
  try {
    return (
      localStorage.getItem(
        moduleSettingToggleStorageKey(GUEST_MENU_ORDER_INTERVAL_SEQ),
      ) === "1"
    );
  } catch {
    return false;
  }
}

export function ensureGuestMenuOrderIntervalToggleMigrated(): void {
  if (toggleMigrated) return;
  toggleMigrated = true;
  try {
    if (
      localStorage.getItem(
        moduleSettingToggleStorageKey(GUEST_MENU_ORDER_INTERVAL_SEQ),
      ) !== null
    ) {
      return;
    }
  } catch {
    return;
  }
  if (readLegacyToggleOn()) {
    try {
      localStorage.setItem(
        moduleSettingToggleStorageKey(GUEST_MENU_ORDER_INTERVAL_SEQ),
        "1",
      );
    } catch {
      /* ignore */
    }
  }
}

export function isGuestMenuOrderIntervalSeq(seq: number): boolean {
  return seq === GUEST_MENU_ORDER_INTERVAL_SEQ;
}

function renderRuleRow(rule: MenuOrderIntervalRule): string {
  const selectedProducts = selectedBrandMenuDishesByLine(rule.structureByLine);
  const selectedCount = selectedProducts.length;
  const applicableLines =
    BRAND_MENU_LINE_OPTIONS.filter(
      (line) => selectedProducts.some(product => product.lineId === line.id),
    )
      .map((line) => line.label)
      .join("、") || "未选产线";
  const productHint =
    selectedCount === 0
      ? `<span class="text-muted-foreground">未选商品（规则暂不生效）</span>`
      : `<button
          type="button"
          class="${BTN_LINK} tabular-nums"
          data-menu-order-interval-products-view
          aria-label="查看已选商品，共 ${selectedCount} 个"
        >${selectedCount} 个商品 <span aria-hidden="true">›</span></button>`;
  return `<tr data-menu-order-interval-rule-row data-rule-id="${escapeHtml(rule.id)}" class="border-t border-border">
    <td class="min-w-28 whitespace-nowrap px-4 py-4 align-middle font-medium tabular-nums text-foreground">${formatIntervalDuration(ruleSeconds(rule))}</td>
    <td class="min-w-32 px-4 py-4 align-middle text-foreground">${escapeHtml(applicableLines)}</td>
    <td class="min-w-32 px-4 py-4 align-middle">${productHint}</td>
    <td class="min-w-28 px-4 py-4 align-middle"><div class="flex items-center justify-end gap-4 whitespace-nowrap"><button type="button" class="${BTN_LINK}" data-menu-order-interval-edit>编辑</button><button type="button" class="text-sm text-muted-foreground hover:text-destructive" data-menu-order-interval-remove aria-label="删除本条">删除</button></div></td>
  </tr>`;
}

function renderEmptyHint(): string {
  return `<p class="m-0 px-4 py-6 text-center text-sm text-muted-foreground">暂无商品下单间隔规则</p>`;
}

function renderRuleList(rules: MenuOrderIntervalRule[]): string {
  return `<table class="w-full border-collapse text-left text-sm" data-menu-order-interval-rule-table aria-label="商品下单间隔规则"><thead class="bg-muted text-muted-foreground"><tr><th scope="col" class="px-4 py-3 font-medium">下单间隔</th><th scope="col" class="px-4 py-3 font-medium">适用产线</th><th scope="col" class="px-4 py-3 font-medium">适用商品</th><th scope="col" class="px-4 py-3 text-right font-medium">操作</th></tr></thead><tbody>${rules.length ? rules.map(renderRuleRow).join("") : `<tr><td colspan="4">${renderEmptyHint()}</td></tr>`}</tbody></table>`;
}

function renderSettingsDialog(): string {
  return `
    <div
      class="product-picker-dialog fixed inset-0 z-[110] hidden items-center justify-center p-4"
      data-menu-order-interval-dialog
      role="dialog"
      aria-modal="true"
      aria-labelledby="menu-order-interval-dialog-title"
      data-editing-id=""
    >
      <button type="button" class="absolute inset-0 bg-black/40" data-menu-order-interval-dialog-backdrop tabindex="-1" aria-label="关闭"></button>
      <div class="product-picker-surface relative z-10 flex flex-col overflow-hidden">
        <header class="product-picker-header">
          <div class="product-picker-title"><button type="button" class="product-picker-close" data-menu-order-interval-dialog-close aria-label="关闭">×</button><h3 id="menu-order-interval-dialog-title">选择商品</h3></div>
          <button type="button" class="product-picker-confirm" data-menu-order-interval-dialog-save>确认</button>
        </header>
        <div class="product-picker-body min-h-0 overflow-y-auto" data-menu-order-interval-dialog-body></div>
      </div>
    </div>`;
}

function renderProductsViewDialog(): string {
  return `<div class="fixed inset-0 z-[110] hidden items-center justify-center p-3" data-menu-order-interval-products-dialog role="dialog" aria-modal="true" aria-labelledby="menu-order-interval-products-dialog-title">
    <button type="button" class="absolute inset-0 bg-black/40" data-menu-order-interval-products-backdrop tabindex="-1" aria-label="关闭"></button>
    <div class="mb-product-list-dialog">
      <header class="mb-product-list-dialog-header">
        <button type="button" class="mb-product-list-dialog-close" data-menu-order-interval-products-close aria-label="关闭商品列表">×</button>
        <div class="mb-product-list-dialog-title"><h3 id="menu-order-interval-products-dialog-title">适用商品</h3><p data-product-list-dialog-summary></p></div>
        <button type="button" class="mb-product-list-dialog-confirm" data-menu-order-interval-products-close>确定</button>
      </header>
      <div class="mb-product-list-dialog-body" data-menu-order-interval-products-body></div>
    </div>
  </div>`;
}

function renderDeleteConfirmDialog(): string {
  return `
    <div
      class="fixed inset-0 z-[120] hidden items-center justify-center p-4"
      data-menu-order-interval-delete-dialog
      role="dialog"
      aria-modal="true"
      aria-labelledby="menu-order-interval-delete-dialog-title"
    >
      <button type="button" class="absolute inset-0 bg-black/45 backdrop-blur-[1px]" data-menu-order-interval-delete-backdrop tabindex="-1" aria-label="关闭"></button>
      <div class="relative z-10 w-full max-w-sm overflow-hidden rounded-xl border border-border bg-card shadow-xl">
        <div class="border-b border-border px-5 py-4">
          <h3 id="menu-order-interval-delete-dialog-title" class="text-base font-semibold text-card-foreground">确认删除</h3>
        </div>
        <div class="px-5 py-4">
          <input type="hidden" data-menu-order-interval-delete-target-id value="" />
          <p class="m-0 text-sm text-foreground" data-menu-order-interval-delete-message>确定删除该菜品下单时间间隔规则？删除后无法恢复。</p>
        </div>
        <div class="flex justify-end gap-2 border-t border-border px-5 py-4">
          <button type="button" class="${BTN_GHOST}" data-menu-order-interval-delete-cancel>取消</button>
          <button type="button" class="${BTN_DESTRUCTIVE}" data-menu-order-interval-delete-confirm>删除</button>
        </div>
      </div>
    </div>`;
}

/** Occupancy is scoped to the current store's rule set and line + leaf product identity. */
export function intervalOccupiedDishIds(rules: readonly MenuOrderIntervalRule[], editingId = ""): BrandMenuStructureByLine {
  const occupied = emptyBrandMenuStructureByLine();
  for (const rule of rules) {
    if (rule.id === editingId) continue;
    for (const dish of selectedBrandMenuDishesByLine(rule.structureByLine)) {
      if (!(occupied[dish.lineId] ?? []).includes(dish.dishId)) (occupied[dish.lineId] ??= []).push(dish.dishId);
    }
  }
  return occupied;
}

function renderDialogBody(rule: MenuOrderIntervalRule | null): string {
  const seconds = ruleSeconds(rule);
  const byLine = rule?.structureByLine ?? emptyBrandMenuStructureByLine();
  return `<section class="product-picker-section"><h4>下单时间间隔</h4><div class="product-picker-interval-row"><span>指定商品下单间隔</span><div class="order-duration-parts"><label><input id="menu-order-interval-dialog-minutes" type="number" min="0" max="${INTERVAL_MAX}" step="1" value="${Math.floor(seconds/60)}" data-menu-order-interval-dialog-minutes aria-label="商品下单间隔 分钟"><span>分</span></label><label><input type="number" min="0" max="59" step="1" value="${seconds%60}" data-menu-order-interval-dialog-seconds aria-label="商品下单间隔 秒"><span>秒</span></label></div></div></section><section class="product-picker-section"><h4>适用商品</h4><p class="mb-3 text-sm text-destructive" role="alert" tabindex="-1" data-menu-order-interval-conflict hidden></p>${renderBrandMenuStructurePickerHtml([], undefined, undefined, { enableLines: true, lineOptions: BRAND_MENU_LINE_OPTIONS, selectionByLine: byLine, searchable: true, excludedDishIdsByLine: intervalOccupiedDishIds(readGuestMenuOrderIntervalRules(), rule?.id) })}</section>`;
}

function renderRulesEditorHtml(): string {
  const rules = readGuestMenuOrderIntervalRules();
  const rows = renderRuleList(rules);
  return `
    <div
      class="space-y-3"
      data-menu-order-interval-editor
      data-storage-id="${escapeHtml(RULES_STORAGE_ID)}"
    >
      <div class="flex flex-wrap items-center justify-end gap-2">
        <button type="button" class="${BTN_PRIMARY}" data-menu-order-interval-add>新增规则</button>
      </div>
      <div class="overflow-x-auto rounded-xl border border-border bg-card" data-menu-order-interval-rule-list>${rows}</div>
      ${renderSettingsDialog()}
      ${renderProductsViewDialog()}
      ${renderDeleteConfirmDialog()}
    </div>`;
}

export function renderGuestMenuOrderIntervalPanelHtml(on: boolean): string {
  ensureGuestMenuOrderIntervalToggleMigrated();
  const hidden = on ? "" : "hidden";
  return `
    <div
      class="mt-3 space-y-4 ${hidden}"
      data-menu-order-interval-panel="${GUEST_MENU_ORDER_INTERVAL_SEQ}"
      ${on ? "" : 'aria-hidden="true"'}
    >
      ${renderRulesEditorHtml()}
    </div>`;
}

const dialogReturnFocus = new WeakMap<HTMLElement, HTMLElement>();
function showDialog(dialog: HTMLElement): void {
  if (document.activeElement instanceof HTMLElement) dialogReturnFocus.set(dialog, document.activeElement);
  dialog.classList.remove("hidden"); dialog.classList.add("flex");
  const controls = () => [...dialog.querySelectorAll<HTMLElement>("button:not([tabindex='-1']):not(:disabled), input:not([type='hidden']):not(:disabled), select:not(:disabled), a[href]")].filter(el => el.getClientRects().length > 0);
  if (dialog.dataset.keyboardBound !== "1") {
    dialog.dataset.keyboardBound = "1";
    dialog.addEventListener("keydown", event => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); hideDialog(dialog); }
      if (event.key === "Tab") {
        const items = controls(), first = items[0], last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    });
  }
  controls()[0]?.focus();
}
function hideDialog(dialog: HTMLElement): void {
  dialog.classList.add("hidden"); dialog.classList.remove("flex"); dialog.setAttribute("data-editing-id", "");
  const trigger = dialogReturnFocus.get(dialog); if (trigger?.isConnected) trigger.focus();
}

function rerenderRuleList(editor: HTMLElement): void {
  const list = editor.querySelector<HTMLElement>(
    "[data-menu-order-interval-rule-list]",
  );
  if (!list) return;
  const rules = readGuestMenuOrderIntervalRules();
  list.innerHTML = renderRuleList(rules);
}

function openSettingsDialog(
  editor: HTMLElement,
  editingId: string | null,
): void {
  const dialog = editor.querySelector<HTMLElement>(
    "[data-menu-order-interval-dialog]",
  );
  const body = dialog?.querySelector<HTMLElement>(
    "[data-menu-order-interval-dialog-body]",
  );
  if (!dialog || !body) return;

  const rules = readGuestMenuOrderIntervalRules();
  const editing = editingId
    ? (rules.find((r) => r.id === editingId) ?? null)
    : null;
  dialog.setAttribute("data-editing-id", editing?.id ?? "");
  body.innerHTML = renderDialogBody(editing);
  body
    .querySelectorAll<HTMLElement>("[data-brand-menu-structure-picker]")
    .forEach((picker) => {
      bindBrandMenuStructurePicker(picker);
    });
  showDialog(dialog);
  body
    .querySelector<HTMLInputElement>(
      "[data-menu-order-interval-dialog-minutes]",
    )
    ?.focus();
}

function closeSettingsDialog(editor: HTMLElement): void {
  const dialog = editor.querySelector<HTMLElement>(
    "[data-menu-order-interval-dialog]",
  );
  if (dialog) hideDialog(dialog);
}

function openProductsViewDialog(editor: HTMLElement, ruleId: string): void {
  const rule = readGuestMenuOrderIntervalRules().find((r) => r.id === ruleId);
  if (!rule) return;
  const dialog = editor.querySelector<HTMLElement>(
    "[data-menu-order-interval-products-dialog]",
  );
  const body = dialog?.querySelector<HTMLElement>(
    "[data-menu-order-interval-products-body]",
  );
  const titleEl = dialog?.querySelector<HTMLElement>(
    "#menu-order-interval-products-dialog-title",
  );
  if (!dialog || !body) return;
  if (titleEl)
    titleEl.textContent = `适用商品 · 间隔 ${formatIntervalDuration(ruleSeconds(rule))}`;
  const dishes = selectedBrandMenuDishesByLine(rule.structureByLine);
  dialog.querySelector("[data-product-list-dialog-summary]")!.textContent = `共 ${dishes.length} 个已选商品 · ${new Set(dishes.map(dish => dish.lineId)).size} 条产线`;
  mountProductList(body, dishes);
  showDialog(dialog);
}

function closeProductsViewDialog(editor: HTMLElement): void {
  const dialog = editor.querySelector<HTMLElement>(
    "[data-menu-order-interval-products-dialog]",
  );
  const body = dialog?.querySelector<HTMLElement>(
    "[data-menu-order-interval-products-body]",
  );
  if (body) body.innerHTML = "";
  if (dialog) {
    hideDialog(dialog);
  }
}

const DURATION_INPUTS = "[data-menu-order-interval-dialog-minutes], [data-menu-order-interval-dialog-seconds]";

function readDialogDuration(dialog: HTMLElement): number {
  const [minutes, seconds] = dialog.querySelectorAll<HTMLInputElement>(DURATION_INPUTS);
  return combineIntervalParts(minutes.value, seconds.value, 1, INTERVAL_MAX * 60, INTERVAL_DEFAULT * 60);
}

function validateDialogDuration(dialog: HTMLElement, duration: number, rules = readGuestMenuOrderIntervalRules()): boolean {
  const duplicate = rules.some(rule => rule.id !== dialog.dataset.editingId && ruleSeconds(rule) === duration);
  if (duplicate) {
    showAppToast("该下单间隔已存在，请修改时长，或编辑已有规则的适用商品。", { variant: "error", position: "top-center" });
  }
  dialog.querySelectorAll<HTMLInputElement>(DURATION_INPUTS).forEach(input => {
    input.setAttribute("aria-invalid", String(duplicate));
  });
  return !duplicate;
}

function saveSettingsDialog(editor: HTMLElement): void {
  const dialog = editor.querySelector<HTMLElement>(
    "[data-menu-order-interval-dialog]",
  );
  if (!dialog) return;
  const duration = readDialogDuration(dialog);
  const rules = readGuestMenuOrderIntervalRules();
  if (!validateDialogDuration(dialog, duration, rules)) {
    dialog.querySelector<HTMLInputElement>(DURATION_INPUTS)?.focus();
    return;
  }
  const picker = dialog.querySelector<HTMLElement>(
    "[data-brand-menu-structure-picker]",
  );
  const editingId = dialog.getAttribute("data-editing-id") || "";
  const nextRule: MenuOrderIntervalRule = {
    id: editingId || newRuleId(),
    intervalSeconds: duration,
    intervalMinutes: duration / 60,
    structureByLine: picker
      ? readBrandMenuStructureByLineFromPicker(picker)
      : emptyBrandMenuStructureByLine(),
  };
  const error = dialog.querySelector<HTMLElement>("[data-menu-order-interval-conflict]")!;
  const occupied = intervalOccupiedDishIds(rules, editingId);
  const conflicts = selectedBrandMenuDishesByLine(nextRule.structureByLine).filter(dish => (occupied[dish.lineId] ?? []).includes(dish.dishId));
  if (conflicts.length || (editingId && !rules.some(rule => rule.id === editingId))) {
    error.textContent = conflicts.length
      ? `以下商品已被其他间隔规则使用，请重新选择：${conflicts.map(dish => dish.dishName.endsWith(`（${dish.lineName}）`) ? dish.dishName : `${dish.dishName}（${dish.lineName}）`).join("、")}`
      : "该规则已被移除，请关闭后重新配置。";
    error.hidden = false;
    error.focus({ preventScroll: true });
    error.scrollIntoView({ block: "nearest" });
    return;
  }
  error.hidden = true;
  const idx = editingId ? rules.findIndex((r) => r.id === editingId) : -1;
  if (idx >= 0) rules[idx] = nextRule;
  else rules.push(nextRule);
  writeGuestMenuOrderIntervalRules(rules);
  hideDialog(dialog);
  rerenderRuleList(editor);
}

function removeRule(editor: HTMLElement, ruleId: string): void {
  writeGuestMenuOrderIntervalRules(
    readGuestMenuOrderIntervalRules().filter((r) => r.id !== ruleId),
  );
  rerenderRuleList(editor);
}

function openDeleteConfirmDialog(editor: HTMLElement, ruleId: string): void {
  const rule = readGuestMenuOrderIntervalRules().find((r) => r.id === ruleId);
  const dialog = editor.querySelector<HTMLElement>(
    "[data-menu-order-interval-delete-dialog]",
  );
  const idInput = editor.querySelector<HTMLInputElement>(
    "[data-menu-order-interval-delete-target-id]",
  );
  const messageEl = editor.querySelector<HTMLElement>(
    "[data-menu-order-interval-delete-message]",
  );
  if (!dialog || !idInput || !messageEl) return;
  idInput.value = ruleId;
  const duration = formatIntervalDuration(ruleSeconds(rule));
  messageEl.textContent = `确定删除「指定商品下单间隔 ${duration}」这条规则？删除后无法恢复。`;
  showDialog(dialog);
}

function closeDeleteConfirmDialog(editor: HTMLElement): void {
  const dialog = editor.querySelector<HTMLElement>(
    "[data-menu-order-interval-delete-dialog]",
  );
  const idInput = editor.querySelector<HTMLInputElement>(
    "[data-menu-order-interval-delete-target-id]",
  );
  if (idInput) idInput.value = "";
  if (dialog) {
    dialog.classList.add("hidden");
    dialog.classList.remove("flex");
  }
}

function confirmDeleteRule(editor: HTMLElement): void {
  const ruleId = editor
    .querySelector<HTMLInputElement>(
      "[data-menu-order-interval-delete-target-id]",
    )
    ?.value.trim();
  if (!ruleId) return;
  removeRule(editor, ruleId);
  closeDeleteConfirmDialog(editor);
}

function bindMenuOrderIntervalEditor(editor: HTMLElement): void {
  if (editor.dataset.menuOrderIntervalBound === "1") return;
  editor.dataset.menuOrderIntervalBound = "1";

  editor.addEventListener("focusout", event => {
    const target = event.target as HTMLInputElement;
    if (!target.matches("[data-menu-order-interval-dialog-minutes], [data-menu-order-interval-dialog-seconds]")) return;
    const minutes = editor.querySelector<HTMLInputElement>("[data-menu-order-interval-dialog-minutes]")!;
    const seconds = editor.querySelector<HTMLInputElement>("[data-menu-order-interval-dialog-seconds]")!;
    const total = combineIntervalParts(minutes.value, seconds.value, 1, INTERVAL_MAX * 60, INTERVAL_DEFAULT * 60);
    minutes.value = String(Math.floor(total/60)); seconds.value = String(total%60);
    const dialog = target.closest<HTMLElement>("[data-menu-order-interval-dialog]");
    if (dialog) validateDialogDuration(dialog, total);
  });
  editor.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    if (
      target.closest("[data-menu-order-interval-dialog-close]") ||
      target.closest("[data-menu-order-interval-dialog-cancel]") ||
      target.closest("[data-menu-order-interval-dialog-backdrop]")
    ) {
      closeSettingsDialog(editor);
      return;
    }
    if (
      target.closest("[data-menu-order-interval-products-close]") ||
      target.closest("[data-menu-order-interval-products-backdrop]")
    ) {
      closeProductsViewDialog(editor);
      return;
    }
    if (
      target.closest("[data-menu-order-interval-delete-cancel]") ||
      target.closest("[data-menu-order-interval-delete-backdrop]")
    ) {
      closeDeleteConfirmDialog(editor);
      return;
    }
    if (target.closest("[data-menu-order-interval-delete-confirm]")) {
      confirmDeleteRule(editor);
      return;
    }
    if (target.closest("[data-menu-order-interval-dialog-save]")) {
      saveSettingsDialog(editor);
      return;
    }
    if (target.closest("[data-menu-order-interval-add]")) {
      openSettingsDialog(editor, null);
      return;
    }
    const productsView = target.closest(
      "[data-menu-order-interval-products-view]",
    );
    if (productsView) {
      const row = productsView.closest("[data-menu-order-interval-rule-row]");
      const ruleId = row?.getAttribute("data-rule-id");
      if (ruleId) openProductsViewDialog(editor, ruleId);
      return;
    }
    const editBtn = target.closest("[data-menu-order-interval-edit]");
    if (editBtn) {
      const row = editBtn.closest("[data-menu-order-interval-rule-row]");
      const ruleId = row?.getAttribute("data-rule-id");
      if (ruleId) openSettingsDialog(editor, ruleId);
      return;
    }
    const removeBtn = target.closest("[data-menu-order-interval-remove]");
    if (removeBtn) {
      const row = removeBtn.closest("[data-menu-order-interval-rule-row]");
      const ruleId = row?.getAttribute("data-rule-id");
      if (ruleId) openDeleteConfirmDialog(editor, ruleId);
    }
  });
}

export function setGuestMenuOrderIntervalPanelVisible(visible: boolean): void {
  document
    .querySelectorAll<HTMLElement>(
      `[data-menu-order-interval-panel="${GUEST_MENU_ORDER_INTERVAL_SEQ}"]`,
    )
    .forEach((panel) => {
      panel.classList.toggle("hidden", !visible);
      if (visible) panel.removeAttribute("aria-hidden");
      else panel.setAttribute("aria-hidden", "true");

      const addBtn = panel.querySelector<HTMLButtonElement>(
        "[data-menu-order-interval-add]",
      );
      if (addBtn) addBtn.disabled = !visible;
    });
}

export function bindGuestMenuOrderIntervalUi(
  root: ParentNode = document,
): void {
  ensureGuestMenuOrderIntervalToggleMigrated();
  root
    .querySelectorAll<HTMLElement>("[data-menu-order-interval-editor]")
    .forEach((editor) => {
      bindMenuOrderIntervalEditor(editor);
    });
}
