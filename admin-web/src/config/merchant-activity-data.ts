import { demoAsOf } from './merchant-activity-demo';
import { createManagedActivityDemo, ACTIVITY_DEMO_STORE_MIDS } from './merchant-activity-managed-demo';
import { resolveOrders, type ActivityDataset, type ResolvedOrder } from './merchant-activity-domain';
import { getEnterpriseStoreList, listBuiltInDemoMerchantIds } from './enterprise-merchant-store';
import { ensureDemoScenario } from '../demo-scenario/demo-scenario-browser';

// Keep stable exported references: both entry points and open detail renderers share a snapshot.
export const activityDemoData: ActivityDataset = { asOf: demoAsOf(), timezone: 'Asia/Shanghai', stores: [], devices: [], bindings: [], orders: [] };
export const activityDemoOrders: ResolvedOrder[] = [];
let signature = '';
export function refreshActivityDemoData(): boolean {
  const rows = getEnterpriseStoreList({ allEnterprises: true });
  const registered = new Set(Object.values(ACTIVITY_DEMO_STORE_MIDS));
  const fixtureBrands = listBuiltInDemoMerchantIds();
  const identities = rows.filter(row => registered.has(row.store.storeId) || fixtureBrands.has(row.merchantId) && row.store.status !== 'archived').map(row => ({
    merchantId: row.merchantId, merchantName: row.merchantName, sharedDemo: fixtureBrands.has(row.merchantId),
    store: { storeId: row.store.storeId, merchantId: row.store.merchantId, name: row.store.name, openedAt: row.store.openedAt },
  })).sort((a, b) => a.store.storeId.localeCompare(b.store.storeId));
  const asOf = demoAsOf(), nextSignature = JSON.stringify([asOf, identities]);
  if (signature === nextSignature) return false;
  const sharedOrders = identities.some(row => !registered.has(row.store.storeId)) ? Object.values(ensureDemoScenario().orders) : [];
  const next = createManagedActivityDemo(identities, asOf, sharedOrders), orders = resolveOrders(next);
  Object.assign(activityDemoData, next);
  activityDemoOrders.splice(0, activityDemoOrders.length, ...orders);
  signature = nextSignature;
  return true;
}
