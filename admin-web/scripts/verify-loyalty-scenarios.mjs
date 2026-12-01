import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createLoyaltyServer } from '../server/loyalty-api-server.mjs';
import { LoyaltyDatabase } from '../server/loyalty/loyalty-database.mjs';
import { LoyaltyEngine } from '../server/loyalty/loyalty-engine.mjs';
import { LoyaltyEvents } from '../server/loyalty/loyalty-events.mjs';
import { buildDemoLoyaltyScenarios, seedDemoLoyaltyScope } from '../server/loyalty/loyalty-demo.mjs';
import { assertSnapshotChanges, emptyState, parseScope, validateState } from '../server/loyalty/loyalty-validation.mjs';
import { memberCouponStatus, priceStatus } from '../src/loyalty/domain.ts';

const at = new Date('2026-12-01T16:00:00.000Z');
const scope = parseScope(JSON.stringify(['brand', 'scenario-tenant', ['brand'], ['store-1', 'store-2']]));
const blankScope = parseScope(JSON.stringify(['brand', 'empty-tenant', ['brand'], []]));
const { state: fixture, runs } = buildDemoLoyaltyScenarios(scope.stores, at);
validateState(fixture, scope);
assert.equal(fixture.members.length, 24);
assert.deepEqual(new Set(fixture.members.map(member => member.storeId)), new Set(scope.stores));
assert.equal(new Set(fixture.templates.map(template => template.type)).size, 6);
assert.deepEqual(new Set(fixture.pricePlans.map(plan => priceStatus(plan, '2026-12-01'))), new Set(['draft', 'running', 'scheduled', 'completed', 'cancelled']));
assert.deepEqual(new Set(fixture.coupons.map(coupon => memberCouponStatus(coupon, at.toISOString()))), new Set(['pending', 'available', 'used', 'reclaimed', 'expired']));
assert.equal(fixture.marketingRecords.length, 11);
assert.equal(runs.length, 2);
assert.equal(fixture.priceUsages.filter(row => row.planId === 'price-running').reduce((sum, row) => sum + row.discountCents, 0), 809);
for (const member of fixture.members) {
  assert.equal(fixture.pointEntries.filter(entry => entry.memberId === member.id).reduce((sum, entry) => sum + entry.delta, 0), member.points);
}

const database = new LoyaltyDatabase(':memory:');
const read = () => database.readScope(scope.key, scope.tenant, emptyState);
const engine = new LoyaltyEngine(database, { clock: () => at });
const events = new LoyaltyEvents(database, engine, { clock: () => at });
try {
  assert.equal(seedDemoLoyaltyScope(database, blankScope, at), false);
  assert.equal(seedDemoLoyaltyScope(database, scope, at), true);
  assert.equal(read().revision, 1);
  assert.equal(database.db.prepare('SELECT COUNT(*) AS count FROM loyalty_runs').get().count, runs.length);
  assert.equal(seedDemoLoyaltyScope(database, scope, at), false);
  const next = read().state;
  next.members[0].firstName = '修改后保留';
  database.transaction(() => database.writeScope(scope.key, scope.tenant, next, 1, 'test'));
  assert.equal(seedDemoLoyaltyScope(database, scope, at), false);
  assert.equal(read().state.members[0].firstName, '修改后保留');

  const member = next.members[1];
  const order = { id: 'sale-order-1', kind: 'order', memberId: member.id, storeId: member.storeId, channel: 'Kiosk',
    amountCents: 1250, subtotalCents: 1500, memberPriceDiscounts: [{ planId: 'price-running', discountCents: 250 }] };
  assert.throws(() => events.apply(scope, { ...order, id: 'invalid-price', memberPriceDiscounts: [{ planId: 'price-scheduled', discountCents: 10 }] }, 'test'), /不可用/);
  assert.throws(() => events.apply(scope, { ...order, id: 'too-much', memberPriceDiscounts: [{ planId: 'price-running', discountCents: 1501 }] }, 'test'), /不得超过/);
  assert.equal(read().revision, 2);
  assert.equal(read().state.priceUsages.length, fixture.priceUsages.length);

  events.apply(scope, order, 'test');
  const stored = read().state;
  assert.equal(stored.priceUsages.length, fixture.priceUsages.length + 1);
  assert.equal(stored.priceUsages.at(-1).discountCents, 250);
  assert.equal(events.apply(scope, order, 'test').replayed, true);
  assert.equal(read().state.priceUsages.length, stored.priceUsages.length);
  const edited = structuredClone(stored);
  edited.priceUsages.at(-1).discountCents = 1;
  assert.throws(() => assertSnapshotChanges(edited, stored, scope, at), /后台事务/);
  const pending = structuredClone(stored);
  pending.coupons.find(coupon => memberCouponStatus(coupon, at.toISOString()) === 'pending').status = 'reclaimed';
  assert.throws(() => assertSnapshotChanges(pending, stored, scope, at), /回收/);
  const siblingScope = parseScope(JSON.stringify(['brand', 'second-group', ['brand-a'], ['store-3']]));
  assert.equal(seedDemoLoyaltyScope(database, siblingScope, at, ['store-3', 'store-4']), true);
  const siblingState = database.readScope(siblingScope.key, siblingScope.tenant, emptyState).state;
  assert.deepEqual(new Set(siblingState.members.map(member => member.storeId)), new Set(['store-3', 'store-4']));
  assert.equal(database.db.prepare('SELECT COUNT(*) AS count FROM loyalty_runs').get().count, runs.length * 2);
  assert.equal(seedDemoLoyaltyScope(database, scope, at, [...scope.stores, 'store-5']), true);
  const expanded = read().state;
  assert.equal(expanded.members[0].firstName, '修改后保留');
  assert.ok(expanded.members.some(member => member.storeId === 'store-5'));
  assert.equal(seedDemoLoyaltyScope(database, scope, at, [...scope.stores, 'store-5']), false);
} finally {
  database.close();
}
console.log('Loyalty preview: scenario coverage, totals, seed idempotency, order price usage and pending coupon protection passed.');

