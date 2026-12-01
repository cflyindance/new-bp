import { randomUUID, createHash } from 'node:crypto';
import { emptyState, parseScope } from './loyalty-validation.mjs';
import { localParts } from './loyalty-engine.mjs';

const precision = n => Math.round(n * 1000000) / 1000000;
const canonical = value => value && typeof value === 'object' ? Array.isArray(value) ? value.map(canonical) : Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => [key, canonical(value)])) : value;
const fingerprint = event => createHash('sha256').update(JSON.stringify(canonical(event))).digest('hex');
export function addPeriod(at, amount, unit) {
  if (amount === null) return '';
  const date = new Date(at);
  if (unit === 'day') date.setUTCDate(date.getUTCDate() + amount);
  else {
    const day = date.getUTCDate(); date.setUTCDate(1);
    if (unit === 'year') date.setUTCFullYear(date.getUTCFullYear() + amount); else date.setUTCMonth(date.getUTCMonth() + amount);
    const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate(); date.setUTCDate(Math.min(day, last));
  }
  return date.toISOString();
}
function round(n, mode) { return mode === 'none' ? precision(n) : mode === 'floor' ? Math.floor(n + 1e-9) : mode === 'ceil' ? Math.ceil(n - 1e-9) : Math.round(n); }
function pointsEntry(state, member, delta, kind, reason, at, extra = {}) {
  delta = precision(delta);
  if (!Number.isFinite(delta) || precision(member.points + delta) < 0) throw Error('积分余额不足，未记录本次事件。');
  member.points = precision(member.points + delta); member.updatedAt = at.toISOString();
  const entry = { id: randomUUID(), memberId: member.id, storeId: member.storeId, delta, balance: member.points, kind, reason, createdAt: at.toISOString(), ...extra };
  if (delta !== 0) state.pointEntries.push(entry); return entry.id;
}
function matchTier(state, member, reason, at, allowDowngrade = false) {
  const rules = state.tierSettings; if (!rules.enabled) return null;
  const tiers = [...rules.tiers].sort((a, b) => a.threshold - b.threshold);
  const score = rules.basis === 'spend' ? member.consumeTotal : member.growth || 0;
  const next = tiers.filter(t => score >= t.threshold).at(-1) || tiers.find(t => t.isDefault), previous = tiers.find(t => t.id === member.tierId);
  if (!next || next.id === member.tierId || !allowDowngrade && previous && next.threshold < previous.threshold) return null;
  const fromTierId = member.tierId; member.tierId = next.id;
  member.tierExpiresAt = next.isDefault || next.duration === null ? '' : addPeriod(at, next.duration, next.unit);
  state.tierChanges.push({ id: randomUUID(), memberId: member.id, fromTierId, toTierId: next.id, reason, createdAt: at.toISOString() });
  return !previous || next.threshold > previous.threshold ? next.id : null;
}
function multiplierFor(state, member, at) {
  const date = localParts(at), monthDay = member.birthday.slice(5), birthday = new Date(member.birthday + 'T12:00:00Z');
  const eligible = state.multipliers.filter(m => {
    if (!m.enabled) return false;
    if (m.type === 'tier') return m.tierId === member.tierId;
    if (m.type === 'activity') return (!m.start || date.date >= m.start) && (!m.end || date.date <= m.end);
    if (m.birthday === 'month') return date.month === Number(member.birthday.slice(5, 7));
    if (m.birthday === 'day') return date.date.slice(5) === monthDay;
    birthday.setUTCFullYear(date.year);
    const days = Math.floor((Date.parse(date.date) - birthday.getTime() + 12 * 3600000) / 86400000);
    return days >= 0 && days <= m.days;
  });
  // Concurrent multiplier precedence has not been specified by the reference; reject ambiguous combinations.
  if (eligible.length > 1) throw Error('同时命中多条积分倍率，需先明确倍率叠加规则。');
  return eligible[0]?.multiplier || 1;
}
function recordMemberPriceUsages(state, order, at) {
  const discounts = order.memberPriceDiscounts;
  if (discounts === undefined) return;
  if (!Array.isArray(discounts) || discounts.length > 100) throw Error('会员价折扣明细格式不正确。');

  const date = localParts(at).date;
  const planIds = new Set();
  let total = 0;
  for (const discount of discounts) {
    if (!discount || typeof discount.planId !== 'string' || planIds.has(discount.planId)
      || !Number.isSafeInteger(discount.discountCents) || discount.discountCents <= 0) {
      throw Error('会员价折扣必须按活动提供唯一的正数美分金额。');
    }
    const plan = state.pricePlans.find(row => row.id === discount.planId);
    if (!plan || plan.status !== 'active' || date < plan.start || date > plan.end
      || !plan.storeIds.includes(order.storeId) || !plan.channels.includes(order.channel)) {
      throw Error('成交记录引用了当前门店、渠道或日期不可用的会员价活动。');
    }
    planIds.add(discount.planId);
    total += discount.discountCents;
    if (total > order.subtotalCents) throw Error('会员价折扣总额不得超过商品小计。');
    state.priceUsages.push({
      id: randomUUID(), planId: plan.id, memberId: order.memberId, storeId: order.storeId,
      channel: order.channel, orderId: order.id, createdAt: at.toISOString(), discountCents: discount.discountCents,
    });
  }
}

