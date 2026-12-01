import { emptyState, type LoyaltyState } from './domain';

/** Same scoped browser persistence contract used by native promotions; no cloud API side effects. */
export class LoyaltyRepository {
  private raw: string | null = null;
  private state: LoyaltyState;
  readonly key: string;
  constructor(scope: string, private storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
    this.key = 'booming-loyalty:v1:' + scope;
    this.raw = storage.getItem(this.key);
    this.state = this.raw === null ? emptyState() : JSON.parse(this.raw);
    this.state.paidPlans ??= []; this.state.paidCards ??= []; this.state.pricePlans ??= []; this.state.giftSettings ??= emptyState().giftSettings; this.state.marketingRecords ??= []; this.state.tierChanges ??= []; this.state.growthEntries ??= []; this.state.frequency ??= emptyState().frequency;
    if (this.state.version !== 1 || !Array.isArray(this.state.members) || !Array.isArray(this.state.segments) || !this.state.tierSettings || !this.state.pointsSettings || !Array.isArray(this.state.templates) || !Array.isArray(this.state.packages) || !Array.isArray(this.state.pointEntries)) throw Error('会员数据格式错误，请恢复有效备份；未覆盖原数据。');
  }
  read(): LoyaltyState { return structuredClone(this.state); }
  update(change: (draft: LoyaltyState) => void): LoyaltyState {
    if (this.storage.getItem(this.key) !== this.raw) throw Error('数据已在其他页面更新，请重新加载后再保存。');
    const next = this.read();
    change(next);
    const raw = JSON.stringify(next);
    this.storage.setItem(this.key, raw);
    this.raw = raw; this.state = next;
    return this.read();
  }
}
