/**
 * 前厅 · 食客端·下单与规则：seq 594 需要权限下单的积分商品（主开关 + 多产线多选）。
 */

import {
  POINTS_ORDER_PRODUCT_LINE_IDS as MENU_ORDER_LIMIT_OTHER_PRODUCT_LINE_IDS,
  POINTS_ORDER_PRODUCT_LINES as MENU_ORDER_LIMIT_OTHER_PRODUCT_LINES,
  normalizePointsOrderProductLineIds as normalizeMenuOrderLimitOtherProductLineIds,
  type MenuOrderLimitOtherProductLineId,
} from "./menu-order-limit-product-lines";
import { readModuleSettingJson, writeModuleSettingJson } from "./module-settings-form-ui";
import { moduleSettingToggleStorageKey } from "./module-settings-toggle-ui";

import { MEMBER_POINTS_ONLY_ORDER_SEQ, readMemberPointsToggleFieldLines } from "./module-settings-member-points-rewards-ui";

export const POINTS_DISH_AUTH_ORDER_SEQ = 594;

const LINES_STORAGE_ID = "594-points-dish-auth-order-lines";

export const POINTS_DISH_AUTH_ORDER_PRODUCT_LINES = MENU_ORDER_LIMIT_OTHER_PRODUCT_LINES;

export type PointsDishAuthOrderProductLineId = MenuOrderLimitOtherProductLineId;

const ALL_LINE_IDS: PointsDishAuthOrderProductLineId[] = [
  ...MENU_ORDER_LIMIT_OTHER_PRODUCT_LINE_IDS,
];

export type PointsDishAuthorizationValidity = "operation" | "order";
export const POINTS_DISH_AUTH_VALIDITY_FIELD_ID = "594-points-dish-auth-validity-by-line";
export function readPointsDishAuthorizationValidity(): Record<PointsDishAuthOrderProductLineId, PointsDishAuthorizationValidity> {
  const raw = readModuleSettingJson<Partial<Record<PointsDishAuthOrderProductLineId, unknown>>>(POINTS_DISH_AUTH_VALIDITY_FIELD_ID, {});
  return Object.fromEntries(ALL_LINE_IDS.map(line => [line, raw?.[line] === "order" ? "order" : "operation"])) as Record<PointsDishAuthOrderProductLineId, PointsDishAuthorizationValidity>;
}
export function writePointsDishAuthorizationValidity(config: Record<PointsDishAuthOrderProductLineId, PointsDishAuthorizationValidity>): void {
  writeModuleSettingJson(POINTS_DISH_AUTH_VALIDITY_FIELD_ID, Object.fromEntries(ALL_LINE_IDS.map(line => [line, config[line] === "order" ? "order" : "operation"])));
}

const MODULE_SETTING_CONTROL_CLASS =
  "size-4 shrink-0 accent-primary text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function readLegacyToggleOn(): boolean {
  try {
    return localStorage.getItem(moduleSettingToggleStorageKey(POINTS_DISH_AUTH_ORDER_SEQ)) === "1";
  } catch {
    return false;
  }
}

function normalizeLineIds(raw: unknown): PointsDishAuthOrderProductLineId[] {
  return normalizeMenuOrderLimitOtherProductLineIds(raw);
}

export function readPointsDishAuthOrderLines(): PointsDishAuthOrderProductLineId[] {
  const stored = readModuleSettingJson<unknown>(LINES_STORAGE_ID, null);
  const configured = Array.isArray(stored) ? normalizeLineIds(stored) :
    readLegacyToggleOn() ? ALL_LINE_IDS.filter(id => id === "emenu" || id === "sdi") : [];
  const effective = includeRequiredPointsAuthorization(configured);
  if (!Array.isArray(stored) && configured.length) writePointsDishAuthOrderLines(effective);
  return effective;
}

function includeRequiredPointsAuthorization(lines: PointsDishAuthOrderProductLineId[]): PointsDishAuthOrderProductLineId[] {
  const allowedOrders = readMemberPointsToggleFieldLines(MEMBER_POINTS_ONLY_ORDER_SEQ);
  return ALL_LINE_IDS.filter(id => lines.includes(id) || allowedOrders.includes(id));
}

