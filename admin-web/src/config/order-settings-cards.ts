import { AUTHORIZATION_VALIDITY_OPTIONS, renderAuthorizationValidityLabel, POINTS_AUTHORIZATION_VALIDITY_HELP, VIEWONLY_AUTHORIZATION_VALIDITY_HELP, RULE_AUTHORIZATION_VALIDITY_HELP } from "./authorization-validity-ui";
import { combineIntervalParts } from "./interval-display";
import { renderPageStorePickerBar } from "../shell/page-store-picker";
import { renderPageSaveBar } from "./page-save-bar-ui";
import {
  renderSettingsCategoryLayout,
  bindSettingsCategoryLayouts,
} from "./settings-category-layout";
import {
  MENU_ORDER_OTHER_SETTINGS_PATH,
  MENU_ORDER_OTHER_SETTINGS_SECTIONS,
} from "./menu-order-other-settings-navigation";
import {
  MENU_ORDER_LIMIT_OTHER_PRODUCT_LINES as lines,
  type MenuOrderLimitOtherProductLineId as Line,
} from "./menu-order-limit-product-lines";
import {
  readGuestOrderPlaceIntervalByLine as readInterval,
  writeGuestOrderPlaceIntervalByLine as writeInterval,
} from "./module-settings-guest-order-place-interval-ui";
import {
  readGuestOrderIntervalAllowCartByLine as readOrder,
  writeGuestOrderIntervalAllowCartByLine as writeOrder,
} from "./module-settings-guest-order-interval-allow-cart-ui";
import {
  readGuestMenuIntervalAllowCartByLine as readMenu,
  writeGuestMenuIntervalAllowCartByLine as writeMenu,
} from "./module-settings-guest-menu-interval-allow-cart-ui";
import {
  renderRuleHitPasswordAuthFields,
  readRuleHitPasswordAuthByLine as readAuth,
  writeRuleHitPasswordAuthByLine as writeAuth,
} from "./module-settings-rule-hit-password-auth-ui";
import {
  readViewonlyDishAuthorizationValidity as readViewValidity,
  writeViewonlyDishAuthorizationValidity as writeViewValidity,
  readViewonlyDishRuleLines as readView,
  writeViewonlyDishRuleLines as writeView,
} from "./module-settings-viewonly-dish-rules-ui";
import {
  readPointsDishAuthorizationValidity as readPointsValidity,
  writePointsDishAuthorizationValidity as writePointsValidity,
  readPointsDishAuthOrderLines as readPoints,
  writePointsDishAuthOrderLines as writePoints,
} from "./module-settings-points-dish-auth-order-ui";
import {
  readMemberPointsToggleFieldLines as readOnly,
  writeMemberPointsToggleFieldLines as writeOnly,
} from "./module-settings-member-points-rewards-ui";
import { renderGuestMenuOrderIntervalPanelHtml } from "./module-settings-guest-menu-order-interval-ui";
import "./order-settings-cards.css";

const titles = [
  "订单下单时间间隔",
  "间隔时间内允许加购",
  "间隔时间内允许加购",
  "命中规则后允许授权放行",
  "允许可看不可点菜直接加入购物车",
  "可看不可点菜需服务员授权",
  "积分商品兑换需服务员授权",
  "仅含积分商品的订单下单",
];
const help = [
  "两次订单提交的最小间隔。与商品下单间隔同时命中时保留两条结果，按当前产线的逐条规则授权或合并授权处理；不可授权的限制仍然阻断。",
  "设置订单下单间隔内是否直接允许加购；不设置加购授权或数量阈值。",
  "设置商品下单间隔内是否直接允许加购；不设置加购授权或数量阈值。",
  "授权范围默认不支持授权，命中限制后不提供授权入口；选择逐条规则授权或合并授权后设置有效范围，不能覆盖规则本身禁止授权的限制。",
  "关闭时，添加可看不可点菜需密码授权。",
  "设置可看不可点菜是否需要服务员授权。",
  "不支持授权：不启用服务员授权要求，兑换仍按积分及其他规则校验。仅本次操作：每次兑换须重新授权；本单内有效：当前订单当前产线后续兑换免重复授权。",
  "允许订单仅含积分商品时直接下单兑换。",
];
const seqs = [588, 589, 591, 646, 595, 596, 594, 527];
const esc = (v: string) =>
  v.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
