import type { LicenseTier } from '../types';

/**
 * Beta validation switch:
 * - true: all features and extensions are unlocked with zero limits during Beta.
 * - false: activates Free vs. Pro / Lifetime / Team gating in production.
 */
export const BETA_MODE_UNLOCK_ALL = true;

/** Reward granted to every beta tester once the commercial version launches. */
export const BETA_REWARD_MONTHS = 3;

/**
 * Configurable free-tier custom extension limit once Beta ends.
 * Default is 5 (easily tunable to 10 after validation).
 */
export const MAX_FREE_EXTENSIONS = 5;

export function isPaidTier(tier: LicenseTier): boolean {
  return tier !== 'free';
}

export function canAddExtension(
  currentCount: number,
  tier: LicenseTier,
  freeLimit = MAX_FREE_EXTENSIONS,
  betaMode = BETA_MODE_UNLOCK_ALL
): boolean {
  if (betaMode || isPaidTier(tier)) return true;
  return currentCount < freeLimit;
}

export function getRemainingFreeExtensions(
  currentCount: number,
  tier: LicenseTier,
  freeLimit = MAX_FREE_EXTENSIONS,
  betaMode = BETA_MODE_UNLOCK_ALL
): number | 'unlimited' | 'beta_unlimited' {
  if (betaMode) return 'beta_unlimited';
  if (isPaidTier(tier)) return 'unlimited';
  return Math.max(0, freeLimit - currentCount);
}

export function isAutomationAllowed(
  tier: LicenseTier,
  betaMode = BETA_MODE_UNLOCK_ALL
): boolean {
  return betaMode || isPaidTier(tier);
}
