import { createHash } from 'node:crypto';
import { channels, couponTypes, emptyState, memberSources, orderTypes, payments, pricePayments } from '../../src/loyalty/domain.ts';
import { validateState } from './loyalty-validation.mjs';

const leaf = 'd:g-hotpot:c-hotpot-base:d-pot-single';
const dish = 'kiosk:d-pot-single';
const selection = () => ({ kiosk: [leaf], emenu: [], sdi: [] });
const reward = (points = 0, templateId) => ({ points, coupons: templateId ? [{ templateId, quantity: 1 }] : [] });
const names = [
  '陈安然', '林星河', '周知夏', '许言', '宋明远', '江可心', '沈一诺', '谢宁',
  '方雨晴', '陆清扬', '罗小满', '邱乐安', '叶晓宁', '何若溪', '程亦辰', '刘景行',
  '孟嘉树', '唐予安', '顾南星', '韩云舟', '徐之遥', '白如初', '郑朝阳', '余初晴',
];

export function buildDemoLoyaltyScenarios(storeIds, at = new Date()) {
  const state = emptyState();
  if (!storeIds.length) return { state, runs: [] };
  const relative = (days = 0) => new Date(at.getTime() + days * 86400000).toISOString();
  const date = (days = 0) => relative(days).slice(0, 10);
  const createdAt = relative(-24), updatedAt = relative(-1);
  const range = { start: date(-20), end: date(40) };
  const primary = storeIds[0];

  Object.assign(state.plan, {
    name: '会员奖励计划', displayEn: 'Member Rewards', displayZh: '会员奖励',
    detailsEn: '<p>Earn points when you dine and redeem them for rewards.</p>',
    detailsZh: '<p>每次消费累计积分，可兑换门店优惠券。每月有专属会员权益。</p>',
    storyEn: '<p>Good food brings people together.</p>', storyZh: '<p>与朋友相聚，分享好味道。</p>',
    storeIds, theme: '#1677ff',
  });
  Object.assign(state.pointsSettings, { enabled: true, amount: 1, points: 2, minimum: 10, expiry: 1, expiryUnit: 'year' });
  Object.assign(state.tierSettings, {
    enabled: true, benefitsEn: '<p>Silver and Gold benefits</p>', benefitsZh: '<p>银卡及金卡会员享专属权益。</p>',
    tiers: [
      { id: 'tier-standard', name: '普通会员', threshold: 0, isDefault: true, duration: null, unit: 'year' },
      { id: 'tier-silver', name: '银卡会员', threshold: 100, isDefault: false, duration: 1, unit: 'year' },
      { id: 'tier-gold', name: '金卡会员', threshold: 300, isDefault: false, duration: 1, unit: 'year' },
    ],
  });
  Object.assign(state.giftSettings, {
    buyChannels: ['Online Order', 'POS', 'Kiosk'], useChannels: ['POS', 'Kiosk', 'SDI', 'Emenu', 'Online Order'],
    denominations: [10, 20, 30, 50, 100, 200], customMin: 5, customMax: 500,
    bonusMode: 'fixed', bonuses: [{ recharge: 50, gift: 5 }, { recharge: 100, gift: 15 }, { recharge: 200, gift: 35 }],
  });
  Object.assign(state.frequency, { enabled: true, quiet: true });

  state.members = Array.from({ length: Math.max(names.length, storeIds.length * 3) }, (_, i) => {
    const name = names[i % names.length];
    const memberId = 'member-' + (i + 1);
    const visits = i === 0 ? 0 : (i % 11) + 1;
    const growth = visits ? visits * 36 : 0;
    const tierId = growth >= 300 ? 'tier-gold' : growth >= 100 ? 'tier-silver' : 'tier-standard';
    const storeId = storeIds[i % storeIds.length], points = visits ? visits * 20 : 0;
    if (visits) {
      state.pointEntries.push({ id: 'point-' + i, memberId, storeId, delta: points, balance: points, kind: 'order', reason: '门店消费累计积分', createdAt: relative(i < 7 ? 0 : -3 - (i % 12)), basePoints: points - (i === 4 ? 20 : 0), multiplierBonus: i === 4 ? 20 : 0, referenceId: 'MS-' + (10500 + i), expiresAt: relative(340) });
      state.growthEntries.push({ id: 'growth-' + i, memberId, delta: growth, createdAt: relative(-3 - (i % 12)), expiresAt: relative(340) });
    }
    if (tierId !== 'tier-standard') state.tierChanges.push({ id: 'tier-change-' + i, memberId, fromTierId: 'tier-standard', toTierId: tierId, reason: '消费升级', createdAt: relative(-4 - (i % 12)) });
    return {
      id: memberId, firstName: name, lastName: '', phone: '+120255501' + String(i + 1).padStart(2, '0'),
      email: i % 3 ? 'member' + (i + 1) + '@example.com' : '', birthday: i % 5 ? '1992-' + String((i % 12) + 1).padStart(2, '0') + '-15' : '1992-' + date(0).slice(5),
      cardNo: 'CARD-' + String(3000 + i), storeId, source: memberSources[i % memberSources.length],
      createdAt: relative(i === 0 ? -1 : -45 - i * 3), updatedAt, tierId, points, growth,
      tierExpiresAt: tierId === 'tier-standard' ? '' : relative(340), consumeCount: visits, consumeTotal: growth, tipTotal: visits * 4.5, lastConsumeAt: visits ? relative(-3 - (i % 12)) : '',
    };
  });

  const templateNames = ['周末堂食九折券', '满 $30 减 $5', '锅底特价券', '两份锅底组合券', '入会赠锅底券', '外送减免券'];
  state.templates = Object.keys(couponTypes).map((type, i) => ({
    id: 'template-' + type, name: templateNames[i], description: '适用范围以内按活动规则结算', type,
    status: i === 3 ? 'draft' : i === 5 ? 'stopped' : 'active', threshold: type === 'cash' ? 30 : 0,
    value: type === 'cash' || type === 'delivery' ? 5 : 10, cap: type === 'discount' ? 12 : null, buy: 2, quantity: 1,
    products: ['special', 'gift', 'mn'].includes(type) ? [dish] : [], productMode: ['special', 'gift', 'mn'].includes(type) ? 'include' : 'all',
    productSelection: ['special', 'gift', 'mn'].includes(type) ? selection() : { kiosk: [], emenu: [], sdi: [] },
    specialPrices: type === 'special' ? { [dish]: { price: 6.88, quantity: 1 } } : {},
    expiry: ['permanent', 'grant', 'fixed', 'grant', 'delayed', 'grant'][i], start: range.start, end: range.end, days: 30, delay: i === 4 ? 2 : 0,
    cycle: i === 0 ? 'weekly' : 'daily', cycleDays: i === 0 ? ['5', '6'] : [], allDay: true, from: '', to: '',
    storeIds, channels: type === 'delivery' ? ['MealKeyway Website'] : [...channels], orderTypes: [...orderTypes], payments: [...payments],
    stackMemberPrice: i % 2 === 0, advocadoBound: i === 0, advocadoName: i === 0 ? 'Weekend Dining 10% Off' : '', createdAt, updatedAt,
  }));
  const couponStates = ['available', 'used', 'expired', 'reclaimed', 'pending', 'available'];
  state.coupons = couponStates.map((status, i) => ({
    id: 'member-coupon-' + (i + 1), code: 'MCR-' + (820100 + i), memberId: state.members[i].id,
    templateId: ['template-discount', 'template-cash', 'template-cash', 'template-discount', 'template-gift', 'template-special'][i],
    source: ['新会员欢迎券包', '会员日积分兑换', '入会赠礼', '回访关怀', '生日礼遇', '周末会员权益'][i],
    issueChannel: i === 1 ? 'POS' : 'Marketing Campaigns', activityId: i === 0 ? 'automation-newcomer' : i === 4 ? 'automation-birthday' : '',
    status: status === 'expired' || status === 'pending' ? 'available' : status, issuedAt: relative(-10 - i),
    availableAt: status === 'pending' ? relative(2) : relative(-10 - i), expiresAt: status === 'expired' ? relative(-2) : relative(24),
    usedAt: status === 'used' ? relative(-2) : '', usedChannel: status === 'used' ? 'POS' : '',
    usedStoreId: status === 'used' ? state.members[i].storeId : '', usedOrderId: status === 'used' ? 'MS-10441' : '',
  }));

  state.packages = [
    { id: 'package-welcome', name: '新会员欢迎券包', displayEn: 'Welcome Pack', displayZh: '入会见面礼', description: '首次入会发放', reward: reward(30, 'template-discount'), status: 'active', createdAt, updatedAt },
    { id: 'package-birthday', name: '生日礼遇券包', displayEn: 'Birthday Treat', displayZh: '生日礼遇', description: '生日周期发放', reward: reward(0, 'template-gift'), status: 'active', createdAt, updatedAt },
    { id: 'package-recall', name: '回访关怀券包', displayEn: 'Come Back Pack', displayZh: '回访关怀', description: '', reward: reward(40, 'template-cash'), status: 'draft', createdAt, updatedAt },
    { id: 'package-summer', name: '夏日回馈券包', displayEn: 'Summer Rewards', displayZh: '夏日回馈', description: '', reward: reward(20), status: 'stopped', createdAt, updatedAt },
  ];
  for (const [i, packageId, points, couponId] of [[0, 'package-welcome', 30, 'member-coupon-1'], [4, 'package-birthday', 0, 'member-coupon-5'], [5, 'package-summer', 20, '']]) {
    const member = state.members[i], pointEntryId = points ? 'package-points-' + i : '';
    member.points += points;
    if (points) state.pointEntries.push({ id: pointEntryId, memberId: member.id, storeId: member.storeId, delta: points, balance: member.points, kind: 'package', reason: state.packages.find(p => p.id === packageId).name, createdAt: relative(-2) });
    state.grants.push({ id: 'grant-' + i, packageId, memberId: member.id, storeId: member.storeId, createdAt: relative(-2), pointEntryId, couponIds: couponId ? [couponId] : [] });
  }

  const ledgerScenarios = [
    [1, 'manual-add', 15, '门店服务补偿'], [2, 'manual-deduct', -10, '重复加分纠正'],
    [3, 'redemption', -25, '积分兑换满 $30 减 $5'], [5, 'expiry', -12, '积分到期'],
    [6, 'refund', -20, '订单部分退款'],
  ];
  for (const [index, kind, delta, reason] of ledgerScenarios) {
    const member = state.members[index];
    member.points += delta;
    state.pointEntries.push({
      id: 'ledger-' + kind, memberId: member.id, storeId: member.storeId, delta, balance: member.points,
      kind, reason, createdAt: relative(0), referenceId: kind === 'refund' ? 'RF-10430' : '',
    });
  }

  const paidSale = (id, name, price, promotionalPrice) => ({
    id, name, days: 365, price, enabled: true, reward: reward(80, 'template-cash'), promotionalPrice,
    promotionalStart: promotionalPrice === null ? '' : range.start, promotionalEnd: promotionalPrice === null ? '' : range.end,
  });
  const paidBase = { storeIds, channels: ['POS', 'Kiosk', 'Emenu'], taxes: Object.fromEntries(storeIds.map(id => [id, 0])), details: '<p>专享商品会员价及门店优惠券。</p>', terms: '<p>有效期内于参与门店使用。</p>', purchaseSms: false, expirySms: false, reminderDays: 7, createdAt, updatedAt, stopped: false };
  state.paidPlans = [
    { ...paidBase, id: 'paid-annual', name: '畅享年卡', start: relative(-30), end: relative(90), sales: [paidSale('sale-year', '年卡', 39, 29)] },
    { ...paidBase, id: 'paid-next', name: '冬日惠享卡', start: relative(9), end: relative(100), sales: [paidSale('sale-winter', '冬季季卡', 24, null)] },
    { ...paidBase, id: 'paid-ended', name: '周末悦享卡', start: relative(-180), end: relative(-40), sales: [paidSale('sale-ended', '悦享卡', 18, null)] },
    { ...paidBase, id: 'paid-off', name: '家庭共享卡', start: relative(-10), end: '', stopped: true, sales: [paidSale('sale-family', '家庭卡', 65, 55)] },
  ];
  state.paidCards = ['active', 'expired', 'cancelled'].map((status, i) => ({
    id: 'paid-card-' + i, planId: 'paid-annual', saleId: 'sale-year', memberId: state.members[i + 1].id,
    start: relative(i === 1 ? -390 : -25), end: relative(i === 1 ? -25 : 340),
    createdAt: relative(i === 1 ? -390 : -25), status, purchaseCount: i === 0 ? 2 : 1,
  }));

  state.paidCards.push({
    id: 'paid-card-upcoming', planId: 'paid-next', saleId: '', memberId: state.members[8].id,
    start: relative(12), end: relative(100), createdAt, status: 'active', purchaseCount: 0, remark: '会员服务补发',
  });

  const priceVariants = [
    ['price-running', '工作日午市会员价', 'active', -12, 45, 'percent', 15],
    ['price-scheduled', '周末双人会员价', 'active', 5, 60, 'fixed', 9.9],
    ['price-complete', '秋季会员回馈', 'active', -50, -3, 'subtract', 3],
    ['price-cancelled', '早鸟专享价', 'stopped', -3, 7, 'percent', 10],
    ['price-draft', '夜宵暖锅会员价', 'draft', 15, 30, 'subtract', 2],
  ];
  state.pricePlans = priceVariants.map(([id, name, status, from, to, mode, amount], i) => ({
    id, name, description: i === 0 ? '午市单锅会员折扣，适用于参与门店。' : '', labelEn: 'Member Price', labelZh: '会员价',
    storeProducts: Object.fromEntries(storeIds.map(store => [store, { selection: selection(), prices: { [dish]: { mode, value: amount, specification: '标准', originalPrice: 13.5 } } }])),
    cycle: i === 0 || i === 1 ? 'weekly' : i === 4 ? 'monthly' : 'daily', cycleDays: i === 0 ? ['1', '2', '3', '4', '5'] : i === 1 ? ['0', '6'] : i === 4 ? ['15'] : [],
    from: i === 0 ? '11:00' : '', to: i === 0 ? '14:00' : '', includeAddons: i === 1, start: date(from), end: date(to),
    storeIds, channels: ['Kiosk', 'POS', 'Emenu'], orderTypes: i === 0 ? ['Dine In'] : [...orderTypes], payments: i === 1 ? ['信用卡', '礼品卡'] : [...pricePayments],
    audience: i === 1 ? 'paid' : 'all', dailyLimit: i === 0 ? 1 : null, stack: i !== 1, status, createdAt, updatedAt,
  }));
  state.priceUsages = [202, 405, 202, 300].map((discountCents, i) => ({
    id: 'price-use-' + (i + 1), planId: i === 3 ? 'price-complete' : 'price-running',
    memberId: state.members[i === 2 ? 1 : i + 1].id, storeId: storeIds[i % storeIds.length],
    channel: i % 2 === 0 ? 'Kiosk' : 'POS', orderId: 'MS-' + (10470 + i), createdAt: relative(-4 - i), discountCents,
  }));
  state.multipliers = [
    { id: 'birthday-multiplier', name: '生日双倍积分', type: 'birthday', multiplier: 2, birthday: 'day', days: 0, tierId: '', start: '', end: '', enabled: true },
    { id: 'gold-multiplier', name: '金卡积分倍率', type: 'tier', multiplier: 1.5, birthday: 'day', days: 0, tierId: 'tier-gold', start: '', end: '', enabled: false },
    { id: 'holiday-multiplier', name: '节庆加倍积分', type: 'activity', multiplier: 3, birthday: 'day', days: 0, tierId: '', start: date(10), end: date(15), enabled: false },
  ];
  state.redemptions = [{ id: 'redeem-cash', templateId: 'template-cash', points: 100, storeIds, enabled: true }, { id: 'redeem-discount', templateId: 'template-discount', points: 260, storeIds, enabled: false }];
  const segments = [
    ['segment-points', '高积分会员', 'asset', 'points', 'gte', '120'],
    ['segment-store', '本店注册会员', 'basic', 'storeId', 'eq', primary],
    ['segment-recall', '两周未回访会员', 'consumption', 'lastVisitDays', 'gte', '14'],
    ['segment-redeemed', '已核销会员', 'coupon', 'redeemedCount', 'gt', '0'],
    ['segment-paid', '畅享年卡会员', 'basic', 'paidPlanId', 'eq', 'paid-annual'],
  ];
  state.segments = segments.map(([id, name, category, field, operator, value]) => ({ id, name, join: 'and', groups: [{ id: id + '-group', category, join: 'and', conditions: [{ id: id + '-condition', field, operator, value }] }], createdAt, updatedAt }));

  const activity = (id, module, type, name, options = {}) => ({
    id, module, type, name, displayEn: 'Member Rewards', displayZh: name, descriptionEn: 'Membership rewards for eligible customers.', descriptionZh: '按活动参与规则发放权益。',
    status: 'draft', audience: 'all', audienceIds: [], reward: reward(0), packageIds: [], tierRewards: {},
    start: '', end: '', cycle: 'daily', cycleDays: [], time: '11:00', birthday: 'day', beforeDays: 0, yearlyLimit: 1, leapDay: 'feb28',
    cooldown: 90, threshold: 30, memberCap: 1, totalCap: 120, repeatUpgrade: false, storeIds, channels: [...channels],
    sms: false, smsBody: '', link: '', push: false, pushTitle: '', pushBody: '', executionMode: 'scheduled', createdAt, updatedAt, ...options,
  });
  state.marketingRecords = [
    activity('campaign-register', 'campaigns', 'register', '新会员入会赠积分', { reward: reward(20) }),
    activity('campaign-birthday', 'campaigns', 'birthday', '生日优惠券', { reward: reward(0, 'template-gift'), birthday: 'before', beforeDays: 7 }),
    activity('campaign-upgrade', 'campaigns', 'upgrade', '银卡金卡升级奖励', { tierRewards: { 'tier-silver': reward(50), 'tier-gold': reward(100, 'template-cash') } }),
    activity('campaign-periodic', 'campaigns', 'periodic', '每月会员回馈', { audience: 'segment', audienceIds: ['segment-points'], cycle: 'monthly', cycleDays: ['1', '15'], time: '00:00', reward: reward(15), status: 'active', nextRunAt: relative(8) }),
    activity('campaign-consumption', 'campaigns', 'consumption', '单笔满 $50 加赠积分', { threshold: 50, reward: reward(30), status: 'stopped' }),
    activity('automation-newcomer', 'automation', 'newcomer', '新会员首访提醒', { audience: 'segment', audienceIds: ['segment-store'], packageIds: ['package-welcome'], status: 'stopped' }),
    activity('automation-recall', 'automation', 'recall', '沉睡会员召回', { audience: 'segment', audienceIds: ['segment-recall'], packageIds: ['package-welcome'] }),
    activity('automation-birthday', 'automation', 'birthday', '生日七天前发券', { packageIds: ['package-birthday'], birthday: 'before', beforeDays: 7, status: 'active', nextRunAt: relative(7) }),
    activity('targeted-manual', 'targeted', 'manual', '高积分会员专享', { audience: 'members', audienceIds: [state.members[0].id, state.members[1].id], executionMode: 'manual', cycle: 'once', reward: reward(10, 'template-discount'), status: 'active' }),
    activity('targeted-scheduled', 'targeted', 'manual', '周末会员活动预告', { audience: 'segment', audienceIds: ['segment-points'], executionMode: 'scheduled', cycle: 'once', start: date(12), reward: reward(25), status: 'active', nextRunAt: relative(12) }),
    activity('targeted-import', 'targeted', 'manual', '指定顾客到店礼', { audience: 'import', audienceIds: [state.members[3].id], executionMode: 'manual', cycle: 'once', reward: reward(0, 'template-cash') }),
  ];
  const runs = [
    { id: 'run-welcome', activityId: 'automation-newcomer', memberId: state.members[0].id, storeId: primary, createdAt: relative(-2), couponId: 'member-coupon-1', pointEntryId: 'package-points-0' },
    { id: 'run-birthday', activityId: 'automation-birthday', memberId: state.members[4].id, storeId: state.members[4].storeId, createdAt: relative(-2), couponId: 'member-coupon-5', pointEntryId: '' },
  ];
  return { state, runs };
}

