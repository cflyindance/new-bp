import { selectedBrandMenuDishesByLine } from "../config/brand-menu-structure-picker-ui";
import { isPriced, maxTimeSlots, offline, online, orderTypes, priceCatalog, pricingSource, weekdays, type Campaign, type CloudStore, type ProductRule } from "./domain";

export const esc = (x: string | number = "") => String(x).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
export const btn = (label: string, action: string, attrs = "") => `<button type="button" data-cloud-action="${action}" ${attrs}>${label}</button>`;
export const option = (value: string, label: string, current: string) => `<option value="${esc(value)}" ${value === current ? "selected" : ""}>${esc(label)}</option>`;
export const steps = ["优惠规则", "时间与门店", "适用条件"];

type Choice = [string, string];
const select = (name: string, label: string, value: string, choices: Choice[], attrs = "") =>
  `<label>${label}<select name="${name}" ${attrs}>${choices.map(([key, name]) => option(key, name, value)).join("")}</select></label>`;
const input = (name: string, label: string, value = "", type = "text", attrs = "") =>
  `<label>${label}${attrs.includes("required") && !label.includes("sr-only") ? ' <span class="cloud-required" aria-hidden="true">*</span>' : ""}<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}></label>`;
const number = (name: string, label: string, value: string, step = "0.01", required = true) =>
  input(name, label, value, "number", `min="0" step="${step}" ${required ? "required" : ""}`);
const section = (label: string, content: string) => `<section class="cloud-section" aria-label="${esc(label)}"><h2>${esc(label)}</h2>${content}</section>`;
const grid = (content: string, columns = "") => `<div class="cloud-grid${columns ? " " + columns : ""}">${content}</div>`;
const smallAction = (label: string, action: string, attrs = "") => btn(label, action, `class="cloud-link cloud-small-action" ${attrs}`);
const checkboxes = (title: string, name: string, options: string[], checked: string[], labels = options) => `<fieldset class="cloud-checks">
  <legend>${title}</legend>${options.map((key, i) => `<label><input type="checkbox" name="${name}" value="${esc(key)}" ${checked.includes(key) ? "checked" : ""}>${esc(labels[i])}</label>`).join("")}
  </fieldset>`;
const disclosure = (key: string, label: string, content: string, open = false) =>
  `<details class="cloud-form-disclosure" data-cloud-fold="${key}" ${open ? "open" : ""}><summary>${label}</summary>${content}</details>`;

function scopeField(key: string, title: string, rule: ProductRule): string {
  const count = selectedBrandMenuDishesByLine(rule.picked).length;
  return `<div class="cloud-scope">${select(key + ".mode", title, rule.mode, [["all", "全部商品"], ["include", "指定商品"], ["exclude", "指定商品不参与"]], "data-cloud-conditional")}
    ${rule.mode !== "all" ? btn(count ? `已选 ${count} 件` : "选择商品", "scope", `data-target="${key}"`) : ""}</div>`;
}

export function pricedProducts(c: Campaign, key: string) {
  const pricing = key === "center" ? c.centerPricing : c.pricing[key];
  return pricing ? selectedBrandMenuDishesByLine(pricing.picked) : [];
}

export function pricingStatus(c: Campaign, key: string) {
  const pricing = key === "center" ? c.centerPricing : c.pricing[key];
  const items = pricedProducts(c, key);
  if (!items.length) return { label: "未选商品", state: "empty", count: 0 } as const;
  const allPriced = items.every(item => {
    const value = pricing?.prices[`${item.lineId}:${item.dishId}`]?.trim();
    const amount = Number(value);
    return Boolean(value) && Number.isFinite(amount) && amount >= 0 && Math.round(amount * 100) / 100 === amount;
  });
  return { label: allPriced ? "已配置" : "待填价", state: allPriced ? "ready" : "pending", count: items.length } as const;
}

