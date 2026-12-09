/**
 * M 平台 · 商户管理中心 · 路由
 */
import { getMerchantById, getStoreById, MERCHANT_RESERVED_PATH_SEGMENTS } from "./enterprise-merchant-store";

export const ENTERPRISE_MERCHANT_ROUTE_PREFIX = "/m-platform/merchants";
export const ENTERPRISE_MERCHANT_MODULE_LABEL = "商户管理中心";

export type MerchantDetailTab = "overview" | "regions" | "org" | "capabilities" | "accounts" | "changelog" | "usage" | "services" | "hardware" | "patches" | "product-images";
export type StoreDetailTab = "overview" | "capabilities" | "changelog" | "usage";

export function isMPlatformMerchantPath(path: string): boolean {
  return path === ENTERPRISE_MERCHANT_ROUTE_PREFIX || path.startsWith(`${ENTERPRISE_MERCHANT_ROUTE_PREFIX}/`);
}

export function merchantHref(subpath: string): string {
  if (!subpath) return `#${ENTERPRISE_MERCHANT_ROUTE_PREFIX}`;
  const normalized = subpath.startsWith("/") ? subpath : `/${subpath}`;
  return `#${ENTERPRISE_MERCHANT_ROUTE_PREFIX}${normalized}`;
}

export function merchantDetailHref(merchantId: string, tab: MerchantDetailTab = "overview"): string {
  if (tab === "overview") return merchantHref(`/${encodeURIComponent(merchantId)}`);
  return merchantHref(`/${encodeURIComponent(merchantId)}/${tab}`);
}

export function storeDetailHref(storeId: string, tab: StoreDetailTab = "overview"): string {
  if (tab === "overview") return merchantHref(`/stores/${encodeURIComponent(storeId)}`);
  return merchantHref(`/stores/${encodeURIComponent(storeId)}/${tab}`);
}

export function merchantGroupEditHref(groupId: string): string {
  return merchantHref(`/groups/${encodeURIComponent(groupId)}/edit`);
}

export function parseGroupFormPath(path: string): { mode: "new" } | { mode: "edit"; groupId: string } | null {
  if (path === `${ENTERPRISE_MERCHANT_ROUTE_PREFIX}/groups/new`) return { mode: "new" };
  const prefix = `${ENTERPRISE_MERCHANT_ROUTE_PREFIX}/groups/`;
  if (!path.startsWith(prefix)) return null;
  const rest = path.slice(prefix.length);
  const parts = rest.split("/").filter(Boolean);
  if (parts.length === 2 && parts[1] === "edit") {
    return { mode: "edit", groupId: decodeURIComponent(parts[0]!) };
  }
  return null;
}

export function isGroupMgmtPath(path: string): boolean {
  return (
    path === `${ENTERPRISE_MERCHANT_ROUTE_PREFIX}/groups` ||
    path === `${ENTERPRISE_MERCHANT_ROUTE_PREFIX}/groups/new` ||
    parseGroupFormPath(path)?.mode === "edit"
  );
}

export function parseMerchantDetailPath(path: string): { merchantId: string; tab: MerchantDetailTab } | null {
  if (!path.startsWith(`${ENTERPRISE_MERCHANT_ROUTE_PREFIX}/`)) return null;
  const rest = path.split("?")[0]!.slice(`${ENTERPRISE_MERCHANT_ROUTE_PREFIX}/`.length);
  const parts = rest.split("/").filter(Boolean);
  if (parts.length === 0) return null;
  const head = decodeURIComponent(parts[0]!);
  if (MERCHANT_RESERVED_PATH_SEGMENTS.has(head)) return null;
  const tab = (parts[1] as MerchantDetailTab | undefined) ?? "overview";
  if (tab !== "overview" && tab !== "regions" && tab !== "org" && tab !== "capabilities" && tab !== "accounts" && tab !== "changelog" && tab !== "usage" && tab !== "services" && tab !== "hardware" && tab !== "patches" && tab !== "product-images") {
    return { merchantId: head, tab: "overview" };
  }
  return { merchantId: head, tab };
}

