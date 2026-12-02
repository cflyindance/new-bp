import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  load(url, context, nextLoad) {
    if (/\.(css|html|svg|png|txt)$/.test(url)) {
      return { format: "module", source: "export default '';", shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});

function createStorage(): Storage {
  const records = new Map<string, string>();
  return {
    get length() { return records.size; },
    getItem: (key) => records.get(key) ?? null,
    setItem: (key, value) => { records.set(key, value); },
    removeItem: (key) => { records.delete(key); },
    clear: () => { records.clear(); },
    key: (index) => [...records.keys()][index] ?? null,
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
const hardware = await import("../src/config/enterprise-hardware-store");
const login = await import("../src/auth/login");
const provider = await import("../src/auth/provider-access-runtime");

login.setAuthenticated(login.DEMO_LOGIN_ACCOUNT);
org.ensureBrandStoreDemoPresets();
const canonical = org.getEnterpriseMerchantSnapshotForAuthorization();
const added = canonical.stores.filter((store) => store.demoExpansionSlot != null);
assert(added.length > 0);

const snapshot = hardware.getEnterpriseHardwareSnapshot();
const devicesByStore = Map.groupBy(snapshot.devices, (device) => device.storeId);
const storesById = new Map(snapshot.stores.map((store) => [store.storeId, store]));
assert.equal(new Set(snapshot.devices.map((device) => device.uid)).size, snapshot.devices.length);
for (const store of added) {
  const devices = devicesByStore.get(store.storeId) ?? [];
  assert.equal(storesById.get(store.storeId)?.storeName, store.name);
  assert.equal(storesById.get(store.storeId)?.brandId, store.merchantId);
  assert.deepEqual(devices.map((device) => device.deviceType).sort(), ["kiosk", "payment", "pos", "printer"]);
  assert.equal(devices.find((device) => device.deviceType === "pos")?.deviceId, "device-" + store.storeId + "-pos");
}

const allowed = added[0];
const snapshotKey = "menusifu:enterprise-hardware-demo-v3";
const saved = JSON.parse(localStorage.getItem(snapshotKey)!);
const configured = { ...saved.devices[0], uid: "configured-payment", name: "Configured payment terminal", storeId: allowed.storeId };
saved.devices.push(configured);
const raw = JSON.stringify(saved);
localStorage.setItem(snapshotKey, raw);

const filter = { merchantId: allowed.merchantId, storeId: allowed.storeId, regionId: storesById.get(allowed.storeId)?.regionName };
const scoped = hardware.filterEnterpriseDevices(filter);
assert.equal(scoped.length, 4);
assert.deepEqual(scoped.find((device) => device.deviceType === "payment"), configured);
assert.equal(localStorage.getItem(snapshotKey), raw);

provider.installProviderAccessRuntime({
  active: () => true,
  canTarget: (brandId, storeId) => brandId === allowed.merchantId && storeId === allowed.storeId,
  canListBrand: (brandId) => brandId === allowed.merchantId,
  access: () => "view",
});
location.hash = "#/m-platform/hardware/devices";
assert.deepEqual(hardware.getEnterpriseStores().map((store) => store.storeId), [allowed.storeId]);
assert(hardware.getEnterpriseDevices().every((device) => device.storeId === allowed.storeId));

console.log("expanded hardware assets: " + added.length + " canonical MIDs, filtering, permission isolation and configured-device preservation");
