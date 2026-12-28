export type AccountStatus = 'active' | 'suspended' | 'banned' | 'pending_deletion';

export interface User {
  id: string;
  githubId: string;
  email: string;
  name: string;
  canAdvertise: boolean;
  isAdmin: boolean;
  status: AccountStatus;
  isBanned: boolean;
}

export interface Wallet {
  availableBalance: number;
  pendingBalance: number;
  lockedBalance: number;
  currency: string;
}

export interface RuntimeTimingConfig {
  readonly visibilityMs: number;
  readonly cooldownMs: number;
  readonly idleTimeoutMs?: number;
  readonly rotationIntervalMs: number;
  readonly version: string;
  readonly cacheTtlMs: number;
}