function toggle(
  line: Line,
  rule: number,
  on: boolean,
  label: string,
): string {
  return `<input type="checkbox" role="switch" class="order-setting-switch " data-order-card-toggle="${rule}" data-line="${line}" aria-label="${esc(label)}" ${on ? "checked" : ""}>`;
}
function orderIntervalInput(line: Line, value: number, label: string): string {
  return `<div class="order-duration-parts"><label><input type="number" min="0" step="1" value="${Math.floor(value/60)}" data-order-duration-part="minutes" data-line="${line}" aria-label="${esc(label)} 分钟"><span>分</span></label><label><input type="number" min="0" max="59" step="1" value="${value%60}" data-order-duration-part="seconds" data-line="${line}" aria-label="${esc(label)} 秒"><span>秒</span></label></div>`;
}
function choices(
  line: Line,
  rule: number,
  selected: string,
  options: string[][],
): string {
  return `<div class="order-card-choices" role="radiogroup" aria-label="${lines.find(item => item.id === line)?.label ?? line} ${rule === 3 ? "授权模式" : "加购策略"}">${options.map(([value, label]) => `<label><input type="radio" name="order-card-${rule}-${line}" data-order-card-mode="${rule}" data-line="${line}" value="${value}" ${selected === value ? "checked" : ""}><span>${label}</span></label>`).join("")}</div>`;
}
/** Keep dependent cells in the table so hiding controls never moves another column. */
function dependentCell(attribute: string, controls: string, available: boolean, metadata = ""): string {
  return `<td><div ${attribute} ${metadata} ${available ? "" : "hidden"}>${controls}</div><span class="order-setting-empty" aria-label="不适用" ${available ? "hidden" : ""}>—</span></td>`;
}
function renderViewonlyDishCard(line: Line, label: string, direct: boolean, staff: boolean): string {
  const validity = staff ? readViewValidity()[line] : "unsupported";
  const validityOptions = [["unsupported", "不支持授权"], ...AUTHORIZATION_VALIDITY_OPTIONS];
  return `<tr class="order-feature-row" data-order-line="${line}" data-order-viewonly-card>
    <th scope="row" class="order-line-name">${esc(label)}</th>
    <td><div data-module-setting-row-seq="595" class="order-card-choices" role="radiogroup" aria-label="${esc(label)} 可看不可点商品加购方式">
      ${[["direct", "允许直接加购"], ["restricted", "不允许直接加购"]].map(([value, text]) => `<label><input type="radio" name="viewonly-cart-${line}" data-order-viewonly-direct data-line="${line}" value="${value}" ${direct === (value === "direct") ? "checked" : ""}><span>${text}</span></label>`).join("")}
    </div></td>
    ${dependentCell("data-order-viewonly-auth-row", `<div data-order-viewonly-validity-row class="order-card-choices" role="radiogroup" aria-label="${esc(label)} 可看不可点商品授权有效范围">${validityOptions.map(([value, text]) => `<label><input type="radio" name="viewonly-validity-${line}" data-order-viewonly-validity data-line="${line}" value="${value}" ${validity === value ? "checked" : ""}><span>${text}</span></label>`).join("")}</div>`, !direct, 'data-module-setting-row-seq="596"')}
  </tr>`;
}
function renderFeatureRow(i: number, line: typeof lines[number]): string {
  const id = line.id;
  let cells = "";
  if (i === 4) return renderViewonlyDishCard(id, line.label, readView(595).includes(id), readView(596).includes(id));
  if (i === 0) {
    const interval = readInterval()[id];
    cells = `<td>${toggle(id, i, interval.enabled, `${line.label} ${titles[i]}`)}</td>`
      + dependentCell("data-order-interval-controls", orderIntervalInput(id, interval.seconds, `${line.label} 最小间隔`), interval.enabled)
      + dependentCell('data-order-rule="1"', choices(id, 1, readOrder()[id].mode, [["allowed", "允许加购"], ["blocked", "不允许加购"]]), interval.enabled, 'data-module-setting-row-seq="589"');
  }
  if (i === 2) cells = `<td>${choices(id, i, readMenu()[id].mode, [["allowed", "允许加购"], ["blocked", "不允许加购"]])}</td>`;
  if (i === 3) cells = renderRuleHitPasswordAuthFields(id, readAuth()[id], false, { includeUnsupported: true, layout: "cells" });
  if (i === 6) {
    const validity = readPoints().includes(id) ? readPointsValidity()[id] : "unsupported";
    cells = `<td><div data-module-setting-row-seq="594" class="order-card-choices" role="radiogroup" aria-label="${esc(line.label)} 积分商品授权有效范围">${[["unsupported", "不支持授权"], ...AUTHORIZATION_VALIDITY_OPTIONS].map(([value, text]) => `<label><input type="radio" name="points-validity-${id}" data-order-points-validity data-line="${id}" value="${value}" ${validity === value ? "checked" : ""}><span>${text}</span></label>`).join("")}</div></td>`;
    const allowed = readOnly(527).includes(id);
    cells += `<td><label class="order-points-only-control" data-order-only-order-control data-order-rule="7" data-module-setting-row-seq="527">${toggle(id, 7, allowed, `${line.label} 允许仅含积分商品的订单下单`)}<span data-order-only-order-state>${allowed ? "允许下单" : "不允许下单"}</span></label></td>`;
  }
  return `<tr class="order-feature-row" data-order-line="${id}" data-order-rule="${i}" ${i === 6 ? "" : `data-module-setting-row-seq="${seqs[i]}"`}><th scope="row" class="order-line-name">${esc(line.label)}</th>${cells}</tr>`;
}
function renderFeature(i: number): string {
  const title = i === 6 ? "积分商品设置" : i === 4 ? "可看不可点商品加购设置" : titles[i];
  const description = i === 4 ? "先设置是否允许直接加购。不允许时可独立设置服务员授权放行，与命中规则后允许授权放行无关；其他规则仍需分别校验。" : help[i];
  const columns = i === 0 ? ["产线", "启用", "最小间隔", "间隔内加购"]
    : i === 2 ? ["产线", "加购策略"]
    : i === 3 ? ["产线", `<span class="order-authorization-label">授权范围<button type="button" class="order-rule-help" title="${esc(help[3] + "逐条规则授权：本次命中的不同规则分别授权。合并授权：一次授权放行本次命中的全部允许授权的待授权规则。")}" aria-label="授权范围说明">?</button></span>`, renderAuthorizationValidityLabel("rule-validity-column-help", RULE_AUTHORIZATION_VALIDITY_HELP)]
    : i === 4 ? ["产线", "加购方式", renderAuthorizationValidityLabel("viewonly-validity-column-help", "不支持授权：不提供服务员授权入口，该商品不能加购。" + VIEWONLY_AUTHORIZATION_VALIDITY_HELP)]
    : i === 6 ? ["产线", renderAuthorizationValidityLabel("points-validity-column-help", "不支持授权：不启用服务员授权要求，兑换仍按积分及其他规则校验。" + POINTS_AUTHORIZATION_VALIDITY_HELP, "兑换授权有效范围"), renderAuthorizationValidityLabel("points-only-order-column-help", "设置订单仅包含积分商品时是否允许下单。允许下单后，仍需满足积分余额、兑换授权及其他适用规则。不允许时，兑换授权仍可用于同时包含其他商品的订单。", "仅含积分商品的订单")]
    : ["产线", "允许兑换"];
  return `<section class="order-feature" data-order-feature="${i}"><header class="order-settings-heading"><h3>${title}${i === 6 ? "" : `<button type="button" class="order-rule-help" title="${esc(description)}" aria-label="${esc(title)}说明">?</button>`}</h3></header><div class="order-feature-table-scroll" role="region" aria-label="${esc(title)}产线设置" tabindex="0"><table class="order-feature-table" aria-label="${esc(title)}"><thead><tr>${columns.map(column => `<th scope="col">${column}</th>`).join("")}</tr></thead><tbody>${lines.map(line => renderFeatureRow(i, line)).join("")}</tbody></table></div></section>`;
}
function renderCategoryCards(category: string): string {
  const indices = category === "interval" ? [0] : category === "product" ? [2] : category === "auth" ? [3] : category === "viewonly" ? [4] : [6];
  const productRules = category === "product" ? `<section class="order-product-rules" data-module-setting-row-seq="590"><header class="order-settings-heading"><h3>商品下单间隔规则</h3></header>${renderGuestMenuOrderIntervalPanelHtml(true)}</section>` : "";
  return `<section id="menu-order-other-${category}" class="order-settings-cards" data-menu-order-other-category="${category}">${productRules}${indices.map(renderFeature).join("")}</section>`;
}

