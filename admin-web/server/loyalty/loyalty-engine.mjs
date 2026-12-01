import { randomUUID } from 'node:crypto';
import { adjustPoints, matchesSegment } from '../../src/loyalty/domain.ts';
import { emptyState, parseScope } from './loyalty-validation.mjs';

export function localParts(at, timeZone = 'America/New_York') {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at).filter(p => p.type !== 'literal').map(p => [p.type, p.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, year: Number(p.year), month: Number(p.month), day: Number(p.day) };
}
export function isScheduledDue(record, at) {
  if (record.status !== 'active') return false;
  const tz = record.module === 'campaigns' && record.type === 'periodic' ? 'America/Los_Angeles' : 'America/New_York';
  const p = localParts(at, tz);
  if (record.start && p.date < record.start || record.end && p.date > record.end || p.time < (record.time || '11:00')) return false;
  const weekday = String(new Date(p.date + 'T12:00:00Z').getUTCDay());
  if (record.type === 'birthday') return record.birthday !== 'month-start' || p.day === 1;
  if (record.cycle === 'weekly' && !record.cycleDays.includes(weekday)) return false;
  if (record.cycle === 'biweekly') {
    const start = record.start || record.createdAt.slice(0, 10);
    if (Math.floor((Date.parse(p.date) - Date.parse(start)) / (7 * 86400000)) % 2 !== 0 || !record.cycleDays.includes(weekday)) return false;
  }
  if (record.cycle === 'monthly' && !record.cycleDays.includes(String(p.day))) return false;
  if (record.cycle === 'once' && p.date !== (record.start || record.createdAt.slice(0, 10))) return false;
  return true;
}
export function isScheduled(record) { return record.module === 'automation' || record.module === 'campaigns' && ['periodic', 'birthday'].includes(record.type) || record.module === 'targeted' && record.executionMode === 'scheduled'; }
export function nextScheduledAt(record, after) {
  if (!isScheduled(record) || record.status !== 'active') return '';
  const tz = record.module === 'campaigns' && record.type === 'periodic' ? 'America/Los_Angeles' : 'America/New_York';
  const local = localParts(after, tz), [hour, minute] = (record.time || '11:00').split(':').map(Number);
  for (let days = 0; days <= 370; days++) {
    const day = new Date(Date.parse(local.date + 'T12:00:00Z') + days * 86400000), date = day.toISOString().slice(0, 10);
    const wall = Date.parse(date + `T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00Z`);
    let guess = wall; const candidates = [];
    for (let i = 0; i < 4; i++) { const p = localParts(new Date(guess), tz), delta = wall - Date.parse(p.date + 'T' + p.time + ':00Z'); candidates.push(guess); if (!delta) break; guess += delta; }
    // Spring-forward gaps move forward; repeated autumn wall times use their first occurrence.
    const matching = candidates.filter(value => { const p = localParts(new Date(value), tz); return p.date === date && p.time >= (record.time || '11:00'); }).sort((a, b) => a - b);
    const candidate = new Date(matching[0] ?? guess);
    if (candidate >= after && isScheduledDue(record, candidate)) return candidate.toISOString();
  }
  return '';
}
function audience(record, state, at) {
  return state.members.filter(m => {
    if (record.audience === 'tier') return record.audienceIds.includes(m.tierId);
    if (record.audience === 'paid') return state.paidCards.some(c => c.memberId === m.id && record.audienceIds.includes(c.planId) && c.status === 'active' && c.start <= at.toISOString() && c.end > at.toISOString());
    if (record.audience === 'segment') return state.segments.some(s => record.audienceIds.includes(s.id) && matchesSegment(m, s, state, at));
    if (['members', 'import'].includes(record.audience)) return record.audienceIds.includes(m.id);
    return record.audience === 'all';
  });
}
function matchesBirthday(member, record, at) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(member.birthday)) return false;
  const p = localParts(at), month = Number(member.birthday.slice(5, 7)); let day = Number(member.birthday.slice(8, 10));
  if (record.birthday === 'month-start') return p.month === month;
  const year = p.year, leap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
  let adjustedMonth = month;
  if (month === 2 && day === 29 && !leap) { if (record.leapDay === 'leap-only') return false; if (record.leapDay === 'mar1') { adjustedMonth = 3; day = 1; } else day = 28; }
  const target = new Date(Date.UTC(year, adjustedMonth - 1, day));
  if (record.birthday === 'before') target.setUTCDate(target.getUTCDate() - record.beforeDays);
  if (target.toISOString().slice(0, 10) === p.date) return true;
  // A January birthday may be triggered in December of the previous calendar year.
  const next = new Date(Date.UTC(year + 1, adjustedMonth - 1, day));
  if (record.birthday === 'before') next.setUTCDate(next.getUTCDate() - record.beforeDays);
  return next.toISOString().slice(0, 10) === p.date;
}
function assertReward(reward, state) {
  if (!reward || !Number.isSafeInteger(reward.points) || reward.points < 0 || !Array.isArray(reward.coupons)) throw Error('活动权益配置不正确。');
  if (reward.points && !state.pointsSettings.enabled) throw Error('积分服务尚未开启。');
  for (const c of reward.coupons) { const t = state.templates.find(t => t.id === c.templateId); if (!t || t.status !== 'active' || !Number.isInteger(c.quantity) || c.quantity < 1 || c.quantity > 100) throw Error('活动引用了不可用的券模板。'); }
}
function issueReward(state, member, reward, source, at, activityId) {
  const before = state.pointEntries.length, couponIds = [];
  if (reward.points) adjustPoints(state, member.id, reward.points, source, 'campaign');
  for (const c of reward.coupons) {
    const t = state.templates.find(t => t.id === c.templateId), availableAt = new Date(at);
    if (t.expiry === 'delayed') availableAt.setUTCDate(availableAt.getUTCDate() + t.delay);
    let expiresAt = '';
    if (t.expiry === 'fixed') expiresAt = t.end + 'T23:59:59.999Z';
    if (['grant', 'delayed'].includes(t.expiry)) expiresAt = new Date(availableAt.getTime() + t.days * 86400000).toISOString();
    if (expiresAt && expiresAt <= at.toISOString()) throw Error('券模板已超出固定有效期。');
    for (let i = 0; i < c.quantity; i++) { const id = randomUUID(); state.coupons.push({ id, code: id, issueChannel: 'Marketing Campaigns', activityId, memberId: member.id, templateId: t.id, source, status: 'available', issuedAt: at.toISOString(), availableAt: availableAt.toISOString(), expiresAt, usedAt: '' }); couponIds.push(id); }
  }
  return { pointEntryId: state.pointEntries[before]?.id || '', couponIds };
}
export class LoyaltyEngine {
  constructor(database, { clock = () => new Date() } = {}) { this.database = database; this.clock = clock; }
  publish(scope, activityId, revision, actor) {
    return this.database.transaction(() => {
      const current = this.database.readScope(scope.key, scope.tenant, emptyState);
      if (current.revision !== revision) { const e = Error('活动已被其他页面修改。'); e.status = 409; throw e; }
      const record = current.state.marketingRecords.find(r => r.id === activityId);
      if (!record) throw Error('活动不存在。');
      if (record.sms || record.push) throw Error('尚未配置通知发送服务，当前不能启用包含短信或推送的活动。');
      if (record.module === 'campaigns' && record.type === 'birthday' && record.reward.points) throw Error('生日活动仅支持优惠券权益。');
      if (record.module === 'automation' && ['newcomer', 'recall'].includes(record.type) && record.audience !== 'segment') throw Error('新会员和召回营销需选择人群标签。');
      const rewards = this.rewards(record, current.state);
      if (!rewards.length || rewards.every(r => !r.reward.points && !r.reward.coupons.length)) throw Error('请先配置活动权益。');
      rewards.forEach(r => assertReward(r.reward, current.state));
      if (record.audience !== 'all' && !record.audienceIds.length) throw Error('请选择目标人群。');
      if (!record.name || record.start && record.end && record.start > record.end) throw Error('活动名称或有效期不正确。');
      if (record.type === 'upgrade' && !current.state.tierSettings.enabled) throw Error('请先开启等级服务。');
      if (['weekly', 'biweekly', 'monthly'].includes(record.cycle) && !record.cycleDays.length) throw Error('请选择执行周期日期。');
      record.status = 'active'; record.updatedAt = this.clock().toISOString();
      record.nextRunAt = nextScheduledAt(record, this.clock());
      if (isScheduled(record) && !record.nextRunAt) throw Error('没有可执行的未来时间，请检查有效期、日期和发送时间。');
      return this.database.writeScope(scope.key, scope.tenant, current.state, revision, actor, 'activity.publish');
    });
  }
  rewards(record, state, tierId) {
    if (record.module === 'automation') return record.packageIds.map(id => { const p = state.packages.find(p => p.id === id && p.status === 'active'); if (!p) throw Error('活动引用的券包已停用或不存在。'); return { packageId: id, reward: p.reward }; });
    if (record.type === 'upgrade') return Object.entries(record.tierRewards).filter(([id]) => !tierId || id === tierId).map(([, reward]) => ({ reward }));
    return [{ reward: record.reward }];
  }
  execute(scope, activityId, runKey, actor = 'scheduler', memberIds, tierId) {
    const at = this.clock();
    return this.database.transaction(() => {
      const previous = this.database.db.prepare('SELECT * FROM loyalty_runs WHERE scope_key=? AND activity_id=? AND run_key=?').get(scope.key, activityId, runKey);
      if (previous) return { ...JSON.parse(previous.result_json), replayed: true };
      const current = this.database.readScope(scope.key, scope.tenant, emptyState), state = current.state;
      const record = state.marketingRecords.find(r => r.id === activityId && r.status === 'active'); if (!record) throw Error('活动尚未启用或已停用。');
      const today = localParts(at, record.module === 'campaigns' && record.type === 'periodic' ? 'America/Los_Angeles' : 'America/New_York').date;
      if (record.start && today < record.start || record.end && today > record.end) throw Error('当前不在活动有效期内。');
      if (record.sms || record.push) throw Error('尚未配置通知服务，未发放权益或发送通知。');
      const rewards = this.rewards(record, state, tierId); rewards.forEach(r => assertReward(r.reward, state));
      const targets = audience(record, state, at).filter(m => (!memberIds || memberIds.includes(m.id)) && (record.type !== 'birthday' || matchesBirthday(m, record, at)));
      const runId = randomUUID(), results = [];
      const frequency = state.frequency, p = localParts(at), minute = p.time;
      for (const member of targets) {
        let reason = '';
        const prior = this.database.db.prepare('SELECT * FROM loyalty_deliveries WHERE scope_key=? AND activity_id=? AND member_id=? AND status=? ORDER BY created_at DESC').all(scope.key, record.id, member.id, 'success');
        if (record.type === 'birthday' && prior.filter(d => localParts(new Date(d.created_at)).year === p.year).length >= record.yearlyLimit) reason = '年度参与次数已达上限';
        if (record.type === 'register' && prior.length) reason = '已参与注册活动';
        if (record.type === 'recall' && prior[0] && at.getTime() - Date.parse(prior[0].created_at) < record.cooldown * 86400000) reason = '召回冷却期内';
        if (record.type === 'upgrade' && !record.repeatUpgrade && prior.some(d => JSON.parse(d.reward_json)?.tierId === tierId)) reason = '已领取该等级的升级奖励';
        if (record.type === 'consumption') {
          if (record.memberCap !== null && prior.length >= record.memberCap) reason = '个人参与次数已达上限';
          const total = this.database.db.prepare('SELECT count(*) AS count FROM loyalty_deliveries WHERE scope_key=? AND activity_id=? AND status=?').get(scope.key, record.id, 'success').count;
          if (record.totalCap !== null && total >= record.totalCap) reason = '活动总次数已达上限';
        }
        if (record.module === 'automation' && frequency.enabled) {
          const all = this.database.db.prepare('SELECT activity_id,created_at FROM loyalty_deliveries WHERE scope_key=? AND member_id=? AND status=? ORDER BY created_at DESC').all(scope.key, member.id, 'success').filter(d => state.marketingRecords.some(r => r.id === d.activity_id && r.module === 'automation'));
          if (all[0] && at.getTime() - Date.parse(all[0].created_at) < frequency.intervalHours * 3600000) reason = '未达到最短发送间隔';
          if (all.filter(d => at.getTime() - Date.parse(d.created_at) < frequency.rollingDays * 86400000).length >= frequency.maxMessages) reason = '滚动窗口次数已达上限';
          if (frequency.quiet && (frequency.quietFrom < frequency.quietTo ? minute >= frequency.quietFrom && minute < frequency.quietTo : minute >= frequency.quietFrom || minute < frequency.quietTo)) reason = '静默时段';
        }
        const deliveryId = randomUUID(), issued = [];
        if (!reason) for (const item of rewards) {
          const receipt = issueReward(state, member, item.reward, record.name, at, record.id); issued.push(receipt);
          if (item.packageId) state.grants.push({ id: randomUUID(), packageId: item.packageId, memberId: member.id, storeId: member.storeId, createdAt: at.toISOString(), ...receipt });
        }
        this.database.db.prepare('INSERT INTO loyalty_deliveries VALUES(?,?,?,?,?,?,?,?,?)').run(deliveryId, scope.key, record.id, member.id, runId, reason ? 'skipped' : 'success', reason, JSON.stringify({ tierId, receipts: issued }), at.toISOString());
        results.push({ memberId: member.id, status: reason ? 'skipped' : 'success', reason, receipts: issued });
      }
      const result = { id: runId, activityId, createdAt: at.toISOString(), matched: targets.length, success: results.filter(r => r.status === 'success').length, skipped: results.filter(r => r.status === 'skipped').length, delivered: 0, visited: 0, results };
      record.lastExecutionAt = at.toISOString(); record.nextRunAt = nextScheduledAt(record, new Date(at.getTime() + 1));
      this.database.db.prepare('INSERT INTO loyalty_runs VALUES(?,?,?,?,?,?,?)').run(runId, scope.key, record.id, runKey, 'completed', JSON.stringify(result), at.toISOString());
      const saved = this.database.writeScope(scope.key, scope.tenant, state, current.revision, actor, 'activity.execute');
      return { ...result, revision: saved.revision };
    });
  }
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
