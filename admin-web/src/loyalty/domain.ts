export interface Member {
  id: string; firstName: string; lastName: string; phone: string; email: string; birthday: string;
  cardNo: string; storeId: string; source: string; createdAt: string; updatedAt: string;
  tierId: string; points: number; consumeCount: number; consumeTotal: number; tipTotal: number; lastConsumeAt: string;
  growth?: number;
  tierExpiresAt?: string;
  registrationGift?: boolean;
}
export const memberSources = ['Unknown', 'MERCHANT_ADMIN', 'POS', 'POS Go', 'KIOSK', 'EMENU', 'MealKeyway', 'Online Order', 'Branded App', 'Self Dine in', 'Marketing Campaigns', 'Loyalty Web'];
export type ConditionField = 'birthday' | 'joinedDays' | 'tierId' | 'paidPlanId' | 'storeId' | 'points' | 'couponCount' | 'redeemedCount' | 'consumeCount' | 'consumeTotal' | 'lastVisitDays' | 'tipTotal' | 'averageTip';
export type Comparison = 'eq' | 'gt' | 'gte' | 'lt' | 'lte';
export interface Condition { id: string; field: ConditionField; operator: Comparison; value: string }
export interface ConditionGroup { id: string; category: 'basic' | 'asset' | 'coupon' | 'consumption'; join: 'and' | 'or'; conditions: Condition[] }
export interface Segment { id: string; name: string; join: 'and' | 'or'; groups: ConditionGroup[]; createdAt: string; updatedAt: string }
export interface Tier { id: string; name: string; threshold: number; isDefault: boolean; duration: number | null; unit: 'day' | 'month' | 'year'; iconUrl?: string }
export interface TierSettings { enabled: boolean; basis: 'spend' | 'growth'; earning: 'spend' | 'visits'; amount: number; growth: number; rounding: 'floor' | 'ceil' | 'round'; expiry: number | null; expiryUnit: 'day' | 'month' | 'year'; refundDowngrade: boolean; benefitsEn: string; benefitsZh: string; tiers: Tier[] }
export interface PointsSettings { enabled: boolean; earning: 'spend' | 'visits'; amount: number; points: number; minimum: number; expiry: number | null; expiryUnit: 'day' | 'month' | 'year'; rounding: 'floor' | 'ceil' | 'round' | 'none' }
export interface PointEntry { basePoints?: number; multiplierBonus?: number; referenceId?: string; id: string; memberId: string; storeId: string; delta: number; balance: number; kind: 'manual-add' | 'manual-deduct' | 'package' | 'campaign' | 'order' | 'refund' | 'redemption' | 'expiry'; reason: string; createdAt: string; expiresAt?: string; expired?: boolean; originEntryId?: string }
export interface TierChange { id: string; memberId: string; fromTierId: string; toTierId: string; reason: string; createdAt: string }
export interface GrowthEntry { id: string; memberId: string; delta: number; createdAt: string; expiresAt: string; expired?: boolean; originEntryId?: string }
export interface Multiplier { id: string; name: string; type: 'birthday' | 'tier' | 'activity'; multiplier: number; birthday: 'day' | 'month' | 'after'; days: number; tierId: string; start: string; end: string; enabled: boolean }
export interface Redemption { id: string; templateId: string; points: number; storeIds: string[]; enabled: boolean }
export interface Reward { points: number; coupons: { templateId: string; quantity: number }[] }
export interface CouponTemplate {
  advocadoBound?: boolean; advocadoName?: string;
  id: string; name: string; description: string; type: 'discount' | 'cash' | 'special' | 'mn' | 'gift' | 'delivery'; status: 'draft' | 'active' | 'stopped';
  threshold: number; value: number; cap: number | null; buy: number; quantity: number; products: string[]; productMode: 'all' | 'include' | 'exclude';
  expiry: 'permanent' | 'fixed' | 'grant' | 'delayed'; start: string; end: string; days: number; delay: number;
  cycle: 'daily' | 'weekly' | 'monthly'; cycleDays: string[]; allDay: boolean; from: string; to: string;
  storeIds: string[]; channels: string[]; orderTypes: string[]; payments: string[]; stackMemberPrice: boolean; createdAt: string; updatedAt: string;
  productSelection: Record<'kiosk' | 'emenu' | 'sdi', string[]>;
  specialPrices: Record<string, { price: number; quantity: number }>;
  imageUrl?: string;
}
export interface MemberCoupon { availableAt?: string; code?: string; issueChannel?: string; activityId?: string; usedChannel?: string; usedStoreId?: string; usedOrderId?: string; id: string; memberId: string; templateId: string; source: string; status: 'available' | 'used' | 'reclaimed'; issuedAt: string; expiresAt: string; usedAt: string }
export const memberCouponLabels = { pending: '待生效', available: '未使用', used: '已核销', reclaimed: '已回收', expired: '已过期' };
export function memberCouponStatus(coupon: MemberCoupon, at: string): keyof typeof memberCouponLabels {
  if (coupon.status !== 'available') return coupon.status;
  if (coupon.expiresAt && coupon.expiresAt <= at) return 'expired';
  if (coupon.availableAt && coupon.availableAt > at) return 'pending';
  return 'available';
}
export interface CouponPackage { id: string; name: string; displayEn: string; displayZh: string; description: string; reward: Reward; status: 'draft' | 'active' | 'stopped'; createdAt: string; updatedAt: string }
export interface PackageGrant { id: string; packageId: string; memberId: string; storeId: string; createdAt: string; pointEntryId: string; couponIds: string[] }
export interface MemberPlan { name: string; displayEn: string; displayZh: string; detailsEn: string; detailsZh: string; storyEn: string; storyZh: string; storeIds: string[]; channels: string[]; theme: string; bannerUrl?: string }
export interface PaidSale { id: string; name: string; days: number; price: number; enabled: boolean; reward: Reward; promotionalPrice: number | null; promotionalStart: string; promotionalEnd: string }
export interface PaidPlan { id: string; name: string; start: string; end: string; stopped: boolean; storeIds: string[]; channels: string[]; taxes: Record<string, number>; details: string; terms: string; sales: PaidSale[]; purchaseSms: boolean; expirySms: boolean; reminderDays: number; createdAt: string; updatedAt: string; coverUrl?: string }
export interface PaidCard { purchaseCount?: number; remark?: string; id: string; planId: string; saleId: string; memberId: string; start: string; end: string; createdAt: string; status: 'active' | 'expired' | 'cancelled' }
export interface PaidCardGrantInput { id: string; memberId: string; planId: string; start: string; end: string; remark: string }
export interface PriceUsage { id: string; planId: string; memberId: string; storeId: string; channel: string; orderId: string; createdAt: string; discountCents: number }
export interface PricePlan { payments?: string[]; id: string; name: string; description: string; labelEn: string; labelZh: string; storeProducts: Record<string, { selection: Record<'kiosk' | 'emenu' | 'sdi', string[]>; prices: Record<string, { mode: 'percent' | 'subtract' | 'fixed'; value: number; specification?: string; originalPrice?: number }> }>; cycle: 'daily' | 'weekly' | 'monthly'; cycleDays: string[]; from: string; to: string; includeAddons: boolean; start: string; end: string; storeIds: string[]; channels: string[]; orderTypes: string[]; audience: 'all' | 'paid'; dailyLimit: number | null; stack: boolean; status: 'draft' | 'active' | 'stopped'; createdAt: string; updatedAt: string }
export interface GiftSettings { buyChannels: string[]; useChannels: string[]; denominations: number[]; customMin: number; customMax: number; bonusMode: 'fixed' | 'percent'; bonuses: { recharge: number; gift: number }[]; allowBuyWithGiftCard: boolean; images?: string[] }
export interface MarketingRecord {
  id: string; module: 'campaigns' | 'automation' | 'targeted'; type: string; name: string;
  displayEn: string; displayZh: string; descriptionEn: string; descriptionZh: string; status: 'draft' | 'active' | 'stopped';
  audience: 'all' | 'tier' | 'paid' | 'segment' | 'members' | 'import'; audienceIds: string[];
  reward: Reward; packageIds: string[]; tierRewards: Record<string, Reward>;
  start: string; end: string; cycle: 'once' | 'daily' | 'weekly' | 'biweekly' | 'monthly'; cycleDays: string[]; time: string;
  birthday: 'month-start' | 'day' | 'before'; beforeDays: number; yearlyLimit: number; leapDay: 'feb28' | 'mar1' | 'leap-only'; cooldown: number;
  threshold: number; memberCap: number | null; totalCap: number | null; repeatUpgrade: boolean; storeIds: string[]; channels: string[];
  sms: boolean; smsBody: string; link: string; push: boolean; pushTitle: string; pushBody: string;
  executionMode?: 'manual' | 'scheduled'; nextRunAt?: string; lastExecutionAt?: string;
  imageUrl?: string;
  createdAt: string; updatedAt: string;
}
export interface FrequencySettings { enabled: boolean; intervalHours: number; rollingDays: number; maxMessages: number; quiet: boolean; quietFrom: string; quietTo: string }
export interface LoyaltyState {
  version: 1; members: Member[]; segments: Segment[]; tierSettings: TierSettings; pointsSettings: PointsSettings;
  pointEntries: PointEntry[]; multipliers: Multiplier[]; redemptions: Redemption[]; templates: CouponTemplate[]; coupons: MemberCoupon[];
  packages: CouponPackage[]; grants: PackageGrant[]; plan: MemberPlan;
  paidPlans: PaidPlan[]; paidCards: PaidCard[]; pricePlans: PricePlan[]; priceUsages: PriceUsage[];
  giftSettings: GiftSettings;
  marketingRecords: MarketingRecord[]; frequency: FrequencySettings;
  tierChanges: TierChange[];
  growthEntries: GrowthEntry[];
}
export const channels = ['POS', 'Scan To Order', 'Kiosk', 'Emenu', 'MealKeyway APP', 'MealKeyway Website', 'Branded App'];
export const orderTypes = ['Dine In', 'Delivery', 'Pick Up', 'To GO'];
export const payments = ['现金', '信用卡', '礼品卡', '余额', '积分'];
export const pricePayments = ['现金', '信用卡', '礼品卡', '会员余额', '会员积分'];
export const priceStatusLabels = { draft: '草稿', running: '进行中', scheduled: '已排期', cancelled: '已取消', completed: '已完成' } as const;
export function priceStatus(plan: PricePlan, today: string): keyof typeof priceStatusLabels {
  if (plan.status === 'draft') return 'draft';
  if (plan.status === 'stopped') return 'cancelled';
  if (plan.start && today < plan.start) return 'scheduled';
  if (plan.end && today > plan.end) return 'completed';
  return 'running';
}
export const couponTypes = { discount: '折扣券', cash: '现金券', special: '特价券', mn: 'M买N折', gift: '赠品券', delivery: '配送费券' };
export const conditionFields: Record<ConditionField, string> = { birthday: '生日', joinedDays: '入会时长（天）', tierId: '会员等级', paidPlanId: '权益会员', storeId: '注册门店', points: '当前积分', couponCount: '当前优惠券数量', redeemedCount: '已核销优惠券数量', consumeCount: '消费次数', consumeTotal: '累计消费金额', lastVisitDays: '距上次消费天数', tipTotal: '累计小费', averageTip: '每单平均小费' };
export const groupFields: Record<ConditionGroup['category'], ConditionField[]> = { basic: ['birthday', 'joinedDays', 'tierId', 'paidPlanId', 'storeId'], asset: ['points', 'couponCount'], coupon: ['redeemedCount'], consumption: ['consumeTotal', 'consumeCount', 'lastVisitDays', 'tipTotal', 'averageTip'] };
export const newId = () => crypto.randomUUID();
export const now = () => new Date().toISOString();
export function emptyState(): LoyaltyState {
  return { version: 1, members: [], segments: [], tierSettings: { enabled: false, basis: 'growth', earning: 'spend', amount: 1, growth: 1, rounding: 'floor', expiry: 1, expiryUnit: 'year', refundDowngrade: true, benefitsEn: '', benefitsZh: '', tiers: [] }, pointsSettings: { enabled: false, earning: 'spend', amount: 1, points: 1, minimum: 0, expiry: null, expiryUnit: 'year', rounding: 'floor' }, pointEntries: [], multipliers: [], redemptions: [], growthEntries: [], tierChanges: [], marketingRecords: [], frequency: { enabled: false, intervalHours: 48, rollingDays: 7, maxMessages: 3, quiet: false, quietFrom: '21:00', quietTo: '09:00' }, giftSettings: { buyChannels: [], useChannels: [], denominations: [], customMin: 1, customMax: 1000, bonusMode: 'fixed', bonuses: [], allowBuyWithGiftCard: false }, paidPlans: [], paidCards: [], pricePlans: [], priceUsages: [], templates: [], coupons: [], packages: [], grants: [], plan: { name: '', displayEn: '', displayZh: '', detailsEn: '', detailsZh: '', storyEn: '', storyZh: '', storeIds: [], channels: [...channels], theme: '#1677ff' } };
}
export function validateMember(member: Member, state: LoyaltyState, stores: readonly string[]): string | undefined {
  if (!member.firstName.trim()) return '请输入名。';
  if (member.firstName.length > 100 || member.lastName.length > 100 || member.email.length > 200 || member.cardNo.length > 100) return '会员资料超出字段长度限制。';
  if (!/^\+?[\d ()-]{7,20}$/.test(member.phone)) return '请输入有效手机号（含国家区号）。';
  if (member.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(member.email)) return '请输入有效邮箱。';
  if (!stores.includes(member.storeId)) return '请选择当前范围内的注册门店。';
  const digits = (s: string) => s.replace(/\D/g, '');
  if (state.members.some(m => m.id !== member.id && digits(m.phone) === digits(member.phone))) return '该手机号已存在。';
  if (member.cardNo && state.members.some(m => m.id !== member.id && m.cardNo === member.cardNo)) return '会员卡号已存在。';
  if (member.birthday && (!Number.isFinite(Date.parse(member.birthday)) || member.birthday > now().slice(0, 10))) return '生日不得晚于今天。';
}
export function validateTiers(settings: TierSettings): string | undefined {
  if (!settings.tiers.length || settings.tiers.length > 6) return '请设置 1 至 6 个等级。';
  if (settings.tiers.filter(t => t.isDefault).length !== 1) return '请设置一个默认等级。';
  if (settings.tiers.some(t => !t.name.trim() || t.name.length > 30)) return '等级名称为必填项，最多30字符。';
  if (new Set(settings.tiers.map(t => t.name.trim())).size !== settings.tiers.length) return '等级名称不能重复。';
  if (settings.tiers.some(t => !Number.isFinite(t.threshold) || t.threshold < 0 || (t.isDefault && t.threshold !== 0))) return '默认等级门槛必须为0，其他门槛不得为负。';
  if (new Set(settings.tiers.map(t => t.threshold)).size !== settings.tiers.length) return '升级门槛不能重复。';
  if (!(settings.amount > 0 && settings.growth > 0)) return '消费量和成长值必须大于0。';
  if (settings.earning === 'visits' && !Number.isInteger(settings.amount)) return '消费次数换算量必须为正整数。';
  if (settings.expiry !== null && (!Number.isInteger(settings.expiry) || settings.expiry <= 0)) return '成长值有效期必须为正整数。';
  if (settings.tiers.some(t => t.duration !== null && (!Number.isInteger(t.duration) || t.duration <= 0))) return '等级有效期必须为正整数。';
}
export function validatePoints(settings: PointsSettings): string | undefined {
  if (!(Number.isFinite(settings.amount) && settings.amount > 0 && Number.isFinite(settings.points) && settings.points > 0)) return '消费量和积分必须大于0。';
  if (settings.earning === 'visits' && !Number.isInteger(settings.amount)) return '消费次数换算量必须为正整数。';
  if (!Number.isFinite(settings.minimum) || settings.minimum < 0) return '最低消费不得小于0。';
  if (settings.expiry !== null && (!Number.isInteger(settings.expiry) || settings.expiry <= 0)) return '积分有效期必须为正整数。';
}
export function validateCoupon(t: CouponTemplate): string | undefined {
  if (!t.name.trim() || t.name.length > 100) return '请输入券名称，最多100字符。';
  if (!Number.isFinite(t.threshold) || t.threshold < 0) return '消费门槛必须为非负金额。';
  if (['discount', 'mn'].includes(t.type) && !(t.value > 0 && t.value <= 100)) return '减免比例必须大于0且不超过100%。';
  if (['cash', 'delivery'].includes(t.type) && !(t.value > 0)) return '优惠金额必须大于0。';
  if (t.cap !== null && !(t.cap > 0)) return '优惠上限必须大于0。';
  if (['mn', 'gift'].includes(t.type) && (!Number.isInteger(t.quantity) || t.quantity < 1)) return '优惠商品数量必须为正整数。';
  if (t.type === 'mn' && (!Number.isInteger(t.buy) || t.buy < 1 || t.quantity > t.buy)) return 'M必须为正整数，N不能大于M。';
  if ((t.type === 'special' || t.productMode !== 'all') && !t.products.length) return '请选择参与商品。';
  if (t.type === 'special' && t.products.some(id => !t.specialPrices[id] || !Number.isFinite(t.specialPrices[id].price) || t.specialPrices[id].price < 0 || !Number.isInteger(t.specialPrices[id].quantity) || t.specialPrices[id].quantity < 1)) return '请为每个特价商品设置非负价格和正整数数量。';
  if (t.expiry === 'fixed' && (!t.start || !t.end || t.start > t.end)) return '请设置有效的起止日期。';
  if (['grant', 'delayed'].includes(t.expiry) && (!Number.isInteger(t.days) || t.days < 1)) return '领取后有效天数必须为正整数。';
  if (t.expiry === 'delayed' && (!Number.isInteger(t.delay) || t.delay < 0)) return '延迟生效天数必须为非负整数。';
  if (t.cycle !== 'daily' && !t.cycleDays.length) return '请选择有效周期日期。';
  if (!t.allDay && (!t.from || !t.to || t.from === t.to)) return '请设置有效时段，起止时间不能相同。';
  if (!t.storeIds.length || !t.channels.length || !t.orderTypes.length || !t.payments.length) return '门店、渠道、订单类型和支付方式均至少选择一项。';
}
function compare(a: string | number, op: Comparison, b: string): boolean {
  if (op === 'eq') return String(a) === b;
  const x = Number(a), y = Number(b);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  return op === 'gt' ? x > y : op === 'gte' ? x >= y : op === 'lt' ? x < y : x <= y;
}
export function matchesSegment(member: Member, segment: Segment, state: LoyaltyState, at = new Date()): boolean {
  const daysSince = (date: string) => date ? Math.floor((at.getTime() - Date.parse(date)) / 86400000) : NaN;
  const match = (c: Condition) => {
    if (c.field === 'paidPlanId') return state.paidCards.some(card => card.memberId === member.id && card.planId === c.value && card.status === 'active' && card.start <= at.toISOString() && card.end > at.toISOString());
    const values: Record<ConditionField, string | number> = {
      birthday: member.birthday.slice(5), joinedDays: daysSince(member.createdAt), tierId: member.tierId,
      storeId: member.storeId, points: member.points, paidPlanId: '',
      couponCount: state.coupons.filter(v => v.memberId === member.id && memberCouponStatus(v, at.toISOString()) === 'available').length,
      redeemedCount: state.coupons.filter(v => v.memberId === member.id && v.status === 'used').length,
      consumeCount: member.consumeCount, consumeTotal: member.consumeTotal, lastVisitDays: daysSince(member.lastConsumeAt), tipTotal: member.tipTotal,
      averageTip: member.consumeCount ? member.tipTotal / member.consumeCount : 0,
    };
    return compare(values[c.field], c.operator, c.value);
  };
  const combine = (join: 'and' | 'or', items: boolean[]) => items.length > 0 && (join === 'and' ? items.every(Boolean) : items.some(Boolean));
  return combine(segment.join, segment.groups.map(g => combine(g.join, g.conditions.map(match))));
}
export function adjustPoints(state: LoyaltyState, memberId: string, delta: number, reason: string, kind: PointEntry['kind'] = delta > 0 ? 'manual-add' : 'manual-deduct'): void {
  const member = state.members.find(m => m.id === memberId);
  if (!member) throw Error('会员不存在。');
  if (!Number.isSafeInteger(delta) || delta === 0 || member.points + delta < 0) throw Error('积分变动必须为非零整数，余额不能为负。');
  if (!reason.trim()) throw Error('请输入变动原因。');
  member.points += delta; member.updatedAt = now();
  state.pointEntries.push({ id: newId(), memberId, storeId: member.storeId, delta, balance: member.points, kind, reason: reason.trim(), createdAt: now() });
}
