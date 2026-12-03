import type { DemoCampaign } from "../demo-scenario/demo-scenario-types";
import { BRAND_MENU_STRUCTURE_BY_LINE, dishKey, emptyBrandMenuStructureByLine, selectedBrandMenuDishesByLine,
  type BrandMenuStructureByLine } from "../config/brand-menu-structure-picker-ui";
import { emptyTier, localDate, newCampaign, type Campaign, type CloudStore, type CloudType, type ProductRule, type StorePricing } from "./domain";

type Line = keyof BrandMenuStructureByLine;
type Fixture = { name: string; english: string; setup: (campaign: Campaign, stores: readonly CloudStore[]) => void };

function picks(line: Line, ...products: string[]): BrandMenuStructureByLine {
  const selected = emptyBrandMenuStructureByLine();
  selected[line] = BRAND_MENU_STRUCTURE_BY_LINE[line].flatMap(group => group.categories.flatMap(category =>
    category.dishes.filter(dish => products.includes(dish.id)).map(dish => dishKey(group.id, category.id, dish.id))));
  return selected;
}
function scope(mode: ProductRule["mode"], ...ids: string[]): ProductRule {
  return { mode, picked: picks("kiosk", ...ids) };
}
function prices(line: Line, values: Record<string, string>): StorePricing {
  const picked = picks(line, ...Object.keys(values));
  return { picked, prices: Object.fromEntries(selectedBrandMenuDishesByLine(picked).map(dish => [
    `${dish.lineId}:${dish.dishId}`, values[dish.dishId],
  ])) };
}
const tier = (threshold: string, amount: string, method = "fixed") => ({ ...emptyTier(), threshold, amount, method });
const details = (campaign: Campaign, description: string, values: Record<string, string> = {}) => {
  Object.assign(campaign.values, { description, ...values });
};
function localPrices(c: Campaign, stores: readonly CloudStore[], index: number, pricing: StorePricing) {
  const id = stores[index % stores.length].id;
  const previous = c.pricing[id];
  if (previous) {
    for (const line of Object.keys(pricing.picked) as Line[]) {
      previous.picked[line] = [...new Set([...(previous.picked[line] ?? []), ...(pricing.picked[line] ?? [])])];
    }
    Object.assign(previous.prices, pricing.prices);
  } else c.pricing[id] = pricing;
  if (!c.stores.includes(id)) c.stores.push(id);
}
function centerPrices(c: Campaign, stores: readonly CloudStore[], indices: number[], pricing: StorePricing) {
  c.values.productSource = "center";
  c.centerPricing = pricing;
  c.stores = [...new Set(indices.map(index => stores[index % stores.length].id))];
}

