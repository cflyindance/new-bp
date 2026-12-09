import { regionDescendants, regionPath } from './brand-region-tree';
import {resolveStoreBusinessStatus,type StoreBusinessResult} from './store-business-status';
import {readStoreBusinessFacts} from './store-business-facts';
import {DEMO_LOGIN_ACCOUNT,getAuthenticatedEmail} from '../auth/login';
import {validateBrandBasicInfo,validateBrandCreationFields} from './brand-create-validation';
import {currentMAccess} from '../permissions/m-platform-store';
import {mPageKey,mActionKey} from '../permissions/m-platform-catalog';
import {providerScopeActive,providerTargetAllowed,providerBrandListed,assertProviderTarget} from '../auth/provider-access-runtime';
import {fillBrandStoreDemoPresets} from './brand-store-demo-presets';
import { lifecycleDemoStoreTenantName, listLifecycleDemoBrandIds, listLifecycleDemoStoreTenantIds } from './brand-lifecycle-demo';
import {listCustomBusinessTypes} from './enterprise-platform-preset-store';
import { serviceStatus,serviceLabel } from './brand-service-policy';
import { brandMenuChoices } from './brand-menu-choices';
import { brandMenuRouteVersion } from './enterprise-merchant-services';
import { centerKeysForRaw } from './brand-menu-catalog';
/**
 * M 平台 · 入驻品牌 · 演示数据与查询
 */
import { PLATFORM_PRESET_BUILTIN_BUSINESS_TYPES } from "./platform-preset-catalog";
import { FOH_LINE_NAV_ORDER, fohLineNavLabel } from "./foh-settings-line-scope";
import type { ProductLineId } from "./platform-preset-catalog";
import {
  seedMerchantPresetsFromEnterprise,
  syncEnterprisePresetsToMerchant,
  type EnterpriseToMerchantSyncResult,
} from "./platform-preset-enterprise-sync";
import {
  brandCapabilityCeilingKeys,
  inheritedPaidBrandMenuKeys,
  buildMerchantServiceTreeIndex,
  isPaidServiceModuleId,
  brandStoreSelectableCeiling,
  brandStorePerspectiveCeiling,
  migrateLegacyMerchantServices,
  resolveMerchantServiceProductLine,
  serviceSelectionsToSubscriptions,
  storeSelectionsToEnabledKeys,
} from "./enterprise-merchant-services";
import { formatBid, generateNextBid, generateNextMid, isMidFormat, migrateLegacyStoreIdToMid, normalizeBid } from "./enterprise-merchant-bid";
import {
  type CreateMerchantInput,
  type EnterpriseGroup,
  type CreateGroupInput,
  type UpdateGroupInput,
  type GroupFilter,
  type EnterpriseMerchant,
  type EnterpriseMerchantSnapshot,
  type MerchantCapabilitySnapshot,
  type StoreCapabilitySnapshot,
  type UpdateStoreCapabilityInput,
  type MerchantChangeLogEntry,
  type MerchantFilter,
  type MerchantOrgBrand,
  type MerchantOrgRegion,
  type MerchantOrgStore,
  type MerchantOrgStoreStatus,
  type MerchantStatus,
  type MerchantImpersonationLog,
  type MerchantProvisioningRequest,
  type PosStoreProvisioningRequest,
  type MerchantReportSummary,
  type MerchantSlaMetrics,
  type MerchantTodoItem,
  type MountMerchantStoreInput,
  type RenewMerchantContractInput,
  type SubmitPosStoreRequestInput,
  type SubmitProvisioningRequestInput,
  type UpdateMerchantCapabilityInput,
  type CrmContractStatus,
  type MerchantLicenseStatus,
  type MerchantOrgType,
  type EnterpriseTenant,
  type EnterpriseStoreListFilter,
  type EnterpriseStoreListRow,
} from "./enterprise-merchant-types";
import {
  DEFAULT_ENTERPRISE_ID,
  DEMO_ENTERPRISES,
  readActiveEnterpriseId,
} from "./enterprise-merchant-enterprise-context";

const SNAPSHOT_CHANGED_EVENT = "menusifu:enterprise-merchant-snapshot-changed";

let cachedSnapshot: EnterpriseMerchantSnapshot | null = null;
let snapshotReadDepth = 0;
const deferredChainBrandOrgSyncGroupIds = new Set<string>();

function notifyChainBrandOrgSync(groupId: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("menusifu:chain-brand-org-changed", {
      detail: { groupId },
    }),
  );
}

function deferChainBrandOrgSync(groupId: string): void {
  deferredChainBrandOrgSyncGroupIds.add(groupId);
}

function flushDeferredChainBrandOrgSyncs(): void {
  if (typeof window === "undefined" || deferredChainBrandOrgSyncGroupIds.size === 0) return;
  const groupIds = [...deferredChainBrandOrgSyncGroupIds];
  deferredChainBrandOrgSyncGroupIds.clear();
  queueMicrotask(() => {
    for (const groupId of groupIds) notifyChainBrandOrgSync(groupId);
  });
}

function notifyChainBrandOrgSyncForMerchant(merchantId: string): void {
  const merchant = cachedSnapshot?.merchants.find((m) => m.merchantId === merchantId)
    ?? readSnapshot().merchants.find((m) => m.merchantId === merchantId);
  if (merchant?.groupId) notifyChainBrandOrgSync(merchant.groupId);
}

const STORAGE_KEY = "menusifu:enterprise-merchants-v1";
const DEMO_ENTERPRISE_ID = DEFAULT_ENTERPRISE_ID;
const NA_ENTERPRISE_ID = "enterprise-na-partner";
const DEMO_OPERATOR = "hq.admin@menusifu.cn";
const CLOSING_COOLDOWN_DAYS = 30;

/** 米聚 Enterprise 默认集团 */
export const DEFAULT_MIJU_GROUP_ID = "group-miju-holdings";

function nowIso(): string {
  return new Date().toISOString();
}

function genId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function slugCode(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, 24);
}

function activeEnterpriseId(): string {
  return readActiveEnterpriseId();
}

function resolveGroupEnterpriseId(enterpriseId?: string): string {
  return enterpriseId ?? activeEnterpriseId();
}

function buildMijuDefaultGroup(): EnterpriseGroup {
  const t = "2025-08-01T00:00:00.000Z";
  return {
    groupId: DEFAULT_MIJU_GROUP_ID,
    enterpriseId: DEMO_ENTERPRISE_ID,
    name: "米聚集团",
    code: "miju-holdings",
    description: "米聚餐饮集团默认组织",
    status: "active",
    createdAt: t,
    updatedAt: nowIso(),
  };
}

function buildSeedGroups(): EnterpriseGroup[] {
  const t = "2025-08-01T00:00:00.000Z";
  const miju = DEMO_ENTERPRISE_ID;
  return [
    buildMijuDefaultGroup(),
    {
      groupId: "group-zhangji-holdings",
      enterpriseId: miju,
      name: "张记餐饮集团",
      code: "zhangji-holdings",
      description: "张记火锅及旗下门店品牌",
      status: "active",
      createdAt: t,
      updatedAt: nowIso(),
    },
    {
      groupId: "group-tea-holdings",
      enterpriseId: miju,
      name: "茶语集团",
      code: "tea-holdings",
      description: "茶饮连锁品牌组合",
      status: "active",
      createdAt: t,
      updatedAt: nowIso(),
    },
    {
      groupId: "group-menusifu-cn",
      enterpriseId: miju,
      name: "MenuSifu 中国演示集团",
      code: "menusifu-cn-demo",
      description: "国内演示与到期场景品牌",
      status: "active",
      createdAt: t,
      updatedAt: nowIso(),
    },
    {
      groupId: "group-sakura-holdings",
      enterpriseId: NA_ENTERPRISE_ID,
      name: "Sakura Holdings",
      code: "sakura-holdings",
      description: "北美日料连锁",
      status: "active",
      createdAt: t,
      updatedAt: nowIso(),
    },
    {
      groupId: "group-burger-holdings",
      enterpriseId: NA_ENTERPRISE_ID,
      name: "Burger Co. Holdings",
      code: "burger-holdings",
      status: "active",
      createdAt: t,
      updatedAt: nowIso(),
    },
  ];
}

function ensureMijuDefaultGroup(snapshot: EnterpriseMerchantSnapshot): boolean {
  const existing = snapshot.groups.find((g) => g.groupId === DEFAULT_MIJU_GROUP_ID);
  if (existing) {
    if (existing.enterpriseId !== DEMO_ENTERPRISE_ID) {
      existing.enterpriseId = DEMO_ENTERPRISE_ID;
      existing.updatedAt = nowIso();
      return true;
    }
    return false;
  }
  snapshot.groups.unshift(buildMijuDefaultGroup());
  return true;
}

const BRANDS_PER_GROUP = 5;

type GroupBrandFillerSpec = {
  merchantId: string;
  name: string;
  code: string;
  orgType?: MerchantOrgType;
};

/** 各集团种子品牌（与已有 curated 品牌合并后凑满 BRANDS_PER_GROUP） */
const GROUP_BRAND_FILLERS: Record<string, GroupBrandFillerSpec[]> = {
  [DEFAULT_MIJU_GROUP_ID]: [
    { merchantId: "merchant-miju-select", name: "米聚甄选", code: "miju-select", orgType: "chain" },
    { merchantId: "merchant-miju-bistro", name: "米聚小馆", code: "miju-bistro", orgType: "single-store" },
    { merchantId: "merchant-miju-tea", name: "米聚茶语", code: "miju-tea", orgType: "single-store" },
    { merchantId: "merchant-miju-express", name: "米聚快餐", code: "miju-express", orgType: "chain" },
    { merchantId: "merchant-miju-bakery", name: "米聚烘焙", code: "miju-bakery", orgType: "single-store" },
  ],
  "group-zhangji-holdings": [
    { merchantId: "merchant-zhangji-skewers", name: "张记串串", code: "zhangji-skewers", orgType: "chain" },
  ],
  "group-tea-holdings": [
    { merchantId: "merchant-tea-fresh", name: "茶语鲜果", code: "tea-fresh", orgType: "single-store" },
    { merchantId: "merchant-tea-light", name: "茶语轻食", code: "tea-light", orgType: "single-store" },
    { merchantId: "merchant-tea-coffee", name: "茶语咖啡", code: "tea-coffee", orgType: "single-store" },
    { merchantId: "merchant-tea-lab", name: "茶语工坊", code: "tea-lab", orgType: "chain" },
  ],
  "group-menusifu-cn": [
    { merchantId: "merchant-menusifu-cn-2", name: "米聚智餐", code: "menusifu-cn-2", orgType: "single-store" },
    { merchantId: "merchant-smart-kitchen", name: "智餐云厨", code: "smart-kitchen", orgType: "chain" },
  ],
  "group-sakura-holdings": [
    { merchantId: "merchant-sakura-ramen", name: "Sakura Ramen", code: "sakura-ramen", orgType: "chain" },
    { merchantId: "merchant-sakura-bento", name: "Sakura Bento", code: "sakura-bento", orgType: "single-store" },
    { merchantId: "merchant-sakura-izakaya", name: "Sakura Izakaya", code: "sakura-izakaya", orgType: "chain" },
    { merchantId: "merchant-sakura-express", name: "Sakura Express", code: "sakura-express", orgType: "single-store" },
  ],
  "group-burger-holdings": [
    { merchantId: "merchant-burger-east", name: "Burger Co. East", code: "burger-east", orgType: "chain" },
    { merchantId: "merchant-burger-south", name: "Burger Co. South", code: "burger-south", orgType: "chain" },
    { merchantId: "merchant-burger-downtown", name: "Burger Co. Downtown", code: "burger-downtown", orgType: "single-store" },
    { merchantId: "merchant-burger-airport", name: "Burger Co. Airport", code: "burger-airport", orgType: "single-store" },
  ],
};

function buildSyntheticMerchant(group: EnterpriseGroup, spec: GroupBrandFillerSpec): EnterpriseMerchant {
  const t = "2025-08-01T00:00:00.000Z";
  const isNa = group.enterpriseId === NA_ENTERPRISE_ID;
  return {
    merchantId: spec.merchantId,
    enterpriseId: group.enterpriseId,
    groupId: group.groupId,
    name: spec.name,
    code: spec.code,
    orgType: spec.orgType ?? (isNa ? "chain" : "single-store"),
    status: "active",
    timezone: isNa ? "America/New_York" : "Asia/Shanghai",
    locale: isNa ? "en-US" : "zh-CN",
    contactName: isNa ? "Demo Manager" : "品牌负责人",
    primaryAdminEmail: `${spec.code}@${isNa ? "menusifu.com" : "menusifu.cn"}`,
    contractExpiresAt: "2027-12-31",
    contractStatus: "active",
    licenseAutoSuspend: true,
    createdAt: t,
    updatedAt: nowIso(),
    activatedAt: t,
  };
}

function assignSeedMerchantBids(merchants: EnterpriseMerchant[]): number {
  let seq = 1;
  const used = new Set<string>();
  for (const m of merchants) {
    if (m.bid) used.add(normalizeBid(m.bid));
  }
  for (const m of merchants) {
    if (m.bid) {
      const n = parseInt(normalizeBid(m.bid).slice(1), 10);
      if (!Number.isNaN(n) && n >= seq) seq = n + 1;
      continue;
    }
    while (used.has(formatBid(seq))) seq++;
    m.bid = formatBid(seq);
    used.add(m.bid);
    seq++;
  }
  return seq;
}

function appendGroupBrandFillers(baseMerchants: EnterpriseMerchant[]): EnterpriseMerchant[] {
  const groups = buildSeedGroups();
  const result = [...baseMerchants];
  const knownIds = new Set(result.map((m) => m.merchantId));

  for (const group of groups) {
    const fillers = GROUP_BRAND_FILLERS[group.groupId] ?? [];
    for (const spec of fillers) {
      if (result.filter((m) => m.groupId === group.groupId).length >= BRANDS_PER_GROUP) break;
      if (knownIds.has(spec.merchantId)) continue;
      result.push(buildSyntheticMerchant(group, spec));
      knownIds.add(spec.merchantId);
    }
    let autoIdx = 1;
    while (result.filter((m) => m.groupId === group.groupId).length < BRANDS_PER_GROUP) {
      const code = `${group.code}-demo-${autoIdx}`;
      const spec: GroupBrandFillerSpec = {
        merchantId: `merchant-seed-${group.code}-${autoIdx}`,
        name: `${group.name.replace(/集团|Holdings/g, "").trim()}演示${autoIdx}`,
        code,
      };
      if (!knownIds.has(spec.merchantId)) {
        result.push(buildSyntheticMerchant(group, spec));
        knownIds.add(spec.merchantId);
      }
      autoIdx++;
    }
  }

  assignSeedMerchantBids(result);
  return result;
}

function buildSeedMerchants(): EnterpriseMerchant[] {
  return appendGroupBrandFillers(buildCuratedSeedMerchants());
}

function mergeSeedMerchants(snapshot: EnterpriseMerchantSnapshot): boolean {
  const seedMerchants = buildSeedMerchants();
  let changed = false;
  for (const seed of seedMerchants) {
    if (snapshot.merchants.some((m) => m.merchantId === seed.merchantId)) continue;
    snapshot.merchants.push({ ...seed, updatedAt: nowIso() });
    if (!snapshot.slaMetrics.some((s) => s.merchantId === seed.merchantId)) {
      snapshot.slaMetrics.push(buildDefaultSlaMetrics(seed.merchantId));
    }
    changed = true;
  }
  if (changed) {
    const nextSeq = assignSeedMerchantBids(snapshot.merchants);
    if ((snapshot.bidSeq ?? 0) < nextSeq) snapshot.bidSeq = nextSeq;
  }
  return changed;
}

export function listBuiltInDemoMerchantIds(): Set<string> {
  return new Set([...buildSeedMerchants().map((merchant) => merchant.merchantId), ...listLifecycleDemoBrandIds()]);
}

function ensureDemoStoreBrandRegion(snapshot: EnterpriseMerchantSnapshot, merchant: EnterpriseMerchant) {
  const id = merchant.merchantId;
  let brand = snapshot.brands.find((item) => item.merchantId === id && item.status === "active");
  if (!brand) {
    brand = { brandId: `brand-${id}`, merchantId: id, name: merchant.name, code: merchant.code, status: "active" };
    snapshot.brands.push(brand);
  }
  let region = snapshot.regions.find((item) => item.merchantId === id && item.brandId === brand.brandId);
  if (!region) {
    const name = merchant.locale === "en-US" ? "Default region" : "默认区域";
    region = { regionId: `region-${id}`, merchantId: id, brandId: brand.brandId, name, code: "default" };
    snapshot.regions.push(region);
  }
  return { brandId: brand.brandId, regionId: region.regionId };
}

function ensureDemoOrganizationStores(snapshot: EnterpriseMerchantSnapshot): boolean {
  const version = snapshot.brandStoreDemoVersion === 2 ? 2 : 1;
  if ((snapshot.demoOrganizationStoresVersion ?? 0) >= version) return false;
  const fixtureIds = listBuiltInDemoMerchantIds();
  const fixtureDate = "2025-08-01T00:00:00.000Z";
  for (const merchant of snapshot.merchants) {
    const id = merchant.merchantId;
    if (!fixtureIds.has(id) || !merchant.groupId || !["active", "onboarding"].includes(merchant.status)) continue;
    if (snapshot.stores.some((store) => store.merchantId === id || store.linkedMerchantId === id)) continue;
    if (snapshot.changelog.some((entry) => entry.merchantId === id && entry.action === "org.store.remove")) continue;

    const { brandId, regionId } = ensureDemoStoreBrandRegion(snapshot, merchant);

    const storeNames = merchant.orgType === "single-store" ? [merchant.name] : merchant.locale === "en-US"
      ? [`${merchant.name} · Downtown`, `${merchant.name} · Uptown`]
      : [`${merchant.name}中心店`, `${merchant.name}城西店`];
    storeNames.forEach((name, index) => {
      snapshot.stores.push({
        storeId: generateNextMid(snapshot),
        merchantId: id,
        linkedMerchantId: id,
        brandId,
        regionId,
        name,
        code: merchant.orgType === "single-store" ? merchant.code : `${merchant.code}-${index + 1}`,
        status: merchant.status === "onboarding" ? "preparing" : "open",
        mountedAt: fixtureDate,
      });
    });
    deferChainBrandOrgSync(merchant.groupId);
  }
  snapshot.demoOrganizationStoresVersion = version;
  return true;
}

const DEMO_EXPANSION_LOCATIONS = {
  zh: [
    { name: "滨江广场店", address: "滨江路 18 号", postalCode: "200120" },
    { name: "松林街店", address: "松林街 26 号", postalCode: "200090" },
    { name: "云谷中心店", address: "云谷大道 36 号", postalCode: "200135" },
    { name: "南湖路店", address: "南湖路 42 号", postalCode: "200125" },
    { name: "星港路店", address: "星港路 56 号", postalCode: "200124" },
  ],
  en: [
    { name: "Riverside", address: "18 Riverside Walk", postalCode: "10023" },
    { name: "Maple Street", address: "26 Maple Street", postalCode: "10003" },
    { name: "Market Square", address: "36 Market Square", postalCode: "10012" },
    { name: "Lakeside", address: "42 Lakeside Avenue", postalCode: "10024" },
    { name: "Harbor Point", address: "56 Harbor Drive", postalCode: "10004" },
  ],
};