export function writePointsDishAuthOrderLines(lines: PointsDishAuthOrderProductLineId[]): void {
  const unique = includeRequiredPointsAuthorization(lines);
  writeModuleSettingJson(LINES_STORAGE_ID, unique);
}

export function isPointsDishAuthOrderSeq(seq: number): boolean {
  return seq === POINTS_DISH_AUTH_ORDER_SEQ;
}

function renderLinesMultiselectHtml(enabled: boolean): string {
  const selected = new Set(readPointsDishAuthOrderLines());
  const requiredLines = new Set(readMemberPointsToggleFieldLines(MEMBER_POINTS_ONLY_ORDER_SEQ));
  const cells = POINTS_DISH_AUTH_ORDER_PRODUCT_LINES.map((line) => {
    const checked = selected.has(line.id);
    const required = requiredLines.has(line.id);
    return `
      <label
        class="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-3 text-sm text-foreground sm:px-8 ${enabled && !required ? "cursor-pointer" : "cursor-not-allowed opacity-50"}"
      >
        <input
          type="checkbox"
          class="${MODULE_SETTING_CONTROL_CLASS} rounded-sm"
          value="${escapeHtml(line.id)}"
          data-points-dish-auth-order-line="${escapeHtml(line.id)}"
          ${checked ? "checked" : ""}
          ${enabled && !required ? "" : "disabled"}
          aria-label="${escapeHtml(line.label)}"
        />
        <span class="text-center leading-tight">${escapeHtml(line.label)}</span>
      </label>`;
  }).join("");

  return `
    <div
      class="flex w-full max-w-3xl overflow-hidden rounded-md border border-border bg-muted/40"
      data-points-dish-auth-order-lines="${POINTS_DISH_AUTH_ORDER_SEQ}"
      role="group"
      aria-label="需要权限下单的积分商品适用产线"
    >
      ${cells}
    </div>`;
}

export function renderPointsDishAuthOrderPanelHtml(seq: number, on: boolean): string {
  const hidden = on ? "" : "hidden";
  return `
    <div
      class="mt-3 ${hidden}"
      data-points-dish-auth-order-panel="${seq}"
      ${on ? "" : 'aria-hidden="true"'}
    >
      ${renderLinesMultiselectHtml(on)}
    </div>`;
}

export function setPointsDishAuthOrderPanelVisible(seq: number, visible: boolean): void {
  document.querySelectorAll<HTMLElement>(`[data-points-dish-auth-order-panel="${seq}"]`).forEach((panel) => {
    panel.classList.toggle("hidden", !visible);
    if (visible) panel.removeAttribute("aria-hidden");
    else panel.setAttribute("aria-hidden", "true");

    const required = new Set<string>(readMemberPointsToggleFieldLines(MEMBER_POINTS_ONLY_ORDER_SEQ));
    panel.querySelectorAll<HTMLInputElement>("[data-points-dish-auth-order-line]").forEach((input) => {
      input.disabled = !visible || required.has(input.value);
      if (required.has(input.value)) input.checked = true;
      const label = input.closest("label");
      if (!label) return;
      label.classList.toggle("cursor-not-allowed", input.disabled);
      label.classList.toggle("opacity-50", input.disabled);
      label.classList.toggle("cursor-pointer", !input.disabled);
    });
  });
}

function collectLinesFromGroup(group: HTMLElement): PointsDishAuthOrderProductLineId[] {
  const lines: PointsDishAuthOrderProductLineId[] = [];
  group.querySelectorAll<HTMLInputElement>("[data-points-dish-auth-order-line]:checked").forEach((input) => {
    const id = input.getAttribute("data-points-dish-auth-order-line");
    if (id && ALL_LINE_IDS.includes(id as PointsDishAuthOrderProductLineId)) {
      lines.push(id as PointsDishAuthOrderProductLineId);
    }
  });
  writePointsDishAuthOrderLines(lines);
  return lines;
}

export function bindPointsDishAuthOrderUi(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>("[data-points-dish-auth-order-lines]").forEach((group) => {
    if (group.dataset.pointsDishAuthOrderBound === "1") return;
    group.dataset.pointsDishAuthOrderBound = "1";
    group.addEventListener("change", (e) => {
      const el = e.target as HTMLElement;
      if (!el.matches("[data-points-dish-auth-order-line]")) return;
      collectLinesFromGroup(group);
    });
  });
}
