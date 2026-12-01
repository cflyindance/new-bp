import assert from 'node:assert/strict';
import { LoyaltyDatabase } from '../server/loyalty/loyalty-database.mjs';
import { LoyaltyEngine } from '../server/loyalty/loyalty-engine.mjs';
import { LoyaltyEvents, addPeriod } from '../server/loyalty/loyalty-events.mjs';
import { parseScope, emptyState } from '../server/loyalty/loyalty-validation.mjs';
import { adjustPoints } from '../src/loyalty/domain.ts';
function fixture() {
  let at = new Date('2026-12-01T16:00:00Z');
  const db = new LoyaltyDatabase(':memory:'), engine = new LoyaltyEngine(db, { clock: () => at }), events = new LoyaltyEvents(db, engine, { clock: () => at });
  const scope = parseScope(JSON.stringify(['brand', 't', ['b'], ['s']])), state = emptyState();
  state.pointsSettings.enabled = true; state.tierSettings.enabled = true;
  state.tierSettings.tiers = [{ id: 'basic', name: 'Basic', threshold: 0, isDefault: true, duration: null, unit: 'year' }, { id: 'silver', name: 'Silver', threshold: 100, isDefault: false, duration: 1, unit: 'year' }];
  state.members.push({ id: 'm', firstName: 'Test', lastName: '', phone: '+12025550125', email: '', birthday: '', cardNo: '', storeId: 's', source: 'MERCHANT_ADMIN', createdAt: at.toISOString(), updatedAt: '', tierId: 'basic', points: 0, consumeCount: 0, consumeTotal: 0, tipTotal: 0, lastConsumeAt: '' });
  const save = next => db.transaction(() => db.writeScope(scope.key, scope.tenant, next, db.readScope(scope.key, scope.tenant, emptyState).revision, 'test'));
  const read = () => db.readScope(scope.key, scope.tenant, emptyState).state;
  save(state);
  return { db, events, engine, scope, state, save, read, time: value => { at = new Date(value); } };
}
const f = fixture();
try {
  const base = { module: 'campaigns', name: 'Reward', status: 'active', audience: 'all', audienceIds: [], packageIds: [], tierRewards: {}, cycle: 'daily', cycleDays: [], time: '11:00', yearlyLimit: 1, sms: false, push: false, start: '', end: '', repeatUpgrade: false, storeIds: ['s'], channels: ['POS'], threshold: 50, memberCap: 1, totalCap: 1, createdAt: '', updatedAt: '' };
  f.state.marketingRecords.push({ ...base, id: 'upgrade', type: 'upgrade', reward: { points: 0, coupons: [] }, tierRewards: { silver: { points: 20, coupons: [] } } }, { ...base, id: 'consume', type: 'consumption', reward: { points: 5, coupons: [] } });
  f.save(f.state);
  const order = { id: 'order-1', kind: 'order', memberId: 'm', storeId: 's', channel: 'POS', amountCents: 10000, subtotalCents: 8000, tipCents: 1000 };
  const result = f.events.apply(f.scope, order, 'test'); assert.equal(result.points, 100); assert.equal(result.growth, 100);
  let state = f.read(); assert.equal(state.members[0].points, 125); assert.equal(state.members[0].growth, 100); assert.equal(state.members[0].tierId, 'silver'); assert.equal(state.pointEntries.length, 3); assert.equal(state.tierChanges.length, 1);
  assert.equal(f.events.apply(f.scope, order, 'test').replayed, true); assert.equal(f.read().members[0].points, 125);
  assert.throws(() => f.events.apply(f.scope, { ...order, amountCents: 1 }, 'test'), /不同内容/);
  const partial = { id: 'refund-1', kind: 'refund', orderId: 'order-1', memberId: 'm', storeId: 's', amountCents: 2500 };
  f.events.apply(f.scope, partial, 'test'); state = f.read(); assert.equal(state.members[0].points, 100); assert.equal(state.members[0].consumeTotal, 75); assert.equal(state.members[0].growth, 75); assert.equal(state.members[0].tierId, 'basic'); assert.equal(state.members[0].tipTotal, 7.5);
  f.events.apply(f.scope, partial, 'test'); assert.equal(f.read().members[0].points, 100);
  f.events.apply(f.scope, { ...partial, id: 'refund-2', amountCents: 7500 }, 'test'); state = f.read(); assert.equal(state.members[0].points, 25); assert.equal(state.members[0].consumeCount, 0); assert.equal(state.members[0].consumeTotal, 0); assert.equal(state.members[0].tipTotal, 0);
  assert.throws(() => f.events.apply(f.scope, { ...partial, id: 'over-refund', amountCents: 1 }, 'test'), /退款金额/);
} finally { f.db.close(); }
const expiry = fixture();
try {
  expiry.state.pointsSettings.expiry = 1; expiry.state.pointsSettings.expiryUnit = 'day'; expiry.state.tierSettings.expiry = 1; expiry.state.tierSettings.expiryUnit = 'day'; expiry.save(expiry.state);
  expiry.events.apply(expiry.scope, { id: 'expiry-order', kind: 'order', memberId: 'm', storeId: 's', channel: 'POS', amountCents: 1000, subtotalCents: 1000, tipCents: 0 }, 'test');
  let state = expiry.read(); adjustPoints(state, 'm', 20, 'manual'); adjustPoints(state, 'm', -25, 'used points'); expiry.save(state);
  expiry.time('2026-12-03T16:00:00Z'); expiry.events.expire(); state = expiry.read();
  assert.equal(state.members[0].points, 5, 'spent expiring credit must not expire newer perpetual manual credit');
  assert.equal(state.members[0].growth, 0); const count = state.pointEntries.length; expiry.events.expire(); assert.equal(expiry.read().pointEntries.length, count);
} finally { expiry.db.close(); }
const visits = fixture();
try {
  visits.state.pointsSettings.earning = 'visits'; visits.state.pointsSettings.amount = 2; visits.state.pointsSettings.points = 10; visits.save(visits.state);
  for (let i = 1; i <= 4; i++) visits.events.apply(visits.scope, { id: 'visit-' + i, kind: 'order', memberId: 'm', storeId: 's', channel: 'POS', amountCents: 100, subtotalCents: 100, tipCents: 0 }, 'test');
  assert.equal(visits.read().members[0].points, 20);
} finally { visits.db.close(); }
assert.equal(addPeriod(new Date('2027-01-31T12:00:00Z'), 1, 'month'), '2027-02-28T12:00:00.000Z');
assert.equal(addPeriod(new Date('2028-02-29T12:00:00Z'), 1, 'year'), '2029-02-28T12:00:00.000Z');
console.log('Loyalty events: order points/growth, tier changes, upgrade/consumption rewards, event idempotency, partial/full refunds, FIFO expiry, repeated expiry, multi-visit accrual and calendar boundaries passed.');