const DEMO_EXPANSION_STORE_STATUS: Record<MerchantStatus, MerchantOrgStoreStatus> = {
  draft: "preparing",
  onboarding: "preparing",
  active: "open",
  suspended: "closed",
  closing: "closed",
  closed: "archived",
};

function ensureDemoOrganizationExpansion(snapshot: EnterpriseMerchantSnapshot): boolean {
  if (getAuthenticatedEmail()?.trim().toLowerCase() !== DEMO_LOGIN_ACCOUNT) return false;
  const expanded = new Set(snapshot.demoExpandedMerchantIds);
  const fixtures = listBuiltInDemoMerchantIds();
  for (const tenantId of listLifecycleDemoStoreTenantIds()) fixtures.add(tenantId);
  const merchants = snapshot.merchants.filter(
    (merchant) => merchant.groupId && fixtures.has(merchant.merchantId) && !expanded.has(merchant.merchantId),
  );
  if (!merchants.length) return false;

  const nameKey = (name: string) => name.normalize("NFKC").trim().toLowerCase();
  const usedNames = new Set(snapshot.stores.map((store) => nameKey(store.name)));
  const updatedGroups = new Set<string>();
  const mountedAt = "2025-08-01T00:00:00.000Z";
  const storeCapabilities = (snapshot.storeCapabilities ??= []);
  for (const merchant of merchants) {
    const merchantId = merchant.merchantId;
    const { brandId, regionId } = ensureDemoStoreBrandRegion(snapshot, merchant);
    const mounted = findExternalOrgMount(snapshot, merchantId);
    const expired = merchant.licenseStatus === "expired" && merchant.licenseAutoSuspend !== false;
    const status = expired ? "closed" : mounted?.status ?? DEMO_EXPANSION_STORE_STATUS[merchant.status];
    const slots = new Set(snapshot.stores.filter((store) => store.merchantId === merchantId).map((store) => store.demoExpansionSlot));
    const locations = DEMO_EXPANSION_LOCATIONS[merchant.locale === "en-US" ? "en" : "zh"];
    for (const [index, location] of locations.entries()) {
      const slot = index + 1;
      if (slots.has(slot)) continue;
      const baseName = `${merchant.name} · ${location.name}`;
      let name = baseName;
      let suffix = 2;
      while (usedNames.has(nameKey(name))) name = `${baseName} ${suffix++}`;
      usedNames.add(nameKey(name));
      const storeId = generateNextMid(snapshot);
      snapshot.stores.push({
        storeId, merchantId, linkedMerchantId: merchantId, brandId, regionId, name,
        code: `demo-expansion-${merchant.code}-${slot}`,
        status, address: location.address, postalCode: location.postalCode, mountedAt,
        ...(status === "preparing" ? {} : { openedAt: mountedAt.slice(0, 10) }),
        demoExpansionSlot: slot,
      });
      storeCapabilities.push({
        storeId, merchantId, menuMode: "inherit", enabledKeys: [], updatedAt: mountedAt, updatedBy: "演示预设",
      });
    }
    expanded.add(merchantId);
    updatedGroups.add(merchant.groupId);
  }

  snapshot.demoExpandedMerchantIds = [...expanded];
  for (const groupId of updatedGroups) deferChainBrandOrgSync(groupId);
  return true;
}

function merchantIdsForEnterprise(snapshot: EnterpriseMerchantSnapshot, enterpriseId: string): Set<string> {
  return new Set(snapshot.merchants.filter((m) => m.enterpriseId === enterpriseId).map((m) => m.merchantId));
}

function computeLicenseStatus(merchant: EnterpriseMerchant): MerchantLicenseStatus {
  if (merchant.status === "suspended" && merchant.suspendedReason?.includes("License")) return "suspended";
  if (!merchant.contractExpiresAt) return "active";
  const exp = new Date(merchant.contractExpiresAt).getTime();
  const now = Date.now();
  if (exp < now) return "expired";
  if (exp <= now + 30 * 24 * 60 * 60 * 1000) return "expiring";
  return "active";
}

function enrichLicenseFields(snapshot: EnterpriseMerchantSnapshot): void {
  for (const merchant of snapshot.merchants) {
    merchant.licenseStatus = computeLicenseStatus(merchant);
    if (merchant.licenseAutoSuspend === undefined) merchant.licenseAutoSuspend = true;
  }
}

function processLicenseExpiry(snapshot: EnterpriseMerchantSnapshot): boolean {
  let changed = false;
  const now = Date.now();
  for (const merchant of snapshot.merchants) {
    merchant.licenseStatus = computeLicenseStatus(merchant);
    if (merchant.licenseAutoSuspend === false || !merchant.contractExpiresAt) continue;
    if (merchant.status !== "active") continue;
    const exp = new Date(merchant.contractExpiresAt).getTime();
    if (exp >= now) continue;
    merchant.status = "suspended";
    merchant.suspendedReason = "License / 合同到期自动暂停";
    merchant.serviceReason = merchant.suspendedReason;
    merchant.licenseStatus = "suspended";
    merchant.updatedAt = nowIso();
    appendChangelog(snapshot, {
      enterpriseId: merchant.enterpriseId,
      merchantId: merchant.merchantId,
      action: "license.expired",
      facts:{category:"品牌服务",title:"自动暂停服务",target:merchant.name,source:"系统",fields:[{name:"服务状态",before:"已启用",after:"已暂停"},{name:"暂停原因",before:"—",after:"License / 合同到期自动暂停"}]},
      operatorEmail: "system@menusifu.cn",
      detail: `合同已于 ${new Date(merchant.contractExpiresAt).toLocaleDateString("zh-CN")} 到期，系统自动暂停`,
    });
    changed = true;
  }
  return changed;
}

function buildDefaultSlaMetrics(merchantId: string, seed = merchantId.length): MerchantSlaMetrics {
  const base = 97 + (seed % 30) / 10;
  return {
    merchantId,
    uptimePct: Math.min(99.95, base),
    openTickets: seed % 5,
    p1Tickets: seed % 2,
    avgResponseMin: 12 + (seed % 20),
    monthOrders: 800 + seed * 137,
    lastIncidentAt: seed % 3 === 0 ? "2026-06-10T08:00:00.000Z" : undefined,
  };
}

const CURATED_STORE_TENANT_NAMES: Record<string, { name: string; oldNames: string[] }> = {
  "merchant-store-sh-ljz": { name: "浦江火锅", oldNames: ["张记火锅"] },
  "merchant-store-gz-tzh": { name: "岭南火锅", oldNames: ["张记火锅"] },
  "merchant-store-na-nyc": { name: "Metro Table NYC", oldNames: ["MenuSifu NA", "MenuSifu NA Demo"] },
};

function buildCuratedSeedMerchants(): EnterpriseMerchant[] {
  const t = "2025-08-01T00:00:00.000Z";
  const miju = DEMO_ENTERPRISE_ID;
  return [
    {
      merchantId: "merchant-zhangji",
      enterpriseId: miju,
      groupId: "group-zhangji-holdings",
      bid: "B00000001",
      name: "张记火锅",
      code: "zhangji-hotpot",
      orgType: "chain",
      status: "active",
      timezone: "Asia/Shanghai",
      locale: "zh-CN",
      contactName: "张经理",
      contactPhone: "13800001111",
      contractExpiresAt: "2027-12-31",
      crmContractId: "CRM-MJ-2025-001",
      crmAccountId: "ACC-ZHANGJI",
      contractStatus: "active",
      crmLastSyncedAt: "2026-06-01T00:00:00.000Z",
      licenseAutoSuspend: true,
      primaryAdminEmail: "zhangji.admin@menusifu.cn",
      createdAt: t,
      updatedAt: nowIso(),
      activatedAt: "2025-09-01T00:00:00.000Z",
    },
    {
      merchantId: "merchant-tea-one",
      enterpriseId: miju,
      groupId: "group-tea-holdings",
      bid: "B00000002",
      name: "茶语一家",
      code: "tea-one",
      orgType: "single-store",
      status: "active",
      timezone: "Asia/Shanghai",
      locale: "zh-CN",
      contactName: "李店长",
      contactPhone: "13900002222",
      contractExpiresAt: "2028-12-31",
      crmContractId: "CRM-MJ-2026-014",
      crmAccountId: "ACC-TEA-ONE",
      contractStatus: "active",
      crmLastSyncedAt: "2026-06-15T00:00:00.000Z",
      licenseAutoSuspend: true,
      primaryAdminEmail: "tea.one@menusifu.cn",
      address: "杭州市西湖区文三路",
      createdAt: "2026-01-15T00:00:00.000Z",
      updatedAt: nowIso(),
      activatedAt: "2026-01-20T00:00:00.000Z",
    },
    {
      merchantId: "merchant-menusifu-na",
      enterpriseId: miju,
      groupId: "group-menusifu-cn",
      bid: "B00000003",
      name: "MenuSifu NA Demo",
      code: "menusifu-na-demo",
      orgType: "chain",
      status: "onboarding",
      timezone: "America/New_York",
      locale: "en-US",
      contactName: "Alex Chen",
      contactPhone: "+1-212-555-0100",
      contractExpiresAt: "2026-12-31",
      crmContractId: "CRM-MJ-2026-NA",
      crmAccountId: "ACC-NA-DEMO",
      contractStatus: "signed",
      licenseAutoSuspend: true,
      primaryAdminEmail: "na.demo@menusifu.cn",
      createdAt: "2026-03-01T00:00:00.000Z",
      updatedAt: nowIso(),
    },
    {
      merchantId: "merchant-expired-demo",
      enterpriseId: miju,
      groupId: "group-menusifu-cn",
      bid: "B00000004",
      name: "湘味小厨（到期演示）",
      code: "xiangwei-expired",
      orgType: "single-store",
      status: "active",
      timezone: "Asia/Shanghai",
      locale: "zh-CN",
      contactName: "陈老板",
      contractExpiresAt: "2026-05-15",
      crmContractId: "CRM-MJ-2024-099",
      crmAccountId: "ACC-XIANGWEI",
      contractStatus: "expired",
      licenseAutoSuspend: true,
      primaryAdminEmail: "xiangwei.admin@menusifu.cn",
      address: "长沙市岳麓区",
      createdAt: "2024-06-01T00:00:00.000Z",
      updatedAt: nowIso(),
      activatedAt: "2024-07-01T00:00:00.000Z",
    },
    {
      merchantId: "merchant-sakura-sushi",
      enterpriseId: NA_ENTERPRISE_ID,
      groupId: "group-sakura-holdings",
      bid: "B00000005",
      name: "Sakura Sushi Group",
      code: "sakura-sushi",
      orgType: "chain",
      status: "active",
      timezone: "America/Los_Angeles",
      locale: "en-US",
      contactName: "Ken Tanaka",
      contractExpiresAt: "2026-06-20",
      crmContractId: "SF-2024-8891",
      crmAccountId: "ACC-SAKURA",
      contractStatus: "expired",
      licenseAutoSuspend: true,
      primaryAdminEmail: "sakura.admin@menusifu.com",
      createdAt: "2024-03-01T00:00:00.000Z",
      updatedAt: nowIso(),
      activatedAt: "2024-04-01T00:00:00.000Z",
    },
    {
      merchantId: "merchant-burger-co",
      enterpriseId: NA_ENTERPRISE_ID,
      groupId: "group-burger-holdings",
      bid: "B00000006",
      name: "Burger Co. West",
      code: "burger-co",
      orgType: "chain",
      status: "active",
      timezone: "America/Chicago",
      locale: "en-US",
      contactName: "Mike Johnson",
      contractExpiresAt: "2027-03-31",
      crmContractId: "SF-2025-1202",
      crmAccountId: "ACC-BURGER",
      contractStatus: "active",
      crmLastSyncedAt: "2026-06-01T00:00:00.000Z",
      licenseAutoSuspend: true,
      primaryAdminEmail: "burger.admin@menusifu.com",
      createdAt: "2025-01-10T00:00:00.000Z",
      updatedAt: nowIso(),
      activatedAt: "2025-02-01T00:00:00.000Z",
    },
    {
      merchantId: "merchant-store-sh-ljz",
      enterpriseId: miju,
      groupId: "group-zhangji-holdings",
      bid: "B00000007",
      name: CURATED_STORE_TENANT_NAMES["merchant-store-sh-ljz"].name,
      code: "sh-ljz",
      orgType: "single-store",
      status: "active",
      timezone: "Asia/Shanghai",
      locale: "zh-CN",
      address: "上海市浦东新区陆家嘴环路",
      contactName: "王店长",
      primaryAdminEmail: "sh.ljz@zhangji.cn",
      createdAt: "2020-06-01T00:00:00.000Z",
      updatedAt: nowIso(),
      activatedAt: "2020-06-01T00:00:00.000Z",
    },
    {
      merchantId: "merchant-store-gz-tzh",
      enterpriseId: miju,
      groupId: "group-zhangji-holdings",
      bid: "B00000008",
      name: CURATED_STORE_TENANT_NAMES["merchant-store-gz-tzh"].name,
      code: "gz-tzh",
      orgType: "single-store",
      status: "active",
      timezone: "Asia/Shanghai",
      locale: "zh-CN",
      address: "广州市天河区体育西路",
      contactName: "陈店长",
      primaryAdminEmail: "gz.tzh@zhangji.cn",
      createdAt: "2021-03-15T00:00:00.000Z",
      updatedAt: nowIso(),
      activatedAt: "2021-03-15T00:00:00.000Z",
    },
    {
      merchantId: "merchant-store-na-nyc",
      enterpriseId: miju,
      groupId: "group-menusifu-cn",
      bid: "B00000009",
      name: CURATED_STORE_TENANT_NAMES["merchant-store-na-nyc"].name,
      code: "nyc-flag",
      orgType: "single-store",
      status: "active",
      timezone: "America/New_York",
      locale: "en-US",
      address: "New York, NY",
      contactName: "Alex Chen",
      primaryAdminEmail: "nyc@menusifu-na.cn",
      createdAt: "2024-01-01T00:00:00.000Z",
      updatedAt: nowIso(),
      activatedAt: "2024-01-01T00:00:00.000Z",
    },
    {
      merchantId: "merchant-store-hz-bj",
      enterpriseId: miju,
      groupId: "group-zhangji-holdings",
      bid: "B00000011",
      name: "杭城小笼",
      code: "hangcheng-xiaolong",
      orgType: "single-store",
      status: "active",
      timezone: "Asia/Shanghai",
      locale: "zh-CN",
      address: "杭州市滨江区网商路",
      contactName: "孙经理",
      primaryAdminEmail: "hz.bj@partner.cn",
      createdAt: "2026-06-19T08:00:00.000Z",
      updatedAt: nowIso(),
      activatedAt: "2026-06-19T08:00:00.000Z",
    },
  ];
}

