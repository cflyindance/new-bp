import type { LoyaltyState, MarketingRecord } from './domain';

export interface EngineScope {
  key: string;
  tenant: string;
  stores: readonly string[];
}

interface StateRevision {
  state: LoyaltyState;
  revision: number;
}

export interface DeliveryHistory {
  activity_id: string;
  created_at: string;
  reward_json: string;
}

export interface EngineStorage {
  transaction<T>(work: () => T): T;
  readScope(key: string, tenant: string, fallback: () => LoyaltyState): StateRevision;
  writeScope(key: string, tenant: string, state: LoyaltyState, revision: number, actor: string, action: string): StateRevision;
  findRun(key: string, activityId: string, runKey: string): { result_json: string } | undefined;
  successfulDeliveries(key: string, activityId: string | null, memberId: string): DeliveryHistory[];
  countSuccessfulActivityDeliveries(key: string, activityId: string): number;
  recordDelivery(id: string, key: string, activityId: string, memberId: string, runId: string, status: string, reason: string, reward: string, createdAt: string): void;
  recordRun(id: string, key: string, activityId: string, runKey: string, status: string, result: string, createdAt: string): void;
}

export function localParts(at: Date, timeZone?: string): { date: string; time: string };
export function isScheduled(record: MarketingRecord): boolean;
export function isScheduledDue(record: MarketingRecord, at: Date): boolean;
export function nextScheduledAt(record: MarketingRecord, after: Date): string;

export class LoyaltyEngine {
  constructor(storage: EngineStorage, options?: { clock?: () => Date });
  publish(scope: EngineScope, activityId: string, revision: number, actor: string): StateRevision;
  execute(scope: EngineScope, activityId: string, runKey: string, actor?: string, memberIds?: string[], tierId?: string): unknown;
}
