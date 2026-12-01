import http from 'node:http';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { LoyaltyDatabase } from './loyalty/loyalty-database.mjs';
import { LoyaltyEngine, isScheduled, nextScheduledAt } from './loyalty/loyalty-engine.mjs';
import { LoyaltyEvents } from './loyalty/loyalty-events.mjs';
import { LoyaltyMedia } from './loyalty/loyalty-media.mjs';
import { seedDemoLoyaltyScope } from './loyalty/loyalty-demo.mjs';
import { assertAccess, assertSnapshotChanges, emptyState, parseScope, validateState } from './loyalty/loyalty-validation.mjs';

const PREFIX = '/api/v1/loyalty';
const COOKIE = 'loyalty_session';
function send(res, status, body) { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(JSON.stringify(body)); }
async function body(req) {
  if (!String(req.headers['content-type'] || '').startsWith('application/json')) { const e = Error('请求必须为JSON。'); e.status = 415; throw e; }
  let length = 0; const chunks = [];
  for await (const chunk of req) { length += chunk.length; if (length > 5 * 1024 * 1024) { const e = Error('请求内容过大。'); e.status = 413; throw e; } chunks.push(chunk); }
  try { const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')); if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') throw Error(); return parsed; } catch { const e = Error('JSON格式错误。'); e.status = 400; throw e; }
}
function tokenFrom(req) { return String(req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1) || ''; }
function denied(message, status = 403) { const error = Error(message); error.status = status; throw error; }

