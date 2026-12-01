import type { DemoOrder, DemoPayment, DemoRefund, DemoScenario, DemoScenarioScope } from "../demo-scenario-types";

export interface DemoOrderView extends DemoOrder {
  payments: DemoPayment[];
  refunds: DemoRefund[];
  storeName: string;
  employeeName: string;
}

function indexByOrder<T extends { orderId: string }>(records: Record<string, T>): Map<string, T[]> {
  const index = new Map<string, T[]>();
  for (const record of Object.values(records)) {
    const existing = index.get(record.orderId);
    if (existing) existing.push(record);
    else index.set(record.orderId, [record]);
  }
  return index;
}

function toView(scenario: DemoScenario, order: DemoOrder, payments: DemoPayment[], refunds: DemoRefund[]): DemoOrderView {
  return {
    ...order,
    storeName: scenario.storeProfiles[order.storeId].name,
    employeeName: scenario.employees[order.employeeId].name,
    payments,
    refunds,
  };
}

function matchesScope(order: DemoOrder, storeIds: ReadonlySet<string>, scope: DemoScenarioScope): boolean {
  return storeIds.has(order.storeId)
    && (!scope.fromDate || order.businessDate >= scope.fromDate)
    && (!scope.toDate || order.businessDate <= scope.toDate);
}

export function listDemoOrders(scenario: DemoScenario, scope: DemoScenarioScope): DemoOrderView[] {
  const stores = new Set(scope.storeIds);
  const payments = indexByOrder(scenario.payments);
  const refunds = indexByOrder(scenario.refunds);
  return Object.values(scenario.orders)
    .filter((order) => matchesScope(order, stores, scope))
    .map((order) => toView(scenario, order, payments.get(order.orderId) ?? [], refunds.get(order.orderId) ?? []))
    .sort((a, b) => b.placedAt.localeCompare(a.placedAt));
}

export function readDemoOrder(scenario: DemoScenario, orderId: string, scope: DemoScenarioScope): DemoOrderView | null {
  const order = scenario.orders[orderId];
  if (!order || !matchesScope(order, new Set(scope.storeIds), scope)) return null;
  return toView(
    scenario, order,
    Object.values(scenario.payments).filter((payment) => payment.orderId === orderId),
    Object.values(scenario.refunds).filter((refund) => refund.orderId === orderId),
  );
}
