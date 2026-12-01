import { selectedBrandMenuDishesByLine } from "../config/brand-menu-structure-picker-ui";
import { isPriced, maxTimeSlots, offline, online, orderTypes, priceCatalog, pricingSource, weekdays, type Campaign, type CloudStore, type ProductRule } from "./domain";

export const esc = (x: string | number = "") => String(x).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
export const btn = (label: string, action: string, attrs = "") => `<button type="button" data-cloud-action="${action}" ${attrs}>${label}</button>`;
export const option = (value: string, label: string, current: string) => `<option value="${esc(value)}" ${value === current ? "selected" : ""}>${esc(label)}</option>`;
export const steps = ["基础规则", "活动时间和参与门店", "高级设置"];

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

function scopeField(key: string, title: string, rule: ProductRule): string {
  const count = selectedBrandMenuDishesByLine(rule.picked).length;
  return `<div class="cloud-scope">${select(key + ".mode", title, rule.mode, [["all", "全部商品"], ["include", "指定商品"], ["exclude", "指定商品不参与"]], 'data-cloud-conditional')}
    ${rule.mode !== "all" ? btn(count ? `已选 ${count} 件` : "选择商品", "scope", `data-target="${key}"`) : ""}</div>`;
}

export function pricedProducts(c: Campaign, key: string) {
  const pricing = key === "center" ? c.centerPricing : c.pricing[key];
  return pricing ? selectedBrandMenuDishesByLine(pricing.picked) : [];
}

function priceRows(c: Campaign, key: string) {
  const items = pricedProducts(c, key);
  if (!items.length) return "";
  const pricing = key === "center" ? c.centerPricing! : c.pricing[key];
  const priceLabel = c.type === "special" ? "优惠特价" : "会员价";
  return `<div class="cloud-table"><table><thead><tr><th>商品名称</th><th>点餐渠道</th><th>售价</th><th>${priceLabel}</th></tr></thead><tbody>
    ${items.map(item => {
      const id = `${item.lineId}:${item.dishId}`;
      const base = priceCatalog[item.dishId];
      return `<tr><td>${esc(item.dishName)}</td><td>${esc(item.lineName)}</td><td>${base ? "$" + base : "—"}</td>
        <td>${number(`price.${key}.${id}`, `<span class="sr-only">${esc(item.dishName)} · ${priceLabel}</span>`, pricing.prices[id])}</td></tr>`;
    }).join("")}</tbody></table></div>`;
}

function storePricing(c: Campaign, stores: readonly CloudStore[]): string {
  const source = pricingSource(c);
  const sourceSelect = select("productSource", "商品来源", source, [["center", "商品中心"], ["local", "门店本地菜单"]], "data-cloud-conditional");
  if (source === "center") {
    const count = pricedProducts(c, "center").length;
    return `<div class="cloud-inline cloud-source">${sourceSelect}
      ${btn(count ? "修改商品" : "添加商品", "pricing", 'data-target="center"')}<span>已添加 ${count} 个商品</span></div>${priceRows(c, "center")}`;
  }
  return `<div class="cloud-inline cloud-source">${sourceSelect}
    <label class="cloud-store-search">门店名称／ID<input type="search" data-cloud-store-search></label></div>
    <div class="cloud-table"><table><thead><tr><th>参与门店</th><th>点餐渠道</th><th>指定商品数量</th><th>操作</th></tr></thead><tbody>
    ${stores.map(store => {
      const lines = pricedProducts(c, store.id);
      return `<tr data-cloud-pricing-store="${esc(store.id)} ${esc(store.name)}"><td>${esc(store.name)}<small class="cloud-store-id">${esc(store.id)}</small></td>
        <td>${[...new Set(lines.map(line => line.lineName))].join("、") || "未选择"}</td><td>${lines.length}</td>
        <td>${btn(lines.length ? "修改商品" : "添加商品", "pricing", `data-target="${esc(store.id)}"`)}</td></tr>`;
    }).join("")}<tr data-cloud-no-pricing-store hidden><td colspan="4" class="cloud-empty">没有匹配的门店</td></tr></tbody></table></div>
    ${stores.map(store => pricedProducts(c, store.id).length ?
      `<div class="cloud-store-prices"><h3>${esc(store.name)}</h3>${priceRows(c, store.id)}</div>` : "").join("")}`;
}