function buildSeedSnapshot(): EnterpriseMerchantSnapshot {
  const enterprises: EnterpriseTenant[] = [...DEMO_ENTERPRISES];
  const groups = buildSeedGroups();
  const merchants = buildSeedMerchants();
  const bidSeq = assignSeedMerchantBids(merchants);
  const miju = DEMO_ENTERPRISE_ID;

  const brands: MerchantOrgBrand[] = [
    { brandId: "brand-zhangji", merchantId: "merchant-zhangji", name: "张记火锅", code: "zhangji", status: "active" },
    { brandId: "brand-zhangji-noodle", merchantId: "merchant-zhangji", name: "张记小面", code: "zhangji-noodle", status: "active" },
    { brandId: "brand-zhangji-skewers", merchantId: "merchant-zhangji-skewers", name: "张记串串", code: "zhangji-skewers", status: "active" },
    { brandId: "brand-hz-bj", merchantId: "merchant-store-hz-bj", name: "杭城小笼", code: "hangcheng-xiaolong", status: "active" },
    { brandId: "brand-tea-one", merchantId: "merchant-tea-one", name: "茶语一家", code: "tea-one", status: "active" },
    { brandId: "brand-menusifu-na", merchantId: "merchant-menusifu-na", name: "MenuSifu NA", code: "menusifu-na", status: "active" },
    { brandId: "brand-xiangwei", merchantId: "merchant-expired-demo", name: "湘味小厨", code: "xiangwei", status: "active" },
    { brandId: "brand-sakura", merchantId: "merchant-sakura-sushi", name: "Sakura Sushi", code: "sakura", status: "active" },
    { brandId: "brand-burger", merchantId: "merchant-burger-co", name: "Burger Co.", code: "burger", status: "active" },
  ];

  const regions: MerchantOrgRegion[] = [
    { regionId: "region-zj-east", merchantId: "merchant-zhangji", brandId: "brand-zhangji", name: "华东大区", code: "east-cn" },
    { regionId: "region-zj-south", merchantId: "merchant-zhangji", brandId: "brand-zhangji", name: "华南大区", code: "south-cn" },
    { regionId: "region-zj-skewers-west", merchantId: "merchant-zhangji-skewers", brandId: "brand-zhangji-skewers", name: "西南大区", code: "west-cn" },
    { regionId: "region-hz-bj-default", merchantId: "merchant-store-hz-bj", brandId: "brand-hz-bj", name: "默认区域", code: "default" },
    { regionId: "region-tea-default", merchantId: "merchant-tea-one", brandId: "brand-tea-one", name: "默认区域", code: "default" },
    { regionId: "region-na-east", merchantId: "merchant-menusifu-na", brandId: "brand-menusifu-na", name: "美国东海岸", code: "us-east" },
    { regionId: "region-na-west", merchantId: "merchant-menusifu-na", brandId: "brand-menusifu-na", name: "美国西海岸", code: "us-west" },
    { regionId: "region-xiangwei", merchantId: "merchant-expired-demo", brandId: "brand-xiangwei", name: "默认区域", code: "default" },
    { regionId: "region-sakura-west", merchantId: "merchant-sakura-sushi", brandId: "brand-sakura", name: "US West", code: "us-west" },
    { regionId: "region-burger-mw", merchantId: "merchant-burger-co", brandId: "brand-burger", name: "Midwest", code: "midwest" },
  ];

  const stores: MerchantOrgStore[] = [
    {
      storeId: "M00000001",
      merchantId: "merchant-zhangji",
      linkedMerchantId: "merchant-store-sh-ljz",
      brandId: "brand-zhangji",
      regionId: "region-zj-east",
      name: "上海陆家嘴店",
      code: "sh-ljz",
      status: "open",
      address: "上海市浦东新区陆家嘴环路",
      openedAt: "2020-06-01",
      mountedAt: "2020-06-01T00:00:00.000Z",
    },
    {
      storeId: "M00000002",
      merchantId: "merchant-zhangji",
      linkedMerchantId: "merchant-store-gz-tzh",
      brandId: "brand-zhangji",
      regionId: "region-zj-south",
      name: "广州天河店",
      code: "gz-tzh",
      status: "open",
      address: "广州市天河区体育西路",
      openedAt: "2021-03-15",
      mountedAt: "2021-03-15T00:00:00.000Z",
    },
    {
      storeId: "M00000003",
      merchantId: "merchant-tea-one",
      linkedMerchantId: "merchant-tea-one",
      brandId: "brand-tea-one",
      regionId: "region-tea-default",
      name: "茶语一家",
      code: "tea-one",
      status: "open",
      address: "杭州市西湖区文三路",
      openedAt: "2026-01-20",
      mountedAt: "2026-01-20T00:00:00.000Z",
    },
    {
      storeId: "M00000004",
      merchantId: "merchant-menusifu-na",
      linkedMerchantId: "merchant-store-na-nyc",
      brandId: "brand-menusifu-na",
      regionId: "region-na-east",
      name: "Flagship · NYC",
      code: "nyc-flag",
      status: "open",
      address: "New York, NY",
      openedAt: "2024-01-01",
      mountedAt: "2024-01-01T00:00:00.000Z",
    },
    {
      storeId: "M00000005",
      merchantId: "merchant-expired-demo",
      linkedMerchantId: "merchant-expired-demo",
      brandId: "brand-xiangwei",
      regionId: "region-xiangwei",
      name: "湘味小厨（到期演示）",
      code: "xiangwei-expired",
      status: "open",
      address: "长沙市岳麓区",
      mountedAt: "2024-07-01T00:00:00.000Z",
    },
    {
      storeId: "M00000006",
      merchantId: "merchant-sakura-sushi",
      linkedMerchantId: "merchant-sakura-sushi",
      brandId: "brand-sakura",
      regionId: "region-sakura-west",
      name: "Sakura Sushi Group",
      code: "sakura-sushi",
      status: "open",
      address: "Los Angeles, CA",
      mountedAt: "2024-04-01T00:00:00.000Z",
    },
    {
      storeId: "M00000007",
      merchantId: "merchant-burger-co",
      linkedMerchantId: "merchant-burger-co",
      brandId: "brand-burger",
      regionId: "region-burger-mw",
      name: "Burger Co. · Chicago",
      code: "burger-chi",
      status: "open",
      address: "Chicago, IL",
      mountedAt: "2025-02-01T00:00:00.000Z",
    },
    {
      storeId: "M00000008",
      merchantId: "merchant-zhangji-skewers",
      linkedMerchantId: "merchant-zhangji-skewers",
      brandId: "brand-zhangji-skewers",
      regionId: "region-zj-skewers-west",
      name: "成都春熙店",
      code: "cd-cx",
      status: "open",
      address: "成都市锦江区春熙路",
      openedAt: "2022-05-01",
      mountedAt: "2022-05-01T00:00:00.000Z",
    },
    {
      storeId: "M00000009",
      merchantId: "merchant-zhangji-skewers",
      linkedMerchantId: "merchant-zhangji-skewers",
      brandId: "brand-zhangji-skewers",
      regionId: "region-zj-skewers-west",
      name: "重庆解放碑店",
      code: "cq-jfb",
      status: "open",
      address: "重庆市渝中区解放碑",
      openedAt: "2023-08-15",
      mountedAt: "2023-08-15T00:00:00.000Z",
    },
  ];

  const capabilities: MerchantCapabilitySnapshot[] = [
    {
      merchantId: "merchant-zhangji",
      businessTypeIds: ["hotpot", "full-service"],
      productLineIds: ["pos", "kiosk", "emenu"],
      presetCombos: [
        { businessTypeId: "hotpot", productLineId: "pos", version: 1 },
        { businessTypeId: "hotpot", productLineId: "kiosk", version: 1 },
      ],
      services: [
        { serviceId: "svc-advanced-report", enabled: true, storeScope: "all" },
        { serviceId: "svc-member-plus", enabled: true, storeScope: "all" },
        { serviceId: "svc-hardware-monitor", enabled: true, storeScope: "all" },
        { serviceId: "svc-delivery-hub", enabled: false, storeScope: "all" },
        { serviceId: "svc-api-open", enabled: false, storeScope: "all" },
      ],
      syncedPresetAt: "2026-06-01T00:00:00.000Z",
    },
    {
      merchantId: "merchant-zhangji-skewers",
      businessTypeIds: ["skewers", "full-service"],
      productLineIds: ["pos", "kiosk", "emenu"],
      presetCombos: [
        { businessTypeId: "skewers", productLineId: "pos", version: 1 },
        { businessTypeId: "skewers", productLineId: "emenu", version: 1 },
      ],
      services: [
        { serviceId: "svc-advanced-report", enabled: true, storeScope: "all" },
        { serviceId: "svc-member-plus", enabled: true, storeScope: "all" },
        { serviceId: "svc-hardware-monitor", enabled: false, storeScope: "all" },
        { serviceId: "svc-delivery-hub", enabled: true, storeScope: "all" },
        { serviceId: "svc-api-open", enabled: false, storeScope: "all" },
      ],
      syncedPresetAt: "2026-06-01T00:00:00.000Z",
    },
    {
      merchantId: "merchant-store-hz-bj",
      businessTypeIds: ["dim-sum", "full-service"],
      productLineIds: ["pos"],
      presetCombos: [{ businessTypeId: "dim-sum", productLineId: "pos", version: 1 }],
      services: [
        { serviceId: "svc-member-plus", enabled: true, storeScope: "all" },
        { serviceId: "svc-advanced-report", enabled: false, storeScope: "all" },
        { serviceId: "svc-hardware-monitor", enabled: false, storeScope: "all" },
        { serviceId: "svc-delivery-hub", enabled: false, storeScope: "all" },
        { serviceId: "svc-api-open", enabled: false, storeScope: "all" },
      ],
      syncedPresetAt: "2026-06-19T08:00:00.000Z",
    },
    {
      merchantId: "merchant-tea-one",
      businessTypeIds: ["tea-drinks"],
      productLineIds: ["pos", "emenu"],
      presetCombos: [{ businessTypeId: "tea-drinks", productLineId: "pos", version: 1 }],
      services: [
        { serviceId: "svc-member-plus", enabled: true, storeScope: "all" },
        { serviceId: "svc-advanced-report", enabled: false, storeScope: "all" },
        { serviceId: "svc-delivery-hub", enabled: true, storeScope: "all" },
        { serviceId: "svc-hardware-monitor", enabled: false, storeScope: "all" },
        { serviceId: "svc-api-open", enabled: false, storeScope: "all" },
      ],
      syncedPresetAt: "2026-01-20T00:00:00.000Z",
    },
    {
      merchantId: "merchant-menusifu-na",
      businessTypeIds: ["full-service", "western"],
      productLineIds: ["pos", "kiosk"],
      presetCombos: [{ businessTypeId: "full-service", productLineId: "pos", version: 1 }],
      services: [
        { serviceId: "svc-hardware-monitor", enabled: true, storeScope: "all" },
        { serviceId: "svc-api-open", enabled: true, storeScope: "all" },
        { serviceId: "svc-advanced-report", enabled: false, storeScope: "all" },
        { serviceId: "svc-member-plus", enabled: false, storeScope: "all" },
        { serviceId: "svc-delivery-hub", enabled: false, storeScope: "all" },
      ],
    },
    {
      merchantId: "merchant-expired-demo",
      businessTypeIds: ["full-service"],
      productLineIds: ["pos"],
      presetCombos: [{ businessTypeId: "full-service", productLineId: "pos", version: 1 }],
      services: [{ serviceId: "svc-advanced-report", enabled: false, storeScope: "all" }],
    },
    {
      merchantId: "merchant-sakura-sushi",
      businessTypeIds: ["full-service", "western"],
      productLineIds: ["pos", "kiosk"],
      presetCombos: [{ businessTypeId: "full-service", productLineId: "pos", version: 1 }],
      services: [
        { serviceId: "svc-hardware-monitor", enabled: true, storeScope: "all" },
        { serviceId: "svc-api-open", enabled: true, storeScope: "all" },
      ],
      syncedPresetAt: "2026-05-01T00:00:00.000Z",
    },
    {
      merchantId: "merchant-burger-co",
      businessTypeIds: ["western"],
      productLineIds: ["pos", "kiosk"],
      presetCombos: [{ businessTypeId: "western", productLineId: "pos", version: 1 }],
      services: [
        { serviceId: "svc-delivery-hub", enabled: true, storeScope: "all" },
        { serviceId: "svc-member-plus", enabled: true, storeScope: "all" },
      ],
      syncedPresetAt: "2026-06-01T00:00:00.000Z",
    },
  ];

  const changelog: MerchantChangeLogEntry[] = [
    {
      id: "mcl-001",
      merchantId: "merchant-zhangji",
      action: "status.active",
      operatorEmail: DEMO_OPERATOR,
      detail: "品牌开通完成，状态变更为在营",
      at: "2025-09-01T10:00:00.000Z",
    },
    {
      id: "mcl-002",
      merchantId: "merchant-tea-one",
      action: "merchant.create",
      operatorEmail: DEMO_OPERATOR,
      detail: "M 平台代开通单店品牌",
      at: "2026-01-15T09:00:00.000Z",
    },
    {
      id: "mcl-003",
      merchantId: "merchant-menusifu-na",
      action: "status.onboarding",
      operatorEmail: DEMO_OPERATOR,
      detail: "创建品牌，待完成 onboarding",
      at: "2026-03-01T14:00:00.000Z",
    },
  ];

  // 仅预设已存在的品牌和门店，不再模拟外部开通审批队列。
  const posStoreRequests: PosStoreProvisioningRequest[] = [];
  const requests: MerchantProvisioningRequest[] = [];

  const slaMetrics = merchants.map((m) => buildDefaultSlaMetrics(m.merchantId));
  enrichLicenseFields({ enterprises, groups, merchants, brands, regions, stores, capabilities, storeCapabilities: [], changelog, requests, posStoreRequests, bidSeq, midSeq: 8, impersonationLogs: [], slaMetrics });

  const seed:EnterpriseMerchantSnapshot={ enterprises, groups, merchants, brands, regions, stores, capabilities, storeCapabilities: [], changelog, requests, posStoreRequests, bidSeq, midSeq: 8, impersonationLogs: [], slaMetrics };
  seed.brandStoreDemoFresh=true;return seed;
}

function normalizeSnapshot(raw: EnterpriseMerchantSnapshot): EnterpriseMerchantSnapshot {
  return {
    brandStoreDemoVersion:raw.brandStoreDemoVersion,
    brandStoreDemoFresh:raw.brandStoreDemoFresh,
    demoOrganizationStoresVersion: raw.demoOrganizationStoresVersion,
    demoExpandedMerchantIds: Array.isArray(raw.demoExpandedMerchantIds) ? raw.demoExpandedMerchantIds : undefined,
    enterprises: raw.enterprises ?? [],
    groups: raw.groups ?? [],
    merchants: raw.merchants ?? [],
    brands: raw.brands ?? [],
    regions: raw.regions ?? [],
    stores: raw.stores ?? [],
    capabilities: raw.capabilities ?? [],
    storeCapabilities: raw.storeCapabilities ?? [],
    changelog: raw.changelog ?? [],
    requests: raw.requests ?? [],
    posStoreRequests: raw.posStoreRequests ?? [],
    bidSeq: raw.bidSeq ?? (raw as { midSeq?: number }).midSeq,
    midSeq: raw.midSeq,
    impersonationLogs: raw.impersonationLogs ?? [],
    slaMetrics: raw.slaMetrics ?? [],
  };
}

function migrateLegacyBidFields(snapshot: EnterpriseMerchantSnapshot): boolean {
  let changed = false;
  const rawSnap = snapshot as EnterpriseMerchantSnapshot & { midSeq?: number };
  if (snapshot.bidSeq == null && rawSnap.midSeq != null) {
    snapshot.bidSeq = rawSnap.midSeq;
    changed = true;
  }
  for (const merchant of snapshot.merchants) {
    const legacyMid = (merchant as { mid?: string }).mid;
    if (legacyMid && !merchant.bid) {
      merchant.bid = normalizeBid(legacyMid);
      delete (merchant as { mid?: string }).mid;
      changed = true;
    } else if (merchant.bid?.startsWith("M")) {
      merchant.bid = normalizeBid(merchant.bid);
      changed = true;
    }
  }
  for (const request of snapshot.posStoreRequests) {
    const legacyCreated = (request as { createdMid?: string }).createdMid;
    if (legacyCreated && !request.createdBid) {
      request.createdBid = normalizeBid(legacyCreated);
      changed = true;
    } else if (request.createdBid?.startsWith("M")) {
      request.createdBid = normalizeBid(request.createdBid);
      changed = true;
    }
  }
  return changed;
}

function migrateStoreIdsToMidFormat(snapshot: EnterpriseMerchantSnapshot): boolean {
  let changed = false;
  if (snapshot.midSeq == null) {
    snapshot.midSeq = 8;
    changed = true;
  }
  for (const store of snapshot.stores) {
    if (isMidFormat(store.storeId)) continue;
    const next = migrateLegacyStoreIdToMid(store.storeId, snapshot);
    if (next !== store.storeId) {
      store.storeId = next;
      changed = true;
    }
  }
  return changed;
}

