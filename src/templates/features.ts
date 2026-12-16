import type { LicenseTier } from '../types';
import { BETA_MODE_UNLOCK_ALL } from './config';

/**
 * Single catalogue of everything the product can do, with the tier that owns
 * it once Beta ends. Copy, plan cards and the feature matrix all read from
 * here so a feature cannot be promised in one place and limited in another.
 */
export type FeatureCategory =
  | 'clinical'
  | 'customization'
  | 'backup'
  | 'branding'
  | 'access'
  | 'commercial';

export type FeatureTier = 'free' | 'pro' | 'paid_addon';

export interface FeatureDefinition {
  id: string;
  category: FeatureCategory;
  tier: FeatureTier;
}

export const FEATURE_CATEGORIES: readonly FeatureCategory[] = [
  'clinical',
  'customization',
  'backup',
  'branding',
  'access',
  'commercial',
] as const;

export const FEATURE_CATALOG: readonly FeatureDefinition[] = [
  { id: 'patients', category: 'clinical', tier: 'free' },
  { id: 'histories', category: 'clinical', tier: 'free' },
  { id: 'builtinTemplates', category: 'clinical', tier: 'free' },
  { id: 'search', category: 'clinical', tier: 'free' },
  { id: 'pdfPrint', category: 'clinical', tier: 'free' },
  { id: 'medicalReport', category: 'clinical', tier: 'free' },
  { id: 'formats', category: 'customization', tier: 'free' },
  { id: 'formatLimit', category: 'customization', tier: 'free' },
  { id: 'sectionsPerHistory', category: 'customization', tier: 'free' },
  { id: 'hideReorder', category: 'customization', tier: 'free' },
  { id: 'unlimitedFormats', category: 'customization', tier: 'pro' },
  { id: 'unlimitedSections', category: 'customization', tier: 'pro' },
  { id: 'manualBackup', category: 'backup', tier: 'free' },
  { id: 'automaticBackup', category: 'backup', tier: 'pro' },
  { id: 'whiteSheet', category: 'branding', tier: 'free' },
  { id: 'watermarkPersonalization', category: 'branding', tier: 'pro' },
  { id: 'logoService', category: 'branding', tier: 'paid_addon' },
  { id: 'offline', category: 'access', tier: 'free' },
  { id: 'localEncryption', category: 'access', tier: 'free' },
  { id: 'recoveryKey', category: 'access', tier: 'free' },
  { id: 'quickUnlock', category: 'access', tier: 'free' },
  { id: 'themes', category: 'access', tier: 'free' },
  { id: 'noAds', category: 'commercial', tier: 'free' },
  { id: 'teamPlans', category: 'commercial', tier: 'pro' },
  { id: 'universityPlan', category: 'commercial', tier: 'pro' },
] as const;

/** Beta unlocks every capability; the values above are the post-beta policy. */
export function isFeatureUnlocked(
  feature: FeatureDefinition,
  tier: LicenseTier,
  betaMode = BETA_MODE_UNLOCK_ALL
): boolean {
  if (betaMode) return true;
  if (feature.tier === 'free') return true;
  if (feature.tier === 'paid_addon') return true; // purchasable separately
  return tier !== 'free';
}