function addDemoStoreCoverage(database, scope, current, storeIds, at) {
  const initial = database.db.prepare("SELECT 1 FROM loyalty_audit WHERE scope_key=? AND action='demo.scenarios.initialize'").get(scope.key);
  if (!initial) return false;
  const state = structuredClone(current.state);
  const covered = new Set(state.members.map(member => member.storeId));
  const missing = storeIds.filter(id => !covered.has(id));
  if (!missing.length) return false;
  const { state: extra } = buildDemoLoyaltyScenarios(missing, at);
  const demoMemberIds = new Map(extra.members.map(member => [member.id, 'member:' + member.storeId + ':' + member.id]));
  const tiers = new Set(state.tierSettings.tiers.map(tier => tier.id));
  const defaultTier = state.tierSettings.tiers.find(tier => tier.isDefault)?.id ?? '';
  const phones = new Set(state.members.map(member => member.phone.replace(/\D/g, '')));
  for (const member of extra.members) {
    const id = demoMemberIds.get(member.id);
    let number = Number.parseInt(createHash('sha256').update(id).digest('hex').slice(0, 7), 16);
    while (phones.has('1202' + String(number).padStart(9, '0'))) number++;
    const phone = '1202' + String(number).padStart(9, '0');
    phones.add(phone);
    const tierId = tiers.has(member.tierId) ? member.tierId : defaultTier;
    state.members.push({ ...member, id, phone: '+' + phone, email: id.replaceAll(':', '.') + '@example.com', cardNo: id, tierId, tierExpiresAt: tierId === member.tierId ? member.tierExpiresAt : '' });
  }
  const memberEntry = entry => {
    const memberId = demoMemberIds.get(entry.memberId);
    return { ...entry, id: memberId + ':' + entry.id, memberId };
  };
  const packageIds = new Set(state.packages.map(item => item.id));
  const templates = new Set(state.templates.map(item => item.id));
  const pointEntries = new Map(extra.pointEntries.map(entry => [entry.id, memberEntry(entry)]));
  const couponEntries = new Map(extra.coupons.filter(entry => templates.has(entry.templateId)).map(entry => {
    const row = memberEntry(entry);
    return [entry.id, { ...row, code: row.memberId + ':' + entry.code }];
  }));
  state.pointEntries.push(...pointEntries.values());
  state.coupons.push(...couponEntries.values());
  state.grants.push(...extra.grants.filter(grant => packageIds.has(grant.packageId)).map(grant => ({
    ...memberEntry(grant), pointEntryId: pointEntries.get(grant.pointEntryId)?.id ?? '',
    couponIds: grant.couponIds.flatMap(id => couponEntries.has(id) ? [couponEntries.get(id).id] : []),
  })));
  state.growthEntries.push(...extra.growthEntries.map(memberEntry));
  state.tierChanges.push(...extra.tierChanges.filter(entry => tiers.has(entry.fromTierId) && tiers.has(entry.toTierId)).map(memberEntry));
  state.priceUsages.push(...extra.priceUsages.filter(entry => state.pricePlans.some(plan => plan.id === entry.planId)).map(memberEntry));
  validateState(state, { ...scope, stores: storeIds }, current.state);
  database.writeScope(scope.key, scope.tenant, state, current.revision, 'local-fixtures', 'demo.scenarios.extend-stores');
  return true;
}

