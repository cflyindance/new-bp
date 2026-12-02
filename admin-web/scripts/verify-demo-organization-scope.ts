import assert from "node:assert/strict";
import { generateDemoScenario } from "../src/demo-scenario/demo-scenario-generator";
import { listDemoCampaignPerformance } from "../src/demo-scenario/adapters/marketing-demo-adapter";
import { registerHooks } from "node:module";

registerHooks({
  load(url, context, nextLoad) {
    if (/\.(css|html|svg|png|txt)$/.test(url)) return { format: "module", source: "export default '';", shortCircuit: true };
    return nextLoad(url, context);
  },
});

function createStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() { return items.size; },
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => { items.set(key, value); },
    removeItem: (key) => { items.delete(key); },
    clear: () => { items.clear(); },
    key: (index) => [...items.keys()][index] ?? null,
  };
}

const location = { hash: "#/orders/all" };
Object.defineProperties(globalThis, {
  localStorage: { value: createStorage() },
  sessionStorage: { value: createStorage() },
  window: { value: Object.assign(new EventTarget(), { location }) },
  location: { value: location },
});

const org = await import("../src/config/enterprise-merchant-store");
const chain = await import("../src/config/merchant-chain-brand-sync");
const layout = await import("../src/config/sidebar-nav-order");
const scope = await import("../src/auth/session-scope");
const login = await import("../src/auth/login");
const storageKey = "menusifu:enterprise-merchants-v1";
const metaKey = "menusifu-scope-filter-meta";


function verifyTopScope() {
  const snapshot = org.getEnterpriseMerchantSnapshotForAuthorization();
  const scenario = generateDemoScenario({
    snapshot,
    scenarioId: "organization-verification", scenarioVersion: 1, anchorDate: "2026-12-01",
  });
  assert(Object.values(scenario.orders).every((order) =>
    !scenario.storeProfiles[order.storeId].archived || order.businessDate < scenario.metadata.anchorDate,
  ), "archived stores have no new business orders");
  const storesById = new Map(snapshot.stores.map((store) => [store.storeId, store]));
  const demoData = [
    ["products", Object.values(scenario.storeProducts)],
    ["employees", Object.values(scenario.employees)],
    ["orders", Object.values(scenario.orders)],
    ["payments", Object.values(scenario.payments)],
    ["shifts", Object.values(scenario.shifts)],
    ["attendance", Object.values(scenario.attendance)],
    ["payroll", Object.values(scenario.payrollEntries)],
    ["finance", Object.values(scenario.financeEntries)],
  ] as const;
  const coveredStores = demoData.map(([name, rows]) => ({ name, ids: new Set(rows.map((row) => row.storeId)) }));
  const brandNames = new Set<string>();
  const storeNames = new Set<string>();
  const storeOwners = new Map<string, string>();
  const nameKey = (value: string) => value.normalize("NFKC").trim().toLowerCase();
  layout.writeSidebarNavLayoutPreset("chain");
  scope.writeChainDataPerspective("group-hq");
  let verifiedBrands = 0;
  let expandedStores = 0;
  for (const { groupId } of chain.listMPlatformGroupsForMerchantBackend()) {
    chain.writeActiveMerchantGroupId(groupId);
    scope.writeScopeFilters({ brand: "", region: "", store: "" });
    const tree = chain.loadChainBrandOrgForContext();
    assert.equal(tree?.groupId, groupId);
    assert(tree);
    const brandOptions = scope.getScopedFilterOptions().brands.filter((option) => option.value);
    assert.deepEqual(brandOptions.map((option) => option.value), tree.brands.map((brand) => brand.merchantId));
    for (const option of brandOptions) {
      const key = nameKey(option.labelZh);
      assert(!brandNames.has(key), `duplicate top brand name: ${option.labelZh}`);
      brandNames.add(key);
    }
    for (const brand of tree.brands) {
      const expected = brand.stores.map((store) => ({ value: store.storeId, labelZh: store.name, labelEn: store.name }));
      const options = scope.getScopedFilterOptions({ brand: brand.merchantId, region: "" }).stores;
      assert.deepEqual(options, expected);
      const storeIds = options.map((option) => option.value);
      const expansion = storeIds.map((id) => storesById.get(id)).filter((store) =>
        store?.demoExpansionSlot != null && store.merchantId === brand.merchantId,
      );
      assert.deepEqual(expansion.map((store) => store?.demoExpansionSlot).sort(), [1, 2, 3, 4, 5], brand.merchantId);
      expandedStores += expansion.length;
      for (const option of options) {
        const key = nameKey(option.labelZh);
        assert(!storeNames.has(key), `duplicate top store name: ${option.labelZh}`);
        storeNames.add(key);
        assert(!storeOwners.has(option.value), `MID appears in multiple demo brands: ${option.value}`);
        storeOwners.set(option.value, brand.merchantId);
        const sourceStore = storesById.get(option.value);
        assert.equal(sourceStore?.merchantId, brand.merchantId);
        assert.equal(sourceStore?.name, option.labelZh);
        assert(scenario.storeProfiles[option.value], `missing business fixtures for ${option.value}`);
      }
      const campaigns = listDemoCampaignPerformance(scenario, { brandIds: [brand.merchantId], storeIds });
      assert(campaigns.length && campaigns.every((campaign) => campaign.brandId === brand.merchantId));
      const campaignStores = new Set(campaigns.flatMap((campaign) => campaign.storeIds));
      for (const store of expansion) {
        assert(store);
        assert(store.address && store.postalCode && (store.status === "preparing" || store.openedAt), `missing profile for ${store.storeId}`);
        assert(campaignStores.has(store.storeId), `missing promotion for ${store.storeId}`);
        for (const data of coveredStores) {
          assert(data.ids.has(store.storeId), `missing ${data.name} for ${store.storeId}`);
        }
      }

      scope.writeScopeFilters({ brand: brand.merchantId, region: "", store: options[0].value });
      assert.deepEqual(scope.getScopedFilterOptions().stores, options);
      assert.deepEqual(JSON.parse(localStorage.getItem(metaKey)!).stores, options, "embedded pages receive the same options");
      assert.deepEqual(scope.resolveEffectiveScope().storeIds, [options[0].value]);
      assert.deepEqual(scope.resolveEffectiveScope().brandIds, [brand.merchantId]);
      verifiedBrands += 1;
    }
  }
  return { verifiedBrands, expandedStores, visibleStores: storeOwners.size };
}