const app = createLoyaltyServer({
  scheduler: false, demoAccount: true, demoScenarios: true, clock: () => at, origins: ['http://app.test'],
  bootstrap: { username: 'scenario-admin', password: 'test-only-password', tenants: ['group:scenario-tenant'] },
});
await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
try {
  const base = 'http://127.0.0.1:' + app.server.address().port + '/api/v1/loyalty';
  const scopeParam = JSON.stringify(['brand', 'scenario-tenant', ['brand'], scope.stores]);
  const login = await fetch(base + '/session', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://app.test' }, body: JSON.stringify({ username: 'scenario-admin', password: 'test-only-password' }) });
  const { csrf } = await login.json();
  const headers = { cookie: login.headers.getSetCookie()[0].split(';')[0], 'x-loyalty-csrf': csrf, 'content-type': 'application/json', origin: 'http://app.test' };
  const state = await (await fetch(base + '/state?scope=' + encodeURIComponent(scopeParam), { headers })).json();
  const grant = { id: randomUUID(), memberId: 'member-1', planId: 'paid-next', start: '2026-12-05T12:00:00.000Z', end: '2026-12-31T12:00:00.000Z', remark: '门店补发权益' };
  const post = (scope, revision, grant) => fetch(base + '/paid-card-grants', { method: 'POST', headers, body: JSON.stringify({ scope, revision, grant }) });
  const saved = await post(scopeParam, state.revision, grant);
  assert.equal(saved.status, 200);
  const payload = await saved.json();
  assert.equal(payload.state.paidCards.at(-1).purchaseCount, 0);
  assert.equal(payload.state.paidCards.at(-1).remark, grant.remark);
  const repeated = await post(scopeParam, state.revision, grant);
  assert.equal(repeated.status, 200);
  assert.equal((await repeated.json()).revision, payload.revision);
  assert.equal((await post(scopeParam, payload.revision, { ...grant, id: randomUUID() })).status, 422);
  const outside = JSON.stringify(['store', 'scenario-tenant', ['brand'], [scope.stores[1]]]);
  assert.equal((await post(outside, payload.revision, { ...grant, id: randomUUID() })).status, 422);
} finally {
  await new Promise(resolve => app.server.close(resolve));
}
console.log('Loyalty preview: manual paid grant, idempotency and store authorization passed.');