function priceRows(c: Campaign, key: string) {
  const items = pricedProducts(c, key);
  if (!items.length) return "";
  const pricing = key === "center" ? c.centerPricing! : c.pricing[key];
  const priceLabel = c.type === "special" ? "优惠特价" : "会员价";
  return `<div class="cloud-table"><table><thead><tr><th scope="col">商品名称</th><th scope="col">点餐渠道</th><th scope="col">售价</th><th scope="col">${priceLabel}</th></tr></thead><tbody>
    ${items.map(item => {
      const id = `${item.lineId}:${item.dishId}`;
      const base = priceCatalog[item.dishId];
      return `<tr><td>${esc(item.dishName)}</td><td>${esc(item.lineName)}</td><td>${base ? "$" + base : "—"}</td>
        <td>${number(`price.${key}.${id}`, `<span class="sr-only">${esc(item.dishName)} · ${priceLabel}</span>`, pricing.prices[id])}</td></tr>`;
    }).join("")}</tbody></table></div>`;
}

function priceStatusLabel(key: string, status: ReturnType<typeof pricingStatus>) {
  return `<span class="cloud-price-status" data-cloud-price-status="${esc(key)}" data-state="${status.state}">${status.label}</span>`;
}

function storePricing(c: Campaign, stores: readonly CloudStore[]): string {
  const source = pricingSource(c);
  const sourceSelect = select("productSource", "商品来源", source, [["center", "商品中心"], ["local", "门店本地菜单"]], "data-cloud-conditional");
  if (source === "center") {
    const status = pricingStatus(c, "center");
    return `<div class="cloud-inline cloud-source">${sourceSelect}</div>
      <div class="cloud-pricing-controls"><span>${status.count ? `已选 ${status.count} 件商品` : "未选商品"}</span>
      ${status.count ? priceStatusLabel("center", status) : ""}${btn(status.count ? "修改商品" : "添加商品", "pricing", 'data-target="center"')}</div>
      ${priceRows(c, "center")}`;
  }
  return `<div class="cloud-inline cloud-source">${sourceSelect}
    <label class="cloud-store-search">搜索门店<input type="search" data-cloud-store-search placeholder="输入门店名称或 MID"></label></div>
    <div class="cloud-pricing-list">${stores.map(store => {
      const id = esc(store.id);
      const status = pricingStatus(c, store.id);
      return `<details class="cloud-pricing-store" data-cloud-fold="pricing:${id}" data-cloud-price-store="${id}" data-cloud-pricing-store="${esc(`${store.name} ${store.id}`)}">
        <summary class="cloud-pricing-store-heading">
          <span class="cloud-pricing-store-name">${esc(store.name)}<small class="cloud-store-id">${id}</small></span>
          <span class="cloud-pricing-count">${status.count} 件商品</span>
          ${priceStatusLabel(store.id, status)}
          <span class="cloud-pricing-store-action">${status.count ? "配置价格" : "配置商品"}</span>
        </summary>
        <div class="cloud-pricing-content">
          <div class="cloud-pricing-controls">${btn(status.count ? "修改商品" : "添加商品", "pricing", `data-target="${id}"`)}</div>
          ${priceRows(c, store.id)}
        </div>
      </details>`;
    }).join("")}<p data-cloud-no-pricing-store hidden class="cloud-empty">没有匹配的门店</p></div>`;
}