function ruleRows(c: Campaign, detail: boolean): string {
  const v = c.values;
  return `<div class="cloud-tiers">${c.tiers.map((tier, i) => {
    const prefix = `tier.${i}`;
    const target = c.type === "gift" || c.type === "quantity" || (c.type === "discount" && v.trigger === "units") ? "购买件数" : "消费满（$）";
    const price = c.type === "discount"
      ? select(prefix + ".method", "折扣方式", tier.method, [["fixed", "减金额"], ["percent", "减百分比"]], "data-cloud-conditional") +
        number(prefix + ".amount", tier.method === "percent" ? "减免比例（%）" : "减免金额（$）", tier.amount)
      : number(prefix + ".amount", c.type === "quantity" ? "减免比例（%）" : "赠送件数", tier.amount, c.type === "quantity" ? "0.01" : "1");
    return `<fieldset class="cloud-tier"><legend>${c.type === "quantity" ? "折扣规则" : `梯度 ${i + 1}`}</legend>
      ${grid(number(prefix + ".threshold", target, tier.threshold, target === "购买件数" ? "1" : "0.01") + price +
        ((c.type === "gift" || c.type === "amountGift") ? number(prefix + ".surcharge", "赠品加价（$）", tier.surcharge, "0.01", false) : ""), "cloud-rule-grid")}
      ${c.type === "gift" ? scopeField(prefix + ".buy", "购买商品", tier.buy) : ""}
      ${c.type === "gift" && v.crossProduct === "same" ? "" : (c.type === "gift" || c.type === "amountGift") ? scopeField(prefix + ".reward", "赠送商品", tier.reward) : ""}
      ${!detail && c.tiers.length > 1 ? smallAction("移除梯度", "remove-tier", `data-target="${i}"`) : ""}
    </fieldset>`;
  }).join("")}</div>
  ${!detail && c.type !== "quantity" ? smallAction("添加梯度", "add-tier") : ""}`;
}

export function basicFields(c: Campaign, stores: readonly CloudStore[], detail = false): string {
  const v = c.values;
  const choices = (name: string, label: string, options: Choice[]) => select(name, label, v[name], options, "data-cloud-conditional");
  const limit = (mode: string, name: string, title: string, units: string, step = "1") =>
    choices(mode, title, [["unlimited", "不限"], ["limited", "限制"]]) +
    (v[mode] === "limited" ? number(name, units, v[name], step) : "");
  const info = section("活动信息", grid(`<div class="cloud-full">${input("name", "名称", v.name, "text", 'required maxlength="200"')}</div>` +
    input("english", "活动标签（英语）", v.english, "text", 'required maxlength="50"') +
    input("chinese", "活动标签（中文）", v.chinese, "text", 'required maxlength="50"') +
    `<label class="cloud-full">详情<textarea name="description" maxlength="400">${esc(v.description)}</textarea></label>`));
  if (isPriced(c.type)) {
    const settings = c.type === "special" ? choices("specialThreshold", "金额门槛", [["none", "无金额门槛"], ["amount", "有金额门槛"]]) +
      (v.specialThreshold === "amount" ? number("minimum", "消费满（$）", v.minimum) : "") +
      limit("specialLimitMode", "specialLimit", "购买上限", "每笔订单最多购买件数") +
      choices("pricePriority", "优先购入商品规则", [["high", "优先购入折扣高的特价商品"], ["low", "优先购入折扣低的特价商品"]]) : "";
    return info + section("活动规则", grid(settings + addonField(c)) + storePricing(c, stores));
  }
  const settings =
    (c.type === "discount" ? choices("trigger", "规则设置", [["amount", "满金额折扣"], ["units", "满件数折扣"]]) : "") +
    (c.type === "gift" ? choices("crossProduct", "跨商品规则", [["different", "允许跨商品赠送"], ["same", "购买和赠送必须为同一商品"]]) : "") +
    (c.type === "quantity" ? number("discountUnits", "优惠件数", v.discountUnits, "1") +
      limit("quantityLimitMode", "quantityLimit", "优惠次数上限", "每笔订单最多参与次数") +
      choices("crossProduct", "跨商品规则", [["different", "购买商品可以是不同商品"], ["same", "购买商品必须是同一商品"]]) +
      choices("pricePriority", "折扣顺序", [["high", "优先折扣价格高的商品"], ["low", "优先折扣价格低的商品"]]) : "");
  return info + section("活动规则", grid(settings) + ruleRows(c, detail) +
    grid(c.type === "discount" ? limit("capMode", "cap", "满减上限", "最大折扣金额（$）", "0.01") : addonField(c))) +
    (c.type !== "gift" ? section("参与活动商品", scopeField("products", c.type === "amountGift" ? "商品门槛" : "商品范围", c.products)) : "");
}

function addonField(c: Campaign) {
  return select("addons", "商品子菜／小料计价规则", c.values.addons, [["excluded", "商品子菜价格和小料价格不参与优惠"], ["included", "商品子菜价格和小料价格参与优惠"]]);
}