login.setAuthenticated(login.DEMO_LOGIN_ACCOUNT);
org.ensureBrandStoreDemoPresets();
const fresh = org.getEnterpriseMerchantSnapshotForAuthorization();
const freshResult = verifyTopScope();
assert.equal(new Set(fresh.stores.map((store) => store.storeId)).size, fresh.stores.length);
const skewers = fresh.stores.filter((store) => store.merchantId === "merchant-zhangji-skewers" && store.demoExpansionSlot == null);
assert.deepEqual(new Set(skewers.map((store) => store.storeId)), new Set(["M00000008", "M00000009"]));
assert.equal(new Set(skewers.map((store) => store.name)).size, 2);
const rawZhangji = chain.buildChainBrandOrgSnapshot("group-zhangji-holdings")!;
assert.equal(rawZhangji.brands.filter((brand) => brand.stores.some((store) => store.storeId === "M00000001")).length, 2,
  "the raw business relationship is preserved");

const prior = structuredClone(fresh);
delete prior.demoOrganizationStoresVersion;
delete prior.demoExpandedMerchantIds;
prior.stores = prior.stores.filter((store) => store.demoExpansionSlot == null && store.merchantId !== "merchant-miju-select");
prior.stores.find((store) => store.storeId === "M00000001")!.name = "旧配置门店名";
prior.stores.find((store) => store.storeId === "M00000003")!.status = "archived";
const legacyTenantId = prior.stores.find((store) => store.storeId === "M00000001")!.linkedMerchantId;
const legacyTenant = prior.merchants.find((merchant) => merchant.merchantId === legacyTenantId)!;
const customTenantId = prior.stores.find((store) => store.storeId === "M00000002")!.linkedMerchantId;
const customTenant = prior.merchants.find((merchant) => merchant.merchantId === customTenantId)!;
assert.notEqual(legacyTenantId, customTenantId);
legacyTenant.name = "张记火锅";
customTenant.name = "浦江火锅";
localStorage.setItem(storageKey, JSON.stringify(prior));
const migrated = org.getEnterpriseMerchantSnapshotForAuthorization();
assert.equal(migrated.merchants.find((merchant) => merchant.merchantId === legacyTenantId)?.name, "浦江火锅 2");
assert.equal(migrated.merchants.find((merchant) => merchant.merchantId === customTenantId)?.name, "浦江火锅");
assert.equal(migrated.stores.filter((store) => store.merchantId === "merchant-miju-select" && store.demoExpansionSlot != null).length, 5);
assert.equal(migrated.stores.find((store) => store.storeId === "M00000001")?.name, "旧配置门店名");
assert.equal(migrated.stores.find((store) => store.storeId === "M00000003")?.status, "archived");
assert.deepEqual(org.getEnterpriseMerchantSnapshotForAuthorization().stores, migrated.stores);
assert.deepEqual(verifyTopScope(), freshResult);

const revised = structuredClone(migrated);
const renamed = revised.stores.find((store) => store.demoExpansionSlot === 1)!;
const removed = revised.stores.find((store) => store.demoExpansionSlot === 2 && store.merchantId === renamed.merchantId)!;
renamed.name = "已编辑门店档案";
revised.stores = revised.stores.filter((store) => store.storeId !== removed.storeId);
localStorage.setItem(storageKey, JSON.stringify(revised));
const retained = org.getEnterpriseMerchantSnapshotForAuthorization();
assert.equal(retained.stores.find((store) => store.storeId === renamed.storeId)?.name, renamed.name);
assert(!retained.stores.some((store) => store.storeId === removed.storeId));
assert.equal(retained.stores.filter((store) => store.merchantId === renamed.merchantId && store.demoExpansionSlot != null).length, 4);

console.log(`PASS ${freshResult.verifiedBrands} unique brand names, ${freshResult.expandedStores} expanded stores and ${freshResult.visibleStores} unique visible stores; per-store fixtures, cross-page scopes and migration verified`);
