import type { LicenseTier } from '../types';

/**
 * One decision: Beta is unlocked, and the paywall is written down but dormant.
 *
 * `BETA_MODE_UNLOCK_ALL` is the single switch that separates the two worlds, so
 * there is never a half-locked product:
 * - `true` (today): every feature, module and format is unlocked with zero
 *   limits during Beta. No control is disabled, no "Pro" badge is shown, and
 *   the paywall only exists as prose in `./entitlements`.
 * - `false`: Free vs. Pro / Lifetime / Team gating goes live everywhere at once,
 *   because every decision point already calls `canAddExtension`,
 *   `getRemainingFreeExtensions` or the policy functions in `./entitlements`.
 *
 * The future paywall, in one sentence: free keeps the built-in bases, can hide
 * and reorder sections, keeps up to `MAX_FREE_EXTENSIONS` own sections per
 * history, up to `MAX_FREE_FORMATS` custom formats (in `./entitlements`), and
 * a plain white sheet; Pro adds unlimited formats/sections, automatic Drive
 * backup, watermark personalization and the included logo service.
 *
 * **To activate it later, and this is the whole change:**
 * 1. Flip this flag to `false`.
 * 2. Confirm the two allowances — `MAX_FREE_EXTENSIONS` below and
 *    `MAX_FREE_FORMATS` in `./entitlements` — match the published plan copy.
 * 3. Run `npm run verify` and the test suite; the policy tests already exercise
 *    both sides of this flag, so no new code should be needed.
 *
 * Nothing else may read the environment for this: the switch lives here so the
 * whole product flips together and is reversible in one line.
 */
export const BETA_MODE_UNLOCK_ALL = true;

/** Reward granted to every beta tester once the commercial version launches. */
export const BETA_REWARD_MONTHS = 3;

/**
 * Free-tier allowance once Beta ends: at most 3 own sections per history (and
 * per format when a module is made permanent). Pro has no cap.
 */
export const MAX_FREE_EXTENSIONS = 3;

/** Paid means anything other than `free`; there is no partial tier here. */
export function isPaidTier(tier: LicenseTier): boolean {
  return tier !== 'free';
}

/**
 * Decides whether another custom field extension (equivalently, another module
 * on a custom format) fits the free allowance. Beta unlocks it outright.
 */
export function canAddExtension(
  currentCount: number,
  tier: LicenseTier,
  freeLimit = MAX_FREE_EXTENSIONS,
  betaMode = BETA_MODE_UNLOCK_ALL
): boolean {
  if (betaMode || isPaidTier(tier)) return true;
  return currentCount < freeLimit;
}

/**
 * Remaining extension slots for the UI copy. `beta_unlimited` and `unlimited`
 * are sentinel strings, not numbers: while Beta is on the builder must not show
 * a remaining-count, because there is no count to show.
 */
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

/** Custom watermark/logo personalization is a Pro feature once Beta ends. */
export function canCustomizeWatermark(
  tier: LicenseTier,
  betaMode = BETA_MODE_UNLOCK_ALL
): boolean {
  return betaMode || isPaidTier(tier);
}
