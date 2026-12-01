import { emptyState, newId, type LoyaltyState, type PaidCardGrantInput } from './domain';
import { LoyaltyEngine, isScheduled, isScheduledDue, localParts, nextScheduledAt, type DeliveryHistory, type EngineScope, type EngineStorage } from './engine.mjs';
import { buildDemoLoyaltyScenarios, extendDemoLoyaltyScenarios } from './scenarios.mjs';
import { assertSnapshotChanges, validateState } from './validation.mjs';

interface ExecutionRow {
  id: string;
  activityId: string;
  createdAt: string;
  status: string;
  matched?: number;
  success?: number;
  skipped?: number;
  delivered?: number;
  visited?: number;
  error?: string;
  results?: { memberId: string; status: string; reason: string }[];
}

interface StoredRun extends ExecutionRow {
  runKey: string;
  result_json: string;
}

interface StoredDelivery extends DeliveryHistory {
  memberId: string;
  status: string;
}

interface LocalSnapshot {
  state: LoyaltyState;
  revision: number;
  seededStores: string[];
  runs: StoredRun[];
  deliveries: StoredDelivery[];
}

interface LocalScope {
  account: string;
  groupId: string | null;
  brandIds: readonly string[];
  storeIds: readonly string[];
  demoStoreIds: readonly string[];
  canEdit: boolean;
}

const databaseName = 'booming-loyalty-local';
const scopeStore = 'scopes';
let databaseOpening: Promise<IDBDatabase> | undefined;

function openDatabase(): Promise<IDBDatabase> {
  databaseOpening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(scopeStore);
    request.onerror = () => reject(request.error ?? Error('无法打开浏览器会员数据。'));
    request.onblocked = () => reject(Error('请关闭其他会员中心页面后重试。'));
    request.onsuccess = () => {
      request.result.onversionchange = () => { request.result.close(); databaseOpening = undefined; };
      resolve(request.result);
    };
  }).catch(error => { databaseOpening = undefined; throw error; });
  return databaseOpening;
}

function emptySnapshot(): LocalSnapshot {
  return { state: emptyState(), revision: 0, seededStores: [], runs: [], deliveries: [] };
}

async function transact<T>(key: string, apply: (snapshot: LocalSnapshot) => T): Promise<{ snapshot: LocalSnapshot; result: T }> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(scopeStore, 'readwrite');
    const store = transaction.objectStore(scopeStore), request = store.get(key);
    let complete: { snapshot: LocalSnapshot; result: T };
    let failure: unknown;
    transaction.onabort = () => reject(failure ?? transaction.error ?? Error('浏览器会员数据保存失败。'));
    transaction.oncomplete = () => resolve(complete);
    request.onsuccess = () => {
      try {
        const snapshot: LocalSnapshot = request.result ?? emptySnapshot();
        if (snapshot.state.version !== 1 || !Array.isArray(snapshot.seededStores) || !Array.isArray(snapshot.runs) || !Array.isArray(snapshot.deliveries)) {
          throw Error('浏览器会员数据格式不正确。');
        }
        const before = snapshot.revision;
        const result = apply(snapshot);
        if (before !== snapshot.revision) store.put(snapshot, key);
        complete = { snapshot, result };
      } catch (error) {
        failure = error;
        transaction.abort();
      }
    };
  });
}

function createEngineStorage(snapshot: LocalSnapshot): EngineStorage {
  return {
    transaction(work) {
      const { state, revision } = snapshot, runs = snapshot.runs.length, deliveries = snapshot.deliveries.length;
      try { return work(); }
      catch (error) {
        snapshot.state = state;
        snapshot.revision = revision;
        snapshot.runs.length = runs;
        snapshot.deliveries.length = deliveries;
        throw error;
      }
    },
    readScope: () => ({ state: structuredClone(snapshot.state), revision: snapshot.revision }),
    writeScope(_key, _tenant, state, revision) {
      if (snapshot.revision !== revision) throw Error('会员数据已在其他页面更新，请重新加载。');
      snapshot.state = state;
      snapshot.revision++;
      return { state, revision: snapshot.revision };
    },
    findRun: (_key, activityId, runKey) => snapshot.runs.find(run => run.activityId === activityId && run.runKey === runKey),
    successfulDeliveries: (_key, activityId, memberId) => snapshot.deliveries
      .filter(row => row.status === 'success' && row.memberId === memberId && (activityId === null || row.activity_id === activityId))
      .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    countSuccessfulActivityDeliveries: (_key, activityId) => snapshot.deliveries
      .filter(row => row.status === 'success' && row.activity_id === activityId).length,
    recordDelivery(_id, _key, activityId, memberId, _runId, status, _reason, reward, createdAt) {
      snapshot.deliveries.push({ activity_id: activityId, memberId, status, reward_json: reward, created_at: createdAt });
    },
    recordRun(id, _key, activityId, runKey, status, result, createdAt) {
      snapshot.runs.push({ id, activityId, runKey, status, createdAt, result_json: result });
    },
  };
}