function ruleRows(c: Campaign, detail: boolean): string {
  const v = c.values;
  const quantityTrigger = c.type === "gift" || c.type === "quantity" || (c.type === "discount" && v.trigger === "units");
  const target = quantityTrigger ? "购买件数" : "消费满（$）";
  return `<div class="cloud-tiers">${c.tiers.map((tier, i) => {
    const prefix = `tier.${i}`;
    const trigger = number(prefix + ".threshold", target, tier.threshold, quantityTrigger ? "1" : "0.01");
    const benefit = c.type === "discount"
      ? select(prefix + ".method", "折扣方式", tier.method, [["fixed", "减金额"], ["percent", "减百分比"]], "data-cloud-conditional") +
        number(prefix + ".amount", tier.method === "percent" ? "减免比例（%）" : "减免金额（$）", tier.amount)
      : c.type === "quantity"
        ? (i === 0 ? number("discountUnits", "优惠件数", v.discountUnits, "1") : "") + number(prefix + ".amount", "减免比例（%）", tier.amount)
        : number(prefix + ".amount", "赠送件数", tier.amount, "1") + number(prefix + ".surcharge", "赠品加价（$）", tier.surcharge, "0.01", false);
    const buy = c.type === "gift" ? scopeField(prefix + ".buy", "购买商品", tier.buy) : "";
    const reward = (c.type === "gift" && v.crossProduct !== "same") || c.type === "amountGift" ? scopeField(prefix + ".reward", "赠送商品", tier.reward) : "";
    return `<fieldset class="cloud-tier">
      <legend ${c.tiers.length === 1 ? 'class="sr-only"' : ""}>${c.type === "quantity" ? "折扣规则" : `梯度 ${i + 1}`}</legend>
      <div class="cloud-rule-pair">
        <div class="cloud-rule-side"><h3 class="cloud-rule-side-title">满足条件</h3>${grid(trigger, "cloud-rule-values")}${buy}</div>
        <span class="cloud-rule-arrow" aria-hidden="true">→</span>
        <div class="cloud-rule-side"><h3 class="cloud-rule-side-title">获得优惠</h3>${grid(benefit, "cloud-rule-values")}${reward}</div>
      </div>
      ${!detail && c.tiers.length > 1 ? smallAction("移除梯度", "remove-tier", `data-target="${i}"`) : ""}
    </fieldset>`;
  }).join("")}</div>
  ${!detail && c.type !== "quantity" ? smallAction("添加梯度", "add-tier") : ""}`;
}

export function basicFields(c: Campaign, stores: readonly CloudStore[], detail = false): string {
  const v = c.values;
  const choices = (name: string, label: string, options: Choice[]) => select(name, label, v[name], options, "data-cloud-conditional");
  const limit = (mode: string, name: string, title: string, units: string, step = "1") =>
    `<div class="cloud-field-group">${choices(mode, title, [["unlimited", "不限"], ["limited", "限制"]])}
      ${v[mode] === "limited" ? number(name, units, v[name], step) : ""}</div>`;
  const description = grid(`<label class="cloud-full"><span class="sr-only">活动详情</span><textarea name="description" maxlength="400">${esc(v.description)}</textarea></label>`);
  const info = section("活动信息",
    grid(`<div class="cloud-full">${input("name", "活动名称", v.name, "text", 'required maxlength="200"')}</div>` +
      input("chinese", "中文活动标签", v.chinese, "text", 'required maxlength="50"') +
      input("english", "英文活动标签", v.english, "text", 'required maxlength="50"')) +
    (detail ? description : disclosure("description", "活动详情", description, Boolean(v.description?.trim()))));
  if (isPriced(c.type)) {
    const settings = c.type === "special" ?
      `<div class="cloud-field-group">${choices("specialThreshold", "金额门槛", [["none", "无金额门槛"], ["amount", "有金额门槛"]])}
        ${v.specialThreshold === "amount" ? number("minimum", "消费满（$）", v.minimum) : ""}</div>` +
      limit("specialLimitMode", "specialLimit", "购买上限", "每笔订单最多购买件数") +
      choices("pricePriority", "优先购入商品规则", [["high", "优先购入折扣高的特价商品"], ["low", "优先购入折扣低的特价商品"]]) : "";
    return info + section("商品与价格", storePricing(c, stores)) + section("优惠设置", grid(settings + addonField(c)));
  }
  const settings =
    (c.type === "discount" ? choices("trigger", "触发条件", [["amount", "按金额"], ["units", "按件数"]]) : "") +
    (c.type === "gift" ? choices("crossProduct", "跨商品规则", [["different", "允许跨商品赠送"], ["same", "购买和赠送必须为同一商品"]]) : "");
  const options = c.type === "quantity"
    ? limit("quantityLimitMode", "quantityLimit", "优惠次数上限", "每笔订单最多参与次数") +
      choices("crossProduct", "跨商品规则", [["different", "购买商品可以是不同商品"], ["same", "购买商品必须是同一商品"]]) +
      choices("pricePriority", "折扣顺序", [["high", "优先折扣价格高的商品"], ["low", "优先折扣价格低的商品"]]) + addonField(c)
    : c.type === "discount" ? limit("capMode", "cap", "最高减免", "最大折扣金额（$）", "0.01") : addonField(c);
  return info + section("优惠规则", grid(settings, "cloud-rule-control") + ruleRows(c, detail) + grid(options)) +
    (c.type !== "gift" ? section("参与商品", scopeField("products", c.type === "amountGift" ? "商品门槛" : "商品范围", c.products)) : "");
}