export class LoyaltyEvents {
  constructor(database, engine, { clock = () => new Date() } = {}) { this.database = database; this.engine = engine; this.clock = clock; }
  apply(scope, event, actor) {
    if (!event || typeof event.id !== 'string' || !/^[a-zA-Z0-9:_-]{1,200}$/.test(event.id) || !['order', 'refund'].includes(event.kind)) throw Error('消费事件ID或类型不正确。');
    const at = this.clock();
    const result = this.database.transaction(() => {
      const existing = this.database.db.prepare('SELECT result_json FROM loyalty_events WHERE scope_key=? AND event_key=?').get(scope.key, event.id);
      if (existing) { const result = JSON.parse(existing.result_json); if (result.requestHash && result.requestHash !== fingerprint(event)) { const error = Error('相同事件ID已用于不同内容。'); error.status = 409; throw error; } return { ...result, replayed: true }; }
      const current = this.database.readScope(scope.key, scope.tenant, emptyState), state = current.state;
      const member = state.members.find(m => m.id === event.memberId); if (!member) throw Error('会员不存在。');
      if (!scope.stores.includes(event.storeId)) throw Error('事件门店不在当前数据范围内。');
      if (!Number.isSafeInteger(event.amountCents) || event.amountCents < 0 || event.amountCents > 100000000) throw Error('有效消费金额必须为非负整数美分。');
      let details;
      if (event.kind === 'order') {
        if (!Number.isSafeInteger(event.subtotalCents) || event.subtotalCents < 0 || !Number.isSafeInteger(event.tipCents || 0) || (event.tipCents || 0) < 0) throw Error('商品小计和小费必须为非负整数美分。');
        recordMemberPriceUsages(state, event, at);
        const amount = event.amountCents / 100, pointsRules = state.pointsSettings, tierRules = state.tierSettings;
        const visits = count => Math.floor((member.consumeCount + 1) / count) - Math.floor(member.consumeCount / count);
        const rawPoints = pointsRules.enabled && amount >= pointsRules.minimum
          ? (pointsRules.earning === 'spend' ? amount / pointsRules.amount : visits(pointsRules.amount)) * pointsRules.points : 0;
        const basePoints = round(rawPoints, pointsRules.rounding);
        const earned = pointsRules.enabled && amount >= pointsRules.minimum ? round(rawPoints * multiplierFor(state, member, at), pointsRules.rounding) : 0;
        const growth = tierRules.enabled && tierRules.basis === 'growth' ? round((tierRules.earning === 'spend' ? amount / tierRules.amount : visits(tierRules.amount)) * tierRules.growth, tierRules.rounding) : 0;
        member.consumeCount++; member.consumeTotal = precision(member.consumeTotal + amount); member.tipTotal = precision(member.tipTotal + (event.tipCents || 0) / 100); member.lastConsumeAt = at.toISOString(); member.growth = precision((member.growth || 0) + growth);
        const pointEntryId = earned ? pointsEntry(state, member, earned, 'order', '消费事件：' + event.id, at, { storeId: event.storeId, referenceId: event.id, basePoints, multiplierBonus: precision(earned - basePoints), expiresAt: addPeriod(at, pointsRules.expiry, pointsRules.expiryUnit) }) : '';
        const growthEntryId = growth ? randomUUID() : '';
        if (growth) state.growthEntries.push({ id: growthEntryId, memberId: member.id, delta: growth, createdAt: at.toISOString(), expiresAt: addPeriod(at, tierRules.expiry, tierRules.expiryUnit) });
        const upgradeTierId = matchTier(state, member, '消费升级', at);
        details = { memberId: member.id, kind: 'order', orderId: event.id, storeId: event.storeId, amountCents: event.amountCents, subtotalCents: event.subtotalCents, tipCents: event.tipCents || 0, points: earned, growth, pointEntryId, growthEntryId, upgradeTierId, refundedCents: 0, refundedPoints: 0, refundedGrowth: 0, refundedTipCents: 0 };
      } else {
        const original = this.database.db.prepare('SELECT result_json FROM loyalty_events WHERE scope_key=? AND event_key=? AND kind=?').get(scope.key, event.orderId, 'order');
        if (!original) throw Error('原消费事件不存在。'); const order = JSON.parse(original.result_json);
        if (order.memberId !== member.id || event.amountCents <= 0 || order.refundedCents + event.amountCents > order.amountCents) throw Error('退款金额超过原消费剩余金额，或会员不匹配。');
        const full = order.refundedCents + event.amountCents === order.amountCents;
        const pointDelta = full ? order.points - order.refundedPoints : round(order.points * event.amountCents / order.amountCents, 'floor');
        const growthDelta = full ? order.growth - order.refundedGrowth : round(order.growth * event.amountCents / order.amountCents, 'floor');
        if (pointDelta) pointsEntry(state, member, -pointDelta, 'refund', '退款事件：' + event.id, at, { storeId: event.storeId, referenceId: event.id, originEntryId: order.pointEntryId });
        member.consumeTotal = precision(Math.max(0, member.consumeTotal - event.amountCents / 100)); member.growth = precision(Math.max(0, (member.growth || 0) - growthDelta));
        if (growthDelta) state.growthEntries.push({ id: randomUUID(), memberId: member.id, delta: -growthDelta, originEntryId: order.growthEntryId, createdAt: at.toISOString(), expiresAt: '' });
        if (full) member.consumeCount = Math.max(0, member.consumeCount - 1);
        const tipDelta = full ? order.tipCents - (order.refundedTipCents || 0) : Math.floor(order.tipCents * event.amountCents / order.amountCents);
        member.tipTotal = precision(Math.max(0, member.tipTotal - tipDelta / 100)); order.refundedTipCents = (order.refundedTipCents || 0) + tipDelta;
        order.refundedCents += event.amountCents; order.refundedPoints += pointDelta; order.refundedGrowth += growthDelta;
        this.database.db.prepare('UPDATE loyalty_events SET result_json=? WHERE scope_key=? AND event_key=?').run(JSON.stringify(order), scope.key, event.orderId);
        matchTier(state, member, '退款重新匹配', at, state.tierSettings.refundDowngrade);
        details = { memberId: member.id, kind: 'refund', orderId: event.orderId, points: -pointDelta, growth: -growthDelta };
      }
      details.requestHash = fingerprint(event);
      this.database.db.prepare('INSERT INTO loyalty_events VALUES(?,?,?,?,?)').run(scope.key, event.id, event.kind, JSON.stringify(details), at.toISOString());
      this.database.writeScope(scope.key, scope.tenant, state, current.revision, actor, 'event.' + event.kind);
      return details;
    });
    // Retrying a committed event also resumes campaign side effects safely by event-specific idempotency keys.
    if (event.kind === 'order') {
      const state = this.database.readScope(scope.key, scope.tenant, emptyState).state;
      const triggers = state.marketingRecords.filter(r => r.status === 'active' && r.module === 'campaigns' && (r.type === 'consumption' && result.subtotalCents >= r.threshold * 100 || r.type === 'upgrade' && result.upgradeTierId));
      for (const r of triggers) {
        if (r.type === 'consumption' && (!r.storeIds.includes(event.storeId) || !r.channels.includes(event.channel))) continue;
        try { this.engine.execute(scope, r.id, 'event:' + event.id, actor, [event.memberId], result.upgradeTierId); }
        catch (error) { result.campaignErrors ??= []; result.campaignErrors.push({ activityId: r.id, error: error.message }); }
      }
    }
    return result;
  }
  expire() {
    const at = this.clock(), outcomes = [];
    for (const row of this.database.scopeRows()) {
      const scope = parseScope(row.scope_key);
      const count = this.database.transaction(() => {
        const current = this.database.readScope(scope.key, scope.tenant, emptyState), state = current.state; let changed = 0;
        for (const member of state.members) {
          const apply = (entries, isPoints) => {
            const buckets = [];
            for (const entry of entries.filter(e => e.memberId === member.id)) {
              if (entry.delta > 0) buckets.push({ entry, left: entry.delta });
              else {
                let spend = -entry.delta;
                const ordered = entry.originEntryId ? [...buckets.filter(b => b.entry.id === entry.originEntryId), ...buckets.filter(b => b.entry.id !== entry.originEntryId)] : buckets;
                for (const bucket of ordered) { const used = Math.min(bucket.left, spend); bucket.left = precision(bucket.left - used); spend = precision(spend - used); if (spend <= 0) break; }
              }
            }
            for (const bucket of buckets.filter(b => b.entry.expiresAt && b.entry.expiresAt <= at.toISOString() && !b.entry.expired)) {
              bucket.entry.expired = true; changed++;
              const delta = Math.min(bucket.left, isPoints ? member.points : member.growth || 0);
              if (delta > 0 && isPoints) pointsEntry(state, member, -delta, 'expiry', '积分到期', at, { originEntryId: bucket.entry.id });
              else if (delta > 0) { member.growth = precision((member.growth || 0) - delta); state.growthEntries.push({ id: randomUUID(), memberId: member.id, delta: -delta, createdAt: at.toISOString(), expiresAt: '', originEntryId: bucket.entry.id }); }
            }
          };
          if (state.pointsSettings.enabled) apply(state.pointEntries, true);
          if (state.tierSettings.enabled) {
            apply(state.growthEntries, false);
            if (member.tierExpiresAt && member.tierExpiresAt <= at.toISOString()) { matchTier(state, member, '等级到期重新匹配', at, true); member.tierExpiresAt = ''; changed++; }
          }
        }
        if (changed) this.database.writeScope(scope.key, scope.tenant, state, current.revision, 'scheduler', 'balances.expire');
        return changed;
      });
      if (count) outcomes.push({ scope: scope.key, changed: count });
    }
    return outcomes;
  }
}
