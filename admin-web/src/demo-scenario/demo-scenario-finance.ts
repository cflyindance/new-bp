import { stableDemoId } from "./demo-scenario-random";
import type { DemoFinanceEntry, DemoOrder, DemoPayrollEntry } from "./demo-scenario-types";

export function generateFinanceEntries(
  orders: Record<string, DemoOrder>,
  payroll: Record<string, DemoPayrollEntry>,
): Record<string, DemoFinanceEntry> {
  const entries: Record<string, DemoFinanceEntry> = {};
  const brandByStore = new Map<string, string>();
  for (const order of Object.values(orders)) {
    brandByStore.set(order.storeId, order.brandId);
    if (order.status) continue;
    const values: Array<[DemoFinanceEntry["kind"], number]> = [
      ["sale", order.subtotalMinor], ["discount", -order.discountMinor], ["tax", order.taxMinor], ["tip", order.tipMinor], ["refund", -order.refundMinor],
    ];
    values.forEach(([kind, amountMinor], index) => {
      const financeEntryId = stableDemoId("finance", order.orderId, index + 1);
      entries[financeEntryId] = { financeEntryId, storeId: order.storeId, brandId: order.brandId, businessDate: order.businessDate, kind, sourceId: order.orderId, amountMinor };
    });
  }
  for (const item of Object.values(payroll)) {
    const brandId = brandByStore.get(item.storeId);
    if (!brandId) continue;
    const financeEntryId = stableDemoId("finance", item.payrollEntryId, 1);
    entries[financeEntryId] = { financeEntryId, storeId: item.storeId, brandId, businessDate: item.businessDate, kind: "payroll", sourceId: item.payrollEntryId, amountMinor: -item.grossPayMinor };
  }
  return entries;
}
