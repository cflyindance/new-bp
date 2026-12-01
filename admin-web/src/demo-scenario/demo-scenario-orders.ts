import { createSeededRandom, seedFromParts, stableDemoId } from "./demo-scenario-random";
import type { DemoCampaign, DemoEmployee, DemoOrder, DemoPayment, DemoProduct, DemoRefund, DemoStoreProduct, DemoStoreProfile, LocalBusinessDate } from "./demo-scenario-types";

export function calculateOrderMoney(input: { subtotalMinor: number; discountMinor: number; taxMinor: number; tipMinor: number; refundMinor: number }): number {
  return input.subtotalMinor - input.discountMinor + input.taxMinor + input.tipMinor - input.refundMinor;
}

export function generateOrders(input: {
  scenarioVersion: number; dates: LocalBusinessDate[]; stores: Record<string, DemoStoreProfile>; products: Record<string, DemoProduct>;
  storeProducts: Record<string, DemoStoreProduct>; employees: Record<string, DemoEmployee>; campaigns: Record<string, DemoCampaign>;
}): { orders: Record<string, DemoOrder>; payments: Record<string, DemoPayment>; refunds: Record<string, DemoRefund> } {
  const orders: Record<string, DemoOrder> = {};
  const payments: Record<string, DemoPayment> = {};
  const refunds: Record<string, DemoRefund> = {};
  for (const store of Object.values(input.stores)) {
    const sellable = Object.values(input.storeProducts).filter((item) => item.storeId === store.storeId && item.enabled);
    const staff = Object.values(input.employees).filter((employee) => employee.authorizedStoreIds.includes(store.storeId));
    const campaign = Object.values(input.campaigns).find((item) => item.brandId === store.brandId && item.storeIds.includes(store.storeId));
    const businessDates = store.archived ? input.dates.slice(0, -1) : input.dates;
    for (const date of businessDates) {
      const count = Math.max(1, Math.round(3 * store.volumeFactor));
      const isCurrentBusinessDate = date === input.dates.at(-1);
      for (let index = 0; index < count + (isCurrentBusinessDate ? 2 : 0); index += 1) {
        const status = index === count ? "open" : index === count + 1 ? "voided" : undefined;
        const random = createSeededRandom(seedFromParts(input.scenarioVersion, date, store.storeId, "orders", index));
        const selected = sellable[Math.floor(random() * sellable.length)];
        const product = input.products[selected.productId];
        const quantity = 1 + Math.floor(random() * 3);
        const subtotalMinor = selected.priceMinor * quantity;
        const useCampaign = Boolean(!status && campaign && random() < 0.35);
        const discountMinor = useCampaign ? Math.round(subtotalMinor * campaign!.discountBasisPoints / 10000) : 0;
        const taxMinor = Math.round((subtotalMinor - discountMinor) * product.taxRateBasisPoints / 10000);
        const tipMinor = Math.round((subtotalMinor - discountMinor) * (!status && random() < 0.65 ? 0.12 : 0));
        const refundMinor = !status && (isCurrentBusinessDate && index === 0 || random() < 0.04) ? Math.round(subtotalMinor * 0.5) : 0;
        const orderId = stableDemoId("order", store.storeId, date, index + 1);
        const employee = staff[index % staff.length];
        const payableMinor = calculateOrderMoney({ subtotalMinor, discountMinor, taxMinor, tipMinor, refundMinor });
        orders[orderId] = { orderId, ...(status && { status }), businessDate: date, placedAt: `${date}T${String(9 + index % 12).padStart(2, "0")}:15:00`, groupId: store.groupId, brandId: store.brandId, storeId: store.storeId, employeeId: employee.employeeId, campaignId: useCampaign ? campaign?.campaignId : undefined, items: [{ orderItemId: `${orderId}-item-1`, productId: product.productId, productName: product.name, quantity, unitPriceMinor: selected.priceMinor, lineTotalMinor: subtotalMinor }], subtotalMinor, discountMinor, taxMinor, tipMinor, refundMinor, payableMinor };
        if (status) continue;
        const paymentId = stableDemoId("payment", orderId, 1);
        const method = index === 1 ? "cash" : index === 2 ? "gift-card" : "card";
        payments[paymentId] = { paymentId, orderId, storeId: store.storeId, businessDate: date, method, amountMinor: payableMinor, status: refundMinor ? "refunded" : "captured" };
        if (refundMinor) {
          const refundId = stableDemoId("refund", orderId, 1);
          refunds[refundId] = { refundId, orderId, paymentId, storeId: store.storeId, businessDate: date, amountMinor: refundMinor };
        }
      }
    }
  }
  return { orders, payments, refunds };
}