const fixtures: Record<CloudType, Fixture[]> = {
  discount: [
    { name: "工作日午餐 · 满 $50 减 $5，满 $100 减 $15", english: "Lunch savings", setup(c) {
      c.tiers = [tier("50", "5"), tier("100", "15")];
      c.values.capMode = "limited"; c.values.cap = "15"; c.values.limitMode = "limited"; c.values.limit = "300";
      details(c, "工作日午间堂食，优惠按订单金额梯度计算。");
    } },
    { name: "周末饮品 · 满 2 杯减 $1", english: "Weekend drinks", setup(c) {
      c.values.trigger = "units";
      c.tiers = [tier("2", "1")];
      c.products = scope("include", "d-tea", "d-coffee");
      c.codes = ["WEEKEND1"];
    } },
    { name: "会员晚餐 · 满 $100 减 10%", english: "Member dinner", setup(c) {
      c.tiers = [tier("100", "10", "percent")];
      details(c, "会员晚餐促销，配置个人和每日参与上限。", {
        audience: "members", memberLimitMode: "limited", memberLimit: "5", dailyMemberLimitMode: "limited", dailyMemberLimit: "1",
      });
      c.codes = ["DINNER10", "MEMBER10"];
    } },
    { name: "自取优惠 · 满 $35 减 $4", english: "Pickup savings", setup(c) {
      c.tiers = [tier("35", "4")];
      c.products = scope("exclude", "d-combo-1");
      c.channels = ["Mealkeyway APP", "Mealkeyway Website"]; c.orders = ["Pick Up"];
    } },
    { name: "月底消费 · 满 $80 减 8%", english: "Month-end savings", setup(c) {
      c.tiers = [tier("80", "8", "percent")]; c.benefits = [];
      c.codes = ["MONTHEND8"];
    } },
  ],
  amountGift: [
    { name: "家庭餐 · 满 $30／$50／$80 阶梯赠小食", english: "Family meal gifts", setup(c) {
      c.tiers = [tier("30", "1"), tier("50", "2"), tier("80", "3")];
      for (const item of c.tiers) item.reward = scope("include", "d-tofu", "d-mushroom");
    } },
    { name: "指定锅底满 $60 赠 2 份蔬菜", english: "Hot pot gift", setup(c) {
      c.tiers = [tier("60", "2")]; c.products = scope("include", "d-pot-single", "d-pot-yinyang");
      c.tiers[0].reward = scope("include", "d-lettuce");
    } },
    { name: "满 $100 加 $2 赠送一份豆腐", english: "Dinner add-on gift", setup(c) {
      c.tiers = [{ ...tier("100", "1"), surcharge: "2", reward: scope("include", "d-tofu") }];
      c.values.addons = "included";
    } },
    { name: "举办聚餐 · 排除套餐后满 $80 赠饮品", english: "Gathering drinks", setup(c) {
      c.tiers = [tier("80", "1")]; c.products = scope("exclude", "d-combo-1");
      c.tiers[0].reward = scope("include", "d-cola", "d-juice");
    } },
    { name: "下午餐满 $45 赠一杯热茶", english: "Afternoon tea gift", setup(c) {
      c.tiers = [tier("45", "1")]; c.tiers[0].reward = scope("include", "d-tea");
    } },
  ],
  quantity: [
    { name: "咖啡第二杯半价", english: "Second coffee half price", setup(c) {
      c.tiers = [tier("2", "50")]; c.products = scope("include", "d-coffee");
      c.values.crossProduct = "same"; c.values.pricePriority = "low";
    } },
    { name: "冷饮任搭 · 买 3 杯其中 2 杯半价", english: "Mix and match drinks", setup(c) {
      c.tiers = [tier("3", "50")]; c.products = scope("include", "d-cola", "d-juice");
      c.values.discountUnits = "2"; c.values.quantityLimitMode = "unlimited";
    } },
    { name: "热茶买二赠一", english: "Tea trio", setup(c) {
      c.tiers = [tier("3", "100")]; c.products = scope("include", "d-tea");
      c.values.crossProduct = "same"; c.values.quantityLimit = "2";
    } },
    { name: "指定肉菜满 4 件其中 1 件减 30%", english: "Hot pot fourth item", setup(c) {
      c.tiers = [tier("4", "30")]; c.products = scope("include", "d-beef-premium", "d-pork-belly");
      c.values.addons = "included";
    } },
    { name: "全场混搭 · 购买 2 件其中 1 件减 20%", english: "Mix and match special", setup(c) {
      c.tiers = [tier("2", "20")]; c.products = scope("exclude", "d-combo-1");
      c.values.quantityLimitMode = "unlimited";
    } },
  ],
  gift: [
    { name: "堂食 · 买两份锅底赠冷饮", english: "Hot pot and drinks", setup(c) {
      c.tiers = [{ ...tier("2", "1"), buy: scope("include", "d-pot-single", "d-pot-yinyang"), reward: scope("include", "d-cola", "d-juice") }];
    } },
    { name: "热茶同款 · 买 4 杯赠 2 杯", english: "Same item tea offer", setup(c) {
      c.values.crossProduct = "same";
      c.tiers = [{ ...tier("4", "2"), buy: scope("include", "d-tea") }];
    } },
    { name: "买牛羊组合加 $1 送可乐", english: "Meal and cola", setup(c) {
      c.tiers = [{ ...tier("1", "1"), surcharge: "1", buy: scope("include", "d-combo-1"), reward: scope("include", "d-cola") }];
    } },
    { name: "家庭聚餐 · 买 2 赠 1／买 4 赠 2", english: "Family gift tiers", setup(c) {
      c.tiers = [tier("2", "1"), tier("4", "2")];
      for (const item of c.tiers) item.reward = scope("exclude", "d-coffee");
    } },
    { name: "自取订单 · 买任意 3 件赠凉菜", english: "Pickup side dish", setup(c) {
      c.tiers = [tier("3", "1")]; c.tiers[0].reward = { mode: "include", picked: picks("emenu", "d-cucumber") };
      c.channels = ["E-menu"]; c.orders = ["Pick Up"];
    } },
  ],
  special: [
    { name: "下午茶美式 $3 · 无金额门槛", english: "Afternoon coffee", setup(c, stores) {
      c.values.specialThreshold = "none"; c.values.specialLimitMode = "unlimited";
      localPrices(c, stores, 0, prices("kiosk", { "d-coffee": "3", "d-tea": "2.5" }));
    } },
    { name: "订单满 $50 · 饮品特价不限件数", english: "Order drink special", setup(c, stores) {
      c.values.minimum = "50"; c.values.specialLimitMode = "unlimited";
      centerPrices(c, stores, [0, 2], prices("emenu", { "d-coffee": "2.99", "d-juice": "3.49" }));
    } },
    { name: "晚市热饮 · 每单限 1 件", english: "Dinner hot drinks", setup(c, stores) {
      c.values.minimum = "35"; c.values.pricePriority = "low"; c.values.addons = "included";
      localPrices(c, stores, 0, prices("kiosk", { "d-tea": "1.99" }));
      localPrices(c, stores, 1, prices("emenu", { "d-coffee": "2.79" }));
    } },
    { name: "指定门店 · 小食特价", english: "Side dish special", setup(c, stores) {
      c.values.specialThreshold = "none";
      centerPrices(c, stores, [1], prices("kiosk", { "d-tofu": "3", "d-mushroom": "2.99" }));
    } },
    { name: "月底堂食 · 订单满 $25 加购热茶", english: "Dine-in tea special", setup(c, stores) {
      c.values.minimum = "25"; c.orders = ["Dine In"];
      localPrices(c, stores, 2, prices("kiosk", { "d-tea": "2" }));
    } },
  ],
  member: [
    { name: "会员热饮价", english: "Member drinks", setup(c, stores) {
      centerPrices(c, stores, [0, 1], prices("kiosk", { "d-coffee": "2.5", "d-tea": "2" }));
      c.values.memberLimitMode = "limited"; c.values.memberLimit = "5";
    } },
    { name: "会员小食价 · 指定门店", english: "Member sides", setup(c, stores) {
      localPrices(c, stores, 1, prices("kiosk", { "d-tofu": "2.5", "d-lettuce": "2" }));
    } },
    { name: "会员周末冷饮 · 每日限 1 次", english: "Weekend member drinks", setup(c, stores) {
      c.values.dailyMemberLimitMode = "limited"; c.values.dailyMemberLimit = "1";
      localPrices(c, stores, 0, prices("kiosk", { "d-cola": "2", "d-juice": "3" }));
    } },
    { name: "会员夜宵 · 指定门店热饮价", english: "Late night member tea", setup(c, stores) {
      centerPrices(c, stores, [2], prices("emenu", { "d-coffee": "2.5" }));
      c.values.addons = "included";
    } },
    { name: "会员堂食 · 单锅专享价", english: "Member hot pot", setup(c, stores) {
      localPrices(c, stores, 2, prices("kiosk", { "d-pot-single": "6.5" }));
      c.orders = ["Dine In"]; c.benefits = [];
    } },
  ],
};