export function parseStoreDetailPath(path: string): { storeId: string; tab: StoreDetailTab } | null {
  const prefix = `${ENTERPRISE_MERCHANT_ROUTE_PREFIX}/stores/`;
  if (!path.startsWith(prefix)) return null;
  const rest = path.slice(prefix.length);
  const parts = rest.split("/").filter(Boolean);
  if (parts.length === 0) return null;
  const storeId = decodeURIComponent(parts[0]!);
  const tabRaw = parts[1];
  const tab: StoreDetailTab =
    tabRaw === "capabilities" ? "capabilities" : tabRaw === "changelog" ? "changelog" : tabRaw === "usage" ? "usage" : "overview";
  return { storeId, tab };
}

export function isMerchantListPath(path: string): boolean {
  return path === ENTERPRISE_MERCHANT_ROUTE_PREFIX;
}

export function isStoreListPath(path: string): boolean {
  return path === `${ENTERPRISE_MERCHANT_ROUTE_PREFIX}/stores`;
}

export function findMerchantPageTitle(path: string): { title: string; module: string } | null {
  if (!isMPlatformMerchantPath(path)) return null;
  if (path === `${ENTERPRISE_MERCHANT_ROUTE_PREFIX}/overview`) {
    return { title: "品牌总览", module: ENTERPRISE_MERCHANT_MODULE_LABEL };
  }
  if (/^\/m-platform\/merchants\/groups(?:\/|$)/.test(path)) {
    return { title: "品牌管理", module: ENTERPRISE_MERCHANT_MODULE_LABEL };
  }
  if (isMerchantListPath(path)) {
    return { title: "品牌管理", module: ENTERPRISE_MERCHANT_MODULE_LABEL };
  }
  if (isStoreListPath(path)) {
    return { title: "门店管理", module: ENTERPRISE_MERCHANT_MODULE_LABEL };
  }
  const storeDetail = parseStoreDetailPath(path);
  if (storeDetail) {
    const store = getStoreById(storeDetail.storeId);
    const name = store?.name ?? storeDetail.storeId;
    const tabTitle =
      storeDetail.tab === "usage" ? "使用情况" : storeDetail.tab === "capabilities"
        ? "门店菜单"
        : storeDetail.tab === "changelog"
          ? "变更记录"
          : "概览";
    return { title: `${name} · ${tabTitle}`, module: ENTERPRISE_MERCHANT_MODULE_LABEL };
  }
  if (path === `${ENTERPRISE_MERCHANT_ROUTE_PREFIX}/new`) {
    return { title: "创建品牌", module: ENTERPRISE_MERCHANT_MODULE_LABEL };
  }
  if (path === `${ENTERPRISE_MERCHANT_ROUTE_PREFIX}/org-tree`) {
    return { title: "组织树", module: ENTERPRISE_MERCHANT_MODULE_LABEL };
  }
  if (path === `${ENTERPRISE_MERCHANT_ROUTE_PREFIX}/change-log`) {
    return { title: "变更记录", module: ENTERPRISE_MERCHANT_MODULE_LABEL };
  }
  if (path === `${ENTERPRISE_MERCHANT_ROUTE_PREFIX}/requests`) {
    return { title: "品牌总览", module: ENTERPRISE_MERCHANT_MODULE_LABEL };
  }
  if (path === `${ENTERPRISE_MERCHANT_ROUTE_PREFIX}/reports`) {
    return { title: "报表 / SLA", module: ENTERPRISE_MERCHANT_MODULE_LABEL };
  }
  const detail = parseMerchantDetailPath(path);
  if (detail) {
    const merchant = getMerchantById(detail.merchantId);
    const name = merchant?.name ?? detail.merchantId;
    const tabTitle =
      detail.tab === "product-images" ? "商品图片管理" : detail.tab === "patches" ? "门店版本配套" : detail.tab === "regions" ? "品牌区域" : detail.tab === "services" ? "订阅服务" : detail.tab === "usage" ? "使用情况" : detail.tab === "org"
        ? "品牌门店"
        : detail.tab === "capabilities"
          ? "品牌服务"
          : detail.tab === "accounts"
            ? "品牌管理员"
            : detail.tab === "changelog"
            ? "变更记录"
            : "概览";
    return { title: `${name} · ${tabTitle}`, module: ENTERPRISE_MERCHANT_MODULE_LABEL };
  }
  return { title: "品牌管理", module: ENTERPRISE_MERCHANT_MODULE_LABEL };
}