function addonField(c: Campaign) {
  return select("addons", "商品子菜／小料计价规则", c.values.addons, [["excluded", "商品子菜价格和小料价格不参与优惠"], ["included", "商品子菜价格和小料价格参与优惠"]]);
}

function participationFields(c: Campaign, stores: readonly CloudStore[], detail: boolean) {
  const priced = isPriced(c.type);
  const pricedInCenter = pricingSource(c) === "center";
  const visibleStores = detail ? stores.filter(store => c.stores.includes(store.id)) : stores;
  const numberColumns = 2 + Number(!detail) + Number(priced);
  const toolBar = detail ? "" : `<div class="cloud-store-toolbar">
    <label class="cloud-store-search"><span class="sr-only">搜索参与门店</span><input type="search" data-cloud-participation-search placeholder="搜索门店名称或 MID"></label>
    <span data-cloud-selected-store-count>已选 ${c.stores.length} 家门店</span>
    </div>`;
  return section("参与门店", toolBar + `<div class="cloud-table cloud-participation-table"><table><thead><tr>
    ${detail ? "" : '<th scope="col"><input type="checkbox" data-cloud-all-stores aria-label="全选可参与门店" title="全选可参与门店"></th>'}
    <th scope="col">门店</th><th scope="col">地址</th>${priced ? '<th scope="col">商品配置</th>' : ""}
    </tr></thead><tbody>${visibleStores.map(store => {
    const productCount = priced ? pricedProducts(c, pricedInCenter ? "center" : store.id).length : 0;
    const available = !priced || productCount > 0;
    const id = esc(store.id);
    return `<tr data-cloud-participation-store="${esc(`${store.name} ${store.id}`)}">
      ${detail ? "" : `<td><input type="checkbox" name="stores" value="${id}" aria-label="${esc(store.name)}" ${c.stores.includes(store.id) ? "checked" : ""} ${available ? "" : "disabled"}></td>`}
      <td>${esc(store.name)}<small class="cloud-store-id">${id}</small></td><td>${esc(store.address)}</td>
      ${priced ? `<td>${available ? `${productCount} 件商品` : `<div class="cloud-store-reason"><span>未配置活动商品</span>${detail ? "" :
        smallAction("去配置商品", "configure-store", `data-target="${id}" aria-label="去配置${esc(store.name)}的商品"`)}</div>`}</td>` : ""}
      </tr>`;
  }).join("")}<tr data-cloud-no-participation-store hidden><td colspan="${numberColumns}" class="cloud-empty">没有匹配的门店</td></tr></tbody></table></div>`);
}

