import { resolveEffectiveScope, toDemoScenarioScope, type EffectiveScope } from "../auth/effective-scope-api";
import { getScopedFilterOptions, readScopeFilters, usesInPageStorePicker, writeScopeFilters } from "../auth/session-scope";
import { listDemoFinanceEntries } from "../demo-scenario/adapters/finance-demo-adapter";
import { listDemoStoreProducts, readDemoStoreMenu } from "../demo-scenario/adapters/product-demo-adapter";
import { ensureDemoScenario, isMerchantDemoAccount } from "../demo-scenario/demo-scenario-browser";
import { getUiLocale, t } from "../i18n";
import { renderPageStoreFilter } from "../ui/page-store-filter";
import { formatUsd } from "./order-list-amounts";
import { readTeamRosterPeople, rosterEmployeeMatchesStores } from "./team-employee-roster-scope";

const PRODUCT_PATHS = new Set(["/brand-products/products", "/brand-menu/menus", "/menu/store-menu", "/menu/store-products"]);
const REPORT_PATHS = new Set(["/reports/revenue", "/reports/sales/orders", "/reports/sales/payments", "/reports/sales/discounts", "/reports/products/ranking"]);

const escape = (value: string | number) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[character]!));

let allStoresScopeKey: string | null = null;

function commerceScopeKey(scope: EffectiveScope): string {
  return JSON.stringify([scope.groupId, scope.perspective, scope.brandIds, scope.filters.store]);
}

function allStoresSelected(scope: EffectiveScope): boolean {
  if (allStoresScopeKey !== commerceScopeKey(scope)) allStoresScopeKey = null;
  return allStoresScopeKey !== null;
}

export function readDemoCommerceScope() {
  const scope = resolveEffectiveScope();
  return toDemoScenarioScope(allStoresSelected(scope) ? resolveEffectiveScope({ store: "" }) : scope);
}

export function renderDemoCommerceStoreFilter(): string {
  if (!usesInPageStorePicker()) return "";
  const stores = getScopedFilterOptions().stores.filter((item) => item.value);
  if (stores.length < 2) return "";
  const scope = resolveEffectiveScope();
  const selected = allStoresSelected(scope) ? "" : scope.filters.store;
  const en = getUiLocale() === "en";
  const options = [`<option value="">${en ? "All stores" : "全部门店"}</option>`, ...stores.map((store) => {
    const label = en ? store.labelEn : store.labelZh;
    return `<option value="${escape(store.value)}"${store.value === selected ? " selected" : ""}>${escape(label)}</option>`;
  })];
  return renderPageStoreFilter(options.join(""), { label: t("header.scopeStoreAria"), attributes: "data-demo-commerce-store-filter" });
}

export function bindDemoCommerceStoreFilter(remount: () => void): void {
  document.querySelector<HTMLSelectElement>("[data-demo-commerce-store-filter]")?.addEventListener("change", (event) => {
    const select = event.currentTarget as HTMLSelectElement;
    if (!select.value) {
      allStoresScopeKey = commerceScopeKey(resolveEffectiveScope());
      remount();
      return;
    }
    allStoresScopeKey = null;
    const filters = readScopeFilters();
    if (filters.store === select.value) {
      remount();
    } else {
      writeScopeFilters({ ...filters, store: select.value });
    }
  });
}

function renderRows(headers: string[], rows: Array<Array<string | number>>, en: boolean): string {
  const entries = rows.map((row) => `<tr class="border-b border-border">${row.map((value) => `<td class="whitespace-nowrap px-4 py-3">${escape(value)}</td>`).join("")}</tr>`);
  return `<section data-demo-commerce-page class="flex min-w-0 flex-col gap-3">
    <div>${renderDemoCommerceStoreFilter()}</div>
    <div class="overflow-x-auto rounded-lg border border-border">
      <table class="w-full text-left text-sm"><thead class="bg-muted/40"><tr>${headers.map((name) => `<th scope="col" class="whitespace-nowrap px-4 py-3">${escape(name)}</th>`).join("")}</tr></thead>
      <tbody>${entries.join("") || `<tr><td colspan="${headers.length}" class="px-4 py-8 text-center text-muted-foreground">${en ? "No records" : "暂无记录"}</td></tr>`}</tbody></table>
    </div>
  </section>`;
}

