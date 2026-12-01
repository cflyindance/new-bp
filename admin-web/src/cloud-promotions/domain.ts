import { emptyBrandMenuStructureByLine, type BrandMenuStructureByLine } from "../config/brand-menu-structure-picker-ui";

export const cloudTypes = {
  discount: ["满减折扣", "满 $100 减 10%，或满 2 件减 $1"],
  amountGift: ["满金额赠菜", "满 $100 赠 1 份芝士蛋糕"],
  quantity: ["M件N折", "第二杯半价、买二赠一"],
  gift: ["买A赠B", "买汉堡加 $1 送可乐"],
  special: ["特价优惠", "奶茶特价 $3 一杯"],
  member: ["会员价", "指定会员享奶茶半价"],
} as const;

export type CloudType = keyof typeof cloudTypes;
export const typeKeys = Object.keys(cloudTypes) as CloudType[];
export const statuses = ["草稿", "进行中", "已排期", "已取消", "已完成"] as const;
export const cloudStores = [
  { id: "ny-downtown", name: "纽约市中心店", address: "New York, NY" },
  { id: "ny-flushing", name: "法拉盛店", address: "Flushing, NY" },
  { id: "ny-brooklyn", name: "布鲁克林店", address: "Brooklyn, NY" },
];
export const offline = ["POS", "Kiosk", "E-menu"];
export const online = ["Mealkeyway APP", "Mealkeyway Website", "Branded App"];
export const orderTypes = ["Dine In", "Delivery", "Pick Up", "To GO"];
export const weekdays = ["一", "二", "三", "四", "五", "六", "日"];
export type ProductScope = "all" | "include" | "exclude";
export interface ProductRule { mode: ProductScope; picked: BrandMenuStructureByLine }
export interface Tier { threshold: string; amount: string; method: string; buy: ProductRule; reward: ProductRule; surcharge: string }
export interface StorePricing { picked: BrandMenuStructureByLine; prices: Record<string, string> }
export interface Campaign {
  id: string;
  type: CloudType;
  lifecycle: "draft" | "published" | "cancelled";
  values: Record<string, string>;
  tiers: Tier[];
  products: ProductRule;
  stores: string[];
  pricing: Record<string, StorePricing>;
  centerPricing?: StorePricing;
  weekdays: string[];
  monthdays: string[];
  slots: { start: string; end: string }[];
  channels: string[];
  orders: string[];
  benefits: string[];
  codes: string[];
}

export const emptyScope = (): ProductRule => ({ mode: "all", picked: emptyBrandMenuStructureByLine() });
export const emptyTier = (): Tier => ({ threshold: "", amount: "", method: "fixed", buy: emptyScope(), reward: emptyScope(), surcharge: "" });
export const pricingSource = (c: Campaign) => c.values.productSource === "center" ? "center" : "local";
export const priceCatalog: Record<string, string> = {
  "d-coffee": "4.50", "d-juice": "5.50", "d-tea": "3.25", "d-cola": "3.50",
  "d-tofu": "4.50", "d-mushroom": "4.25", "d-lettuce": "3.75", "d-pot-single": "8.00",
};
export const maxTimeSlots = 10;
export const isPriced = (type: CloudType) => type === "special" || type === "member";

export function newCampaign(type: CloudType): Campaign {
  return {
    id: "", type, lifecycle: "draft",
    values: { name: "", description: "", english: "", chinese: "", trigger: "amount", capMode: "unlimited", crossProduct: "different",
      pricePriority: "high", addons: "excluded", cycle: "daily", timeMode: "all", audience: type === "member" ? "members" : "all",
      limitMode: "unlimited", memberLimitMode: "unlimited", dailyMemberLimitMode: "unlimited", productSource: "local", specialThreshold: "amount", specialLimitMode: "limited", specialLimit: "1", discountUnits: "1", quantityLimitMode: "limited", quantityLimit: "1" },
    tiers: [emptyTier()], products: emptyScope(), stores: isPriced(type) ? [] : cloudStores.map(store => store.id), pricing: {},
    weekdays: [], monthdays: [], slots: [{ start: "00:00", end: "23:59" }], channels: [...offline, ...online], orders: [...orderTypes],
    benefits: ["会员权益价"], codes: [],
  };
}

export function localDate(dayOffset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-");
}

export function cloudStatus(campaign: Campaign, day = localDate()): typeof statuses[number] {
  if (campaign.lifecycle === "draft") return "草稿";
  if (campaign.lifecycle === "cancelled") return "已取消";
  if (campaign.values.startDate > day) return "已排期";
  if (campaign.values.endDate < day) return "已完成";
  return "进行中";
}