function ensureDefaultGroupForEnterprise(snapshot: EnterpriseMerchantSnapshot, enterpriseId: string): EnterpriseGroup {
  if (enterpriseId === DEMO_ENTERPRISE_ID) {
    const mijuGroup = snapshot.groups.find((g) => g.groupId === DEFAULT_MIJU_GROUP_ID && g.enterpriseId === enterpriseId);
    if (mijuGroup) return mijuGroup;
  }
  const existing = snapshot.groups.find((g) => g.enterpriseId === enterpriseId && g.status === "active");
  if (existing) return existing;
  const group: EnterpriseGroup = {
    groupId: genId("group"),
    enterpriseId,
    name: "默认集团",
    code: `default-${enterpriseId}`,
    description: "系统自动创建的默认集团",
    status: "active",
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  snapshot.groups.push(group);
  return group;
}

function mergeSeedGroups(snapshot: EnterpriseMerchantSnapshot): boolean {
  const seedGroups = buildSeedGroups();
  let changed = false;
  for (const seed of seedGroups) {
    if (snapshot.groups.some((g) => g.groupId === seed.groupId)) continue;
    snapshot.groups.push({ ...seed, updatedAt: nowIso() });
    changed = true;
  }
  return changed;
}

function migrateGroups(snapshot: EnterpriseMerchantSnapshot): boolean {
  let changed = ensureMijuDefaultGroup(snapshot);
  if (!snapshot.groups.length) {
    snapshot.groups = buildSeedGroups();
    changed = true;
  } else if (mergeSeedGroups(snapshot)) {
    changed = true;
  }
  for (const merchant of snapshot.merchants) {
    if (merchant.groupId) continue;
    const group = ensureDefaultGroupForEnterprise(snapshot, merchant.enterpriseId);
    merchant.groupId = group.groupId;
    changed = true;
  }
  if (changed) {
    const enterpriseIds = new Set(snapshot.merchants.map((m) => m.enterpriseId));
    for (const enterpriseId of enterpriseIds) {
      for (const group of snapshot.groups.filter((g) => g.enterpriseId === enterpriseId)) {
        deferChainBrandOrgSync(group.groupId);
      }
    }
  }
  return changed;
}

function findExternalOrgMount(snapshot: EnterpriseMerchantSnapshot, linkedMerchantId: string): MerchantOrgStore | undefined {
  return snapshot.stores.find(
    (s) => s.linkedMerchantId === linkedMerchantId && s.merchantId !== linkedMerchantId,
  );
}

function linkedStoreTenantIds(snapshot: EnterpriseMerchantSnapshot): Set<string> {
  return new Set(
    snapshot.stores
      .filter((s) => s.linkedMerchantId && s.merchantId !== s.linkedMerchantId)
      .map((s) => s.linkedMerchantId),
  );
}

/** 演示种子：曾用门店/地址名作品牌名，迁移为认知中的品牌名 */
const SEED_BRAND_NAME_OVERRIDES: Record<string, string> = {
  "merchant-store-hz-bj": "杭城小笼",
  "merchant-menusifu-cn-2": "米聚智餐",
};

function migrateBrandDisplayNames(snapshot: EnterpriseMerchantSnapshot): boolean {
  const renamed = new Set(snapshot.changelog.filter(entry => entry.action === 'brand.basic-info.update'
    && entry.facts?.fields.some(field => field.name === '品牌名称')).map(entry => entry.merchantId));
  let changed = false;
  for (const [merchantId, name] of Object.entries(SEED_BRAND_NAME_OVERRIDES)) {
    const merchant = snapshot.merchants.find((m) => m.merchantId === merchantId);
    if (!merchant || merchant.name === name || renamed.has(merchantId)) continue;
    merchant.name = name;
    merchant.updatedAt = nowIso();
    changed = true;
  }
  const brandNameKey = (name: string) => name.normalize("NFKC").trim().toLowerCase();
  const usedBrandNames = new Set(snapshot.merchants.map((merchant) => brandNameKey(merchant.name)));
  for (const merchant of snapshot.merchants) {
    if (renamed.has(merchant.merchantId)) continue;
    const tenantName = CURATED_STORE_TENANT_NAMES[merchant.merchantId] ?? lifecycleDemoStoreTenantName(merchant.merchantId);
    if (tenantName) {
      if (tenantName.oldNames.includes(merchant.name)) {
        let name = tenantName.name;
        let suffix = 2;
        while (usedBrandNames.has(brandNameKey(name))) name = tenantName.name + " " + suffix++;
        usedBrandNames.add(brandNameKey(name));
        merchant.name = name;
        merchant.updatedAt = nowIso();
        for (const brand of snapshot.brands) {
          if (brand.merchantId === merchant.merchantId && tenantName.oldNames.includes(brand.name)) brand.name = name;
        }
        deferChainBrandOrgSync(merchant.groupId);
        changed = true;
      }
      continue;
    }
    const mount = findExternalOrgMount(snapshot, merchant.merchantId);
    if (!mount) continue;
    const org = snapshot.merchants.find((m) => m.merchantId === mount.merchantId);
    if (!org || merchant.name === org.name) continue;
    merchant.name = org.name;
    merchant.updatedAt = nowIso();
    for (const brand of snapshot.brands.filter((b) => b.merchantId === merchant.merchantId)) {
      if (brand.name !== org.name) brand.name = org.name;
    }
    changed = true;
  }
  return changed;
}

function ensureSingleStoreSelfMount(snapshot: EnterpriseMerchantSnapshot, merchant: EnterpriseMerchant): void {
  if (merchant.orgType !== "single-store" || !merchant.bid) return;
  const existing = snapshot.stores.find(
    (s) => s.merchantId === merchant.merchantId && s.linkedMerchantId === merchant.merchantId && s.demoExpansionSlot == null,
  );
  if (existing) {
    if (!isMidFormat(existing.storeId)) {
      existing.storeId = migrateLegacyStoreIdToMid(existing.storeId, snapshot);
    }
    existing.name = merchant.name;
    existing.address = merchant.address ?? existing.address;
    return;
  }
  const brands = snapshot.brands.filter((b) => b.merchantId === merchant.merchantId && b.status === "active");
  const brandId = brands[0]?.brandId;
  if (!brandId) return;
  const regionId = snapshot.regions.find((r) => r.merchantId === merchant.merchantId && r.brandId === brandId)?.regionId;
  if (!regionId) return;
  snapshot.stores.push({
    storeId: generateNextMid(snapshot),
    merchantId: merchant.merchantId,
    linkedMerchantId: merchant.merchantId,
    brandId,
    regionId,
    name: merchant.name,
    code: merchant.code,
    status: "open",
    address: merchant.address,
    mountedAt: nowIso(),
  });
}

function bootstrapLinkedStoreMerchant(
  snapshot: EnterpriseMerchantSnapshot,
  orgMerchant: EnterpriseMerchant,
  store: MerchantOrgStore,
): EnterpriseMerchant {
  const bid = generateNextBid(snapshot);
  const merchantId = genId("merchant");
  const linked: EnterpriseMerchant = {
    merchantId,
    enterpriseId: orgMerchant.enterpriseId,
    groupId: orgMerchant.groupId,
    bid,
    name: orgMerchant.name.trim(),
    code: slugCode(orgMerchant.code || orgMerchant.name) || merchantId,
    orgType: "single-store",
    status: "active",
    timezone: orgMerchant.timezone,
    locale: orgMerchant.locale,
    address: store.address,
    createdAt: nowIso(),
    updatedAt: nowIso(),
    activatedAt: nowIso(),
  };
  snapshot.merchants.push(linked);
  const brandId = genId("brand");
  snapshot.brands.push({
    brandId,
    merchantId,
    name: linked.name,
    code: `${linked.code}-brand`,
    status: "active",
  });
  const regionId = genId("region");
  snapshot.regions.push({
    regionId,
    merchantId,
    brandId,
    name: "默认区域",
    code: "default",
  });
  snapshot.capabilities.push({
    merchantId,
    businessTypeIds: ["full-service"],
    productLineIds: ["pos"],
    presetCombos: [{ businessTypeId: "full-service", productLineId: "pos", version: 1 }],
    services: [],
  });
  store.linkedMerchantId = merchantId;
  if (!isMidFormat(store.storeId)) {
    store.storeId = generateNextMid(snapshot);
  }
  return linked;
}

function migrateOrgMidSchema(snapshot: EnterpriseMerchantSnapshot): boolean {
  let changed = false;
  if (!snapshot.posStoreRequests.length) {
    snapshot.posStoreRequests = buildSeedSnapshot().posStoreRequests;
    changed = true;
  }
  if (snapshot.bidSeq == null) {
    snapshot.bidSeq = 20;
    changed = true;
  }
  for (const merchant of snapshot.merchants) {
    if (!merchant.bid) {
      merchant.bid = generateNextBid(snapshot);
      changed = true;
    }
  }
  for (const store of snapshot.stores) {
    if (store.linkedMerchantId && isMidFormat(store.storeId)) continue;
    const orgMerchant = snapshot.merchants.find((m) => m.merchantId === store.merchantId);
    if (!orgMerchant) continue;
    if (store.linkedMerchantId && !isMidFormat(store.storeId)) {
      store.storeId = migrateLegacyStoreIdToMid(store.storeId, snapshot);
      changed = true;
      continue;
    }
    if (orgMerchant.orgType === "single-store") {
      store.linkedMerchantId = orgMerchant.merchantId;
      if (!isMidFormat(store.storeId)) {
        store.storeId = migrateLegacyStoreIdToMid(store.storeId, snapshot);
      }
      store.name = orgMerchant.name;
      changed = true;
      continue;
    }
    if (!store.linkedMerchantId || !isMidFormat(store.storeId)) {
      bootstrapLinkedStoreMerchant(snapshot, orgMerchant, store);
      changed = true;
    }
  }
  for (const merchant of snapshot.merchants) {
    if (merchant.orgType === "single-store") {
      const before = snapshot.stores.length;
      ensureSingleStoreSelfMount(snapshot, merchant);
      if (snapshot.stores.length !== before) changed = true;
    }
  }
  return changed;
}

function needsOrgMidMigration(snapshot: EnterpriseMerchantSnapshot): boolean {
  if (snapshot.merchants.some((m) => !m.bid)) return true;
  if (snapshot.stores.some((s) => !s.linkedMerchantId || !isMidFormat(s.storeId))) return true;
  return false;
}

function resolveStoreLinkedMerchantId(
  snapshot: EnterpriseMerchantSnapshot,
  store: MerchantOrgStore,
): string | undefined {
  if (store.linkedMerchantId) return store.linkedMerchantId;
  const orgMerchant = snapshot.merchants.find((m) => m.merchantId === store.merchantId);
  if (orgMerchant?.orgType === "single-store") {
    return orgMerchant.merchantId;
  }
  const name = store.name.trim().toLowerCase();
  const address = (store.address ?? "").trim().toLowerCase();
  const byName = snapshot.merchants.find((m) => {
    if (m.orgType !== "single-store") return false;
    if (m.name.trim().toLowerCase() !== name) return false;
    const ma = (m.address ?? "").trim().toLowerCase();
    return !address || !ma || ma === address;
  });
  return byName?.merchantId;
}

function normalizeOrgStoreLinks(snapshot: EnterpriseMerchantSnapshot): boolean {
  let changed = false;
  for (const store of snapshot.stores) {
    const linked = resolveStoreLinkedMerchantId(snapshot, store);
    if (linked && store.linkedMerchantId !== linked) {
      store.linkedMerchantId = linked;
      changed = true;
    }
    if (!isMidFormat(store.storeId)) {
      const next = migrateLegacyStoreIdToMid(store.storeId, snapshot);
      if (next !== store.storeId) {
        store.storeId = next;
        changed = true;
      }
    }
    const linkedMerchant = linked ? snapshot.merchants.find((m) => m.merchantId === linked) : undefined;
    const orgMount = linked ? findExternalOrgMount(snapshot, linked) : undefined;
    if (linkedMerchant?.orgType === "single-store" && !orgMount && store.demoExpansionSlot == null && store.name !== linkedMerchant.name) {
      store.name = linkedMerchant.name;
      changed = true;
    }
    if (linkedMerchant?.address && !store.address) {
      store.address = linkedMerchant.address;
      changed = true;
    }
  }
  return changed;
}

function storeDedupeKey(snapshot: EnterpriseMerchantSnapshot, store: MerchantOrgStore): string {
  if (store.demoExpansionSlot != null) return `${store.merchantId}::demo-expansion::${store.demoExpansionSlot}`;
  const linked = resolveStoreLinkedMerchantId(snapshot, store);
  if (linked) {
    const ownChainStore = linked === store.merchantId &&
      snapshot.merchants.some((merchant) => merchant.merchantId === linked && merchant.orgType === "chain");
    return ownChainStore ? `${store.merchantId}::${store.code}` : `${store.merchantId}::${linked}`;
  }
  const name = store.name.trim().toLowerCase();
  const address = (store.address ?? "").trim().toLowerCase();
  return `${store.merchantId}::${name}::${address}`;
}

function isGeneratedStoreId(storeId: string): boolean {
  return /^store-[a-z0-9]+-[a-z0-9]+$/.test(storeId);
}

function pickPreferredStore(a: MerchantOrgStore, b: MerchantOrgStore): MerchantOrgStore {
  const aMid = isMidFormat(a.storeId);
  const bMid = isMidFormat(b.storeId);
  if (aMid !== bMid) return aMid ? a : b;
  const aGen = isGeneratedStoreId(a.storeId);
  const bGen = isGeneratedStoreId(b.storeId);
  if (aGen !== bGen) return aGen ? b : a;
  if (a.mountedAt && b.mountedAt && a.mountedAt !== b.mountedAt) {
    return a.mountedAt >= b.mountedAt ? a : b;
  }
  return a.storeId.localeCompare(b.storeId) <= 0 ? a : b;
}

/** 同一组织下按挂载品牌 / 名称+地址去重，保留 MID 门店记录 */
function dedupeMerchantOrgStores(snapshot: EnterpriseMerchantSnapshot): boolean {
  normalizeOrgStoreLinks(snapshot);
  const keepIds = new Set<string>();
  const groups = new Map<string, MerchantOrgStore[]>();

  for (const store of snapshot.stores) {
    const key = storeDedupeKey(snapshot, store);
    const list = groups.get(key) ?? [];
    list.push(store);
    groups.set(key, list);
  }

  for (const group of groups.values()) {
    const preferred = group.reduce(pickPreferredStore);
    keepIds.add(preferred.storeId);
  }

  const before = snapshot.stores.length;
  snapshot.stores = snapshot.stores.filter((s) => keepIds.has(s.storeId));
  return snapshot.stores.length !== before;
}

function dedupeStoresList(
  snapshot: EnterpriseMerchantSnapshot,
  stores: MerchantOrgStore[],
): MerchantOrgStore[] {
  const groups = new Map<string, MerchantOrgStore>();
  for (const store of stores) {
    const key = storeDedupeKey(snapshot, store);
    const existing = groups.get(key);
    groups.set(key, existing ? pickPreferredStore(existing, store) : store);
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
}

function migrateSnapshotP3(snapshot: EnterpriseMerchantSnapshot): boolean {
  let changed = false;
  const seed = buildSeedSnapshot();
  if (!snapshot.enterprises.length) {
    snapshot.enterprises = seed.enterprises;
    changed = true;
  }
  for (const seedMerchant of seed.merchants) {
    if (!snapshot.merchants.some((m) => m.merchantId === seedMerchant.merchantId)) {
      snapshot.merchants.push({ ...seedMerchant });
      changed = true;
    }
  }
  for (const b of seed.brands) {
    if (!snapshot.brands.some((x) => x.brandId === b.brandId)) {
      snapshot.brands.push(b);
      changed = true;
    }
  }
  for (const r of seed.regions) {
    if (!snapshot.regions.some((x) => x.regionId === r.regionId)) {
      snapshot.regions.push(r);
      changed = true;
    }
  }
  for (const s of seed.stores) {
    if (snapshot.stores.some((x) => x.storeId === s.storeId)) continue;
    if (
      snapshot.stores.some(
        (x) => storeDedupeKey(snapshot, x) === storeDedupeKey(seed, s),
      )
    ) {
      continue;
    }
    snapshot.stores.push(s);
    changed = true;
  }
  for (const cap of seed.capabilities) {
    if (!snapshot.capabilities.some((c) => c.merchantId === cap.merchantId)) {
      snapshot.capabilities.push(cap);
      changed = true;
    }
  }
  for (const merchant of snapshot.merchants) {
    if (merchant.licenseAutoSuspend === undefined) {
      merchant.licenseAutoSuspend = true;
      changed = true;
    }
    if (!merchant.crmContractId && seed.merchants.find((m) => m.merchantId === merchant.merchantId)?.crmContractId) {
      Object.assign(merchant, {
        crmContractId: seed.merchants.find((m) => m.merchantId === merchant.merchantId)?.crmContractId,
        crmAccountId: seed.merchants.find((m) => m.merchantId === merchant.merchantId)?.crmAccountId,
        contractStatus: seed.merchants.find((m) => m.merchantId === merchant.merchantId)?.contractStatus,
      });
      changed = true;
    }
  }
  for (const request of snapshot.requests) {
    if (!request.enterpriseId) {
      request.enterpriseId = DEMO_ENTERPRISE_ID;
      changed = true;
    }
  }
  for (const merchant of snapshot.merchants) {
    if (!snapshot.slaMetrics.some((s) => s.merchantId === merchant.merchantId)) {
      snapshot.slaMetrics.push(buildDefaultSlaMetrics(merchant.merchantId));
      changed = true;
    }
  }
  enrichLicenseFields(snapshot);
  return changed;
}

function addDaysIso(from: Date, days: number): string {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  return d.toISOString();
}


function readSnapshot(): EnterpriseMerchantSnapshot {
  if (snapshotReadDepth > 0 && cachedSnapshot) {
    return cachedSnapshot;
  }
  snapshotReadDepth += 1;
  try {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = normalizeSnapshot(JSON.parse(raw) as EnterpriseMerchantSnapshot);
        let changed = migrateGroups(parsed);
        if (mergeSeedMerchants(parsed)) changed = true;
        if (parsed.merchants.length) {
          changed = migrateLegacyBidFields(parsed) || changed;
          if (migrateStoreIdsToMidFormat(parsed)) changed = true;
          if (migrateSnapshotP3(parsed)) changed = true;
          // Provisioning is external. An empty request list is valid; never
          // rewrite it on reads or recreate a removed application workflow.
          // Legacy closing requests remain paused until explicitly handled; no automatic close.
          if (processLicenseExpiry(parsed)) changed = true;
          if (dedupeMerchantOrgStores(parsed)) changed = true;
          if (needsOrgMidMigration(parsed)) {
            if (migrateOrgMidSchema(parsed)) changed = true;
          }
          if (dedupeMerchantOrgStores(parsed)) changed = true;
          if (migrateBrandDisplayNames(parsed)) changed = true;
          if (ensureDemoOrganizationStores(parsed)) changed = true;
          if (ensureDemoOrganizationExpansion(parsed)) changed = true;
          enrichLicenseFields(parsed);
          if (changed) writeSnapshot(parsed);
          cachedSnapshot = parsed;
          return parsed;
        }
      }
    } catch {
      /* ignore */
    }
    const seed = buildSeedSnapshot();
    ensureDemoOrganizationStores(seed);
    ensureDemoOrganizationExpansion(seed);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    } catch {
      /* ignore */
    }
    for (const group of seed.groups) {
      deferChainBrandOrgSync(group.groupId);
    }
    cachedSnapshot = seed;
    return seed;
  } finally {
    snapshotReadDepth -= 1;
    if (snapshotReadDepth === 0) {
      flushDeferredChainBrandOrgSyncs();
    }
  }
}

function writeSnapshot(snapshot: EnterpriseMerchantSnapshot): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    /* ignore */
  }
  cachedSnapshot = snapshot;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(SNAPSHOT_CHANGED_EVENT));
  }
}

function appendChangelog(
  snapshot: EnterpriseMerchantSnapshot,
  entry: Omit<MerchantChangeLogEntry, "id" | "at">,
): void {
  const merchant = snapshot.merchants.find((m) => m.merchantId === entry.merchantId);
  snapshot.changelog.unshift({
    ...entry,
    enterpriseId: entry.enterpriseId ?? merchant?.enterpriseId ?? activeEnterpriseId(),
    id: genId("mcl"),
    at: nowIso(),
  });
}

export function recordMerchantFirstLogin(id:string):void {
 const snap=readSnapshot(),m=snap.merchants.find(m=>m.merchantId===id);if(!m||m.status!=='active'||m.firstLoginAt)return;m.firstLoginAt=nowIso();localStorage.setItem(STORAGE_KEY,JSON.stringify(snap));cachedSnapshot=snap;
}

export function ensureBrandStoreDemoPresets():void {
  const snap = readSnapshot();
  const filled = fillBrandStoreDemoPresets(snap, snap.brandStoreDemoFresh === true, getAuthenticatedEmail()?.toLowerCase() === DEMO_LOGIN_ACCOUNT);
  if (filled) {
    delete snap.brandStoreDemoFresh;
    ensureDemoOrganizationStores(snap);
  }
  const expanded = ensureDemoOrganizationExpansion(snap);
  if (filled || expanded) {
    enrichLicenseFields(snap);
    writeSnapshot(snap);
  }
}

export function getEnterpriseMerchantSnapshotForAuthorization():EnterpriseMerchantSnapshot{return readSnapshot();}
export function getEnterpriseMerchantSnapshot(): EnterpriseMerchantSnapshot {
  const snap=readSnapshot();if(!providerScopeActive())return snap;
  const merchants=snap.merchants.filter(m=>providerBrandListed(m.merchantId)),brandIds=new Set(merchants.map(m=>m.merchantId));
  const stores=snap.stores.filter(s=>brandIds.has(s.merchantId)&&providerTargetAllowed(s.merchantId,s.storeId)),storeIds=new Set(stores.map(s=>s.storeId));
  return {...snap,merchants,stores,brands:snap.brands.filter(b=>brandIds.has(b.merchantId)),regions:snap.regions.filter(r=>brandIds.has(r.merchantId)),capabilities:snap.capabilities.filter(c=>providerTargetAllowed(c.merchantId)),storeCapabilities:snap.storeCapabilities?.filter(c=>storeIds.has(c.storeId)),changelog:snap.changelog.filter(c=>c.storeId?storeIds.has(c.storeId):!!c.merchantId&&providerTargetAllowed(c.merchantId))};
}

