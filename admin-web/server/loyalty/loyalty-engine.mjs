import { randomUUID } from 'node:crypto';
import { LoyaltyEngine as SharedLoyaltyEngine, isScheduled, isScheduledDue, localParts, nextScheduledAt } from '../../src/loyalty/engine.mjs';
import { emptyState, parseScope } from './loyalty-validation.mjs';

export { isScheduled, isScheduledDue, localParts, nextScheduledAt };

export class LoyaltyEngine extends SharedLoyaltyEngine {
  tick() {
    const at = this.clock(), outcomes = [];
    for (const row of this.database.scopeRows()) {
      const state = JSON.parse(row.state_json), scope = parseScope(row.scope_key);
      for (const record of state.marketingRecords) {
        if (!isScheduled(record) || !isScheduledDue(record, at)) continue;
        if (record.nextRunAt && record.nextRunAt > at.toISOString()) continue;
        const tz = record.module === 'campaigns' && record.type === 'periodic' ? 'America/Los_Angeles' : 'America/New_York';
        try { outcomes.push(this.execute(scope, record.id, 'scheduled:' + localParts(at, tz).date)); }
        catch (error) {
          const result = { id: randomUUID(), activityId: record.id, error: error.message, createdAt: at.toISOString() };
          this.database.db.prepare('INSERT OR IGNORE INTO loyalty_runs VALUES(?,?,?,?,?,?,?)').run(result.id, scope.key, record.id, 'scheduled:' + localParts(at, tz).date, 'failed', JSON.stringify(result), at.toISOString());
          this.database.transaction(() => { const latest = this.database.readScope(scope.key, scope.tenant, emptyState); const target = latest.state.marketingRecords.find(r => r.id === record.id); if (target) { target.nextRunAt = nextScheduledAt(target, new Date(at.getTime() + 1)); this.database.writeScope(scope.key, scope.tenant, latest.state, latest.revision, 'scheduler', 'activity.failed'); } });
          outcomes.push(result);
        }
      }
    }
    return outcomes;
  }
}
