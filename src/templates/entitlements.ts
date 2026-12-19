/**
 * What the free tier will be allowed to do with custom formats — stated once,
 * in one place, so the future paywall is a policy change rather than a hunt
 * through the UI.
 *
 * The rule, in prose:
 *  - **Free can shape its history.** A free account builds formats on top of
 *    Optometría or Medicina General, hides or reorders any section except the
 *    mandatory consent block. Nothing is deleted: hiding is reversible.
 *  - **Free allows 3 own sections per history (and per format).** Pro removes
 *    that cap. `canAddModule` delegates to `canAddExtension` so the arithmetic
 *    lives in exactly one function in `./config`.
 *  - **Free allows 3 custom formats.** Pro has unlimited formats. On a
 *    downgrade, formats above the limit are locked for new histories, never
 *    deleted, and their existing histories remain readable, printable and
 *    editable through `getLockedFormatIds`.
 *
 * Today none of this is enforced. `BETA_MODE_UNLOCK_ALL` is `true`, so every
 * function here returns `true` and the builder ships fully unlocked with no
 * "Pro" badges and no dead controls. The policy is *documented, not enforced*:
 * when the commercial version launches, flipping that single flag in
 * `./config` is the only required change — the decision points already call
 * these functions, so the locks appear everywhere at once.
 *
 * This module is pure: it imports types and the config constants only, with no
 * React, no hooks and no Dexie, so it can be read from the UI, from settings
 * copy and from tests without dragging a runtime dependency along.
 */
import type { CustomFormat, LicenseTier } from '../types';
import {
  BETA_MODE_UNLOCK_ALL,
  canAddExtension,
  isPaidTier,
  MAX_FREE_EXTENSIONS,
} from './config';

/**
 * Custom formats a free account may create once Beta ends. Existing formats
 * over this number are never deleted: they are locked for new histories while
 * their histories stay readable, printable and editable.
 */
export const MAX_FREE_FORMATS = 3;

export interface CanHideSectionParams {
  /** Section the doctor wants to hide — a base section id, never a module id. */
  sectionId: string;
  /** Ids the base may never lose; see `getRequiredSectionIds` in `./customFormats`. */
  requiredSectionIds: string[];
  tier: LicenseTier;
  betaMode?: boolean;
}

export interface CanAddModuleParams {
  /** Modules already on this format, which is the count the allowance compares. */
  existingCount: number;
  tier: LicenseTier;
  /** Free allowance override; defaults to `MAX_FREE_EXTENSIONS`. */
  freeLimit?: number;
  betaMode?: boolean;
}

export interface CanCreateFormatParams {
  /** Formats already saved on this account. */
  existingCount: number;
  tier: LicenseTier;
  /** Free allowance override; defaults to `MAX_FREE_FORMATS`. */
  freeFormatsAllowed?: number;
  betaMode?: boolean;
}

/**
 * Decides whether a section may be hidden. Every section except the mandatory
 * consent block can be hidden or reordered on every tier; the consent block is
 * never removed, so no history can lose its informed consent.
 */
export function canHideSection(params: CanHideSectionParams): boolean {
  const { sectionId, requiredSectionIds } = params;
  return !requiredSectionIds.includes(sectionId);
}

/**
 * Decides whether another module may be added to a format.
 *
 * This is the same allowance as adding a custom field extension, so it defers
 * to `canAddExtension` instead of repeating the arithmetic. While Beta is on
 * the answer is always `true`: the rule is documented, not enforced.
 */
export function canAddModule(params: CanAddModuleParams): boolean {
  const {
    existingCount,
    tier,
    freeLimit = MAX_FREE_EXTENSIONS,
    betaMode = BETA_MODE_UNLOCK_ALL,
  } = params;
  if (betaMode) return true;
  return canAddExtension(existingCount, tier, freeLimit, betaMode);
}

/**
 * Decides whether another custom format may be created.
 *
 * While Beta is on the answer is always `true` (unlimited named formats). Once
 * the flag is off, a paid tier is unlimited and a free account may hold
 * `MAX_FREE_FORMATS` — the base it chose. The rule is documented, not enforced
 * today.
 */
export function canCreateFormat(params: CanCreateFormatParams): boolean {
  const {
    existingCount,
    tier,
    freeFormatsAllowed = MAX_FREE_FORMATS,
    betaMode = BETA_MODE_UNLOCK_ALL,
  } = params;
  if (betaMode) return true;
  if (isPaidTier(tier)) return true;
  return existingCount < freeFormatsAllowed;
}

/**
 * Formats above the free allowance (oldest three survive) are locked for new
 * histories on a downgraded/free account, but their rows and histories are
 * never removed or hidden from the patient record.
 */
export function getLockedFormatIds(
  formats: CustomFormat[],
  tier: LicenseTier,
  freeFormatsAllowed = MAX_FREE_FORMATS,
  betaMode = BETA_MODE_UNLOCK_ALL
): string[] {
  if (betaMode || isPaidTier(tier)) return [];
  const ordered = [...formats].sort((a, b) => {
    const byDate = a.createdAt.localeCompare(b.createdAt);
    return byDate !== 0 ? byDate : a.id.localeCompare(b.id);
  });
  return ordered.slice(freeFormatsAllowed).map((format) => format.id);
}
