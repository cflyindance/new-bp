import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { randomUUID, randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { emptyState, parseScope } from './loyalty-validation.mjs';

export const hashToken = token => createHash('sha256').update(token).digest('hex');
export function passwordHash(password, salt = randomBytes(16).toString('hex')) { return salt + ':' + scryptSync(password, salt, 64).toString('hex'); }
export function verifyPassword(password, encoded) { const [salt, hash] = encoded.split(':'); const actual = scryptSync(password, salt, 64); const expected = Buffer.from(hash || '', 'hex'); return actual.length === expected.length && timingSafeEqual(actual, expected); }
export class LoyaltyDatabase {
  findRun(key, activityId, runKey) {
    return this.db.prepare('SELECT result_json FROM loyalty_runs WHERE scope_key=? AND activity_id=? AND run_key=?').get(key, activityId, runKey);
  }
  successfulDeliveries(key, activityId, memberId) {
    if (activityId === null) return this.db.prepare("SELECT activity_id,created_at,reward_json FROM loyalty_deliveries WHERE scope_key=? AND member_id=? AND status='success' ORDER BY created_at DESC").all(key, memberId);
    return this.db.prepare("SELECT activity_id,created_at,reward_json FROM loyalty_deliveries WHERE scope_key=? AND activity_id=? AND member_id=? AND status='success' ORDER BY created_at DESC").all(key, activityId, memberId);
  }
  countSuccessfulActivityDeliveries(key, activityId) {
    return this.db.prepare("SELECT count(*) AS count FROM loyalty_deliveries WHERE scope_key=? AND activity_id=? AND status='success'").get(key, activityId).count;
  }
  recordDelivery(...fields) {
    this.db.prepare('INSERT INTO loyalty_deliveries VALUES(?,?,?,?,?,?,?,?,?)').run(...fields);
  }
  recordRun(...fields) {
    this.db.prepare('INSERT INTO loyalty_runs VALUES(?,?,?,?,?,?,?)').run(...fields);
  }

  constructor(file) {
    if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS loyalty_users(id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','viewer')), tenants TEXT NOT NULL, disabled INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS loyalty_sessions(token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES loyalty_users(id), csrf TEXT NOT NULL, expires_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS loyalty_scopes(scope_key TEXT PRIMARY KEY, tenant TEXT NOT NULL, revision INTEGER NOT NULL, state_json TEXT NOT NULL, updated_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS loyalty_audit(id TEXT PRIMARY KEY, scope_key TEXT NOT NULL, actor_id TEXT NOT NULL, action TEXT NOT NULL, before_revision INTEGER, after_revision INTEGER, created_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS loyalty_runs(id TEXT PRIMARY KEY, scope_key TEXT NOT NULL, activity_id TEXT NOT NULL, run_key TEXT NOT NULL, status TEXT NOT NULL, result_json TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(scope_key,activity_id,run_key));
      CREATE TABLE IF NOT EXISTS loyalty_events(scope_key TEXT NOT NULL, event_key TEXT NOT NULL, kind TEXT NOT NULL, result_json TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY(scope_key,event_key));
      CREATE TABLE IF NOT EXISTS loyalty_deliveries(id TEXT PRIMARY KEY, scope_key TEXT NOT NULL, activity_id TEXT NOT NULL, member_id TEXT NOT NULL, run_id TEXT NOT NULL, status TEXT NOT NULL, reason TEXT NOT NULL, reward_json TEXT NOT NULL, created_at TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS loyalty_deliveries_member ON loyalty_deliveries(scope_key, member_id, created_at);
      CREATE TABLE IF NOT EXISTS loyalty_notifications(id TEXT PRIMARY KEY, scope_key TEXT NOT NULL, delivery_id TEXT NOT NULL, channel TEXT NOT NULL, destination TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL, provider_id TEXT, error TEXT, created_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS loyalty_scope_migrations(old_key TEXT PRIMARY KEY, new_key TEXT NOT NULL, migrated_at TEXT NOT NULL);
    `);
    this.migrateScopePartitions();
  }
  close() { this.db.close(); }
  transaction(work) { this.db.exec('BEGIN IMMEDIATE'); try { const result = work(); this.db.exec('COMMIT'); return result; } catch (error) { this.db.exec('ROLLBACK'); throw error; } }
  createUser({ username, password, role = 'admin', tenants = ['*'] }) {
    if (typeof username !== 'string' || !username.trim() || typeof password !== 'string' || password.length < 10 || !['admin', 'viewer'].includes(role) || !Array.isArray(tenants) || !tenants.length) throw Error('Invalid account configuration');
    const id = randomUUID(); this.db.prepare('INSERT INTO loyalty_users(id,username,password_hash,role,tenants) VALUES(?,?,?,?,?)').run(id, username.trim().toLowerCase(), passwordHash(password), role, JSON.stringify(tenants)); return id;
  }
  login(username, password, at = Date.now()) {
    const user = this.db.prepare('SELECT * FROM loyalty_users WHERE username=? AND disabled=0').get(String(username).trim().toLowerCase());
    if (!user || !verifyPassword(String(password), user.password_hash)) return null;
    const token = randomBytes(32).toString('hex'), csrf = randomBytes(24).toString('hex'), expires = at + 12 * 3600000;
    this.db.prepare('DELETE FROM loyalty_sessions WHERE expires_at<?').run(at);
    this.db.prepare('INSERT INTO loyalty_sessions VALUES(?,?,?,?)').run(hashToken(token), user.id, csrf, expires);
    return { token, csrf, expires, user: { id: user.id, username: user.username, role: user.role, tenants: JSON.parse(user.tenants) } };
  }
  session(token, at = Date.now()) {
    if (!token) return null;
    const row = this.db.prepare('SELECT s.csrf,s.expires_at,u.id,u.username,u.role,u.tenants FROM loyalty_sessions s JOIN loyalty_users u ON s.user_id=u.id WHERE s.token_hash=? AND s.expires_at>? AND u.disabled=0').get(hashToken(token), at);
    return row ? { csrf: row.csrf, expires: row.expires_at, user: { id: row.id, username: row.username, role: row.role, tenants: JSON.parse(row.tenants) } } : null;
  }
  logout(token) { if (token) this.db.prepare('DELETE FROM loyalty_sessions WHERE token_hash=?').run(hashToken(token)); }
  scopeRows() { return this.db.prepare('SELECT scope_key, tenant, state_json, revision FROM loyalty_scopes WHERE scope_key NOT IN(SELECT old_key FROM loyalty_scope_migrations)').all(); }
  migrateScopePartitions() {
    const groups = new Map();
    for (const row of this.scopeRows()) { const scope = parseScope(row.scope_key); if (!groups.has(scope.key)) groups.set(scope.key, []); groups.get(scope.key).push({ row, scope }); }
    for (const [key, items] of groups) {
      if (items.length === 1 && items[0].row.scope_key === key) continue;
      const states = items.map(({ row }) => ({ ...emptyState(), ...JSON.parse(row.state_json) })), merged = structuredClone(states[0]);
      for (const state of states.slice(1)) for (const field of Object.keys(emptyState())) {
        if (Array.isArray(merged[field])) {
          for (const item of state[field]) { const old = merged[field].find(p => p.id === item.id); if (old && !isDeepStrictEqual(old, item)) throw Error('集团数据迁移发现同ID内容冲突，原数据未被覆盖。'); if (!old) merged[field].push(item); }
        } else if (!isDeepStrictEqual(merged[field], state[field])) throw Error('集团数据迁移发现配置差异，需先确认合并规则；原数据保留。');
      }
      const phones = merged.members.map(m => m.phone.replace(/\D/g, ''));
      if (new Set(phones).size !== phones.length) throw Error('集团数据迁移发现重复手机号，需先确认会员合并；原数据保留。');
      this.transaction(() => {
        const revision = Math.max(...items.map(i => Number(i.row.revision))) + 1, at = new Date().toISOString();
        this.db.prepare('INSERT INTO loyalty_scopes VALUES(?,?,?,?,?) ON CONFLICT(scope_key) DO UPDATE SET tenant=excluded.tenant,revision=excluded.revision,state_json=excluded.state_json,updated_at=excluded.updated_at').run(key, items[0].scope.tenant, revision, JSON.stringify(merged), at);
        for (const { row } of items.filter(i => i.row.scope_key !== key)) {
          for (const table of ['loyalty_audit', 'loyalty_runs', 'loyalty_events', 'loyalty_deliveries', 'loyalty_notifications', 'loyalty_media']) if (this.db.prepare('SELECT name FROM sqlite_master WHERE type=? AND name=?').get('table', table)) this.db.prepare(`UPDATE ${table} SET scope_key=? WHERE scope_key=?`).run(key, row.scope_key);
          this.db.prepare('INSERT INTO loyalty_scope_migrations VALUES(?,?,?)').run(row.scope_key, key, at);
        }
        this.db.prepare('INSERT INTO loyalty_audit VALUES(?,?,?,?,?,?,?)').run(randomUUID(), key, 'migration', 'scope.unify', revision - 1, revision, at);
      });
    }
  }
  readScope(key, tenant, initial) {
    const row = this.db.prepare('SELECT * FROM loyalty_scopes WHERE scope_key=?').get(key);
    return row ? { revision: Number(row.revision), state: { ...initial(), ...JSON.parse(row.state_json) }, updatedAt: row.updated_at } : { revision: 0, state: initial(), updatedAt: '' };
  }
  writeScope(key, tenant, state, expected, actorId, action = 'configuration.save') {
    const row = this.db.prepare('SELECT revision FROM loyalty_scopes WHERE scope_key=?').get(key), current = Number(row?.revision || 0);
    if (current !== expected) { const error = Error('数据已被其他页面更新，请重新加载后再试。'); error.status = 409; throw error; }
    const revision = current + 1, updatedAt = new Date().toISOString();
    this.db.prepare('INSERT INTO loyalty_scopes VALUES(?,?,?,?,?) ON CONFLICT(scope_key) DO UPDATE SET revision=excluded.revision,state_json=excluded.state_json,updated_at=excluded.updated_at').run(key, tenant, revision, JSON.stringify(state), updatedAt);
    this.db.prepare('INSERT INTO loyalty_audit VALUES(?,?,?,?,?,?,?)').run(randomUUID(), key, actorId, action, current, revision, updatedAt);
    return { revision, state, updatedAt };
  }
}