export function timeFields(c: Campaign, stores: readonly CloudStore[], detail = false) {
  const v = c.values;
  const priced = isPriced(c.type);
  const hasStoreProducts = (key: string) => pricedProducts(c, pricingSource(c) === "center" ? "center" : key).length > 0;
  const visibleStores = detail ? stores.filter(store => c.stores.includes(store.id)) : stores;
  const week = weekdays.map((_, i) => String(i + 1));
  const month = Array.from({ length: 31 }, (_, i) => String(i + 1));
  return section("活动时间", grid(input("startDate", "开始日期", v.startDate, "date", "required") + input("endDate", "结束日期", v.endDate, "date", "required") +
    select("cycle", "活动周期", v.cycle, [["daily", "每天"], ["weekly", "每周"], ["monthly", "每月"]], "data-cloud-conditional") +
    select("timeMode", "活动时段", v.timeMode, [["all", "全天"], ["custom", "指定时间"]], "data-cloud-conditional")) +
    (v.cycle === "weekly" ? checkboxes("每周", "weekdays", week, c.weekdays, weekdays.map(day => "周" + day)) : "") +
    (v.cycle === "monthly" ? checkboxes("每月日期", "monthdays", month, c.monthdays) : "") +
    (v.timeMode === "custom" ? `<div class="cloud-slot-list">${c.slots.map((slot, i) => `<div class="cloud-slot-row">
      ${input(`slot.${i}.start`, "开始时间", slot.start, "time", "required")}
      ${input(`slot.${i}.end`, "结束时间", slot.end, "time", "required")}
      ${!detail && c.slots.length > 1 ? smallAction("移除时段", "remove-slot", `data-target="${i}"`) : ""}
    </div>`).join("")}${detail ? "" : smallAction("添加时段", "add-slot", c.slots.length >= maxTimeSlots ? "disabled" : "")}</div>` : "")) +
    section("参与门店", `<div class="cloud-table"><table><thead><tr>${detail ? "" : '<th><input type="checkbox" data-cloud-all-stores aria-label="选择全部门店"></th>'}<th>门店名</th><th>MID</th><th>地址</th><th>参与活动商品</th></tr></thead><tbody>
      ${visibleStores.map(store => `<tr>${detail ? "" : `<td><input type="checkbox" name="stores" value="${esc(store.id)}" aria-label="${esc(store.name)}" ${c.stores.includes(store.id) ? "checked" : ""} ${priced && !hasStoreProducts(store.id) ? "disabled" : ""}></td>`}
        <td>${esc(store.name)}</td><td>${esc(store.id)}</td><td>${esc(store.address)}</td><td>${priced && !hasStoreProducts(store.id) ? "未添加" : "已添加"}</td></tr>`).join("")}</tbody></table></div>`);
}

export function advancedFields(c: Campaign, _stores: readonly CloudStore[], detail = false) {
  const v = c.values;
  return section("适用渠道", `<div class="cloud-channel-grid">
    ${checkboxes("线下渠道", "channels", offline, c.channels)}${checkboxes("线上渠道", "channels", online, c.channels)}
    </div>` +
    checkboxes("订单类型", "orders", orderTypes, c.orders)) +
    section("参与用户与活动次数限制", grid(select("audience", "适用人群", v.audience, c.type === "member" ? [["members", "所有会员"]] : [["all", "所有食客"], ["members", "所有会员"]], "data-cloud-conditional") +
      (v.audience === "members"
        ? select("memberLimitMode", "每人参与次数", v.memberLimitMode || "unlimited", [["unlimited", "不限"], ["limited", "限制"]], "data-cloud-conditional") +
          (v.memberLimitMode === "limited" ? number("memberLimit", "每人最多次数", v.memberLimit, "1") : "") +
          select("dailyMemberLimitMode", "每日个人参与上限", v.dailyMemberLimitMode || "unlimited", [["unlimited", "不限"], ["limited", "限制"]], "data-cloud-conditional") +
          (v.dailyMemberLimitMode === "limited" ? number("dailyMemberLimit", "每日每人最多次数", v.dailyMemberLimit, "1") : "")
        : select("limitMode", "活动总次数", v.limitMode, [["unlimited", "不限"], ["limited", "限制"]], "data-cloud-conditional") +
          (v.limitMode === "limited" ? number("limit", "最多参与次数", v.limit, "1") : "")))) +
    section("支付设置", '<p>支付方式：现金、信用卡、礼品卡、会员余额、会员积分</p>' + checkboxes("可共用权益", "benefits", ["会员权益价"], c.benefits)) +
    (c.type === "discount" ? section("促销码", c.codes.map((code, i) => `<div class="cloud-inline">${input(`code.${i}`, `促销码 ${i + 1}`, code, "text", "required")}${detail ? "" : smallAction("移除", "remove-code", `data-target="${i}"`)}</div>`).join("") +
      (detail ? "" : smallAction("添加促销码", "add-code"))) : "");
}

export const renderStep = [basicFields, timeFields, advancedFields];
