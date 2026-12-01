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
  const scenario = generateDemoScenario({
    snapshot: org.getEnterpriseMerchantSnapshotForAuthorization(),
    scenarioId: "organization-verification", scenarioVersion: 1, anchorDate: "2026-12-01",
  });
  assert(Object.values(scenario.orders).every((order) =>
    !scenario.storeProfiles[order.storeId].archived || order.businessDate < scenario.metadata.anchorDate,
  ), "archived stores have no new business orders");
  layout.writeSidebarNavLayoutPreset("chain");
  scope.writeChainDataPerspective("group-hq");
  let verifiedBrands = 0;
  for (const { groupId } of chain.listMPlatformGroupsForMerchantBackend()) {
    chain.writeActiveMerchantGroupId(groupId);
    scope.writeScopeFilters({ brand: "", region: "", store: "" });
    const tree = chain.buildChainBrandOrgSnapshot(groupId)!;
    const brandOptions = scope.getScopedFilterOptions().brands.filter((option) => option.value);
    assert.deepEqual(brandOptions.map((option) => option.value), tree.brands.map((brand) => brand.merchantId));
    for (const brand of tree.brands) {
      const expected = brand.stores.map((store) => ({ value: store.storeId, labelZh: store.name, labelEn: store.name }));
      const options = scope.getScopedFilterOptions({ brand: brand.merchantId, region: "" }).stores;
      assert(options.length, `missing store for ${brand.merchantId}`);
      assert.deepEqual(options, expected);
      const storeIds = options.map((option) => option.value);
      assert(storeIds.every((id) => scenario.storeProfiles[id]), `missing business fixtures for ${brand.merchantId}: ${JSON.stringify(org.getEnterpriseMerchantSnapshotForAuthorization().stores.filter((store) => storeIds.includes(store.storeId) && !scenario.storeProfiles[store.storeId]).map((store) => [store.storeId,store.merchantId,store.linkedMerchantId,store.status]))}`);
      const campaigns = listDemoCampaignPerformance(scenario, { brandIds: [brand.merchantId], storeIds });
      assert(campaigns.length && campaigns.every((campaign) => campaign.brandId === brand.merchantId), "mounted stores have the selected brand's campaign");

      scope.writeScopeFilters({ brand: brand.merchantId, region: "", store: options[0].value });
      assert.deepEqual(scope.getScopedFilterOptions().stores, options);
      assert.deepEqual(JSON.parse(localStorage.getItem(metaKey)!).stores, options, "embedded pages receive the same options");
      assert.deepEqual(scope.resolveEffectiveScope().storeIds, [options[0].value]);
      assert.deepEqual(scope.resolveEffectiveScope().brandIds, [brand.merchantId], "shared MID preserves the chosen brand");
      verifiedBrands += 1;
    }
  }
  return verifiedBrands;
}

login.setAuthenticated(login.DEMO_LOGIN_ACCOUNT);
org.ensureBrandStoreDemoPresets();
const fresh = org.getEnterpriseMerchantSnapshotForAuthorization();
const freshBrands = verifyTopScope();
assert.equal(new Set(fresh.stores.map((store) => store.storeId)).size, fresh.stores.length);
const skewers = chain.buildChainBrandOrgSnapshot("group-zhangji-holdings")!.brands.find((brand) => brand.merchantId === "merchant-zhangji-skewers")!;
assert.deepEqual(new Set(skewers.stores.map((store) => store.storeId)), new Set(["M00000008", "M00000009"]));
assert.equal(new Set(skewers.stores.map((store) => store.name)).size, 2);

const prior = structuredClone(fresh);
delete prior.demoOrganizationStoresVersion;
prior.stores = prior.stores.filter((store) => store.merchantId !== "merchant-miju-select");
prior.stores.find((store) => store.storeId === "M00000001")!.name = "旧配置门店名";
prior.stores.find((store) => store.storeId === "M00000003")!.status = "archived";
localStorage.setItem(storageKey, JSON.stringify(prior));
const migrated = org.getEnterpriseMerchantSnapshotForAuthorization();
assert.equal(migrated.stores.filter((store) => store.merchantId === "merchant-miju-select").length, 2);
assert.equal(migrated.stores.find((store) => store.storeId === "M00000001")?.name, "旧配置门店名");
assert.equal(migrated.stores.find((store) => store.storeId === "M00000003")?.status, "archived");
assert.deepEqual(org.getEnterpriseMerchantSnapshotForAuthorization().stores, migrated.stores);
assert.equal(verifyTopScope(), freshBrands);

console.log(`PASS organization and embedded scope for ${freshBrands} brands, unique MIDs, and one-time migration`);
