import type { LoyaltyState } from './domain';

export interface DemoRun {
  id: string;
  activityId: string;
  memberId: string;
  storeId: string;
  createdAt: string;
  couponId: string;
  pointEntryId: string;
}
export function buildDemoLoyaltyScenarios(storeIds: string[], at?: Date): { state: LoyaltyState; runs: DemoRun[] };
export function extendDemoLoyaltyScenarios(state: LoyaltyState, storeIds: string[], at: Date): void;