export function getMerchants(filter: MerchantFilter = {}): EnterpriseMerchant[] {
  const snap = readSnapshot();
  const all = filter.allEnterprises === true;
  const eid = activeEnterpriseId();
  const linkedTenants = filter.excludeLinkedStoreTenants ? linkedStoreTenantIds(snap) : null;
  return snap.merchants.filter((m) => {
    if(providerScopeActive()&&!providerBrandListed(m.merchantId))return false;
    if (linkedTenants?.has(m.merchantId)) return false;
    if (!all && m.enterpriseId !== eid) return false;
    if (filter.status && serviceStatus(m.status) !== serviceStatus(filter.status)) return false;
    if (filter.orgType && m.orgType !== filter.orgType) return false;
    if (filter.groupId && m.groupId !== filter.groupId) return false;
    if (filter.query) {
      const q = filter.query.trim().toLowerCase();
      const hay = [m.name, m.code, m.bid, m.merchantId, m.primaryAdminEmail, m.contactName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function getMerchantById(merchantId: string): EnterpriseMerchant | undefined {
  return readSnapshot().merchants.find((m) => m.merchantId === merchantId);
}

export function getGroups(filter: GroupFilter = {}): EnterpriseGroup[] {
  const all = filter.allEnterprises === true;
  const eid = all ? undefined : resolveGroupEnterpriseId(filter.enterpriseId);
  return readSnapshot()
    .groups.filter((g) => {
      if (!all && g.enterpriseId !== eid) return false;
      if (filter.status && g.status !== filter.status) return false;
      if (filter.query) {
        const q = filter.query.trim().toLowerCase();
        const hay = [g.name, g.code, g.groupId, g.description].filter(Boolean).join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (!all && eid === DEMO_ENTERPRISE_ID) {
        if (a.groupId === DEFAULT_MIJU_GROUP_ID) return -1;
        if (b.groupId === DEFAULT_MIJU_GROUP_ID) return 1;
      }
      return a.name.localeCompare(b.name, "zh-CN");
    });
}

export function getGroupById(groupId: string, enterpriseId?: string): EnterpriseGroup | undefined {
  const eid = resolveGroupEnterpriseId(enterpriseId);
  const group = readSnapshot().groups.find((g) => g.groupId === groupId);
  if (!group || group.enterpriseId !== eid) return undefined;
  return group;
}

export function getGroupName(groupId: string | undefined): string {
  if (!groupId) return "—";
  const group = readSnapshot().groups.find((g) => g.groupId === groupId);
  return group?.name ?? groupId;
}

export function countMerchantsForGroup(groupId: string, enterpriseId?: string): number {
  const snap = readSnapshot();
  const group = snap.groups.find((g) => g.groupId === groupId);
  const eid = group?.enterpriseId ?? resolveGroupEnterpriseId(enterpriseId);
  return snap.merchants.filter((m) => m.enterpriseId === eid && m.groupId === groupId).length;
}

export function createGroup(
  input: CreateGroupInput,
  operatorEmail = DEMO_OPERATOR,
  enterpriseId?: string,
): EnterpriseGroup {
  const snap = readSnapshot();
  const eid = resolveGroupEnterpriseId(enterpriseId);
  const groupId = genId("group");
  const code = input.code?.trim() || slugCode(input.name) || groupId;
  const group: EnterpriseGroup = {
    groupId,
    enterpriseId: eid,
    name: input.name.trim(),
    code,
    description: input.description?.trim() || undefined,
    status: "active",
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  snap.groups.push(group);
  appendChangelog(snap, {
    merchantId: "enterprise",
    action: "group.create",
    operatorEmail,
    detail: `创建集团「${group.name}」（${group.code}）`,
  });
  writeSnapshot(snap);
  notifyChainBrandOrgSync(group.groupId);
  return group;
}

export function updateGroup(
  groupId: string,
  input: UpdateGroupInput,
  operatorEmail = DEMO_OPERATOR,
  enterpriseId?: string,
): EnterpriseGroup | null {
  const snap = readSnapshot();
  const eid = resolveGroupEnterpriseId(enterpriseId);
  const group = snap.groups.find((g) => g.groupId === groupId && g.enterpriseId === eid);
  if (!group) return null;
  const name = input.name.trim();
  if (!name) return null;
  group.name = name;
  group.description = input.description?.trim() || undefined;
  if (input.status) group.status = input.status;
  group.updatedAt = nowIso();
  appendChangelog(snap, {
    merchantId: "enterprise",
    action: "group.update",
    operatorEmail,
    detail: `更新集团「${group.name}」（${group.code}）`,
  });
  writeSnapshot(snap);
  notifyChainBrandOrgSync(group.groupId);
  return group;
}

export function deleteGroup(
  groupId: string,
  operatorEmail = DEMO_OPERATOR,
  enterpriseId?: string,
): { ok: true } | { ok: false; reason: string } {
  const snap = readSnapshot();
  const eid = resolveGroupEnterpriseId(enterpriseId);
  const group = snap.groups.find((g) => g.groupId === groupId && g.enterpriseId === eid);
  if (!group) return { ok: false, reason: "集团不存在" };
  const brandCount = countMerchantsForGroup(groupId);
  if (brandCount > 0) {
    return { ok: false, reason: `该集团下仍有 ${brandCount} 个品牌，请先迁移或删除品牌后再删除集团` };
  }
  snap.groups = snap.groups.filter((g) => g.groupId !== groupId);
  appendChangelog(snap, {
    merchantId: "enterprise",
    action: "group.delete",
    operatorEmail,
    detail: `删除集团「${group.name}」（${group.code}）`,
  });
  writeSnapshot(snap);
  notifyChainBrandOrgSync(groupId);
  return { ok: true };
}

export function getGroupsForSelect(filter: Pick<GroupFilter, "allEnterprises" | "enterpriseId"> = {}): { groupId: string; name: string }[] {
  return getGroups({ status: "active", ...filter }).map((g) => ({ groupId: g.groupId, name: g.name }));
}

export function getMerchantBrands(merchantId: string): MerchantOrgBrand[] {
  return readSnapshot().brands.filter((b) => b.merchantId === merchantId);
}

export function getMerchantRegions(merchantId: string): MerchantOrgRegion[] {
  return readSnapshot().regions.filter((r) => r.merchantId === merchantId);
}

export function createMerchantRegion(merchantId: string, name: string, storeIds: string[], parentRegionId = ''): MerchantOrgRegion {
  const actor = getAuthenticatedEmail();
  const snapshot = structuredClone(readSnapshot());
  const merchant = snapshot.merchants.find(item => item.merchantId === merchantId);
  if (!merchant || !actor || !canEditBrandBasicInfo(merchant)) throw Error('当前品牌不可新建区域。');
  const value = name.trim();
  if (!value || value.length > 60) throw Error('区域名称需为 1–60 个字符。');
  if (snapshot.regions.some(region => region.merchantId === merchantId && (region.parentRegionId || '') === parentRegionId && region.name.trim().toLowerCase() === value.toLowerCase())) {
    throw Error('同一上级区域下已存在同名区域。');
  }
  const parent = snapshot.regions.find(item => item.merchantId === merchantId && item.regionId === parentRegionId);
  if (parentRegionId && !parent) throw Error('上级区域已变化，请重新选择。');
  if (parent && snapshot.stores.some(store => store.merchantId === merchantId && store.regionId === parentRegionId)) {
    throw Error('该区域已有直属门店，不能新增子区域。');
  }
  const ids = new Set(storeIds);
  const stores = snapshot.stores.filter(store => ids.has(store.storeId) && store.merchantId === merchantId);
  if (stores.length !== ids.size || stores.some(store => !providerTargetAllowed(merchantId, store.storeId))) {
    throw Error('所选门店的归属或查看权限已变化，请刷新后重试。');
  }
  const organization = snapshot.brands.find(brand => brand.merchantId === merchantId &&
    (parent ? brand.brandId === parent.brandId : stores.length ? brand.brandId === stores[0].brandId : brand.status === 'active'));
  if (!organization || stores.some(store => store.brandId !== organization.brandId)) {
    throw Error('请选择同一品牌组织下的门店。');
  }
  const regionId = genId('region');
  const region = { regionId, merchantId, brandId: organization.brandId, name: value, code: regionId, parentRegionId };
  snapshot.regions.push(region);
  stores.forEach(store => { store.regionId = regionId; });
  appendChangelog(snapshot, {
    merchantId, action: 'org.region.create', operatorEmail: actor,
    detail: `新建区域「${value}」，纳入 ${stores.length} 家门店`,
    facts: {
      category: '品牌区域', title: '新建区域', target: value, source: 'M 平台运营',
      fields: [{ name: '区域名称', before: '—', after: value }, { name: '上级区域', before: '—', after: parent ? regionPath(snapshot.regions, parentRegionId) : '无（一级区域）' }],
    },
  });
  persistBrandConfiguration(snapshot);
  notifyChainBrandOrgSyncForMerchant(merchantId);
  return region;
}

export function changeMerchantRegion(
  merchantId: string, regionId: string, change: { name: string; parentRegionId?: string; storeChanges: ReadonlyArray<{ storeId: string; previousRegionId: string; include: boolean }> } | { remove: true },
): void {
  const actor = getAuthenticatedEmail();
  const snapshot = structuredClone(readSnapshot());
  const merchant = snapshot.merchants.find(item => item.merchantId === merchantId);
  const index = snapshot.regions.findIndex(item => item.merchantId === merchantId && item.regionId === regionId);
  const region = snapshot.regions[index];
  if (!actor || !merchant || !region || !canEditBrandBasicInfo(merchant)) throw Error('当前区域不可修改。');
  const before = region.name;
  const removing = 'remove' in change;
  const title = removing ? '删除区域' : '编辑区域';
  const fields: Array<{ name: string; before: string; after: string }> = [];
  let detail: string;
  if (removing) {
    const subtree = regionDescendants(snapshot.regions.filter(item => item.merchantId === merchantId), regionId);
    const affected = snapshot.stores.filter(store => store.merchantId === merchantId && subtree.has(store.regionId));
    if (affected.some(store => !providerTargetAllowed(merchantId, store.storeId))) {
      throw Error('当前权限无法调整该区域的全部门店。');
    }
    for (const store of affected) {
      store.regionId = '';
      fields.push({ name: `${store.name} · ${store.storeId}`, before: regionPath(snapshot.regions, store.regionId), after: '未分配区域' });
    }
    snapshot.regions = snapshot.regions.filter(item => !subtree.has(item.regionId));
    fields.unshift({ name: '区域名称', before, after: '—' });
    detail = `删除区域「${before}」及其子区域（共 ${subtree.size} 个区域），${affected.length} 家门店变为未分配区域`;
  } else {
    const parentRegionId = change.parentRegionId ?? region.parentRegionId ?? '';
    const parent = snapshot.regions.find(item => item.merchantId === merchantId && item.regionId === parentRegionId);
    if (parentRegionId && (!parent || parent.brandId !== region.brandId)) throw Error('上级区域已变化，请重新选择。');
    if (parentRegionId && regionDescendants(snapshot.regions, regionId).has(parentRegionId)) throw Error('上级区域不能是当前区域或其子区域。');
    const after = change.name.trim();
    if (!after || after.length > 60) throw Error('区域名称需为 1–60 个字符。');
    if (snapshot.regions.some(other => other.merchantId === merchantId && other.regionId !== regionId && (other.parentRegionId || '') === parentRegionId &&
      other.name.trim().toLowerCase() === after.toLowerCase())) throw Error('同一上级区域下已存在同名区域。');
    const storeById = new Map(snapshot.stores.filter(store => store.merchantId === merchantId &&
      store.brandId === region.brandId).map(store => [store.storeId, store]));
    const regionNames = new Map(snapshot.regions.filter(item => item.merchantId === merchantId)
      .map(item => [item.regionId, regionPath(snapshot.regions, item.regionId)]));
    let added = 0;
    let removed = 0;
    for (const edit of change.storeChanges) {
      const store = storeById.get(edit.storeId);
      if (!store || !providerTargetAllowed(merchantId, edit.storeId) || store.regionId !== edit.previousRegionId ||
        edit.include === (store.regionId === regionId)) {
        throw Error('门店归属或权限已变化，请重新打开编辑后重试。');
      }
      fields.push({ name: `${store.name} · ${store.storeId}`, before: regionNames.get(store.regionId) ?? '未分配区域',
        after: edit.include ? after : '未分配区域' });
      store.regionId = edit.include ? regionId : '';
      if (edit.include) added++;
      else removed++;
    }
    if (before !== after) fields.unshift({ name: '区域名称', before, after });
    if ((region.parentRegionId || '') !== parentRegionId) fields.unshift({ name: '上级区域', before: regionPath(snapshot.regions, region.parentRegionId || '') || '无（一级区域）', after: regionPath(snapshot.regions, parentRegionId) || '无（一级区域）' });
    if (!fields.length) return;
    region.parentRegionId = parentRegionId;
    region.name = after;
    detail = `编辑区域「${after}」${added || removed ? `，添加 ${added} 家门店，移出 ${removed} 家门店` : ''}`;
  }
  appendChangelog(snapshot, {
    merchantId, action: removing ? 'org.region.delete' : 'org.region.update', operatorEmail: actor,
    detail, facts: { category: '品牌区域', title, target: before, source: 'M 平台运营', fields },
  });
  persistBrandConfiguration(snapshot);
  notifyChainBrandOrgSyncForMerchant(merchantId);
}

export function setBrandStoreRegions(
  merchantId: string, changes: ReadonlyArray<{ storeId: string; before: string; after: string }>,
): void {
  const actor = getAuthenticatedEmail();
  const snapshot = structuredClone(readSnapshot());
  const merchant = snapshot.merchants.find(item => item.merchantId === merchantId);
  if (!actor || !merchant || !canEditBrandBasicInfo(merchant)) throw Error('当前品牌不可调整门店区域。');
  const operationId = genId('store-region');
  for (const change of changes) {
    const store = snapshot.stores.find(item => item.merchantId === merchantId && item.storeId === change.storeId);
    const target = snapshot.regions.find(item => item.merchantId === merchantId && item.regionId === change.after);
    if (!store || !providerTargetAllowed(merchantId, change.storeId) || store.regionId !== change.before ||
      change.after && (!target || target.brandId !== store.brandId)) throw Error('门店归属、区域或权限已变化，请重新打开后重试。');
    if (change.before === change.after) continue;
    store.regionId = change.after;
    appendChangelog(snapshot, { merchantId, storeId: store.storeId, action: 'org.store.region.update', operatorEmail: actor,
      detail: `调整「${store.name}」所属区域`,
      facts: { category: '品牌门店', title: '设置所属区域', target: store.name + ' · ' + store.storeId,
        source: 'M 平台运营', operationId, fields: [{ name: '所属区域',
          before: regionPath(snapshot.regions, change.before) || '未分配区域',
          after: regionPath(snapshot.regions, change.after) || '未分配区域' }] } });
  }
  persistBrandConfiguration(snapshot);
  notifyChainBrandOrgSyncForMerchant(merchantId);
}

export function setStoreServicePauseMark(merchantId: string, storeId: string, paused: boolean): void {
  const actor = getAuthenticatedEmail();
  const snapshot = structuredClone(readSnapshot());
  const merchant = snapshot.merchants.find(item => item.merchantId === merchantId);
  const store = snapshot.stores.find(item => item.merchantId === merchantId && item.storeId === storeId);
  if (!actor || !merchant || !store || !canEditBrandBasicInfo(merchant) || !providerTargetAllowed(merchantId, storeId)) {
    throw Error('当前门店不可修改服务标记。');
  }
  if (Boolean(store.servicePauseMarked) === paused) return;
  store.servicePauseMarked = paused || undefined;
  const title = paused ? '暂停服务' : '取消暂停标记';
  appendChangelog(snapshot, {
    merchantId, storeId, action: 'store.service-pause-mark', operatorEmail: actor,
    detail: paused ? '已添加服务暂停标记' : '已取消服务暂停标记',
    facts: {
      category: '品牌门店', title, source: 'M 平台运营', target: store.name + ' · ' + storeId,
      fields: [{ name: '服务标记', before: paused ? '—' : '服务已暂停', after: paused ? '服务已暂停' : '—' }],
    },
  });
  persistBrandConfiguration(snapshot);
}

export function getMerchantStores(merchantId: string): MerchantOrgStore[] {
  const snap = readSnapshot();
  const stores = snap.stores.filter((s) => s.merchantId === merchantId&&(!providerScopeActive()||providerTargetAllowed(merchantId,s.storeId)));
  return dedupeStoresList(snap, stores);
}

export function getMerchantCapability(merchantId: string): MerchantCapabilitySnapshot | undefined {
  const cap = readSnapshot().capabilities.find((c) => c.merchantId === merchantId);
  if (!cap) return undefined;
  return { ...cap, services: migrateLegacyMerchantServices(cap.services) };
}

export function getStoreById(storeId: string): MerchantOrgStore | undefined {
  return readSnapshot().stores.find((s) => s.storeId === storeId);
}

function effectiveStoreCapability(snap:EnterpriseMerchantSnapshot,stored:StoreCapabilitySnapshot):StoreCapabilitySnapshot {
  if(stored.menuMode!=='inherit')return stored;
  const store=snap.stores.find(s=>s.storeId===stored.storeId&&s.merchantId===stored.merchantId),cap=store&&snap.capabilities.find(c=>c.merchantId===store.merchantId);
  return {...stored,enabledKeys:cap?[...brandStorePerspectiveCeiling(cap)].sort():[]};
}
export function getStoreCapability(storeId: string): StoreCapabilitySnapshot | undefined {
  const snap=readSnapshot(),stored=snap.storeCapabilities?.find(c=>c.storeId===storeId);
  return stored?effectiveStoreCapability(snap,stored):undefined;
}

/** 按品牌上限裁剪该品牌下各门店的 enabledKeys */
function pruneStoreCapabilitiesForMerchant(
  snap: EnterpriseMerchantSnapshot,
  merchantId: string,
  ceiling: Set<string>,
): number {
  if (!snap.storeCapabilities) snap.storeCapabilities = [];
  let pruned = 0;
  for (const sc of snap.storeCapabilities) {
    if (sc.merchantId !== merchantId || sc.menuMode === "inherit") continue;
    const next = sc.enabledKeys.filter((k) => ceiling.has(k));
    if (next.length !== sc.enabledKeys.length) {
      sc.enabledKeys = next;
      sc.updatedAt = nowIso();
      pruned += 1;
    }
  }
  return pruned;
}

export function saveStoreCapability(
  storeId: string,
  input: UpdateStoreCapabilityInput,
  operatorEmail = DEMO_OPERATOR,
): StoreCapabilitySnapshot | null {
  const snap = readSnapshot();
  const store = snap.stores.find((s) => s.storeId === storeId);
  if (!store) return null;
  assertProviderTarget(store.merchantId,storeId);
  if(providerScopeActive()&&currentMAccess(mPageKey('stores'))!=='edit'&&currentMAccess(mPageKey('brands'))!=='edit')throw Error('暂无门店菜单编辑权限。');

  const brandCap = snap.capabilities.find((c) => c.merchantId === store.merchantId);
  if (!brandCap) return null;

  const productLineId = resolveMerchantServiceProductLine(brandCap.productLineIds);
  const ceiling = brandStoreSelectableCeiling(
    { ...brandCap, services: migrateLegacyMerchantServices(brandCap.services) },
    productLineId,
  );

  let enabledKeys: string[];
  if (input.includedSelection && input.paidSelection) {
    enabledKeys = storeSelectionsToEnabledKeys(input.includedSelection, input.paidSelection, ceiling);
  } else {
    enabledKeys = [...new Set((input.enabledKeys ?? []).filter((k) => ceiling.has(k)))].sort();
  }

  if (!snap.storeCapabilities) snap.storeCapabilities = [];
  let sc = snap.storeCapabilities.find((c) => c.storeId === storeId);
  const prevKeys = sc ? [...effectiveStoreCapability(snap,sc).enabledKeys] : [];
  if (!sc) {
    sc = {
      storeId,
      merchantId: store.merchantId,
      enabledKeys: [],
    };
    snap.storeCapabilities.push(sc);
  }
  sc.menuMode = "independent";
  sc.enabledKeys = enabledKeys;
  sc.merchantId = store.merchantId;
  sc.updatedAt = nowIso();
  sc.updatedBy = operatorEmail;

  const prevSet = new Set(prevKeys);
  const nextSet = new Set(enabledKeys);
  const added = enabledKeys.filter((k) => !prevSet.has(k));
  const removed = prevKeys.filter((k) => !nextSet.has(k));
  const diffParts: string[] = [`${prevKeys.length} → ${enabledKeys.length} 项`];
  if (added.length > 0) diffParts.push(`新增 ${added.length}`);
  if (removed.length > 0) diffParts.push(`关闭 ${removed.length}`);

  appendChangelog(snap, {
    merchantId: store.merchantId,
    storeId,
    action: "store.capability.update",
    operatorEmail,
    detail: `更新门店「${store.name}」能力与服务（${diffParts.join(" · ")}）`,
  });
  writeSnapshot(snap);
  return { ...sc };
}

export function getMerchantChangelog(merchantId?: string): MerchantChangeLogEntry[] {
  const snap = readSnapshot();
  const eid = activeEnterpriseId();
  const ids = merchantIdsForEnterprise(snap, eid);
  let logs = snap.changelog.filter((l) => (l.enterpriseId === eid || ids.has(l.merchantId) || l.merchantId === "enterprise")&&(!providerScopeActive()||(l.storeId&&l.action!=='org.store.remove'?providerTargetAllowed(l.merchantId,l.storeId):providerTargetAllowed(l.merchantId))));
  if (!merchantId) return logs;
  return logs.filter((l) => l.merchantId === merchantId);
}

/** 门店能力相关变更记录（按 MID 过滤；兼容旧日志用 detail 含 MID 匹配） */
export function getStoreChangelog(storeId: string): MerchantChangeLogEntry[] {
  const snap = readSnapshot();
  const store = snap.stores.find((s) => s.storeId === storeId);
  const merchantId = store?.merchantId;
  return snap.changelog.filter((l) => {
    if (l.storeId === storeId) return true;
    if (!l.action.startsWith("store.capability")) return false;
    if (l.detail.includes(`（${storeId}）`) || l.detail.includes(storeId)) return true;
    return Boolean(merchantId && l.merchantId === merchantId && l.detail.includes(storeId));
  });
}

export function countStoresForMerchant(merchantId: string): number {
  return getMerchantStores(merchantId).length;
}

export function getEnterpriseStoreList(filter: EnterpriseStoreListFilter = {}): EnterpriseStoreListRow[] {
  const snap = readSnapshot();
  const all = filter.allEnterprises === true;
  const eid = activeEnterpriseId();
  const enterpriseNameById = new Map(snap.enterprises.map((e) => [e.enterpriseId, e.name]));
  const groupNameById = new Map(snap.groups.map((g) => [g.groupId, g.name]));
  const merchants = snap.merchants.filter((m) => {
    if (!all && m.enterpriseId !== eid) return false;
    if (filter.groupId && m.groupId !== filter.groupId) return false;
    if (filter.merchantId && m.merchantId !== filter.merchantId) return false;
    return true;
  });
  const regionNameById = new Map(
    snap.regions.map((r) => [`${r.merchantId}:${r.regionId}`, r.name] as const),
  );
  const merchantNameById = new Map(snap.merchants.map((m) => [m.merchantId, m.name] as const));
  const rows: EnterpriseStoreListRow[] = [];

  for (const merchant of merchants) {
    for (const store of getMerchantStores(merchant.merchantId)) {
      if (filter.status && store.status !== filter.status) continue;
      if (filter.query) {
        const q = filter.query.trim().toLowerCase();
        const regionName = regionNameById.get(`${merchant.merchantId}:${store.regionId}`);
        const linkedName = merchantNameById.get(store.linkedMerchantId);
        const hay = [
          store.name,
          store.code,
          store.storeId,
          store.address,
          store.postalCode,
          merchant.name,
          merchant.bid,
          regionName,
          linkedName,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) continue;
      }
      rows.push({
        store,
        enterpriseId: merchant.enterpriseId,
        enterpriseName: enterpriseNameById.get(merchant.enterpriseId) ?? merchant.enterpriseId,
        groupId: merchant.groupId,
        groupName: groupNameById.get(merchant.groupId) ?? merchant.groupId,
        merchantId: merchant.merchantId,
        merchantName: merchant.name,
        merchantBid: merchant.bid,
        regionName: regionNameById.get(`${merchant.merchantId}:${store.regionId}`),
        linkedMerchantName:
          store.linkedMerchantId && store.linkedMerchantId !== merchant.merchantId
            ? merchantNameById.get(store.linkedMerchantId)
            : undefined,
      });
    }
  }

  return rows.sort(
    (a, b) =>
      a.groupName.localeCompare(b.groupName, "zh-CN") ||
      a.merchantName.localeCompare(b.merchantName, "zh-CN") ||
      a.store.name.localeCompare(b.store.name, "zh-CN"),
  );
}

export function getMerchantOverviewStats(): {
  total: number;
  active: number;
  onboarding: number;
  suspended: number;
  draft: number;
  closed: number;
  storeCount: number;
  expiringSoon: number;
} {
  const snap = readSnapshot();
  const eid = activeEnterpriseId();
  const merchants = snap.merchants.filter((m) => m.enterpriseId === eid&&(!providerScopeActive()||providerBrandListed(m.merchantId)));
  const ids = merchantIdsForEnterprise(snap, eid);
  const in30Days = Date.now() + 30 * 24 * 60 * 60 * 1000;
  return {
    total: merchants.length,
    active: merchants.filter((m) => m.status === "active").length,
    onboarding: merchants.filter((m) => m.status === "onboarding" || m.status === "draft").length,
    suspended: merchants.filter((m) => serviceStatus(m.status) === "suspended").length,
    draft: merchants.filter((m) => m.status === "draft").length,
    closed: merchants.filter((m) => m.status === "closed").length,
    storeCount: snap.stores.filter((s) => ids.has(s.merchantId)&&(!providerScopeActive()||providerTargetAllowed(s.merchantId,s.storeId))).length,
    expiringSoon: merchants.filter((m) => {
      if (!m.contractExpiresAt) return false;
      const exp = new Date(m.contractExpiresAt).getTime();
      return exp > Date.now() && exp <= in30Days;
    }).length,
  };
}

export function getMerchantStatusLabel(status: MerchantStatus): string {
  const map: Record<MerchantStatus, string> = {
    draft: "待启用",
    onboarding: "待启用",
    active: "已启用",
    suspended: "已暂停",
    closing: "已暂停（历史关闭待处理）",
    closed: "已关闭",
  };
  return map[status] ?? status;
}

export function getMerchantOrgTypeLabel(orgType: EnterpriseMerchant["orgType"]): string {
  return orgType === "chain" ? "连锁" : "单店";
}

export function getStoreStatusLabel(status: MerchantOrgStore["status"]): string {
  const map: Record<MerchantOrgStore["status"], string> = {
    preparing: "筹备中",
    open: "已开业（按近30天判定）",
    closed: "暂停经营",
    terminated: "已关闭",
    archived: "已归档",
  };
  return map[status] ?? status;
}

export function getStoreOperatingStatus(store:MerchantOrgStore,now=new Date()):StoreBusinessResult {
 const timezone=getMerchantById(store.merchantId)?.timezone??'Asia/Shanghai';
 const scenario=store.linkedMerchantId==='demo-store-sh-daning'?'zero':store.linkedMerchantId==='demo-store-sh-nanxiang'?'missing':undefined;
 return resolveStoreBusinessStatus(store,timezone,readStoreBusinessFacts(store.storeId,timezone,now,scenario),now);
}

export function statusBadgeClass(status: MerchantStatus): string {
  if (status === "active") return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400";
  if (status === "suspended" || status === "closing") return "bg-destructive/15 text-destructive";
  if (status === "onboarding" || status === "draft") return "bg-amber-500/15 text-amber-700 dark:text-amber-400";
  return "bg-muted text-muted-foreground";
}

export function businessTypeLabel(id: string): string {
  return getBusinessTypeOptions().find(b=>b.id===id)?.label??id;
}

export function productLineLabel(id: string): string {
  return fohLineNavLabel(id);
}

export function getBusinessTypeOptions(): { id: string; label: string }[] {
  return [...PLATFORM_PRESET_BUILTIN_BUSINESS_TYPES,...listCustomBusinessTypes()].map(b=>({id:b.id,label:b.label}));
}

export function getProductLineOptions(): { id: string; label: string }[] {
  return FOH_LINE_NAV_ORDER.map((pl) => ({ id: pl.id, label: pl.label }));
}

export function updateMerchantStatus(merchantId:string,status:MerchantStatus,operatorEmail=DEMO_OPERATOR,options?:{expected:string;reason:string}):EnterpriseMerchant|null {
  assertProviderTarget(merchantId);
  if(providerScopeActive()&&currentMAccess(mActionKey('brands','lifecycle'))!=='edit')throw Error('暂无品牌状态操作权限。');
  if(!options)throw Error('请通过品牌服务状态操作，并填写原因。');
  if(brandConfigurationVersion(merchantId)!==options.expected)throw Error('品牌配置已更新，请刷新后重试。');
  const snap=structuredClone(readSnapshot()),merchant=snap.merchants.find(m=>m.merchantId===merchantId);if(!merchant)return null;
  const previous=serviceStatus(merchant.status),reason=options.reason.trim();
  if(reason.length<2||reason.length>200)throw Error('请填写2至200字的操作原因。');
  if(!['active','suspended','closed'].includes(status)||previous==='closed'||previous===status||!(previous==='onboarding'&&status==='active'||previous==='active'&&['suspended','closed'].includes(status)||previous==='suspended'&&['active','closed'].includes(status)))throw Error('当前品牌状态不支持此操作。');
  const title=status==='closed'?'关闭品牌':status==='suspended'?'暂停服务':previous==='onboarding'?'启用品牌':'恢复服务';
  merchant.status=status;merchant.updatedAt=nowIso();merchant.serviceReason=reason;
  if(status==='active'){merchant.activatedAt??=nowIso();merchant.suspendedReason=undefined;}
  if(status==='suspended')merchant.suspendedReason=reason;
  if(status==='closed')merchant.closedAt=nowIso();
  merchant.closingStartedAt=undefined;merchant.closingEndsAt=undefined;merchant.licenseStatus=computeLicenseStatus(merchant);
  appendChangelog(snap,{merchantId,action:'service.'+status,operatorEmail,detail:`${title}：${serviceLabel(previous)} → ${serviceLabel(status)}；原因：${reason}`,facts:{category:'品牌服务',title,target:merchant.name,source:'M 平台运营',fields:[{name:'服务状态',before:serviceLabel(previous),after:serviceLabel(status)},{name:'操作原因',before:'—',after:reason},{name:'影响范围',before:'当前品牌及其全部门店',after:status==='active'?'按原菜单及账号权限提供服务':'停止商家后台访问，保留数据和配置'}]}});
  persistBrandConfiguration(snap);return merchant;
}

export function createMerchant(input: CreateMerchantInput, operatorEmail = DEMO_OPERATOR): EnterpriseMerchant {
  validateBrandCreationFields(input);
  const snap = structuredClone(readSnapshot());
  const initialIds = [...new Set(input.initialStoreIds ?? [])];
  const candidates = listBrandAssociationCandidates();
  if (initialIds.some(id => !candidates.some(s => s.storeId === id))) throw Error('所选门店归属已变化，请重新选择。');
  const initialKeys = input.initialMenuKeys ? validateExplicitMenuKeys(input.initialMenuKeys, input.productLineIds) : undefined;
  const merchantId = genId("merchant");
  const bid = input.bid ?? generateNextBid(snap);
  const code = input.code?.trim() || bid;
  const status: MerchantStatus = input.activateImmediately ? "active" : "onboarding";
  const group =
    (input.groupId ? getGroupById(input.groupId) : undefined) ??
    ensureDefaultGroupForEnterprise(snap, activeEnterpriseId());
  const merchant: EnterpriseMerchant = {
    accountProvisioningRequired: input.accountProvisioningRequired,
    merchantId,
    enterpriseId: activeEnterpriseId(),
    groupId: group.groupId,
    bid,
    name: input.name.trim(),
    code,
    orgType: input.orgType,
    status,
    timezone: input.timezone?.trim() || "Asia/Shanghai",
    locale: "zh-CN",
    address: input.firstStoreAddress?.trim(),
    contactName: input.contactName?.trim() || undefined,
    contactPhone: input.contactPhone?.trim(),
    primaryAdminEmail: input.primaryAdminEmail.trim(),
    createdAt: nowIso(),
    updatedAt: nowIso(),
    activatedAt: status === "active" ? nowIso() : undefined,
  };

  const brandId = genId("brand");
  snap.brands.push({
    brandId,
    merchantId,
    name: input.name.trim(),
    code: `${code}-brand`,
    status: "active",
  });
  const regionId = genId("region");
  snap.regions.push({
    regionId,
    merchantId,
    brandId,
    name: "默认区域",
    code: "default",
  });

  if (input.orgType === "single-store" || input.firstStoreName) {
    snap.stores.push({
      storeId: generateNextMid(snap),
      merchantId,
      linkedMerchantId: merchantId,
      brandId,
      regionId,
      name: input.firstStoreName?.trim() || input.name.trim(),
      code: `${code}-main`,
      status: "preparing",
      address: input.firstStoreAddress?.trim(),
      mountedAt: nowIso(),
    });
  }

  const presetCombos = input.businessTypeIds.flatMap((bt) =>
    input.productLineIds.map((pl) => ({
      businessTypeId: bt,
      productLineId: pl,
      version: 1,
    })),
  );

  snap.capabilities.push({
    merchantId,
    businessTypeIds: [...input.businessTypeIds],
    productLineIds: [...input.productLineIds],
    presetCombos,
    services: [
      { serviceId: "svc-hardware-monitor", enabled: true, storeScope: "all" },
      { serviceId: "svc-advanced-report", enabled: false, storeScope: "all" },
      { serviceId: "svc-member-plus", enabled: false, storeScope: "all" },
      { serviceId: "svc-delivery-hub", enabled: false, storeScope: "all" },
      { serviceId: "svc-api-open", enabled: false, storeScope: "all" },
    ],
  });

  snap.merchants.push(merchant);
  if (initialKeys) {
    const cap = snap.capabilities.find(c => c.merchantId === merchantId)!;
    cap.menuGrantMode = 'explicit';
    cap.services = explicitServices(initialKeys);
    cap.menuResourceKeys = [...centerKeysForRaw(new Set(initialKeys))];
  }
  for (const id of initialIds) {
    const store = snap.stores.find(s => s.storeId === id)!;
    store.merchantId = merchantId;
    store.brandId = brandId;
    store.regionId = regionId;
    store.mountedAt = nowIso();
    snap.storeCapabilities = (snap.storeCapabilities ?? []).filter(c => c.storeId !== id);
  }
  snap.storeCapabilities??=[];
  for(const store of snap.stores.filter(s=>s.merchantId===merchantId)){
    if(!snap.storeCapabilities.some(c=>c.storeId===store.storeId))snap.storeCapabilities.push({storeId:store.storeId,merchantId,menuMode:'inherit',enabledKeys:[],updatedAt:nowIso(),updatedBy:operatorEmail});
  }
  appendChangelog(snap, {
    merchantId,
    action: "merchant.create",
    operatorEmail,
    detail: `M 平台代开通品牌「${merchant.name}」（${getMerchantOrgTypeLabel(merchant.orgType)} · BID ${bid}）${input.initialMenuSource?" · "+input.initialMenuSource:""}`,
  });
  persistBrandConfiguration(snap);
  notifyChainBrandOrgSyncForMerchant(merchantId);
  if (status === "active" || input.activateImmediately) {
    syncMerchantCapabilityPresets(merchantId, true);
    const refreshed = readSnapshot();
    const cap = refreshed.capabilities.find((c) => c.merchantId === merchantId);
    if (cap) cap.syncedPresetAt = nowIso();
    writeSnapshot(refreshed);
  }
  if (input.sendInviteEmail && status === "onboarding") {
    sendOnboardingInvite(merchantId, operatorEmail);
  }
  return merchant;
}

/** Independent single-store records are scoped by Enterprise, not historical group membership. */
export function listBrandAssociationCandidates(_legacyGroupId?: string, enterpriseId = activeEnterpriseId()): MerchantOrgStore[] {
  const snap = readSnapshot();
  return snap.stores.filter(s => {
    const owner=snap.merchants.find(m=>m.merchantId===s.merchantId);
    return owner?.enterpriseId===enterpriseId && owner.orgType==='single-store' && s.linkedMerchantId===s.merchantId &&
      !snap.stores.some(other=>other.merchantId!==s.merchantId && other.linkedMerchantId===s.linkedMerchantId);
  });
}

/** Local prototype fixtures only: replenish unassociated demo stores for the creation wizard. */
export function ensureBrandCreationDemoStores(groupId?: string): void {
  const group = groupId ? getGroupById(groupId) : ensureDefaultGroupForEnterprise(readSnapshot(), activeEnterpriseId());
  if (!group || group.enterpriseId !== activeEnterpriseId()) return;
  const prefix = `brand-create-demo-${group.groupId}-`;
  const available = listBrandAssociationCandidates(groupId).filter(store =>
    getMerchantById(store.merchantId)?.code.startsWith(prefix),
  );
  for (let index = available.length; index < 3; index++) {
    const code = `${prefix}${genId('fixture')}`;
    createMerchant({
      name: `演示门店 ${code.slice(-6)}`, code, groupId: group.groupId, orgType: 'single-store',
      timezone: 'Asia/Shanghai', contactName: '演示数据', primaryAdminEmail: '',
      businessTypeIds: ['full-service'], productLineIds: ['pos'],
      firstStoreName: `演示门店 ${code.slice(-6)}`, initialMenuKeys: [],
      accountProvisioningRequired: true, activateImmediately: true,
    }, '原型演示门店预置');
  }
}

export function brandConfigurationVersion(id:string):string {
  const snap=readSnapshot();
  const merchant=snap.merchants.find(m=>m.merchantId===id);const {firstLoginAt:_,...serviceMerchant}=merchant??{};
  return JSON.stringify({merchant:serviceMerchant,routeVersion:brandMenuRouteVersion(),cap:snap.capabilities.find(c=>c.merchantId===id),stores:snap.stores.filter(s=>s.merchantId===id),storeCaps:(snap.storeCapabilities??[]).filter(c=>c.merchantId===id)});
}

function validateExplicitMenuKeys(keys:string[],productLines:string[]):string[] {
  const valid=new Set<string>();
  for(const line of productLines){const index=buildMerchantServiceTreeIndex(resolveMerchantServiceProductLine([line]));for(const g of index.groups){valid.add(g.moduleKey);index.getDescendantKeys(g.moduleKey).forEach(k=>valid.add(k));}}
  if(keys.some(k=>!valid.has(k)))throw Error('菜单路由已变化，请刷新后重新选择。');
  return [...new Set(keys)].sort();
}
function explicitServices(keys:string[]):MerchantCapabilitySnapshot['services'] {
  return keys.map(key=>({serviceId:key,nodeKey:key,enabled:true,billingType:isPaidServiceModuleId(key.split(':')[0]!)?'paid' as const:'included' as const,storeScope:'all' as const}));
}
function persistBrandConfiguration(snap:EnterpriseMerchantSnapshot):void {
  // Validate and build on a cloned snapshot; failed storage never publishes a partial draft.
  localStorage.setItem(STORAGE_KEY,JSON.stringify(snap));
  cachedSnapshot=snap;
  window.dispatchEvent(new CustomEvent(SNAPSHOT_CHANGED_EVENT));
}

export function canEditBrandBasicInfo(merchant: EnterpriseMerchant): boolean {
  return providerScopeActive() && providerTargetAllowed(merchant.merchantId)
    && currentMAccess(mPageKey('brands')) === 'edit' && serviceStatus(merchant.status) !== 'closed';
}

export function saveBrandBasicInfo(
  id: string,
  input: { name: string; contactName: string; contactPhone: string },
  expected: string,
): boolean {
  const actor = getAuthenticatedEmail();
  const snapshot = structuredClone(readSnapshot());
  const merchant = snapshot.merchants.find(item => item.merchantId === id);
  if (!merchant) throw Error('品牌不存在。');
  if (!actor || !canEditBrandBasicInfo(merchant)) throw Error('当前品牌资料不可编辑。');
  if (brandConfigurationVersion(id) !== expected) throw Error('品牌资料已更新，请重新打开后编辑。');

  validateBrandBasicInfo(input);
  const next = {
    name: input.name.trim(),
    contactName: input.contactName.trim(),
    contactPhone: input.contactPhone.trim(),
  };
  const labels = { name: '品牌名称', contactName: '联系人', contactPhone: '电话' };
  const changes = (Object.keys(labels) as (keyof typeof labels)[])
    .filter(key => (merchant[key] ?? '') !== next[key]);
  if (!changes.length) return false;

  const fields = changes.map(key => ({ name: labels[key], before: merchant[key] || '—', after: next[key] || '—' }));
  if (changes.includes('name')) {
    for (const brand of snapshot.brands) {
      if (brand.merchantId === id && brand.name === merchant.name) brand.name = next.name;
    }
  }
  merchant.name = next.name;
  merchant.contactName = next.contactName || undefined;
  merchant.contactPhone = next.contactPhone || undefined;
  merchant.updatedAt = nowIso();
  appendChangelog(snapshot, {
    merchantId: id, action: 'brand.basic-info.update', operatorEmail: actor,
    detail: '编辑品牌基本信息',
    facts: { category: '其他', title: '编辑基本信息', target: merchant.name, source: 'M 平台运营', fields },
  });
  persistBrandConfiguration(snapshot);
  return true;
}

export function saveExplicitBrandMenus(id:string,keys:string[],expected:string,actor:string,source='未标注入口'):void {
  if(brandConfigurationVersion(id)!==expected)throw Error('品牌或门店配置已更新，请保留选择，刷新后重新编辑。');
  const snap=structuredClone(readSnapshot()),cap=snap.capabilities.find(c=>c.merchantId===id);
  if(!cap)throw Error('品牌菜单配置不存在。');
  const validated=validateExplicitMenuKeys(keys,cap.productLineIds);
  const before=[...cap.services.filter(s=>s.enabled).map(s=>s.nodeKey??s.serviceId)];
  const inherited = new Set(cap.productLineIds.flatMap(line => [...inheritedPaidBrandMenuKeys(cap, resolveMerchantServiceProductLine([line]))]));
  const prospective = { ...cap, excludedInheritedPaidMenuKeys: [] };
  const selected = new Set(validated);
  const inheritedAfter = new Set(cap.productLineIds.flatMap(line => [...inheritedPaidBrandMenuKeys(prospective, resolveMerchantServiceProductLine([line]), selected)]));
  const excluded = new Set((cap.excludedInheritedPaidMenuKeys ?? []).filter(key => !selected.has(key)));
  for (const key of inheritedAfter) {
    if (before.includes(key) || inherited.has(key)) excluded.add(key);
  }
  const nextExclusions = [...excluded].sort();
  if (cap.menuGrantMode === 'explicit' && before.length === validated.length && validated.every(k => before.includes(k)) &&
      JSON.stringify(nextExclusions) === JSON.stringify(cap.excludedInheritedPaidMenuKeys ?? [])) return;
  const storeBefore=(snap.storeCapabilities??[]).filter(c=>c.merchantId===id).map(c=>({storeId:c.storeId,keys:effectiveStoreCapability(snap,c).enabledKeys}));
  cap.excludedInheritedPaidMenuKeys = nextExclusions;
  cap.menuGrantMode='explicit';cap.services=explicitServices(validated);cap.menuResourceKeys=[...centerKeysForRaw(new Set(validated))];
  const removedStores = pruneStoreCapabilitiesForMerchant(snap, id, new Set([...validated, ...[...inheritedAfter].filter(key => !excluded.has(key))]));
  appendChangelog(snap,{merchantId:id,action:'brand.menu.update',operatorEmail:actor,facts:{category:'品牌菜单',title:'修改品牌菜单',target:snap.merchants.find(m=>m.merchantId===id)?.name??id,source,fields:storeBefore.flatMap(old=>{const next=snap.storeCapabilities?.find(c=>c.storeId===old.storeId);if(!next)return [];const keys=effectiveStoreCapability(snap,next).enabledKeys,added=keys.filter(k=>!old.keys.includes(k)).length,removed=old.keys.filter(k=>!keys.includes(k)).length;return added||removed?[{name:'门店影响 · '+(snap.stores.find(s=>s.storeId===old.storeId)?.name??old.storeId),before:old.keys.length+' 项菜单节点',after:keys.length+' 项菜单节点（新增 '+added+' 项，关闭 '+removed+' 项）'}]:[];})},menuChange:{operationId:genId('menu-operation'),source,mode:'brand',beforeMode:'brand',added:validated.filter(k=>!before.includes(k)),removed:before.filter(k=>!validated.includes(k)),choices:brandMenuChoices(cap.productLineIds)},detail:`品牌菜单 ${before.length} → ${validated.length} 项；裁剪 ${removedStores} 家门店；继承模式自动同步品牌开通范围，独立配置不自动新增`});
  persistBrandConfiguration(snap);
}

export function saveBrandStoreMenus(id:string,storeIds:string[],keys:string[],mode:'add'|'replace'|'inherit',expected:string,actor:string,source:string):void {
  if(providerScopeActive()&&currentMAccess(mPageKey('brands'))!=='edit'&&currentMAccess(mPageKey('stores'))!=='edit')throw Error('暂无门店菜单编辑权限。');
  for(const sid of storeIds)assertProviderTarget(id,sid);
  if(!['add','replace','inherit'].includes(mode))throw Error('门店菜单配置方式无效。');
  if(brandConfigurationVersion(id)!==expected)throw Error('品牌或门店配置已更新，请保留选择，刷新后重新编辑。');
  const snap=structuredClone(readSnapshot()),cap=snap.capabilities.find(c=>c.merchantId===id);
  if(!cap)throw Error('品牌菜单配置不存在。');
  const ceiling=brandStorePerspectiveCeiling(cap);
  if(!storeIds.length || storeIds.some(sid=>!snap.stores.some(s=>s.storeId===sid&&s.merchantId===id)))throw Error('请选择当前品牌所属门店。');
  if(mode!=='inherit'&&keys.some(k=>!ceiling.has(k)))throw Error('包含品牌未开通的菜单，请刷新后重新选择。');
  snap.storeCapabilities??=[];
  const operationId=genId('menu-operation'),auditChoices=brandMenuChoices(cap.productLineIds);let changed=0;
  for(const sid of [...new Set(storeIds)]){
    const old=snap.storeCapabilities.find(c=>c.storeId===sid);
    const beforeMode=old?.menuMode==='inherit'?'inherit':'independent';
    const prev=old?effectiveStoreCapability(snap,old).enabledKeys:[];
    const enabledKeys=mode==='inherit'?[...brandStorePerspectiveCeiling(cap)].sort():[...new Set([...(mode==='add'?prev:[]),...keys])].filter(k=>ceiling.has(k)).sort();
    const next:StoreCapabilitySnapshot={storeId:sid,merchantId:id,menuMode:mode==='inherit'?'inherit':'independent',enabledKeys:mode==='inherit'?[]:enabledKeys,updatedAt:nowIso(),updatedBy:actor};
    if(old&&(old.menuMode??'independent')===next.menuMode&&prev.length===enabledKeys.length&&enabledKeys.every(k=>prev.includes(k)))continue;
    changed++;
    if(old)Object.assign(old,next);else snap.storeCapabilities.push(next);
    const added=enabledKeys.filter(k=>!prev.includes(k)),removed=prev.filter(k=>!enabledKeys.includes(k));
    appendChangelog(snap,{merchantId:id,storeId:sid,action:'store.capability.update',operatorEmail:actor,facts:{category:'品牌门店',title:'配置门店菜单',source,operationId,target:(snap.stores.find(s=>s.storeId===sid)?.name??sid)+' · '+sid,fields:[{name:'配置方式',before:old?beforeMode==='inherit'?'继承品牌菜单':'独立配置':'未配置',after:mode==='inherit'?'继承品牌菜单':mode==='add'?'独立配置 · 增量开通':'独立配置 · 替换'}]},menuChange:{operationId,source,mode,beforeMode,storeName:snap.stores.find(s=>s.storeId===sid)?.name,added,removed,choices:auditChoices},detail:`${source} · ${mode==='inherit'?'继承品牌菜单（自动同步门店视角）':mode==='add'?'独立配置增量开通':'独立配置替换'} · 新增 ${added.length} 项 [${added.join(', ')}]；关闭 ${removed.length} 项 [${removed.join(', ')}]`});
  }
  if(changed)persistBrandConfiguration(snap);
}

export function associateBrandStores(id:string,storeIds:string[],expected:string,actor:string,regionsByStore?:Readonly<Record<string,string>>):void {
  if(brandConfigurationVersion(id)!==expected)throw Error('门店归属已更新，请刷新后重新选择。');
  const snap=structuredClone(readSnapshot()),merchant=snap.merchants.find(m=>m.merchantId===id);
  if(!merchant)throw Error('品牌不存在。');
  const candidates=listBrandAssociationCandidates(undefined,merchant.enterpriseId).filter(s=>s.merchantId!==id);
  if(!storeIds.length || storeIds.some(sid=>!candidates.some(s=>s.storeId===sid)))throw Error('请选择当前租户内可关联的独立门店；其他品牌门店不能直接转移。');
  const brand=snap.brands.find(b=>b.merchantId===id),region=snap.regions.find(r=>r.merchantId===id);
  if(!brand)throw Error('品牌组织信息缺失。');
  if (regionsByStore && storeIds.some(sid => regionsByStore[sid] && !snap.regions.some(item =>
    item.merchantId === id && item.brandId === brand.brandId && item.regionId === regionsByStore[sid]))) {
    throw Error('所选区域已变化，请重新选择。');
  }
  const associationId=genId('associate-operation');
  for(const sid of [...new Set(storeIds)]){
    const s=snap.stores.find(s=>s.storeId===sid)!;
    const previousBrand=snap.merchants.find(m=>m.merchantId===s.merchantId)?.name??'独立门店';
    s.merchantId=id;s.brandId=brand.brandId;s.regionId=regionsByStore ? regionsByStore[sid] ?? '' : region?.regionId ?? '';s.mountedAt=nowIso();
    snap.storeCapabilities=(snap.storeCapabilities??[]).filter(c=>c.storeId!==sid);
    snap.storeCapabilities.push({storeId:sid,merchantId:id,menuMode:'inherit',enabledKeys:[],updatedAt:nowIso(),updatedBy:actor});
    appendChangelog(snap,{merchantId:id,storeId:sid,action:'org.store.associate',operatorEmail:actor,facts:{category:'品牌门店',title:'关联门店',target:s.name+' · '+sid,source:'M 平台运营',operationId:associationId,fields:[{name:'所属品牌',before:previousBrand,after:merchant.name},{name:'菜单配置方式',before:'原门店配置',after:'继承品牌菜单'}]},detail:`关联已有门店「${s.name}」；保留 MID，新归属下默认继承品牌门店视角菜单`});
  }
  persistBrandConfiguration(snap);notifyChainBrandOrgSyncForMerchant(id);
}

function independentStoreOwner(snap:EnterpriseMerchantSnapshot, store:MerchantOrgStore, merchant:EnterpriseMerchant):EnterpriseMerchant|undefined {
  if(store.merchantId!==merchant.merchantId||store.linkedMerchantId===merchant.merchantId)return undefined;
  return snap.merchants.find(owner=>owner.merchantId===store.linkedMerchantId&&owner.enterpriseId===merchant.enterpriseId&&owner.orgType==='single-store');
}

export function canRemoveBrandStore(merchant:EnterpriseMerchant,store:MerchantOrgStore):boolean {
  return !!independentStoreOwner(readSnapshot(),store,merchant);
}

export function removeBrandStore(merchantId:string,storeId:string,expected:string,actor:string):void {
  assertProviderTarget(merchantId,storeId);
  if(brandConfigurationVersion(merchantId)!==expected)throw Error('门店归属已更新，请刷新后重新操作。');
  const snap=structuredClone(readSnapshot());
  const merchant=snap.merchants.find(item=>item.merchantId===merchantId);
  const store=snap.stores.find(item=>item.storeId===storeId&&item.merchantId===merchantId);
  const owner=merchant&&store&&independentStoreOwner(snap,store,merchant);
  if(!merchant||!store||!owner)throw Error('该门店无法恢复为独立门店。');

  let brand=snap.brands.find(item=>item.merchantId===owner.merchantId);
  if(!brand){
    brand={brandId:genId('brand'),merchantId:owner.merchantId,name:owner.name,code:`${owner.code}-brand`,status:'active'};
    snap.brands.push(brand);
  }
  let region=snap.regions.find(item=>item.merchantId===owner.merchantId&&item.brandId===brand.brandId);
  if(!region){
    region={regionId:genId('region'),merchantId:owner.merchantId,brandId:brand.brandId,name:'默认区域',code:'default'};
    snap.regions.push(region);
  }
  const previousMode=snap.storeCapabilities?.find(item=>item.storeId===storeId)?.menuMode;
  store.merchantId=owner.merchantId;
  store.brandId=brand.brandId;
  store.regionId=region.regionId;
  store.mountedAt=undefined;
  snap.storeCapabilities=(snap.storeCapabilities??[]).filter(item=>item.storeId!==storeId);
  snap.storeCapabilities.push({storeId,merchantId:owner.merchantId,menuMode:'inherit',enabledKeys:[],updatedAt:nowIso(),updatedBy:actor});
  appendChangelog(snap,{merchantId,storeId,action:'org.store.remove',operatorEmail:actor,detail:`移除门店「${store.name}」，保留 MID 并恢复独立门店归属。`,facts:{
    category:'品牌门店',title:'移除门店',target:`${store.name} · ${storeId}`,source:'M 平台运营',
    fields:[{name:'所属品牌',before:merchant.name,after:`${owner.name}（独立门店）`},{name:'菜单配置方式',before:previousMode==='inherit'?'继承品牌菜单':previousMode==='independent'?'独立配置':'未配置',after:'按独立门店原归属生效'}],
  }});
  persistBrandConfiguration(snap);
  notifyChainBrandOrgSyncForMerchant(merchantId);
  notifyChainBrandOrgSyncForMerchant(owner.merchantId);
}

export function getMerchantStoreIdSet(merchantId: string): Set<string> {
  return new Set(getMerchantStores(merchantId).map((s) => s.storeId));
}

export function getMerchantsForSelect(): { merchantId: string; name: string }[] {
  const eid = activeEnterpriseId();
  return readSnapshot()
    .merchants.filter((m) => m.enterpriseId === eid)
    .map((m) => ({ merchantId: m.merchantId, name: m.name }));
}

function resolveBrandAndRegion(
  snap: EnterpriseMerchantSnapshot,
  merchantId: string,
  brandId?: string,
  regionId?: string,
): { brandId: string; regionId: string } | null {
  const brands = snap.brands.filter((b) => b.merchantId === merchantId && b.status === "active");
  const resolvedBrandId = brandId ?? brands[0]?.brandId;
  if (!resolvedBrandId) return null;
  const regions = snap.regions.filter((r) => r.merchantId === merchantId && r.brandId === resolvedBrandId);
  const resolvedRegionId = regionId ?? regions[0]?.regionId;
  if (!resolvedRegionId) return null;
  return { brandId: resolvedBrandId, regionId: resolvedRegionId };
}

export function listMountableMerchantsForOrg(orgMerchantId: string): EnterpriseMerchant[] {
  const snap = readSnapshot();
  const org = snap.merchants.find((m) => m.merchantId === orgMerchantId);
  if (!org) return [];
  const mountedIds = new Set(
    snap.stores.filter((s) => s.merchantId === orgMerchantId).map((s) => s.linkedMerchantId),
  );
  return snap.merchants.filter((m) => {
    if (m.enterpriseId !== org.enterpriseId) return false;
    if (m.merchantId === orgMerchantId) return false;
    if (!m.bid) return false;
    if (m.orgType === "chain") return false;
    if (mountedIds.has(m.merchantId)) return false;
    if (findExternalOrgMount(snap, m.merchantId)) return false;
    if (!["active", "onboarding"].includes(m.status)) return false;
    return true;
  });
}

export function mountMerchantToOrg(input: MountMerchantStoreInput, operatorEmail = DEMO_OPERATOR): MerchantOrgStore | null {
  const snap = readSnapshot();
  const org = snap.merchants.find((m) => m.merchantId === input.orgMerchantId);
  const linked = snap.merchants.find((m) => m.merchantId === input.linkedMerchantId);
  if (!org || !linked?.bid) return null;
  if (org.enterpriseId !== linked.enterpriseId) return null;
  if (input.orgMerchantId === input.linkedMerchantId) return null;
  if (linked.orgType === "chain") return null;
  if (findExternalOrgMount(snap, input.linkedMerchantId)) return null;
  if (snap.stores.some((s) => s.merchantId === input.orgMerchantId && s.linkedMerchantId === input.linkedMerchantId)) {
    return null;
  }

  const resolved = resolveBrandAndRegion(snap, input.orgMerchantId, input.brandId, input.regionId);
  if (!resolved) return null;

  const linkedSelfStore = snap.stores.find(
    (s) => s.merchantId === linked.merchantId && s.linkedMerchantId === linked.merchantId,
  );
  const storeId =
    linkedSelfStore && isMidFormat(linkedSelfStore.storeId)
      ? linkedSelfStore.storeId
      : generateNextMid(snap);

  const store: MerchantOrgStore = {
    storeId,
    merchantId: input.orgMerchantId,
    linkedMerchantId: input.linkedMerchantId,
    brandId: resolved.brandId,
    regionId: resolved.regionId,
    name: linked.name,
    code: linked.code,
    status: input.status ?? "preparing",
    address: linked.address,
    mountedAt: nowIso(),
  };
  snap.stores.push(store);
  appendChangelog(snap, {
    merchantId: input.orgMerchantId,
    action: "org.store.mount",
    operatorEmail,
    detail: `挂载门店「${linked.name}」（MID ${storeId} · 品牌 BID ${linked.bid}）到组织`,
  });
  org.updatedAt = nowIso();
  writeSnapshot(snap);
  notifyChainBrandOrgSyncForMerchant(input.orgMerchantId);
  notifyChainBrandOrgSyncForMerchant(input.linkedMerchantId);
  return store;
}

export function updateMerchantStoreStatus(
  storeId: string,
  status: MerchantOrgStoreStatus,
  operatorEmail = getAuthenticatedEmail() ?? DEMO_OPERATOR,
): MerchantOrgStore | null {
  if(!['preparing','open','closed','terminated','archived'].includes(status))throw Error('门店状态无效。');
  if(currentMAccess(mActionKey('stores','status'))!=='edit')throw Error('暂无门店状态编辑权限。');
  const snap = structuredClone(readSnapshot());
  const store = snap.stores.find((s) => s.storeId === storeId);
  if (!store) throw Error('门店不存在或已移除，请刷新后重试。');
  assertProviderTarget(store.merchantId,storeId);
  const prev = store.status;
  if(prev===status)return store;
  store.status = status;
  appendChangelog(snap, {
    merchantId: store.merchantId,
    action: "org.store.status",
    storeId,
    operatorEmail,
    facts:{category:'品牌门店',title:'修改门店经营状态',target:store.name,source:'M平台门店管理',fields:[{name:'经营状态',before:getStoreStatusLabel(prev),after:getStoreStatusLabel(status)}]},
    detail: `门店「${store.name}」状态：${getStoreStatusLabel(prev)} → ${getStoreStatusLabel(status)}`,
  });
  const merchant = snap.merchants.find((m) => m.merchantId === store.merchantId);
  if (merchant) merchant.updatedAt = nowIso();
  persistBrandConfiguration(snap);
  notifyChainBrandOrgSyncForMerchant(store.merchantId);
  notifyChainBrandOrgSyncForMerchant(store.linkedMerchantId);
  return store;
}

export function syncMerchantCapabilityPresets(
  merchantId: string,
  force = false,
): EnterpriseToMerchantSyncResult {
  const cap = getMerchantCapability(merchantId);
  if (!cap || cap.presetCombos.length === 0) return { updated: 0, skipped: 0 };
  seedMerchantPresetsFromEnterprise(
    cap.businessTypeIds,
    cap.productLineIds as ProductLineId[],
  );
  const targets = cap.presetCombos.map((c) => ({
    businessTypeId: c.businessTypeId,
    productLineId: c.productLineId as ProductLineId,
  }));
  return syncEnterprisePresetsToMerchant({ targets, force });
}

export function saveMerchantCapability(
  merchantId: string,
  input: UpdateMerchantCapabilityInput,
  operatorEmail = DEMO_OPERATOR,
): { capability: MerchantCapabilitySnapshot; syncResult?: EnterpriseToMerchantSyncResult } {
  assertProviderTarget(merchantId);
  if(providerScopeActive()&&currentMAccess(mPageKey('brands'))!=='edit')throw Error('暂无品牌菜单编辑权限。');
  const snap = readSnapshot();
  let cap = snap.capabilities.find((c) => c.merchantId === merchantId);
  if (!cap) {
    cap = {
      merchantId,
      businessTypeIds: [],
      productLineIds: [],
      presetCombos: [],
      services: [],
    };
    snap.capabilities.push(cap);
  }

  cap.businessTypeIds = [...input.businessTypeIds];
  cap.productLineIds = [...input.productLineIds];
  cap.presetCombos = input.businessTypeIds.flatMap((bt) =>
    input.productLineIds.map((pl) => ({
      businessTypeId: bt,
      productLineId: pl,
      version: 1,
    })),
  );

  if (input.includedSelection && input.paidSelection) {
    cap.services = serviceSelectionsToSubscriptions(input.includedSelection, input.paidSelection);
  } else if (input.services?.length) {
    cap.services = input.services.map((s) => ({
      serviceId: s.serviceId,
      nodeKey: s.nodeKey ?? s.serviceId,
      enabled: s.enabled,
      billingType: s.billingType,
      storeScope: "all" as const,
    }));
  }

  const includedCount = cap.services.filter((s) => s.enabled && (s.billingType ?? "included") === "included").length;
  const paidCount = cap.services.filter((s) => s.enabled && s.billingType === "paid").length;

  let syncResult: EnterpriseToMerchantSyncResult | undefined;
  if (input.syncToMerchant !== false && cap.presetCombos.length > 0) {
    syncResult = syncMerchantCapabilityPresets(merchantId, input.forceSync ?? false);
    cap.syncedPresetAt = nowIso();
  }

  const merchant = snap.merchants.find((m) => m.merchantId === merchantId);
  if (merchant) merchant.updatedAt = nowIso();

  const productLineId = resolveMerchantServiceProductLine(cap.productLineIds);
  const ceiling = brandStoreSelectableCeiling(
    { ...cap, services: migrateLegacyMerchantServices(cap.services) },
    productLineId,
  );
  const prunedStores = pruneStoreCapabilitiesForMerchant(snap, merchantId, ceiling);

  appendChangelog(snap, {
    merchantId,
    action: "capability.update",
    operatorEmail,
    detail: `更新能力与服务（业态 ${input.businessTypeIds.length} · 产线 ${input.productLineIds.length} · 基础服务 ${includedCount} · 增值 ${paidCount}）${
      syncResult ? `；平台预设同步：更新 ${syncResult.updated} · 跳过 ${syncResult.skipped}` : ""
    }${prunedStores > 0 ? `；已裁剪 ${prunedStores} 家门店超出上限的开通项` : ""}`,
  });
  writeSnapshot(snap);
  return { capability: cap, syncResult };
}

export function recordMerchantPresetSyncOnly(
  merchantId: string,
  result: EnterpriseToMerchantSyncResult,
  operatorEmail = DEMO_OPERATOR,
): void {
  const snap = readSnapshot();
  const cap = snap.capabilities.find((c) => c.merchantId === merchantId);
  if (cap) cap.syncedPresetAt = nowIso();
  appendChangelog(snap, {
    merchantId,
    action: "capability.sync",
    operatorEmail,
    detail: `强制重新同步平台预设：更新 ${result.updated} · 跳过 ${result.skipped}`,
  });
  writeSnapshot(snap);
}

export function buildOnboardingInvitePreview(merchant: EnterpriseMerchant): string {
  const loginUrl = `${location.origin}${location.pathname}#/onboarding`;
  return [
    `收件人：${merchant.primaryAdminEmail ?? "—"}`,
    `主题：【MenuSifu】${merchant.name} 品牌开通邀请`,
    "",
    `您好 ${merchant.contactName ?? ""}，`,
    "",
    `企业运营已为「${merchant.name}」创建品牌账号，请使用企业邮箱登录并完成业态产线引导：`,
    loginUrl,
    "",
    `品牌编码：${merchant.code}`,
    `时区：${merchant.timezone}`,
    "",
    "— MenuSifu Enterprise",
  ].join("\n");
}

export function sendOnboardingInvite(merchantId: string, operatorEmail = DEMO_OPERATOR): string | null {
  const snap = readSnapshot();
  const merchant = snap.merchants.find((m) => m.merchantId === merchantId);
  if (!merchant) return null;
  if (merchant.status !== "onboarding" && merchant.status !== "draft") return null;
  merchant.onboardingInviteSentAt = nowIso();
  merchant.updatedAt = nowIso();
  const preview = buildOnboardingInvitePreview(merchant);
  appendChangelog(snap, {
    merchantId,
    action: "onboarding.invite",
    operatorEmail,
    detail: `发送 onboarding 邀请邮件至 ${merchant.primaryAdminEmail ?? "—"}`,
  });
  writeSnapshot(snap);
  return preview;
}

export function getClosingDaysRemaining(merchant: EnterpriseMerchant): number | null {
  if (merchant.status !== "closing" || !merchant.closingEndsAt) return null;
  const ms = new Date(merchant.closingEndsAt).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)));
}

/** @deprecated Use the reasoned, version-checked service close action. */
export function initiateMerchantClosing(_merchantId:string,_operatorEmail=DEMO_OPERATOR):never {
  throw Error('已取消关闭冷静期，请通过品牌服务状态关闭品牌并填写原因。');
}

export function cancelMerchantClosing(merchantId: string, operatorEmail = DEMO_OPERATOR): EnterpriseMerchant | null {
  const snap = readSnapshot();
  const merchant = snap.merchants.find((m) => m.merchantId === merchantId);
  if (!merchant || merchant.status !== "closing") return null;
  merchant.status = "suspended";
  merchant.closingStartedAt = undefined;
  merchant.closingEndsAt = undefined;
  merchant.updatedAt = nowIso();
  appendChangelog(snap, {
    merchantId,
    action: "status.closing.cancel",
    operatorEmail,
    detail: "取消历史关闭申请，保留暂停状态，恢复服务需另行校验",
  });
  writeSnapshot(snap);
  return merchant;
}

/** @deprecated Legacy force-close must not bypass service checks and audit. */
export function finalizeMerchantClosing(_merchantId:string,_operatorEmail=DEMO_OPERATOR):never {
  throw Error('请通过品牌服务状态关闭品牌并填写原因。');
}

export function getProvisioningRequests(status?: MerchantProvisioningRequest["status"]): MerchantProvisioningRequest[] {
  const eid = activeEnterpriseId();
  const requests = readSnapshot().requests.filter((r) => r.enterpriseId === eid);
  if (!status) return [...requests].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return requests.filter((r) => r.status === status).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function submitProvisioningRequest(
  input: SubmitProvisioningRequestInput,
  applicantEmail = DEMO_OPERATOR,
): MerchantProvisioningRequest {
  throw new Error("商户开通由外部平台完成，M 平台不再支持开通申请或审批。");
}

export function approveProvisioningRequest(requestId: string, operatorEmail = DEMO_OPERATOR): EnterpriseMerchant | null {
  throw new Error("商户开通由外部平台完成，M 平台不再支持开通申请或审批。");
}

export function rejectProvisioningRequest(
  requestId: string,
  reason: string,
  operatorEmail = DEMO_OPERATOR,
): MerchantProvisioningRequest | null {
  throw new Error("商户开通由外部平台完成，M 平台不再支持开通申请或审批。");
}

export function getPosStoreRequests(status?: PosStoreProvisioningRequest["status"]): PosStoreProvisioningRequest[] {
  const eid = activeEnterpriseId();
  const requests = readSnapshot().posStoreRequests.filter((r) => r.enterpriseId === eid);
  if (!status) return [...requests].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return requests.filter((r) => r.status === status).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function submitPosStoreRequest(
  input: SubmitPosStoreRequestInput,
  operatorEmail = DEMO_OPERATOR,
): PosStoreProvisioningRequest {
  throw new Error("商户开通由外部平台完成，M 平台不再支持开通申请或审批。");
}

export function approvePosStoreRequest(requestId: string, operatorEmail = DEMO_OPERATOR): EnterpriseMerchant | null {
  throw new Error("商户开通由外部平台完成，M 平台不再支持开通申请或审批。");
}

export function rejectPosStoreRequest(
  requestId: string,
  reason: string,
  operatorEmail = DEMO_OPERATOR,
): PosStoreProvisioningRequest | null {
  throw new Error("商户开通由外部平台完成，M 平台不再支持开通申请或审批。");
}

export function getMerchantByBid(bid: string): EnterpriseMerchant | undefined {
  const normalized = normalizeBid(bid);
  return readSnapshot().merchants.find((m) => m.bid && normalizeBid(m.bid) === normalized);
}

/** @deprecated 使用 getMerchantByBid */
export const getMerchantByMid = getMerchantByBid;

export function getMerchantTodos(): MerchantTodoItem[] {
  const snap = readSnapshot();
  const eid = activeEnterpriseId();
  const merchants = snap.merchants.filter((m) => m.enterpriseId === eid);
  const todos: MerchantTodoItem[] = [];
  for (const merchant of merchants) {
    if (merchant.status === "onboarding" || merchant.status === "draft") {
      todos.push({
        id: `todo-ob-${merchant.merchantId}`,
        kind: "onboarding",
        title: `品牌待启用：${merchant.name}`,
        detail: merchant.onboardingInviteSentAt
          ? `已发邀请 · ${merchant.primaryAdminEmail ?? "—"}`
          : `请完善管理员和菜单后启用 · ${merchant.primaryAdminEmail ?? "—"}`,
        href: `/m-platform/merchants/${encodeURIComponent(merchant.merchantId)}`,
        merchantId: merchant.merchantId,
        priority: "normal",
        at: merchant.updatedAt,
      });
    }
    if (merchant.contractExpiresAt) {
      const exp = new Date(merchant.contractExpiresAt).getTime();
      const in30 = Date.now() + 30 * 24 * 60 * 60 * 1000;
      if (exp > Date.now() && exp <= in30) {
        todos.push({
          id: `todo-contract-${merchant.merchantId}`,
          kind: "contract",
          title: `合同即将到期：${merchant.name}`,
          detail: `到期日 ${new Date(merchant.contractExpiresAt).toLocaleDateString("zh-CN")}`,
          href: `/m-platform/merchants/${encodeURIComponent(merchant.merchantId)}`,
          merchantId: merchant.merchantId,
          priority: "normal",
          at: merchant.contractExpiresAt,
        });
      }
    }
    if (merchant.status === "closing") {
      const days = getClosingDaysRemaining(merchant);
      todos.push({
        id: `todo-closing-${merchant.merchantId}`,
        kind: "closing",
        title: `历史关闭申请待处理：${merchant.name}`,
        detail: "当前按暂停服务处理，不再自动关闭；请运营明确选择恢复服务或关闭品牌",
        href: `/m-platform/merchants/${encodeURIComponent(merchant.merchantId)}`,
        merchantId: merchant.merchantId,
        priority: "high",
        at: merchant.updatedAt,
      });
    }
    if (
      merchant.status === "suspended" &&
      merchant.suspendedReason?.includes("License")
    ) {
      todos.push({
        id: `todo-license-${merchant.merchantId}`,
        kind: "license",
        title: `License 已暂停：${merchant.name}`,
        detail: merchant.contractExpiresAt
          ? `合同已于 ${new Date(merchant.contractExpiresAt).toLocaleDateString("zh-CN")} 到期`
          : "合同已到期",
        href: `/m-platform/merchants/${encodeURIComponent(merchant.merchantId)}`,
        merchantId: merchant.merchantId,
        priority: "high",
        at: merchant.contractExpiresAt,
      });
    }
  }
  return todos.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority === "high" ? -1 : 1;
    return (b.at ?? "").localeCompare(a.at ?? "");
  });
}

export function appendImpersonationLogStart(session: {
  sessionId: string;
  merchantId: string;
  merchantName: string;
  storeId?:string;
  storeName?:string;
  operatorEmail: string;
}): void {
  const snap = readSnapshot();
  const log: MerchantImpersonationLog = {
    id: session.sessionId,
    merchantId: session.merchantId,
    merchantName: session.merchantName,
    storeId:session.storeId,storeName:session.storeName,
    operatorEmail: session.operatorEmail,
    startedAt: nowIso(),
  };
  snap.impersonationLogs.unshift(log);
  appendChangelog(snap, {
    merchantId: session.merchantId,
    action: "impersonate.start",
    storeId:session.storeId,
    ...(session.storeId?{facts:{category:"品牌门店" as const,title:"门店代登录",target:(session.storeName??session.storeId)+" · "+session.storeId,source:"M平台运营",fields:[{name:"代登录范围",before:"M平台",after:"当前门店"}]}}:{}),
    operatorEmail: session.operatorEmail,
    detail: `代登录商家后台（会话 ${session.sessionId}）`,
  });
  writeSnapshot(snap);
}

export function appendImpersonationLogEnd(sessionId: string, reason: "manual" | "timeout"): void {
  const snap = readSnapshot();
  const log = snap.impersonationLogs.find((l) => l.id === sessionId);
  if (log) {
    log.endedAt = nowIso();
    log.endedReason = reason;
    appendChangelog(snap, {
      merchantId: log.merchantId,
      action: "impersonate.end",
      storeId:log.storeId,
      ...(log.storeId?{facts:{category:"品牌门店" as const,title:"退出门店代登录",target:(log.storeName??log.storeId)+" · "+log.storeId,source:"M平台运营",fields:[{name:"代登录范围",before:"当前门店",after:"M平台"}]}}:{}),
      operatorEmail: log.operatorEmail,
      detail: `退出代管（${reason === "manual" ? "手动" : "超时"}）`,
    });
    writeSnapshot(snap);
  }
}

export function getImpersonationLogs(merchantId?: string): MerchantImpersonationLog[] {
  const logs = readSnapshot().impersonationLogs;
  if (!merchantId) return logs;
  return logs.filter((l) => l.merchantId === merchantId);
}

export function getLicenseStatusLabel(status?: MerchantLicenseStatus): string {
  const map: Record<MerchantLicenseStatus, string> = {
    active: "有效",
    expiring: "即将到期",
    expired: "已到期",
    suspended: "已暂停（License）",
  };
  return status ? (map[status] ?? status) : "—";
}

export function getContractStatusLabel(status?: CrmContractStatus): string {
  const map: Record<CrmContractStatus, string> = {
    draft: "草稿",
    signed: "已签约",
    active: "执行中",
    renewal: "续签中",
    expired: "已过期",
  };
  return status ? (map[status] ?? status) : "—";
}

export function licenseStatusBadgeClass(status?: MerchantLicenseStatus): string {
  if (status === "expired" || status === "suspended") return "bg-destructive/15 text-destructive";
  if (status === "expiring") return "bg-amber-500/15 text-amber-700 dark:text-amber-400";
  return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400";
}

const CRM_MOCK_UPDATES: Record<
  string,
  { contractExpiresAt: string; contractStatus: CrmContractStatus; crmContractId: string; crmAccountId: string }
> = {
  "merchant-zhangji": {
    contractExpiresAt: "2028-06-30",
    contractStatus: "active",
    crmContractId: "CRM-MJ-2025-001-R1",
    crmAccountId: "ACC-ZHANGJI",
  },
  "merchant-tea-one": {
    contractExpiresAt: "2027-06-30",
    contractStatus: "active",
    crmContractId: "CRM-MJ-2026-014-R1",
    crmAccountId: "ACC-TEA-ONE",
  },
  "merchant-sakura-sushi": {
    contractExpiresAt: "2027-06-30",
    contractStatus: "renewal",
    crmContractId: "SF-2024-8891-R1",
    crmAccountId: "ACC-SAKURA",
  },
};

export function syncMerchantFromCrm(merchantId: string, operatorEmail = DEMO_OPERATOR): EnterpriseMerchant | null {
  const snap = readSnapshot();
  const merchant = snap.merchants.find((m) => m.merchantId === merchantId);
  if (!merchant) return null;
  const mock = CRM_MOCK_UPDATES[merchantId] ?? {
    contractExpiresAt: merchant.contractExpiresAt ?? new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
    contractStatus: "active" as CrmContractStatus,
    crmContractId: merchant.crmContractId ?? `CRM-${merchant.code.toUpperCase()}`,
    crmAccountId: merchant.crmAccountId ?? `ACC-${merchant.code.toUpperCase()}`,
  };
  merchant.crmContractId = mock.crmContractId;
  merchant.crmAccountId = mock.crmAccountId;
  merchant.contractExpiresAt = mock.contractExpiresAt;
  merchant.contractStatus = mock.contractStatus;
  merchant.crmLastSyncedAt = nowIso();
  merchant.licenseStatus = computeLicenseStatus(merchant);
  merchant.updatedAt = nowIso();
  appendChangelog(snap, {
    merchantId,
    action: "crm.sync",
    operatorEmail,
    detail: `从 CRM 同步合同 ${mock.crmContractId}，到期 ${mock.contractExpiresAt}`,
  });
  writeSnapshot(snap);
  return merchant;
}

export function renewMerchantContract(
  merchantId: string,
  input: RenewMerchantContractInput,
  operatorEmail = DEMO_OPERATOR,
): EnterpriseMerchant | null {
  const snap = readSnapshot();
  const merchant = snap.merchants.find((m) => m.merchantId === merchantId);
  if (!merchant) return null;
  merchant.contractExpiresAt = input.contractExpiresAt;
  if (input.crmContractId) merchant.crmContractId = input.crmContractId;
  if (input.contractStatus) merchant.contractStatus = input.contractStatus;
  else merchant.contractStatus = "active";
  merchant.crmLastSyncedAt = nowIso();
  merchant.licenseStatus = computeLicenseStatus(merchant);
  // Renewal clears the expiry condition; restoring service is a separate audited action.
  merchant.updatedAt = nowIso();
  appendChangelog(snap, {
    merchantId,
    action: "crm.renew",
    operatorEmail,
    detail: `合同续期至 ${input.contractExpiresAt}`,
  });
  writeSnapshot(snap);
  return merchant;
}

export function getMerchantSlaMetrics(): MerchantSlaMetrics[] {
  const snap = readSnapshot();
  const ids = merchantIdsForEnterprise(snap, activeEnterpriseId());
  return snap.slaMetrics.filter((s) => ids.has(s.merchantId)&&(!providerScopeActive()||providerTargetAllowed(s.merchantId)));
}

export function getMerchantReportSummary(): MerchantReportSummary {
  const merchants = getMerchants();
  const sla = getMerchantSlaMetrics();
  enrichLicenseFields(readSnapshot());
  return {
    merchantCount: merchants.length,
    activeCount: merchants.filter((m) => m.status === "active").length,
    avgUptimePct: sla.length ? sla.reduce((sum, s) => sum + s.uptimePct, 0) / sla.length : 0,
    openTickets: sla.reduce((sum, s) => sum + s.openTickets, 0),
    p1Tickets: sla.reduce((sum, s) => sum + s.p1Tickets, 0),
    licenseExpiredCount: merchants.filter((m) => m.licenseStatus === "expired" || m.licenseStatus === "suspended").length,
    licenseExpiringCount: merchants.filter((m) => m.licenseStatus === "expiring").length,
  };
}

export const MERCHANT_RESERVED_PATH_SEGMENTS = new Set([
  "device-activity",
  "activity",
  "overview",
  "groups",
  "new",
  "org-tree",
  "stores",
  "change-log",
  "requests",
  "reports",
]);