function seedScenarios(snapshot: LocalSnapshot, storeIds: string[]) {
  const missing = storeIds.filter(id => !snapshot.seededStores.includes(id));
  if (!missing.length) return;
  if (!snapshot.revision) {
    const { state, runs } = buildDemoLoyaltyScenarios(missing);
    snapshot.state = state;
    const storage = createEngineStorage(snapshot);
    for (const { id, activityId, memberId, createdAt, couponId, pointEntryId } of runs) {
      const result = { matched: 1, success: 1, skipped: 0, delivered: 0, visited: 0, results: [{ memberId, status: 'success', reason: '' }] };
      storage.recordRun(id, '', activityId, id, 'completed', JSON.stringify(result), createdAt);
      storage.recordDelivery('delivery-' + id, '', activityId, memberId, id, 'success', '', JSON.stringify({ issued: [{ couponIds: [couponId], pointEntryId }] }), createdAt);
    }
  } else if (snapshot.seededStores.length) {
    extendDemoLoyaltyScenarios(snapshot.state, missing.filter(id => !snapshot.state.members.some(member => member.storeId === id)), new Date());
  } else {
    return;
  }
  snapshot.seededStores.push(...missing);
  validateState(snapshot.state, { stores: snapshot.seededStores }, snapshot.state);
  snapshot.revision++;
}

function recordFailure(storage: EngineStorage, scope: EngineScope, activityId: string, runKey: string, at: Date, error: unknown) {
  if (storage.findRun(scope.key, activityId, runKey)) return;
  storage.recordRun(newId(), scope.key, activityId, runKey, 'failed', JSON.stringify({ error: error instanceof Error ? error.message : '活动执行失败。' }), at.toISOString());
}

export class BrowserLoyaltyRepository {
  private constructor(
    private scope: EngineScope,
    private config: LocalScope,
    private snapshot: LocalSnapshot,
  ) {}

  static async open(config: LocalScope): Promise<BrowserLoyaltyRepository> {
    const account = config.account.trim().toLowerCase();
    if (!account) throw Error('请先登录后台。');
    const tenant = config.groupId ? 'group:' + config.groupId : 'brands:' + JSON.stringify([...new Set(config.brandIds)].sort());
    const key = JSON.stringify([account, tenant]);
    const demoStores = [...new Set(config.demoStoreIds)];
    const { snapshot } = await transact(key, data => seedScenarios(data, demoStores));
    return new BrowserLoyaltyRepository({ key, tenant, stores: config.storeIds }, config, snapshot);
  }

  read(): LoyaltyState { return structuredClone(this.snapshot.state); }

  private async change<T>(apply: (snapshot: LocalSnapshot) => T): Promise<T> {
    if (!this.config.canEdit) throw Error('当前账号没有编辑权限。');
    const { snapshot, result } = await transact(this.scope.key, data => {
      if (data.revision !== this.snapshot.revision) throw Error('会员数据已在其他页面更新，请重新加载。');
      return apply(data);
    });
    this.snapshot = snapshot;
    return result;
  }

  async update(change: (draft: LoyaltyState) => void): Promise<void> {
    await this.change(snapshot => {
      const previous = snapshot.state;
      const draft = structuredClone(previous);
      const at = new Date();
      change(draft);
      validateState(draft, this.scope, previous);
      assertSnapshotChanges(draft, previous, this.scope, at);
      const scheduleKeys = ['start', 'end', 'time', 'cycle', 'cycleDays', 'executionMode'] as const;
      for (const record of draft.marketingRecords) {
        const prior = previous.marketingRecords.find(item => item.id === record.id);
        if (record.status === 'active' && isScheduled(record) && scheduleKeys.some(key => JSON.stringify(record[key]) !== JSON.stringify(prior?.[key]))) {
          record.nextRunAt = nextScheduledAt(record, at);
        }
      }
      snapshot.state = draft;
      snapshot.revision++;

      const joined = draft.members.filter(member => member.registrationGift !== false && !previous.members.some(old => old.id === member.id));
      const activities = draft.marketingRecords.filter(record => record.module === 'campaigns' && record.type === 'register' && record.status === 'active');
      const storage = createEngineStorage(snapshot), engine = new LoyaltyEngine(storage, { clock: () => at });
      for (const member of joined) for (const record of activities) {
        const runKey = 'registration:' + member.id;
        try { engine.execute(this.scope, record.id, runKey, this.config.account, [member.id]); }
        catch (error) { recordFailure(storage, this.scope, record.id, runKey, at, error); }
      }
    });
  }