export function createLoyaltyServer({ dbPath = ':memory:', origins = [], bootstrap, clock, scheduler = true, demoAccount = false, demoScenarios = false, mediaDir = path.resolve('.cache/loyalty-media') } = {}) {
  if (demoScenarios && !demoAccount) throw Error('Demo scenarios require a local demo service.');
  const database = new LoyaltyDatabase(dbPath), engine = new LoyaltyEngine(database, { clock });
  const events = new LoyaltyEvents(database, engine, { clock });
  const media = new LoyaltyMedia(database, mediaDir);
  if (bootstrap && !database.db.prepare('SELECT id FROM loyalty_users WHERE username=?').get(bootstrap.username.toLowerCase())) database.createUser(bootstrap);
  const attempts = new Map();
  const server = http.createServer(async (req, res) => {
    const requestId = randomUUID(); res.setHeader('x-request-id', requestId);
    try {
      const url = new URL(req.url || '/', 'http://localhost'), endpoint = url.pathname.slice(PREFIX.length);
      if (!url.pathname.startsWith(PREFIX + '/')) return send(res, 404, { error: '接口不存在。', requestId });
      const origin = req.headers.origin;
      if (origin && !origins.includes(origin)) return send(res, 403, { error: '请求来源未被允许。', requestId });
      if (req.method === 'OPTIONS') return send(res, 405, { error: '请通过同源应用访问。', requestId });
      if (req.method === 'GET' && endpoint === '/health') return send(res, 200, { ok: true, service: 'booming-loyalty', persistence: 'sqlite', scheduler, demoAccount, demoScenarios });
      const token = tokenFrom(req), session = database.session(token);
      if (endpoint === '/session') {
        if (req.method === 'GET') { if (!session) denied('请登录会员数据服务。', 401); return send(res, 200, { user: session.user, csrf: session.csrf, expires: session.expires }); }
        if (req.method === 'POST') {
          const key = req.socket.remoteAddress || 'local', previous = attempts.get(key) || { count: 0, start: Date.now() };
          if (Date.now() - previous.start > 600000) { previous.count = 0; previous.start = Date.now(); }
          if (previous.count >= 10) denied('登录尝试过于频繁，请稍后重试。', 429);
          const input = await body(req);
          if (typeof input.username !== 'string' || typeof input.password !== 'string' || input.password.length > 1000) denied('账号或密码不正确。', 401);
          const result = database.login(input.username, input.password);
          if (!result) { previous.count++; attempts.set(key, previous); denied('账号或密码不正确。', 401); }
          attempts.delete(key); res.setHeader('set-cookie', `${COOKIE}=${result.token}; HttpOnly; SameSite=Strict; Path=${PREFIX}; Max-Age=43200${origin?.startsWith('https:') ? '; Secure' : ''}`);
          return send(res, 200, { user: result.user, csrf: result.csrf, expires: result.expires });
        }
        if (req.method === 'DELETE') {
          if (session && req.headers['x-loyalty-csrf'] !== session.csrf && !origin) denied('请求校验失败。', 403);
          database.logout(token); res.setHeader('set-cookie', `${COOKIE}=; HttpOnly; SameSite=Strict; Path=${PREFIX}; Max-Age=0`); return send(res, 200, { ok: true });
        }
      }
      if (!session) denied('请登录会员数据服务。', 401);
      if (['PUT', 'POST', 'DELETE'].includes(req.method || '') && req.headers['x-loyalty-csrf'] !== session.csrf) denied('请求校验失败，请重新登录。');
      if (req.method === 'POST' && endpoint === '/media') {
        const scope = parseScope(url.searchParams.get('scope') || ''); assertAccess(session, scope, true);
        let length = 0; const chunks = [];
        for await (const chunk of req) { length += chunk.length; if (length > 2 * 1024 * 1024) denied('图片不得超过2MB。', 413); chunks.push(chunk); }
        return send(res, 201, media.save(scope, Buffer.concat(chunks)));
      }
      if (req.method === 'GET' && endpoint.startsWith('/media/')) {
        const id = endpoint.slice('/media/'.length); if (!/^[a-f0-9-]{36}$/.test(id)) denied('图片不存在。', 404);
        const row = media.metadata(id); if (!row) denied('图片不存在。', 404); assertAccess(session, parseScope(row.scope_key));
        const bytes = media.read(row); res.writeHead(200, { 'content-type': row.mime, 'content-length': bytes.length, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); return res.end(bytes);
      }
      if (req.method === 'GET' && endpoint === '/state') {
        const scope = parseScope(url.searchParams.get('scope') || ''); assertAccess(session, scope);
        const current = database.readScope(scope.key, scope.tenant, emptyState);
        if (demoScenarios && session.user.role === 'admin') {
          const demoStores = url.searchParams.getAll('demoStore').filter(id => /^[a-zA-Z0-9:_-]{1,60}$/.test(id));
          if (demoStores.length <= 100 && seedDemoLoyaltyScope(database, scope, clock?.() ?? new Date(), demoStores)) {
            return send(res, 200, { ...database.readScope(scope.key, scope.tenant, emptyState), user: session.user });
          }
        }
        return send(res, 200, { ...current, user: session.user });
      }
      if (req.method === 'PUT' && endpoint === '/state') {
        const input = await body(req), scope = parseScope(input.scope); assertAccess(session, scope, true);
        if (!Number.isSafeInteger(input.revision) || input.revision < 0) denied('版本号格式错误。', 400);
        const old = database.readScope(scope.key, scope.tenant, emptyState);
        if (old.revision !== input.revision) denied('数据已被其他页面更新，请重新加载后再试。', 409);
        if (input.state && typeof input.state === 'object' && !('priceUsages' in input.state)) input.state.priceUsages = old.state.priceUsages;
        validateState(input.state, scope, old.state); assertSnapshotChanges(input.state, old.state, scope);
        for (const activity of input.state.marketingRecords) {
          const prior = old.state.marketingRecords.find(r => r.id === activity.id);
          if (activity.status === 'active' && prior?.status !== 'active') denied('启用活动必须通过活动提交接口。', 422);
          if (activity.status === 'active' && (activity.sms || activity.push)) denied('通知服务未配置，不能保存启用的通知活动。', 422);
          activity.lastExecutionAt = prior?.lastExecutionAt || ''; activity.nextRunAt = prior?.nextRunAt || '';
          const scheduleFields = ['start', 'end', 'cycle', 'cycleDays', 'time', 'birthday', 'executionMode'];
          if (activity.status === 'active' && isScheduled(activity) && scheduleFields.some(key => JSON.stringify(activity[key]) !== JSON.stringify(prior?.[key]))) activity.nextRunAt = nextScheduledAt(activity, new Date());
        }
        const saved = database.transaction(() => database.writeScope(scope.key, scope.tenant, input.state, input.revision, session.user.id));
        // Registration is idempotent per newly persisted member; failure is recorded separately from member creation.
        const newIds = saved.state.members.filter(m => m.registrationGift !== false && !old.state.members.some(o => o.id === m.id)).map(m => m.id);
        for (const memberId of newIds) for (const record of saved.state.marketingRecords.filter(r => r.module === 'campaigns' && r.type === 'register' && r.status === 'active')) {
          try { engine.execute(scope, record.id, 'registration:' + memberId, session.user.id, [memberId]); }
          catch (error) {
            database.db.prepare('INSERT OR IGNORE INTO loyalty_runs VALUES(?,?,?,?,?,?,?)').run(randomUUID(), scope.key, record.id, 'registration:' + memberId, 'failed', JSON.stringify({ error: error.message, memberId }), new Date().toISOString());
          }
        }
        return send(res, 200, database.readScope(scope.key, scope.tenant, emptyState));
      }
      if (req.method === 'POST' && endpoint === '/paid-card-grants') {
        const input = await body(req), scope = parseScope(input.scope);
        assertAccess(session, scope, true);
        const grant = input.grant;
        if (!grant || typeof grant.id !== 'string' || !/^[a-f0-9-]{36}$/.test(grant.id) || !Number.isSafeInteger(input.revision)) {
          denied('权益发放请求格式不正确。', 422);
        }
        const startMillis = typeof grant.start === 'string' ? Date.parse(grant.start) : NaN;
        const endMillis = typeof grant.end === 'string' ? Date.parse(grant.end) : NaN;
        const remark = typeof grant.remark === 'string' ? grant.remark.trim() : '';
        if (!Number.isFinite(startMillis) || !Number.isFinite(endMillis) || endMillis <= startMillis) denied('过期时间必须晚于生效时间。', 422);
        if (!remark || remark.length > 500) denied('请填写备注，最多500字符。', 422);
        const result = database.transaction(() => {
          const current = database.readScope(scope.key, scope.tenant, emptyState);
          const existing = current.state.paidCards.find(card => card.id === grant.id);
          if (existing && existing.memberId === grant.memberId && existing.planId === grant.planId &&
            existing.start === new Date(startMillis).toISOString() && existing.end === new Date(endMillis).toISOString() && existing.remark === remark) return current;
          if (existing || current.revision !== input.revision) denied('数据已被其他页面更新，请重新加载后再试。', 409);
          const member = current.state.members.find(row => row.id === grant.memberId && scope.stores.includes(row.storeId));
          if (!member) denied('当前门店范围内找不到该会员。', 422);
          const plan = current.state.paidPlans.find(row => row.id === grant.planId && row.storeIds.some(store => scope.stores.includes(store)));
          if (!plan) denied('请选择当前范围内的权益会员方案。', 422);
          const start = new Date(startMillis).toISOString(), end = new Date(endMillis).toISOString();
          if (current.state.paidCards.some(card => card.memberId === member.id && card.planId === plan.id && card.status !== 'cancelled' && card.start < end && card.end > start)) {
            denied('该会员已有同方案的重叠有效期，请检查日期。', 422);
          }
          current.state.paidCards.push({
            id: grant.id, planId: plan.id, saleId: '', memberId: member.id, start, end,
            createdAt: (clock?.() ?? new Date()).toISOString(), status: 'active', purchaseCount: 0, remark,
          });
          return database.writeScope(scope.key, scope.tenant, current.state, current.revision, session.user.id, 'paid-card.manual-grant');
        });
        return send(res, 200, result);
      }
      if (req.method === 'POST' && endpoint === '/activity-command') {
        const input = await body(req), scope = parseScope(input.scope); assertAccess(session, scope, true);
        if (input.action === 'publish') return send(res, 200, engine.publish(scope, input.activityId, input.revision, session.user.id));
        if (input.action === 'stop') {
          const result = database.transaction(() => { const current = database.readScope(scope.key, scope.tenant, emptyState); const r = current.state.marketingRecords.find(r => r.id === input.activityId); if (!r) denied('活动不存在。', 404); r.status = 'stopped'; r.updatedAt = new Date().toISOString(); return database.writeScope(scope.key, scope.tenant, current.state, input.revision, session.user.id, 'activity.stop'); });
          return send(res, 200, result);
        }
        if (input.action === 'execute') {
          if (typeof input.runKey !== 'string' || !/^[a-zA-Z0-9:_-]{1,200}$/.test(input.runKey)) denied('执行请求标识格式错误。', 400);
          const result = engine.execute(scope, input.activityId, input.runKey, session.user.id);
          return send(res, 200, { result, ...database.readScope(scope.key, scope.tenant, emptyState) });
        }
        denied('不支持的活动操作。', 400);
      }
      if (req.method === 'POST' && endpoint === '/events') {
        const input = await body(req), scope = parseScope(input.scope); assertAccess(session, scope, true);
        const result = events.apply(scope, input.event, session.user.id);
        return send(res, 200, { result, ...database.readScope(scope.key, scope.tenant, emptyState) });
      }
      if (req.method === 'GET' && endpoint === '/runs') {
        const scope = parseScope(url.searchParams.get('scope') || ''); assertAccess(session, scope);
        const activityId = url.searchParams.get('activityId') || '';
        const rows = database.db.prepare('SELECT id,activity_id,run_key,status,result_json,created_at FROM loyalty_runs WHERE scope_key=? AND activity_id=? ORDER BY created_at DESC LIMIT 200').all(scope.key, activityId);
        return send(res, 200, { rows: rows.map(row => ({ id: row.id, activityId: row.activity_id, runKey: row.run_key, status: row.status, createdAt: row.created_at, ...JSON.parse(row.result_json) })) });
      }
      if (req.method === 'GET' && endpoint === '/audit') {
        const scope = parseScope(url.searchParams.get('scope') || ''); assertAccess(session, scope, true);
        return send(res, 200, { rows: database.db.prepare('SELECT id,actor_id,action,before_revision,after_revision,created_at FROM loyalty_audit WHERE scope_key=? ORDER BY created_at DESC LIMIT 200').all(scope.key) });
      }
      return send(res, 404, { error: '接口不存在。', requestId });
    } catch (error) { send(res, error.status || 422, { error: error.status === 500 ? '服务内部错误。' : error.message || '请求失败。', requestId }); }
  });
  const timer = scheduler ? setInterval(() => { try { events.expire(); engine.tick(); } catch (error) { console.error('[loyalty scheduler]', error.message); } }, 30000) : null;
  timer?.unref();
  server.on('close', () => { if (timer) clearInterval(timer); database.close(); });
  return { server, database, engine, events };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const demo = process.argv.includes('--demo'), host = process.env.LOYALTY_HOST || '127.0.0.1', port = Number(process.env.LOYALTY_PORT || 3038);
  const demoScenarios = process.argv.includes('--demo-fixtures');
  if (demo && !['127.0.0.1', 'localhost', '::1'].includes(host)) throw Error('Demo data service must bind to loopback.');
  const bootstrap = demo ? { username: 'demo.menusifu.cn', password: 'Menusifu666', role: 'admin', tenants: ['*'] } : process.env.LOYALTY_ADMIN_USERNAME && process.env.LOYALTY_ADMIN_PASSWORD ? { username: process.env.LOYALTY_ADMIN_USERNAME, password: process.env.LOYALTY_ADMIN_PASSWORD, role: 'admin', tenants: (process.env.LOYALTY_ADMIN_TENANTS || '').split(',').map(v => v.trim()).filter(Boolean) } : undefined;
  const origins = (process.env.LOYALTY_ORIGINS || 'http://127.0.0.1:5578,http://localhost:5578').split(',').map(v => v.trim()).filter(Boolean);
  const dbPath = path.resolve(process.env.LOYALTY_DB_PATH || path.join(root, '.data/loyalty', demoScenarios ? 'loyalty-scenarios.sqlite3' : 'loyalty.sqlite3'));
  const app = createLoyaltyServer({ dbPath, mediaDir: path.join(path.dirname(dbPath), 'media'), origins, bootstrap, demoAccount: demo, demoScenarios });
  app.server.listen(port, host, () => console.log(`[loyalty-api] http://${host}:${port}${PREFIX}/health${demo ? ' (local demo account)' : ''}`));
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => app.server.close());
}