export function timeFields(c: Campaign, stores: readonly CloudStore[], detail = false) {
  const v = c.values;
  const week = weekdays.map((_, i) => String(i + 1));
  const month = Array.from({ length: 31 }, (_, i) => String(i + 1));
  const cycle = `<div class="cloud-field-group">
    ${grid(select("cycle", "活动周期", v.cycle, [["daily", "每天"], ["weekly", "每周"], ["monthly", "每月"]], "data-cloud-conditional"), "cloud-rule-control")}
    ${v.cycle === "weekly" ? checkboxes("具体星期", "weekdays", week, c.weekdays, weekdays.map(day => "周" + day)) : ""}
    ${v.cycle === "monthly" ? checkboxes("每月日期", "monthdays", month, c.monthdays) : ""}
    </div>`;
  const time = `<div class="cloud-field-group">
    ${grid(select("timeMode", "活动时段", v.timeMode, [["all", "全天"], ["custom", "指定时间"]], "data-cloud-conditional"), "cloud-rule-control")}
    ${v.timeMode === "custom" ? `<div class="cloud-slot-list">${c.slots.map((slot, i) => `<div class="cloud-slot-row">
      ${input(`slot.${i}.start`, "开始时间", slot.start, "time", "required")}
      ${input(`slot.${i}.end`, "结束时间", slot.end, "time", "required")}
      ${!detail && c.slots.length > 1 ? smallAction("移除时段", "remove-slot", `data-target="${i}"`) : ""}
    </div>`).join("")}${detail ? "" : smallAction("添加时段", "add-slot", c.slots.length >= maxTimeSlots ? "disabled" : "")}</div>` : ""}
    </div>`;
  return section("活动时间",
    grid(input("startDate", "开始日期", v.startDate, "date", "required") + input("endDate", "结束日期", v.endDate, "date", "required")) + cycle + time) +
    participationFields(c, stores, detail);
}

export function advancedFields(c: Campaign, _stores: readonly CloudStore[], detail = false) {
  const v = c.values;
  const limits = v.audience === "members"
    ? [["memberLimitMode", "每人参与次数", "memberLimit", "每人最多次数"], ["dailyMemberLimitMode", "每日个人参与上限", "dailyMemberLimit", "每日每人最多次数"]]
    : [["limitMode", "活动总次数", "limit", "最多参与次数"]];
  const limitControls = grid(limits.map(([mode, label, field, fieldLabel]) => `<div class="cloud-field-group">
    ${select(mode, label, v[mode] || "unlimited", [["unlimited", "不限"], ["limited", "限制"]], "data-cloud-conditional")}
    ${v[mode] === "limited" ? number(field, fieldLabel, v[field], "1") : ""}</div>`).join(""));
  const codes = c.codes.map((code, i) => `<div class="cloud-inline">${input(`code.${i}`, `促销码 ${i + 1}`, code, "text", "required")}
    ${detail ? "" : smallAction("移除", "remove-code", `data-target="${i}"`)}</div>`).join("") + (detail ? "" : smallAction("添加促销码", "add-code"));
  return section("适用渠道", `<div class="cloud-channel-grid">
    ${checkboxes("线下渠道", "channels", offline, c.channels)}${checkboxes("线上渠道", "channels", online, c.channels)}
    </div>`) +
    section("订单类型", checkboxes('<span class="sr-only">订单类型</span>', "orders", orderTypes, c.orders)) +
    section("参与人群与限制", grid(select("audience", "适用人群", v.audience, c.type === "member" ? [["members", "所有会员"]] : [["all", "所有食客"], ["members", "所有会员"]], "data-cloud-conditional"), "cloud-rule-control") +
      (detail ? limitControls : disclosure("limits", "参与次数限制", limitControls, limits.some(([mode]) => v[mode] === "limited")))) +
    section("支付设置", '<p>支付方式：现金、信用卡、礼品卡、会员余额、会员积分</p>' + checkboxes("可共用权益", "benefits", ["会员权益价"], c.benefits)) +
    (c.type === "discount" ? (detail ? section("促销码", codes) : `<div class="cloud-section">${disclosure("codes", "促销码", codes, c.codes.length > 0)}</div>`) : "");
}

export const renderStep = [basicFields, timeFields, advancedFields];
