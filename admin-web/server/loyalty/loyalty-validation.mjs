import { emptyState, validateMember, validateTiers, validatePoints, validateCoupon, pricePayments, memberCouponStatus } from '../../src/loyalty/domain.ts';
import { isDeepStrictEqual } from 'node:util';
export { emptyState };
export function parseScope(raw) {
  let scope; try { scope = JSON.parse(raw); } catch { throw Error('数据范围格式错误。'); }
  if (!Array.isArray(scope) || scope.length !== 4 || !['group-hq', 'brand', 'store'].includes(scope[0]) || scope[1] !== null && typeof scope[1] !== 'string' || !Array.isArray(scope[2]) || !Array.isArray(scope[3]) || [...scope[2], ...scope[3]].some(v => typeof v !== 'string' || !v || v.length > 200)) throw Error('数据范围不合法。');
  const [perspective, group, brands, stores] = scope;
  const tenant = group ? 'group:' + group : 'brands:' + JSON.stringify([...new Set(brands)].sort());
  if (!group && !brands.length) throw Error('缺少集团或品牌范围。');
  return { key: JSON.stringify(['group-hq', group, group ? [] : [...new Set(brands)].sort(), []]), tenant, stores: [...new Set(stores)] };
}
export function assertAccess(session, scope, write = false) {
  if (!session) { const error = Error('请登录会员数据服务。'); error.status = 401; throw error; }
  if (!session.user.tenants.includes('*') && !session.user.tenants.includes(scope.tenant) || write && session.user.role !== 'admin') { const error = Error('无权访问或修改此集团的会员数据。'); error.status = 403; throw error; }
}
function fail(message) { const error = Error(message); error.status = 422; throw error; }
export function assertSnapshotChanges(next, previous, scope, at = new Date()) {
  for (const key of ['grants', 'paidCards', 'tierChanges', 'growthEntries', 'priceUsages']) if (!isDeepStrictEqual(next[key], previous[key])) fail('该类业务记录只能由后台事务生成：' + key);
  const added = [];
  for (const old of previous.pointEntries) if (!isDeepStrictEqual(next.pointEntries.find(e => e.id === old.id), old)) fail('已有积分流水不可修改或删除。');
  for (const entry of next.pointEntries.filter(e => !previous.pointEntries.some(p => p.id === e.id))) {
    if (!['manual-add', 'manual-deduct'].includes(entry.kind) || !Number.isSafeInteger(entry.delta) || !entry.delta || typeof entry.reason !== 'string' || !entry.reason.trim() || !scope.stores.includes(entry.storeId)) fail('仅允许通过资料接口新增有效的手动积分流水。');
    if (entry.kind !== (entry.delta > 0 ? 'manual-add' : 'manual-deduct')) fail('积分变动类型与方向不一致。');
    entry.createdAt = at.toISOString(); added.push(entry);
  }
  for (const member of next.members) {
    const old = previous.members.find(m => m.id === member.id);
    if ((!old || old.storeId !== member.storeId) && !scope.stores.includes(member.storeId)) fail('新会员或变更注册门店必须在当前范围内。');
    let balance = old?.points || 0;
    for (const entry of added.filter(e => e.memberId === member.id)) { balance += entry.delta; if (balance < 0 || entry.balance !== balance) fail('积分流水余额不一致。'); }
    if (member.points !== balance) fail('积分余额必须由积分流水更新。');
    for (const key of ['consumeCount', 'consumeTotal', 'tipTotal', 'growth']) if ((member[key] || 0) !== (old?.[key] || 0)) fail('消费和成长数据只能由消费事件更新。');
    if (old && (member.tierId !== old.tierId || member.tierExpiresAt !== old.tierExpiresAt)) fail('等级变更必须通过等级事件完成。');
    if (!old) { member.createdAt = at.toISOString(); member.updatedAt = at.toISOString(); }
  }
  for (const old of previous.coupons) {
    const coupon = next.coupons.find(c => c.id === old.id); if (!coupon) fail('会员券不能通过资料接口删除。');
    for (const key of Object.keys(old).filter(k => !['status', 'expiresAt'].includes(k))) if (!isDeepStrictEqual(coupon[key], old[key])) fail('会员券身份、来源及发放信息不可修改。');
    if (coupon.status !== old.status && !(memberCouponStatus(old, at.toISOString()) === 'available' && coupon.status === 'reclaimed')) fail('仅可回收未使用且未过期的券。');
    if (coupon.expiresAt !== old.expiresAt && (memberCouponStatus(old, at.toISOString()) !== 'available' || !coupon.expiresAt || !Number.isFinite(Date.parse(coupon.expiresAt)) || coupon.expiresAt <= at.toISOString())) fail('仅可为未使用且未过期的券设置未来到期时间。');
  }
  if (next.coupons.some(c => !previous.coupons.some(p => p.id === c.id))) fail('会员券必须由后台发放事务生成。');
  for (const old of previous.marketingRecords) if (old.status === 'active' && !next.marketingRecords.some(r => r.id === old.id)) fail('请先停用活动再删除。');
  for (const t of next.templates) { const old = previous.templates.find(p => p.id === t.id); if (t.storeIds.some(id => !scope.stores.includes(id) && !old?.storeIds.includes(id))) fail('券模板新增了当前范围外的门店。'); }
  for (const m of next.members) if (m.tierId && !next.tierSettings.tiers.some(t => t.id === m.tierId)) fail('会员关联的等级不存在，不能删除该等级。');
}
export function validateState(state, scope, previous = emptyState()) {
  if (!state || typeof state !== 'object' || state.version !== 1) fail('会员数据版本不正确。');
  const template = emptyState();
  for (const [key, sample] of Object.entries(template)) {
    if (!(key in state)) fail('会员数据缺少字段：' + key);
    if (Array.isArray(sample) && !Array.isArray(state[key])) fail('会员数据列表格式不正确：' + key);
  }
  for (const key of ['members', 'segments', 'pointEntries', 'multipliers', 'redemptions', 'templates', 'coupons', 'packages', 'grants', 'paidPlans', 'paidCards', 'pricePlans', 'priceUsages', 'marketingRecords']) {
    const ids = new Set();
    for (const row of state[key]) { if (!row || typeof row.id !== 'string' || !/^[a-zA-Z0-9:_-]{1,200}$/.test(row.id) || ids.has(row.id)) fail('记录ID缺失、重复或格式错误：' + key); ids.add(row.id); }
  }
  for (const member of state.members) {
    if (['firstName', 'lastName', 'phone', 'email', 'birthday', 'cardNo', 'storeId', 'source', 'createdAt', 'updatedAt', 'tierId', 'lastConsumeAt'].some(k => typeof member[k] !== 'string')) fail('会员字段格式不正确。');
    const error = validateMember(member, state, [...new Set([...scope.stores, ...previous.members.map(m => m.storeId)])]); if (error) fail(error);
    if (['points', 'consumeCount', 'consumeTotal', 'tipTotal'].some(k => !Number.isFinite(member[k]) || member[k] < 0)) fail('会员金额、次数和积分必须为非负数。');
  }
  if (state.tierSettings.enabled) { const error = validateTiers(state.tierSettings); if (error) fail(error); }
  if (state.pointsSettings.enabled) { const error = validatePoints(state.pointsSettings); if (error) fail(error); }
  for (const t of state.templates) { const error = validateCoupon(t); if (error) fail(error); if (!['draft', 'active', 'stopped'].includes(t.status)) fail('券模板状态错误。'); }
  for (const p of state.packages) {
    if (typeof p.name !== 'string' || !p.name.trim() || p.name.length > 50 || !p.reward || !Number.isSafeInteger(p.reward.points) || p.reward.points < 0 || !Array.isArray(p.reward.coupons)) fail('券包格式不正确。');
    if (!p.reward.points && !p.reward.coupons.length) fail('券包必须配置权益。');
    if (p.reward.coupons.some(c => !state.templates.some(t => t.id === c.templateId) || !Number.isInteger(c.quantity) || c.quantity <= 0)) fail('券包引用了不存在的模板或错误数量。');
  }
  for (const price of state.pricePlans) {
    if (price.payments !== undefined && (!Array.isArray(price.payments) || !price.payments.length || price.payments.some(method => !pricePayments.includes(method)))) fail('请选择有效的会员价支付方式。');
  }
  for (const use of state.priceUsages) {
    if (!state.pricePlans.some(plan => plan.id === use.planId) || !state.members.some(member => member.id === use.memberId)) fail('会员价明细的活动或会员关联不存在。');
    if (!Number.isSafeInteger(use.discountCents) || use.discountCents <= 0) fail('会员价成交折扣金额必须为正数（美分）。');
  }
  for (const c of state.coupons) if (!state.members.some(m => m.id === c.memberId) || !state.templates.some(t => t.id === c.templateId)) fail('会员券关联不存在。');
  for (const e of state.pointEntries) if (!state.members.some(m => m.id === e.memberId) || !Number.isFinite(e.delta) || !Number.isFinite(e.balance) || e.balance < 0) fail('积分流水不正确。');
  return state;
}
