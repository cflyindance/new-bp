import { selectedBrandMenuDishesByLine } from "../config/brand-menu-structure-picker-ui";
import { cloudStatus, cloudTypes, isPriced, offline, online, priceCatalog, pricingSource, weekdays, type Campaign, type CloudStore, type ProductRule } from "./domain";
import { esc, pricedProducts } from "./form";

function section(title: string, content: string) {
  return `<section class="cloud-detail-section"><h2>${title}</h2>${content}</section>`;
}

function values(items: [string, string][]) {
  return `<dl class="cloud-details-grid">${items.map(([key, value]) => `<div><dt>${key}</dt><dd>${esc(value || "—")}</dd></div>`).join("")}</dl>`;
}

const dollars = (value?: string) => value ? "$" + value : "—";
const count = (value?: string) => value ? value + " 次" : "—";
const limit = (mode: string, value?: string) => mode === "limited" ? count(value) : "不限";
function scopeText(scope: ProductRule) {
  if (scope.mode === "all") return "全部商品";
  const items = selectedBrandMenuDishesByLine(scope.picked).map(dish => dish.dishName);
  return (scope.mode === "include" ? "指定商品" : "指定商品不参与") + (items.length ? " · " + items.join("、") : " · 未选择商品");
}

function table(headers: string[], rows: string[][]) {
  return `<div class="cloud-table"><table><thead><tr>${headers.map(label => `<th scope="col">${esc(label)}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(row => `<tr>${row.map(cell => `<td>${esc(cell || "—")}</td>`).join("")}</tr>`).join("") ||
      `<tr><td colspan="${headers.length}" class="cloud-empty">暂无记录</td></tr>`}</tbody></table></div>`;
}

function rules(c: Campaign, stores: readonly CloudStore[]) {
  const v = c.values;
  const addons = v.addons === "included" ? "子菜和小料价格参与优惠" : "子菜和小料价格不参与优惠";
  const priority = v.pricePriority === "high" ? "从高到低" : "从低到高";
  if (isPriced(c.type)) {
    const source = pricingSource(c);
    const sourceLabel = source === "center" ? "商品中心" : "门店本地菜单";
    const participatingStores = stores.filter(store => c.stores.includes(store.id));
    const applicable = source === "center" ? ["center"] : participatingStores.map(store => store.id);
    const rows = applicable.flatMap(key => pricedProducts(c, key).map(dish => [
      sourceLabel, dish.dishName, dollars(priceCatalog[dish.dishId]),
      dollars((key === "center" ? c.centerPricing : c.pricing[key])?.prices[`${dish.lineId}:${dish.dishId}`]),
      dish.lineName, key === "center" ? participatingStores.map(store => store.name).join("、") : participatingStores.find(store => store.id === key)?.name ?? "",
    ]));
    const config: [string, string][] = [["商品子菜／小料", addons]];
    if (c.type === "special") config.unshift(["金额门槛", v.specialThreshold === "amount" ? dollars(v.minimum) : "无金额门槛"],
      ["单笔订单可购买", v.specialLimitMode === "limited" ? (v.specialLimit || "—") + " 件" : "不限"],
      ["优先购入商品规则", v.pricePriority === "high" ? "优先购入折扣高的商品" : "优先购入折扣低的商品"]);
    return section("活动规则", values(config) + table(["商品来源", "商品名称", "售价", c.type === "special" ? "优惠特价" : "会员价", "点餐渠道", "参与门店"], rows));
  }
  const qtyTrigger = c.type === "gift" || c.type === "quantity" || (c.type === "discount" && v.trigger === "units");
  const config: [string, string][] = [];
  if (c.type === "discount") config.push(["规则设置", qtyTrigger ? "满件数折扣" : "满金额折扣"],
    ["满减上限", v.capMode === "limited" ? dollars(v.cap) : "不限"]);
  if (c.type !== "gift") config.push([c.type === "amountGift" ? "商品门槛" : "参与活动商品", scopeText(c.products)]);
  if (c.type !== "discount") config.push(["商品子菜／小料", addons]);
  if (c.type === "gift") config.push(["跨商品规则", v.crossProduct === "same" ? "购买和赠送必须为同一商品" : "允许跨商品赠送"]);
  if (c.type === "quantity") config.push(["跨商品规则", v.crossProduct === "same" ? "购买商品必须是同一商品" : "购买商品可以是不同商品"],
    ["折扣顺序", priority], ["优惠次数上限", limit(v.quantityLimitMode, v.quantityLimit)]);
  const rows = c.tiers.map(tier => {
    const threshold = tier.threshold ? qtyTrigger ? tier.threshold + " 件" : dollars(tier.threshold) : "—";
    const discount = c.type === "discount" ? (tier.method === "percent" ? (tier.amount ? tier.amount + "%" : "—") : dollars(tier.amount))
      : c.type === "quantity" ? `${v.discountUnits || "—"} 件各减 ${tier.amount || "—"}%`
        : (tier.amount || "—") + " 件";
    if (c.type === "gift") return [threshold, scopeText(tier.buy), discount, v.crossProduct === "same" ? "与购买商品相同" : scopeText(tier.reward), dollars(tier.surcharge)];
    if (c.type === "amountGift") return [threshold, discount, scopeText(tier.reward), dollars(tier.surcharge)];
    return [threshold, discount];
  });
  const headers = c.type === "gift" ? ["购买件数", "购买商品", "赠送件数", "赠送商品", "赠品加价"]
    : c.type === "amountGift" ? ["门槛条件", "赠送件数", "赠送商品", "赠品加价"] : ["门槛条件", "优惠福利"];
  return section("活动规则", values(config) + table(headers, rows));
}

function schedule(c: Campaign) {
  const v = c.values;
  const week = c.weekdays.map(day => weekdays[Number(day) - 1]).filter(Boolean).map(day => "周" + day).join("、");
  const cycle = v.cycle === "weekly" ? "每周" + (week ? " · " + week : "") :
    v.cycle === "monthly" ? "每月" + (c.monthdays.length ? " · " + c.monthdays.join("、") + " 日" : "") : "每天";
  const time = v.timeMode === "custom"
    ? c.slots.map(slot => [slot.start, slot.end].filter(Boolean).join("–")).filter(Boolean).join("、")
    : "全天";
  return { cycle, time };
}

export function renderCloudSubmission(c: Campaign, stores: readonly CloudStore[]): string {
  const v = c.values;
  const participating = stores.filter(store => c.stores.includes(store.id));
  const { cycle, time } = schedule(c);
  let offer: string[];
  if (isPriced(c.type)) {
    const center = pricingSource(c) === "center";
    const priceLabel = c.type === "special" ? "特价" : "会员价";
    offer = (center ? ["center"] : participating.map(store => store.id)).flatMap(key => {
      const prices = (center ? c.centerPricing : c.pricing[key])?.prices;
      const storeLabel = center ? "" : (stores.find(store => store.id === key)?.name ?? key) + " · ";
      return pricedProducts(c, key).map(dish => `${storeLabel}${dish.dishName}（${dish.lineName}）${priceLabel} ${dollars(prices?.[`${dish.lineId}:${dish.dishId}`])}`);
    });
    if (c.type === "special" && v.specialThreshold === "amount") offer.unshift(`消费满 ${dollars(v.minimum)}`);
    if (c.type === "special" && v.specialLimitMode === "limited") offer.push(`每笔订单最多购买 ${v.specialLimit} 件`);
  } else {
    offer = c.tiers.map(tier => {
      const byQuantity = c.type === "gift" || c.type === "quantity" || v.trigger === "units";
      const threshold = byQuantity ? `买 ${tier.threshold} 件` : `消费满 ${dollars(tier.threshold)}`;
      if (c.type === "discount") return `${threshold} 减 ${tier.method === "percent" ? tier.amount + "%" : dollars(tier.amount)}`;
      if (c.type === "quantity") return `${threshold}，其中 ${v.discountUnits} 件各减 ${tier.amount}%`;
      const sameProduct = c.type === "gift" && v.crossProduct === "same";
      const buy = c.type === "gift" ? `（${scopeText(tier.buy)}）` : "";
      const reward = sameProduct ? "与购买商品相同" : scopeText(tier.reward);
      const fee = Number(tier.surcharge) > 0 ? `，赠品加价 ${dollars(tier.surcharge)}` : "";
      return `${threshold}${buy}，赠 ${tier.amount} 件（${reward}）${fee}`;
    });
  }
  if (c.type === "discount" && v.capMode === "limited") offer.push(`最高减免 ${dollars(v.cap)}`);
  if (c.type === "quantity" && v.quantityLimitMode === "limited") offer.push(`每笔订单最多参与 ${v.quantityLimit} 次`);
  const fields: [string, string | string[]][] = [
    ["活动名称", v.name],
    ["促销类型", cloudTypes[c.type][0]],
    ["优惠规则", offer],
  ];
  if (!isPriced(c.type) && c.type !== "gift") fields.push(["商品范围", scopeText(c.products)]);
  fields.push(
    ["生效时间", `${v.startDate} 至 ${v.endDate} · ${cycle} · ${time}`],
    ["参与门店", `${participating.length} 家 · ${participating.map(store => store.name).join("、")}`],
    ["适用渠道", c.channels.join("、")],
    ["订单类型", c.orders.join("、")],
    ["适用人群", v.audience === "members" ? "所有会员" : "所有食客"],
    ["提交后状态", cloudStatus({ ...c, lifecycle: "published" })],
  );
  return `<dl class="cloud-publish-review">${fields.map(([label, value]) => `
    <div><dt>${label}</dt><dd>${Array.isArray(value) ? value.map(line => `<span>${esc(line)}</span>`).join("") : esc(value)}</dd></div>`).join("")}</dl>`;
}

export function renderCloudDetail(c: Campaign, stores: readonly CloudStore[]) {
  const v = c.values;
  const participatingStores = stores.filter(store => c.stores.includes(store.id));
  const { cycle, time } = schedule(c);
  const audience: [string, string][] = v.audience === "members" ? [["适用人群", "所有会员"],
    ["每人参与次数", limit(v.memberLimitMode, v.memberLimit)], ["每日个人参与上限", limit(v.dailyMemberLimitMode, v.dailyMemberLimit)]]
    : [["适用人群", "所有食客"], ["活动总次数", limit(v.limitMode, v.limit)]];
  return section("活动信息", values([["名称", v.name], ["详情", v.description], ["活动标签（英语）", v.english], ["活动标签（中文）", v.chinese]])) +
    rules(c, stores) + section("活动时间", values([["开始日期", v.startDate], ["结束日期", v.endDate], ["活动周期", cycle],
      ["活动时段", time]])) +
    section("参与门店", table(["门店名", "MID", "地址", "参与活动商品"], participatingStores.map(store => [store.name, store.id, store.address,
      isPriced(c.type) ? (pricedProducts(c, pricingSource(c) === "center" ? "center" : store.id).length + " 件") : "已添加"]))) +
    section("适用渠道", values([["线下渠道", c.channels.filter(channel => offline.includes(channel)).join("、")],
      ["线上渠道", c.channels.filter(channel => online.includes(channel)).join("、")], ["订单类型", c.orders.join("、")]])) +
    section("参与用户与活动次数限制", values(audience)) +
    section("支付设置", values([["支付方式", "现金、信用卡、礼品卡、会员余额、会员积分"], ["可共用权益", c.benefits.join("、") || "无"]])) +
    (c.type === "discount" ? section("促销码", values([["促销码", c.codes.filter(Boolean).join("、")]])) : "");
}
