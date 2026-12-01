import type { LoyaltyState, PaidCardGrantInput } from './domain';
const PREFIX = '/api/v1/loyalty';
export interface ServiceUser { id: string; username: string; role: 'admin' | 'viewer'; tenants: string[] }
interface Session { csrf: string; user: ServiceUser }
let session: Session | null = null;
export class LoyaltyApiError extends Error { constructor(message: string, public status: number) { super(message); } }
async function request<T>(path: string, method = 'GET', payload?: unknown): Promise<T> {
  let response: Response;
  try { response = await fetch(PREFIX + path, { method, credentials: 'same-origin', headers: { ...(payload ? { 'content-type': 'application/json' } : {}), ...(session ? { 'x-loyalty-csrf': session.csrf } : {}) }, body: payload ? JSON.stringify(payload) : undefined }); }
  catch { throw new LoyaltyApiError('会员数据服务连接失败，请检查服务后重试。', 0); }
  let result: T & { error?: string };
  try { result = await response.json(); } catch { throw new LoyaltyApiError('会员数据服务未返回有效响应。', response.status); }
  if (!response.ok) { if (response.status === 401) session = null; throw new LoyaltyApiError(result.error || '会员数据请求失败。', response.status); }
  return result;
}
export async function loginLoyaltyService(username: string, password: string): Promise<void> { session = await request<Session>('/session', 'POST', { username, password }); }
export async function loyaltyServiceHealth(): Promise<{ demoAccount: boolean }> { return request('/health'); }
export interface ExecutionRow { id: string; activityId: string; createdAt: string; status: string; matched?: number; success?: number; skipped?: number; delivered?: number; visited?: number; error?: string; results?: { memberId: string; status: string; reason: string }[] }
export class RemoteLoyaltyRepository {
  private constructor(readonly scope: string, private state: LoyaltyState, private revision: number, readonly user: ServiceUser) {}
  static async open(scope: string, expectedUsername: string, demoStoreIds: readonly string[] = []): Promise<RemoteLoyaltyRepository> {
    session = await request<Session>('/session');
    if (session.user.username.toLowerCase() !== expectedUsername.trim().toLowerCase()) {
      await request('/session', 'DELETE'); session = null;
      throw new LoyaltyApiError('请使用当前系统账号登录会员数据服务。', 401);
    }
    const params = new URLSearchParams({ scope });
    for (const id of demoStoreIds) params.append('demoStore', id);
    const result = await request<{ state: LoyaltyState; revision: number }>('/state?' + params);
    return new RemoteLoyaltyRepository(scope, result.state, result.revision, session.user);
  }
  read(): LoyaltyState { return structuredClone(this.state); }
  async refresh(): Promise<LoyaltyState> { const result = await request<{ state: LoyaltyState; revision: number }>('/state?scope=' + encodeURIComponent(this.scope)); this.state = result.state; this.revision = result.revision; return this.read(); }
  async update(change: (draft: LoyaltyState) => void): Promise<LoyaltyState> {
    const draft = this.read(); change(draft);
    const result = await request<{ state: LoyaltyState; revision: number }>('/state', 'PUT', { scope: this.scope, revision: this.revision, state: draft });
    this.state = result.state; this.revision = result.revision; return this.read();
  }
  async command(action: 'publish' | 'stop' | 'execute', activityId: string, runKey = 'manual'): Promise<LoyaltyState> {
    const result = await request<{ state: LoyaltyState; revision: number }>('/activity-command', 'POST', { scope: this.scope, revision: this.revision, action, activityId, runKey });
    this.state = result.state; this.revision = result.revision; return this.read();
  }
  async grantPaidCard(grant: PaidCardGrantInput): Promise<LoyaltyState> {
    const result = await request<{ state: LoyaltyState; revision: number }>('/paid-card-grants', 'POST', { scope: this.scope, revision: this.revision, grant });
    this.state = result.state;
    this.revision = result.revision;
    return this.read();
  }
  async runs(activityId: string): Promise<ExecutionRow[]> { const result = await request<{ rows: ExecutionRow[] }>('/runs?scope=' + encodeURIComponent(this.scope) + '&activityId=' + encodeURIComponent(activityId)); return result.rows; }
  async upload(file: File): Promise<string> {
    const response = await fetch(PREFIX + '/media?scope=' + encodeURIComponent(this.scope), { method: 'POST', credentials: 'same-origin', headers: { 'content-type': file.type, ...(session ? { 'x-loyalty-csrf': session.csrf } : {}) }, body: file });
    const result = await response.json(); if (!response.ok) throw new LoyaltyApiError(result.error || '上传失败。', response.status); return String(result.url);
  }
}