export function renderDemoCommercePage(path: string): string | null {
  if (!isMerchantDemoAccount() || !PRODUCT_PATHS.has(path) && !REPORT_PATHS.has(path)) return null;
  const en = getUiLocale() === "en";
  const scenario = ensureDemoScenario();
  const scope = readDemoCommerceScope();
  const money = (minor: number) => formatUsd(minor / 100);
  const storeName = (storeId: string) => scenario.storeProfiles[storeId]?.name ?? storeId;
  const allowed = new Set(scope.storeIds);
  if (PRODUCT_PATHS.has(path)) {
    const menu = path === "/brand-menu/menus" || path === "/menu/store-menu";
    const isBrandCatalog = path === "/brand-products/products";
    const products = menu ? readDemoStoreMenu(scenario, scope) : listDemoStoreProducts(scenario, scope);
    if (isBrandCatalog) {
      const unique = [...new Map(products.map((product) => [product.productId, product])).values()];
      const selectedBrand = scope.brandIds.length === 1 ? scenario.brandTemplates[scope.brandIds[0]] : undefined;
      return renderRows(en ? ["Brand", "Product", "Base price"] : ["品牌", "商品", "基础价格"],
        unique.map((item) => [selectedBrand?.name ?? scenario.brandTemplates[item.brandId].name, item.name, money(scenario.brandTemplates[item.brandId].basePrices[item.productId])]), en);
    }
    return renderRows(
      en ? ["Store", "Product", "Price", "Status", "Stock"] : ["门店", "商品", "售价", "状态", "库存"],
      products.map((item) => [storeName(item.storeId), item.name, money(item.priceMinor), item.enabled ? (en ? "Active" : "在售") : (en ? "Inactive" : "停售"), item.inventory ?? "—"]), en,
    );
  }

  const orders = Object.values(scenario.orders).filter((order) => allowed.has(order.storeId) && !order.status);
  if (path === "/reports/sales/orders") {
    return renderRows(en ? ["Order", "Store", "Business date", "Collected"] : ["订单号", "门店", "营业日期", "实收金额"],
      orders.slice().sort((a, b) => b.placedAt.localeCompare(a.placedAt)).map((order) => [order.orderId, storeName(order.storeId), order.businessDate, money(order.payableMinor)]), en);
  }
  if (path === "/reports/sales/payments") {
    const methods = en ? { cash: "Cash", card: "Card", "gift-card": "Gift card" } : { cash: "现金", card: "银行卡", "gift-card": "礼品卡" };
    const payments = Object.values(scenario.payments).filter((payment) => allowed.has(payment.storeId)).sort((a, b) => b.businessDate.localeCompare(a.businessDate));
    return renderRows(en ? ["Order", "Store", "Date", "Payment method", "Collected"] : ["订单号", "门店", "日期", "支付方式", "实收金额"],
      payments.map((payment) => [payment.orderId, storeName(payment.storeId), payment.businessDate, methods[payment.method], money(payment.amountMinor)]), en);
  }
  if (path === "/reports/sales/discounts") {
    return renderRows(en ? ["Order", "Store", "Campaign", "Discount"] : ["订单号", "门店", "活动", "优惠金额"],
      orders.filter((order) => order.discountMinor && order.campaignId).sort((a, b) => b.placedAt.localeCompare(a.placedAt))
        .map((order) => [order.orderId, storeName(order.storeId), scenario.campaigns[order.campaignId!].name, money(order.discountMinor)]), en);
  }
  if (path === "/reports/products/ranking") {
    const ranking = new Map<string, { name: string; quantity: number; subtotal: number }>();
    for (const order of orders) for (const item of order.items) {
      const totals = ranking.get(item.productId) ?? { name: item.productName, quantity: 0, subtotal: 0 };
      totals.quantity += item.quantity;
      totals.subtotal += item.lineTotalMinor;
      ranking.set(item.productId, totals);
    }
    return renderRows(en ? ["Product", "Quantity sold", "Gross sales"] : ["商品", "销量", "销售额"],
      [...ranking.values()].sort((a, b) => b.quantity - a.quantity).map((row) => [row.name, row.quantity, money(row.subtotal)]), en);
  }

  const totals = new Map(scope.storeIds.filter((id) => scenario.storeProfiles[id]).map((id) => [id, {
    sale: 0, discount: 0, tax: 0, tip: 0, refund: 0, payroll: 0, settlement: 0,
  }]));
  for (const entry of listDemoFinanceEntries(scenario, scope)) {
    const store = totals.get(entry.storeId);
    if (store) store[entry.kind] += entry.amountMinor;
  }
  return renderRows(en ? ["Store", "Gross sales", "Discounts", "Tax", "Tips", "Refunds", "Net collected"] : ["门店", "销售额", "优惠", "税费", "小费", "退款", "实收"],
    [...totals].map(([id, row]) => [storeName(id), money(row.sale), money(-row.discount), money(row.tax), money(row.tip), money(-row.refund),
      money(row.sale + row.discount + row.tax + row.tip + row.refund)]), en);
}


export function readDemoDashboardValues(): string[] {
  if (!isMerchantDemoAccount()) return [];
  const scenario = ensureDemoScenario();
  const scope = toDemoScenarioScope();
  const storeIds = new Set(scope.storeIds);
  const today = scenario.metadata.anchorDate;
  const settled = Object.values(scenario.orders).filter((order) => {
    return !order.status && order.businessDate === today && storeIds.has(order.storeId);
  });
  const collected = settled.reduce((total, order) => total + order.payableMinor, 0);
  const options = getScopedFilterOptions().stores.filter((store) => storeIds.has(store.value));
  const staff = readTeamRosterPeople().filter((employee) => rosterEmployeeMatchesStores(employee, options)).length;
  return [formatUsd(collected / 100), String(settled.length), String(staff)];
}