  async command(action: 'publish' | 'stop' | 'execute', activityId: string): Promise<void> {
    await this.change(snapshot => {
      const engine = new LoyaltyEngine(createEngineStorage(snapshot));
      if (action === 'publish') {
        engine.publish(this.scope, activityId, snapshot.revision, this.config.account);
      } else if (action === 'execute') {
        const memberIds = snapshot.state.members.filter(member => this.scope.stores.includes(member.storeId)).map(member => member.id);
        if (!memberIds.length) throw Error('当前门店范围内没有会员。');
        engine.execute(this.scope, activityId, 'manual', this.config.account, memberIds);
      } else {
        const record = snapshot.state.marketingRecords.find(item => item.id === activityId);
        if (!record) throw Error('活动不存在。');
        record.status = 'stopped';
        record.nextRunAt = '';
        record.updatedAt = new Date().toISOString();
        snapshot.revision++;
      }
    });
  }

  async grantPaidCard(grant: PaidCardGrantInput): Promise<void> {
    await this.change(snapshot => {
      const state = snapshot.state, startMillis = Date.parse(grant.start), endMillis = Date.parse(grant.end), remark = grant.remark.trim();
      if (!Number.isFinite(startMillis) || !Number.isFinite(endMillis) || endMillis <= startMillis) throw Error('过期时间必须晚于生效时间。');
      if (!remark || remark.length > 500) throw Error('请填写备注，最多500字符。');
      const start = new Date(startMillis).toISOString(), end = new Date(endMillis).toISOString();
      const existing = state.paidCards.find(card => card.id === grant.id);
      if (existing) {
        if (existing.memberId === grant.memberId && existing.planId === grant.planId && existing.start === start && existing.end === end && existing.remark === remark) return;
        throw Error('该权益会员记录已经存在，请重新加载。');
      }
      const member = state.members.find(row => row.id === grant.memberId && this.scope.stores.includes(row.storeId));
      if (!member) throw Error('当前门店范围内找不到该会员。');
      const plan = state.paidPlans.find(row => row.id === grant.planId && row.storeIds.some(store => this.scope.stores.includes(store)));
      if (!plan) throw Error('请选择当前范围内的权益会员方案。');
      if (state.paidCards.some(card => card.memberId === member.id && card.planId === plan.id && card.status !== 'cancelled' && card.start < end && card.end > start)) {
        throw Error('该会员已有同方案的重叠有效期，请检查日期。');
      }
      state.paidCards.push({ id: grant.id, planId: plan.id, saleId: '', memberId: member.id, start, end, createdAt: new Date().toISOString(), status: 'active', purchaseCount: 0, remark });
      snapshot.revision++;
    });
  }

  async runs(activityId: string): Promise<ExecutionRow[]> {
    return this.snapshot.runs.filter(run => run.activityId === activityId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 200)
      .map(({ id, activityId, createdAt, status, result_json }) => ({ ...JSON.parse(result_json), id, activityId, createdAt, status }));
  }

  async runDue(): Promise<boolean> {
    const at = new Date();
    if (!this.config.canEdit || !this.snapshot.state.marketingRecords.some(record => isScheduled(record) && isScheduledDue(record, at))) return false;
    return this.change(snapshot => {
      const before = snapshot.revision, storage = createEngineStorage(snapshot), engine = new LoyaltyEngine(storage, { clock: () => at });
      const stores = new Set([...this.config.demoStoreIds, ...this.scope.stores]);
      const memberIds = snapshot.state.members.filter(member => stores.has(member.storeId)).map(member => member.id);
      for (const record of snapshot.state.marketingRecords) {
        if (!isScheduled(record) || !isScheduledDue(record, at) || record.nextRunAt && record.nextRunAt > at.toISOString()) continue;
        const timezone = record.module === 'campaigns' && record.type === 'periodic' ? 'America/Los_Angeles' : 'America/New_York';
        const runKey = 'scheduled:' + localParts(at, timezone).date;
        if (storage.findRun(this.scope.key, record.id, runKey)) continue;
        try { engine.execute(this.scope, record.id, runKey, this.config.account, memberIds); }
        catch (error) {
          recordFailure(storage, this.scope, record.id, runKey, at, error);
          const latest = snapshot.state.marketingRecords.find(item => item.id === record.id);
          if (latest) latest.nextRunAt = nextScheduledAt(latest, new Date(at.getTime() + 1));
          snapshot.revision++;
        }
      }
      return snapshot.revision !== before;
    });
  }

  upload(file: File): Promise<string> {
    if (!this.config.canEdit) return Promise.reject(Error('当前账号没有编辑权限。'));
    if (!['image/png', 'image/jpeg'].includes(file.type)) return Promise.reject(Error('请选择 JPG 或 PNG 图片。'));
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(Error('读取图片失败。'));
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(file);
    });
  }
}