export function renderOrderSettingsCards(): string {
  const body = MENU_ORDER_OTHER_SETTINGS_SECTIONS.map(s => renderCategoryCards(s.key)).join("");
  const categories = MENU_ORDER_OTHER_SETTINGS_SECTIONS.map((s) => ({
    ...s,
    targetId: `menu-order-other-${s.key}`,
  }));
  return `<div class="order-settings-scroll order-settings-with-nav" data-order-settings-cards><header class="order-settings-page-heading"><div><h2>下单设置</h2></div><div class="order-settings-header-actions">${renderPageStorePickerBar(true)}${renderPageSaveBar(MENU_ORDER_OTHER_SETTINGS_PATH, "header")}</div></header>${renderSettingsCategoryLayout(MENU_ORDER_OTHER_SETTINGS_PATH, categories, body, { mode: "anchors" })}</div>`;
}
/** Update one line only; sibling line settings are preserved by the existing normalizers. */
export function bindOrderSettingsCards(root: ParentNode): void {
  const host = root.querySelector<HTMLElement>("[data-order-settings-cards]");
  if (!host || host.dataset.bound) return;
  host.dataset.bound = "1";
  bindSettingsCategoryLayouts(host);
  const categoryScroll = host.querySelector<HTMLElement>("[data-settings-category-scroll]");
  categoryScroll?.addEventListener("scroll", () => {
    const active = host.querySelector<HTMLAnchorElement>('[data-settings-category-link][aria-current="true"]');
    if (active && location.hash !== active.hash) history.replaceState(null, "", active.hash);
  }, { passive: true });
  const refreshDependencies = () => {
    const intervals = readInterval();
    const directLines = readView(595);
    const authorization = readAuth();
    const onlyOrderLines = readOnly(527);
    host.querySelectorAll<HTMLElement>("[data-order-line]").forEach(card => {
      const line = card.dataset.orderLine as Line;
      const onlyState = card.querySelector<HTMLElement>("[data-order-only-order-state]");
      if (onlyState) onlyState.textContent = onlyOrderLines.includes(line) ? "允许下单" : "不允许下单";
      const addOn = card.querySelector<HTMLElement>('[data-order-rule="1"]');
      const setAvailable = (controls: HTMLElement | null, available: boolean) => {
        if (!controls) return;
        controls.hidden = !available;
        const placeholder = controls.closest("td")?.querySelector<HTMLElement>(".order-setting-empty");
        if (placeholder) placeholder.hidden = available;
      };
      setAvailable(card.querySelector<HTMLElement>("[data-order-interval-controls]"), intervals[line].enabled);
      setAvailable(addOn, intervals[line].enabled);
      setAvailable(card.querySelector<HTMLElement>("[data-rule-hit-password-auth-validity]"), authorization[line].enabled);
      const flow = card.matches("[data-order-viewonly-card]") ? card : null;
      if (flow) {
        const direct = directLines.includes(line);
        setAvailable(flow.querySelector<HTMLElement>("[data-order-viewonly-auth-row]"), !direct);
      }
    });
  };
  // Table scrolling clips overflowing descendants; keep contextual help inside its visible region.
  const positionHelp = (button: HTMLButtonElement) => {
    const help = button.closest<HTMLElement>(".order-authorization-help");
    const tooltip = help?.querySelector<HTMLElement>(".order-authorization-tooltip");
    const table = button.closest<HTMLElement>(".order-feature-table-scroll");
    if (!help || !tooltip || !table) return;
    const bounds = table.getBoundingClientRect();
    const anchor = help.getBoundingClientRect();
    const width = Math.min(340, innerWidth * 0.7, table.clientWidth - 16);
    const left = Math.max(bounds.left + 8, Math.min(anchor.left - 100, bounds.right - width - 8));
    tooltip.style.width = `${width}px`;
    tooltip.style.left = `${left - anchor.left}px`;
    tooltip.style.right = "auto";
  };
  host.querySelectorAll<HTMLElement>(".order-feature-table-scroll").forEach(table => {
    table.addEventListener("scroll", () => table.querySelectorAll<HTMLButtonElement>("[data-authorization-help]").forEach(positionHelp), { passive: true });
  });
  host.addEventListener("focusin", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-authorization-help]");
    if (button) { delete button.dataset.helpDismissed; positionHelp(button); }
  });
  host.addEventListener("pointerover", (event) => {
    const help = (event.target as HTMLElement).closest<HTMLElement>(".order-authorization-help");
    if (help && !help.contains((event as PointerEvent).relatedTarget as Node | null)) {
      const button = help.querySelector<HTMLButtonElement>("[data-authorization-help]");
      if (button) { button.removeAttribute("data-help-dismissed"); positionHelp(button); }
    }
  });
  host.addEventListener("click", (event) => {
    const helpButton = (event.target as Element).closest<HTMLButtonElement>("[data-authorization-help]");
    if (helpButton) {
      positionHelp(helpButton);
      const open = helpButton.getAttribute("aria-expanded") !== "true";
      helpButton.setAttribute("aria-expanded", String(open));
      if (open) delete helpButton.dataset.helpDismissed;
      else helpButton.dataset.helpDismissed = "true";
      return;
    }
    host.querySelectorAll('[data-authorization-help][aria-expanded="true"]').forEach(button => button.setAttribute("aria-expanded", "false"));
  });
  host.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && (event.target as Element).matches("[data-authorization-help]")) {
      event.preventDefault();
      event.stopPropagation();
      host.querySelectorAll('[data-authorization-help][aria-expanded="true"]').forEach(button => button.setAttribute("aria-expanded", "false"));
      host.querySelectorAll<HTMLButtonElement>("[data-authorization-help]").forEach(button => button.dataset.helpDismissed = "true");
    }
  });
  host.addEventListener("change", (e) => {
    const input = e.target as HTMLInputElement;
    if (input.matches("[data-order-points-validity]")) {
      const line = input.dataset.line as Line;
      if (!lines.some(item => item.id === line)) return;
      if (!["unsupported", "operation", "order"].includes(input.value)) return;
      const current = readPoints();
      writePoints(lines.map(item => item.id).filter(id => id === line ? input.value !== "unsupported" : current.includes(id)));
      if (input.value === "operation" || input.value === "order") {
        const validity = readPointsValidity(); validity[line] = input.value; writePointsValidity(validity);
      }
      refreshDependencies(); return;
    }
    if (input.matches("[data-order-viewonly-validity]")) {
      const line = input.dataset.line as Line;
      if (!lines.some(item => item.id === line) || readView(595).includes(line)) return;
      if (!["unsupported", "operation", "order"].includes(input.value)) return;
      const current = readView(596);
      writeView(596, lines.map(item => item.id).filter(id => id === line ? input.value !== "unsupported" : current.includes(id)));
      if (input.value === "operation" || input.value === "order") {
        const validity = readViewValidity(); validity[line] = input.value; writeViewValidity(validity);
      }
      refreshDependencies(); return;
    }
    if (input.matches("[data-order-viewonly-direct]")) {
      const line = input.dataset.line as Line;
      if (!lines.some(item => item.id === line)) return;
      const current = readView(595);
      writeView(595, lines.map(item => item.id).filter(id => id === line ? input.value === "direct" : current.includes(id)));
      refreshDependencies(); return;
    }
    if (input.matches("[data-rule-hit-password-auth-field]")) {
      const line = input.dataset.line as Line;
      if (!lines.some(item => item.id === line)) return;
      const config = readAuth();
      if (input.dataset.ruleHitPasswordAuthField === "authorizationScope") {
        if (input.value === "unsupported") config[line].enabled = false;
        else if (input.value === "per-rule" || input.value === "combined") {
          config[line].enabled = true; config[line].authorizationScope = input.value;
        } else return;
      } else if (input.dataset.ruleHitPasswordAuthField === "validity") {
        if (!config[line].enabled || (input.value !== "operation" && input.value !== "order")) return;
        config[line].validity = input.value;
      } else return;
      writeAuth(config);
      refreshDependencies(); return;
    }
    if (input.matches("[data-order-duration-part]")) {
      const line = input.dataset.line as Line;
      if (!lines.some(l => l.id === line)) return;
      const minutes = host.querySelector<HTMLInputElement>(`[data-order-duration-part="minutes"][data-line="${line}"]`)!;
      const seconds = host.querySelector<HTMLInputElement>(`[data-order-duration-part="seconds"][data-line="${line}"]`)!;
      const config = readInterval();
      config[line].seconds = combineIntervalParts(minutes.value, seconds.value, 0, Infinity, 60);
      minutes.value = String(Math.floor(config[line].seconds/60)); seconds.value = String(config[line].seconds%60);
      writeInterval(config); refreshDependencies(); return;
    }
    if (
      !input.matches(
        "[data-order-card-toggle],[data-order-card-number],[data-order-card-mode]",
      )
    )
      return;
    const line = input.dataset.line as Line;
    if (!lines.some((l) => l.id === line)) return;
    const rule = Number(
      input.dataset.orderCardToggle ??
        input.dataset.orderCardNumber ??
        input.dataset.orderCardMode,
    );
    const isToggle = input.hasAttribute("data-order-card-toggle");
    if (rule === 0) {
      const config = readInterval();
      if (isToggle) config[line].enabled = input.checked;
      else {
        // Duration fields are handled by the combined minute/second inputs above.
      }
      writeInterval(config);
    }
    if (rule === 1 || rule === 2) {
      if (rule === 1 && !readInterval()[line].enabled) return;
      const config = rule === 1 ? readOrder() : readMenu();
      if (isToggle) config[line].enabled = input.checked;
      else if (input.hasAttribute("data-order-card-mode")) {
        if (input.value === "blocked" || input.value === "allowed")
          config[line].mode = input.value;
      }
      if (rule === 1) writeOrder(config);
      else writeMenu(config);
    }
    if (rule === 3) {
      const config = readAuth();
      if (isToggle) config[line].enabled = input.checked;
      writeAuth(config);
    }
    if (rule >= 4) {
      const current =
        rule === 4 || rule === 5
          ? readView(rule === 4 ? 595 : 596)
          : rule === 6
            ? readPoints()
            : readOnly(527);
      const next = lines
        .map((l) => l.id)
        .filter((id) => (id === line ? input.checked : current.includes(id)));
      if (rule === 4 || rule === 5) writeView(rule === 4 ? 595 : 596, next);
      else if (rule === 6) writePoints(next);
      else writeOnly(527, next);
    }
    refreshDependencies();
  });
}