export function sampleCampaigns(stores: readonly CloudStore[]): Campaign[] {
  if (!stores.length) return [];
  const scenarios = ["active", "draft", "scheduled", "cancelled", "completed"] as const;
  return scenarios.flatMap((scenario, index) => (Object.keys(fixtures) as CloudType[]).map(type => {
    const c = newCampaign(type, stores);
    const example = fixtures[type][index];
    c.id = `cloud-experience-${type}-${scenario}`;
    c.lifecycle = scenario === "draft" || scenario === "cancelled" ? scenario : "published";
    Object.assign(c.values, {
      name: example.name, chinese: example.name, english: example.english,
      startDate: localDate(scenario === "scheduled" ? 5 : scenario === "completed" ? -28 : -7),
      endDate: localDate(scenario === "completed" ? -1 : 21),
    });
    if (index === 1 || index === 2) {
      Object.assign(c.values, { cycle: "weekly", timeMode: "custom" });
      c.weekdays = index === 1 ? ["6", "7"] : ["2", "4"];
      c.slots = [{ start: "11:00", end: "14:00" }, { start: "17:00", end: "21:00" }];
    }
    if (index === 4) { c.values.cycle = "monthly"; c.monthdays = ["15", "28", "31"]; }
    if (c.stores.length && index === 3) c.stores = [stores[1 % stores.length].id];
    example.setup(c, stores);
    return c;
  }));
}

export function sharedCampaign(campaign: DemoCampaign, stores: readonly CloudStore[]): Campaign {
  const result = newCampaign("discount", stores);
  const discount = String(campaign.discountBasisPoints / 100);
  result.id = campaign.campaignId;
  result.lifecycle = "published";
  result.values = {
    ...result.values,
    name: campaign.name,
    chinese: campaign.name,
    english: discount + "% Member Day",
    audience: "members",
    startDate: campaign.startsOn,
    endDate: campaign.endsOn,
  };
  result.tiers = [tier("0.01", discount, "percent")];
  result.stores = stores.filter(store => campaign.storeIds.includes(store.id)).map(store => store.id);
  return result;
}

const retiredFixtureStoreIds = ["ny-downtown", "ny-flushing", "ny-brooklyn"];

export function normalizeLegacyCampaign(campaign: Campaign, stores: readonly CloudStore[]): Campaign {
  if (!campaign.id.startsWith("cloud-experience-") || !stores.length) return campaign;
  const targets = new Map(retiredFixtureStoreIds.map((id, i) => [id, stores[i % stores.length].id]));
  if (!campaign.stores.some(id => targets.has(id)) && !Object.keys(campaign.pricing).some(id => targets.has(id))) return campaign;
  const result = structuredClone(campaign);
  result.pricing = {};
  result.stores = [];
  for (const [id, pricing] of Object.entries(campaign.pricing)) {
    const storeId = targets.get(id) ?? id;
    const previous = result.pricing[storeId];
    if (!previous) result.pricing[storeId] = structuredClone(pricing);
    else {
      for (const line of Object.keys(pricing.picked) as Line[]) {
        previous.picked[line] = [...new Set([...(previous.picked[line] ?? []), ...(pricing.picked[line] ?? [])])];
      }
      Object.assign(previous.prices, pricing.prices);
    }
  }
  result.stores = [...new Set(campaign.stores.map(id => targets.get(id) ?? id))];
  if (result.values.name === "会员小食价 · 仅法拉盛店") {
    result.values.name = "会员小食价 · 指定门店";
    result.values.chinese = "会员小食价 · 指定门店";
  }
  return result;
}
