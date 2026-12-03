import { AUTHORIZATION_VALIDITY_OPTIONS, renderAuthorizationValidityLabel, renderUnavailableSetting, POINTS_AUTHORIZATION_VALIDITY_HELP, VIEWONLY_AUTHORIZATION_VALIDITY_HELP, RULE_AUTHORIZATION_VALIDITY_HELP } from "./authorization-validity-ui";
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
  POINTS_ORDER_PRODUCT_LINES as pointsLines,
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
  "最小间隔：同一产线两次提交订单的最短时间。\n同时命中：订单与商品间隔分别生效，按规则授权配置逐条或合并授权。\n授权边界：不可授权的规则仍阻止操作。",
  "允许加购：订单间隔内可继续加购。\n不允许加购：订单间隔内禁止加购。",
  "允许加购：命中商品间隔规则的商品可在间隔内继续加购。\n不允许加购：命中商品间隔规则的商品在间隔内禁止加购。",
  "授权范围默认不支持授权，命中限制后不提供授权入口；选择逐条规则授权或合并授权后设置有效范围，不能覆盖规则本身禁止授权的限制。",
  "关闭时，添加可看不可点菜需密码授权。",
  "设置可看不可点菜是否需要服务员授权。",
  "不支持授权：不要求本项服务员授权，仍校验积分及其他适用规则。仅本次操作：每次兑换须重新授权；本单内有效：当前订单当前产线后续兑换免重复授权。",
  "允许订单仅含积分商品时直接下单兑换。",
];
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
function allowCartSwitch(line: Line, rule: number, allowed: boolean): string {
  const label = `${lines.find(item => item.id === line)?.label ?? line} ${rule === 1 ? "订单" : "商品"}间隔内允许加购`;
  return `<label class="order-points-only-control"><input type="checkbox" role="switch" class="order-setting-switch" data-order-allow-cart="${rule}" data-line="${line}" aria-label="${esc(label)}" ${allowed ? "checked" : ""}><span data-order-allow-state>${allowed ? "允许加购" : "不允许加购"}</span></label>`;
}
function dependentControls(attribute: string, controls: string, available: boolean, id: string, reason: string): string {
  return `<div ${attribute} ${available ? "" : "hidden"}>${controls}</div>${renderUnavailableSetting(id, reason, available)}`;
}
type MatrixRow = { key: string; label: string; description: string; rule: number; seq: number; cell: (line: { id: Line; label: string }) => string; viewonly?: boolean };
function renderFeature(i: number): string {
  const authValidityHelp = VIEWONLY_AUTHORIZATION_VALIDITY_HELP;
  let title = "", rows: MatrixRow[] = [];
  if (i === 0) {
    title = "订单下单间隔";
    rows = [
      {key:"interval", label:titles[0], description:help[0], rule:0, seq:588, cell:line => {
        const config = readInterval()[line.id];
        return `<div class="order-matrix-interval"><label class="order-matrix-switch">${toggle(line.id, 0, config.enabled, `${line.label} ${titles[0]}`)}<span data-order-interval-state>${config.enabled ? "开启" : "关闭"}</span></label>${dependentControls("data-order-interval-controls", orderIntervalInput(line.id, config.seconds, `${line.label} 最小间隔`), config.enabled, `interval-unavailable-${line.id}`, "请先开启订单下单时间间隔")}</div>`;
      }},
      {key:"order-cart", label:titles[1], description:help[1], rule:1, seq:589, cell:line => dependentControls('data-order-rule="1"', allowCartSwitch(line.id,1,readOrder()[line.id].mode === "allowed"),readInterval()[line.id].enabled, `cart-unavailable-${line.id}`, "请先开启订单下单时间间隔")},
    ];
  }
  if (i === 2) {
    title = "间隔内加购策略";
    rows = [{key:"product-cart",label:"允许加购",description:help[2],rule:2,seq:591,cell:line => allowCartSwitch(line.id,2,readMenu()[line.id].mode === "allowed")}];
  }
  if (i === 3) {
    title = titles[3];
    rows = [
      {key:"scope",label:"授权范围",description:"不支持授权：命中限制后不提供授权入口。\n逐条规则授权：本次命中的不同规则分别授权。\n合并授权：一次放行本次命中且允许授权的全部待授权规则。\n授权边界：规则本身禁止授权时仍不可放行。",rule:3,seq:646,cell:line => renderRuleHitPasswordAuthFields(line.id,readAuth()[line.id],false,{includeUnsupported:true,layout:"controls",field:"authorizationScope"})},
      {key:"validity",label:"授权有效范围",description:RULE_AUTHORIZATION_VALIDITY_HELP,rule:3,seq:646,cell:line => renderRuleHitPasswordAuthFields(line.id,readAuth()[line.id],false,{includeUnsupported:true,layout:"controls",field:"validity"})},
    ];
  }
  if (i === 4) {
    title = "可看不可点商品加购设置";
    rows = [
      {key:"direct",label:"加购策略",description:"允许加购：可看不可点商品无需本项授权即可加购。\n不允许加购：按下方授权有效范围决定是否可授权加购。\n适用边界：仍需校验其他规则，与规则授权独立。",rule:4,seq:595,viewonly:true,cell:line => `<label class="order-points-only-control"><input type="checkbox" role="switch" class="order-setting-switch" data-order-viewonly-direct data-line="${line.id}" aria-label="${esc(line.label)} 允许可看不可点商品加购" ${readView(595).includes(line.id)?"checked":""}><span data-order-direct-state>${readView(595).includes(line.id)?"允许加购":"不允许加购"}</span></label>`},
      {key:"view-validity",label:"授权有效范围",description:authValidityHelp,rule:5,seq:596,viewonly:true,cell:line => {
        const selected=readView(596).includes(line.id)?readViewValidity()[line.id]:"unsupported";
        return dependentControls("data-order-viewonly-auth-row",`<div data-order-viewonly-validity-row class="order-card-choices" role="radiogroup" aria-label="${esc(line.label)} 可看不可点商品授权有效范围">${[["unsupported","不支持授权"],...AUTHORIZATION_VALIDITY_OPTIONS].map(([value,text])=>`<label><input type="radio" name="viewonly-validity-${line.id}" data-order-viewonly-validity data-line="${line.id}" value="${value}" ${selected===value?"checked":""}><span>${text}</span></label>`).join("")}</div>`,!readView(595).includes(line.id), `view-validity-unavailable-${line.id}`, "当前允许加购，无需设置授权有效范围");
      }},
    ];
  }
  if (i === 6) {
    title = "积分商品设置";
    rows = [
      {key:"pure-order",label:"仅含积分商品的订单",description:"允许下单：纯积分订单可提交，仍需校验积分余额、兑换授权及其他规则。\n不允许下单：禁止提交纯积分订单，隐藏并保留兑换授权设置。\n适用范围：仅纯积分订单，不影响含普通商品的混合订单。",rule:7,seq:527,cell:line => {
        const allowed=readOnly(527).includes(line.id);
        return `<label class="order-points-only-control" data-order-only-order-control>${toggle(line.id,7,allowed,`${line.label} 允许仅含积分商品的订单下单`)}<span data-order-only-order-state>${allowed?"允许下单":"不允许下单"}</span></label>`;
      }},
      {key:"points-validity",label:"兑换授权有效范围",description:POINTS_AUTHORIZATION_VALIDITY_HELP,rule:6,seq:594,cell:line => {
        const selected=readPoints().includes(line.id)?readPointsValidity()[line.id]:"unsupported";
        return dependentControls("data-order-points-auth-controls",`<div class="order-card-choices" role="radiogroup" aria-label="${esc(line.label)} 积分商品授权有效范围">${[["unsupported","不支持授权"],...AUTHORIZATION_VALIDITY_OPTIONS].map(([value,text])=>`<label><input type="radio" name="points-validity-${line.id}" data-order-points-validity data-line="${line.id}" value="${value}" ${selected===value?"checked":""}><span>${text}</span></label>`).join("")}</div>`,readOnly(527).includes(line.id), `points-validity-unavailable-${line.id}`, "请先允许仅含积分商品的订单下单");
      }},
    ];
  }
  const featureLines = i === 6 ? pointsLines : lines;
  return `<section class="order-feature" data-order-feature="${i}"><header class="order-settings-heading">${i === 2 ? `<h4>${title}</h4>` : `<h3>${title}</h3>`}</header><div class="order-feature-table-scroll" role="region" aria-label="${esc(title)}产线矩阵" tabindex="0"><table class="order-feature-table order-matrix" aria-label="${esc(title)}"><thead><tr><th scope="col">设置项</th>${featureLines.map(line=>`<th scope="col" data-matrix-line="${line.id}">${esc(line.label)}</th>`).join("")}</tr></thead><tbody>${rows.map(row=>`<tr data-order-setting-row="${row.key}"><th scope="row">${renderAuthorizationValidityLabel(`matrix-${i}-${row.key}-help`,row.description,row.label)}</th>${featureLines.map(line=>`<td><div data-order-line="${line.id}" data-order-rule="${row.rule}" data-module-setting-row-seq="${row.seq}" ${row.viewonly?"data-order-viewonly-card":""}>${row.cell(line)}</div></td>`).join("")}</tr>`).join("")}</tbody></table></div></section>`;
}
function renderCategoryCards(category: string): string {
  const indices = category === "interval" ? [0] : category === "product" ? [2] : category === "auth" ? [3] : category === "viewonly" ? [4] : [6];
  const content = category === "product"
    ? `<section class="order-product-module" aria-labelledby="order-product-module-title"><header class="order-settings-heading"><h3 id="order-product-module-title">商品下单间隔</h3></header><div class="order-product-module-body"><section class="order-product-rules" data-module-setting-row-seq="590" aria-labelledby="order-product-rules-title"><header class="order-settings-heading"><h4 id="order-product-rules-title">商品间隔规则</h4></header>${renderGuestMenuOrderIntervalPanelHtml(true)}</section>${renderFeature(2)}</div></section>`
    : indices.map(renderFeature).join("");
  return `<section id="menu-order-other-${category}" class="order-settings-cards" data-menu-order-other-category="${category}">${content}</section>`;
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
      const intervalState = card.querySelector<HTMLElement>("[data-order-interval-state]");
      if (intervalState) intervalState.textContent = intervals[line]?.enabled ?? false ? "开启" : "关闭";
      const onlyState = card.querySelector<HTMLElement>("[data-order-only-order-state]");
      if (onlyState) onlyState.textContent = onlyOrderLines.includes(line) ? "允许下单" : "不允许下单";
      const allow = card.querySelector<HTMLInputElement>("[data-order-allow-cart]");
      if (allow) {
        allow.checked = (allow.dataset.orderAllowCart === "1" ? readOrder() : readMenu())[line].mode === "allowed";
        card.querySelector<HTMLElement>("[data-order-allow-state]")!.textContent = allow.checked ? "允许加购" : "不允许加购";
      }
      const directState = card.querySelector<HTMLElement>("[data-order-direct-state]");
      if (directState) directState.textContent = directLines.includes(line) ? "允许加购" : "不允许加购";
      const addOn = card.querySelector<HTMLElement>('[data-order-rule="1"]');
      const setAvailable = (controls: HTMLElement | null, available: boolean) => {
        if (!controls) return;
        controls.hidden = !available;
        const placeholder = controls.closest("td")?.querySelector<HTMLElement>(".order-setting-empty");
        if (placeholder) placeholder.hidden = available;
      };
      setAvailable(card.querySelector<HTMLElement>("[data-order-points-auth-controls]"), onlyOrderLines.includes(line));
      setAvailable(card.querySelector<HTMLElement>("[data-order-interval-controls]"), intervals[line]?.enabled ?? false);
      setAvailable(addOn, intervals[line]?.enabled ?? false);
      setAvailable(card.querySelector<HTMLElement>("[data-rule-hit-password-auth-validity]"), authorization[line]?.enabled ?? false);
      const flow = card.matches("[data-order-viewonly-card]") ? card : null;
      if (flow) {
        const direct = directLines.includes(line);
        setAvailable(flow.querySelector<HTMLElement>("[data-order-viewonly-auth-row]"), !direct);
      }
    });
  };
  // Fixed help floats outside table clipping and stays within the browser viewport.
  const positionHelp = (button: HTMLButtonElement) => {
    const help = button.closest<HTMLElement>(".order-authorization-help");
    const tooltip = help?.querySelector<HTMLElement>(".order-authorization-tooltip");
    if (!help || !tooltip) return;
    const anchor = button.getBoundingClientRect();
    tooltip.style.width = "max-content";
    tooltip.style.maxWidth = `${Math.min(560, innerWidth - 32)}px`;
    tooltip.style.setProperty("--order-tooltip-max-height", "280px");
    const natural = tooltip.getBoundingClientRect();
    const above = anchor.top - 28;
    const below = innerHeight - anchor.bottom - 28;
    const placeBelow = above < natural.height && below > above;
    tooltip.dataset.placement = placeBelow ? "bottom" : "top";
    tooltip.style.setProperty("--order-tooltip-max-height", `${Math.max(40, Math.min(280, placeBelow ? below : above))}px`);
    const { width, height } = tooltip.getBoundingClientRect();
    const center = anchor.left + anchor.width / 2;
    const left = Math.max(16, Math.min(center - width / 2, innerWidth - width - 16));
    tooltip.style.left = `${left}px`;
    tooltip.style.right = "auto";
    tooltip.style.top = `${placeBelow ? anchor.bottom + 12 : anchor.top - height - 12}px`;
    tooltip.style.setProperty("--order-tooltip-arrow-x", `${Math.max(12, Math.min(width - 12, center - left))}px`);
  };
  categoryScroll?.addEventListener("scroll", () => {
    host.querySelectorAll<HTMLButtonElement>("[data-authorization-help]").forEach(button => {
      const anchor = button.getBoundingClientRect();
      const viewport = categoryScroll.getBoundingClientRect();
      if (anchor.top < viewport.top || anchor.bottom > viewport.bottom) {
        button.setAttribute("aria-expanded", "false");
        button.dataset.helpDismissed = "true";
      } else positionHelp(button);
    });
  }, { passive: true });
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
      if (!pointsLines.some(item => item.id === line) || !readOnly(527).includes(line)) return;
      if (!["unsupported", "operation", "order"].includes(input.value)) return;
      const current = readPoints();
      writePoints(pointsLines.map(item => item.id).filter(id => id === line ? input.value !== "unsupported" : current.includes(id)));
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
    if (input.matches("[data-order-allow-cart]")) {
      const line = input.dataset.line as Line, rule = Number(input.dataset.orderAllowCart);
      if (!lines.some(item => item.id === line) || ![1,2].includes(rule) || (rule === 1 && !readInterval()[line].enabled)) return;
      const config = rule === 1 ? readOrder() : readMenu();
      config[line].mode = input.checked ? "allowed" : "blocked";
      if (rule === 1) writeOrder(config); else writeMenu(config);
      refreshDependencies(); return;
    }
    if (input.matches("[data-order-viewonly-direct]")) {
      const line = input.dataset.line as Line;
      if (!lines.some(item => item.id === line)) return;
      const current = readView(595);
      writeView(595, lines.map(item => item.id).filter(id => id === line ? input.checked : current.includes(id)));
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
    if (input.dataset.orderCardToggle === "7") {
      if (!pointsLines.some(item => item.id === line)) return;
      const current = readOnly(527);
      writeOnly(527, pointsLines.map(item => item.id).filter(id => id === line ? input.checked : current.includes(id)));
      refreshDependencies(); return;
    }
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
