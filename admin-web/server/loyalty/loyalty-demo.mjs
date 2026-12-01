import { createHash } from 'node:crypto';
import { emptyState } from '../../src/loyalty/domain.ts';
import { buildDemoLoyaltyScenarios, extendDemoLoyaltyScenarios } from '../../src/loyalty/scenarios.mjs';
import { validateState } from './loyalty-validation.mjs';

export { buildDemoLoyaltyScenarios };

function addDemoStoreCoverage(database, scope, current, storeIds, at) {
  const initial = database.db.prepare("SELECT 1 FROM loyalty_audit WHERE scope_key=? AND action='demo.scenarios.initialize'").get(scope.key);
  if (!initial) return false;
  const state = structuredClone(current.state);
  const covered = new Set(state.members.map(member => member.storeId));
  const missing = storeIds.filter(id => !covered.has(id));
  if (!missing.length) return false;
  extendDemoLoyaltyScenarios(state, missing, at, id => Number.parseInt(createHash('sha256').update(id).digest('hex').slice(0, 7), 16));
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