export function seedDemoLoyaltyScope(database, scope, at, demoStores = []) {
  if (!scope.stores.length) return false;
  const storeIds = [...new Set([...(demoStores.length ? demoStores : scope.stores), ...scope.stores])];
  return database.transaction(() => {
    const current = database.readScope(scope.key, scope.tenant, emptyState);
    if (current.revision) return demoStores.length > 0 && addDemoStoreCoverage(database, scope, current, storeIds, at);
    const { state, runs } = buildDemoLoyaltyScenarios(storeIds, at);
    validateState(state, { ...scope, stores: storeIds });
    database.writeScope(scope.key, scope.tenant, state, 0, 'local-fixtures', 'demo.scenarios.initialize');
    const runPrefix = createHash('sha256').update(scope.key).digest('hex').slice(0, 16);
    for (const run of runs) {
      const runId = runPrefix + ':' + run.id;
      const result = { matched: 1, success: 1, skipped: 0, delivered: 0, results: [{ memberId: run.memberId, status: 'success', reason: '' }] };
      database.db.prepare('INSERT INTO loyalty_runs VALUES(?,?,?,?,?,?,?)').run(runId, scope.key, run.activityId, run.id, 'completed', JSON.stringify(result), run.createdAt);
      database.db.prepare('INSERT INTO loyalty_deliveries VALUES(?,?,?,?,?,?,?,?,?)').run(
        'delivery-' + runId, scope.key, run.activityId, run.memberId, runId, 'success', '',
        JSON.stringify({ issued: [{ couponIds: [run.couponId], pointEntryId: run.pointEntryId }] }), run.createdAt,
      );
    }
    return true;
  });
}
