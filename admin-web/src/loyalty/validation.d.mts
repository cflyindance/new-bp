import type { LoyaltyState } from './domain';

export function validateState(state: LoyaltyState, scope: { stores: readonly string[] }, previous?: LoyaltyState): LoyaltyState;
export function assertSnapshotChanges(state: LoyaltyState, previous: LoyaltyState, scope: { stores: readonly string[] }, at?: Date): void;
