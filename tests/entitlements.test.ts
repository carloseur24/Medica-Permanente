import { describe, expect, it } from 'vitest';
import { BETA_MODE_UNLOCK_ALL, MAX_FREE_EXTENSIONS } from '../src/templates/config';
import {
  canAddModule,
  canCreateFormat,
  canHideSection,
  getLockedFormatIds,
  MAX_FREE_FORMATS,
} from '../src/templates/entitlements';
import { getRequiredSectionIds } from '../src/templates/customFormats';
import { GENERAL_MEDICINE_TEMPLATE } from '../src/templates/generalMedicine';
import { OPTOMETRY_MASTER_TEMPLATE } from '../src/templates/optometry';
import type { LicenseTier } from '../src/types';

const PAID_TIERS: LicenseTier[] = ['pro_monthly', 'lifetime', 'university', 'team_5', 'team_10', 'team_20'];

const REQUIRED = getRequiredSectionIds(GENERAL_MEDICINE_TEMPLATE);
const OPTIONAL = GENERAL_MEDICINE_TEMPLATE.sections
  .map((section) => section.id)
  .filter((id) => !REQUIRED.includes(id));

describe('Entitlements — Beta is fully unlocked', () => {
  it('the shipped flag is on and both allowances are the documented numbers', () => {
    expect(BETA_MODE_UNLOCK_ALL).toBe(true);
    expect(MAX_FREE_FORMATS).toBe(3);
    expect(MAX_FREE_EXTENSIONS).toBe(3);
  });

  it('the consent block is never hideable, even while beta is on', () => {
    for (const sectionId of REQUIRED) {
      expect(
        canHideSection({ sectionId, requiredSectionIds: REQUIRED, tier: 'free' })
      ).toBe(false);
      expect(
        canHideSection({ sectionId, requiredSectionIds: REQUIRED, tier: 'free', betaMode: true })
      ).toBe(false);
    }
  });

  it('with the flag on, a free tier may add unlimited modules', () => {
    for (const existingCount of [0, MAX_FREE_EXTENSIONS, MAX_FREE_EXTENSIONS + 1, 500]) {
      expect(canAddModule({ existingCount, tier: 'free' })).toBe(true);
      expect(canAddModule({ existingCount, tier: 'free', betaMode: true })).toBe(true);
    }
  });

  it('with the flag on, a free tier may create unlimited formats', () => {
    for (const existingCount of [0, MAX_FREE_FORMATS, MAX_FREE_FORMATS + 10, 100]) {
      expect(canCreateFormat({ existingCount, tier: 'free' })).toBe(true);
      expect(canCreateFormat({ existingCount, tier: 'free', betaMode: true })).toBe(true);
    }
  });
});

describe('Entitlements — documented paywall (flag off)', () => {
  it('free cannot hide the consent block, but can hide any other one', () => {
    for (const base of [GENERAL_MEDICINE_TEMPLATE, OPTOMETRY_MASTER_TEMPLATE]) {
      const required = getRequiredSectionIds(base);
      const optional = base.sections
        .map((section) => section.id)
        .filter((id) => !required.includes(id));

      for (const sectionId of required) {
        expect(
          canHideSection({
            sectionId,
            requiredSectionIds: required,
            tier: 'free',
            betaMode: false,
          })
        ).toBe(false);
      }
      for (const sectionId of optional) {
        expect(
          canHideSection({
            sectionId,
            requiredSectionIds: required,
            tier: 'free',
            betaMode: false,
          })
        ).toBe(true);
      }
    }
  });

  it('unknown ids are not required, so a free tier may hide them', () => {
    expect(
      canHideSection({
        sectionId: 'ghost_section',
        requiredSectionIds: REQUIRED,
        tier: 'free',
        betaMode: false,
      })
    ).toBe(true);
  });

  it('paid tiers also keep the consent block protected', () => {
    for (const tier of PAID_TIERS) {
      for (const sectionId of REQUIRED) {
        expect(
          canHideSection({
            sectionId,
            requiredSectionIds: REQUIRED,
            tier,
            betaMode: false,
          })
        ).toBe(false);
      }
    }
  });

  it('free cannot exceed MAX_FREE_EXTENSIONS modules; paid can add past it', () => {
    expect(
      canAddModule({ existingCount: 0, tier: 'free', betaMode: false })
    ).toBe(true);
    expect(
      canAddModule({
        existingCount: MAX_FREE_EXTENSIONS - 1,
        tier: 'free',
        betaMode: false,
      })
    ).toBe(true);
    expect(
      canAddModule({
        existingCount: MAX_FREE_EXTENSIONS,
        tier: 'free',
        betaMode: false,
      })
    ).toBe(false);
    expect(
      canAddModule({
        existingCount: MAX_FREE_EXTENSIONS + 50,
        tier: 'free',
        betaMode: false,
      })
    ).toBe(false);

    for (const tier of PAID_TIERS) {
      expect(
        canAddModule({
          existingCount: MAX_FREE_EXTENSIONS + 50,
          tier,
          betaMode: false,
        })
      ).toBe(true);
    }
  });

  it('the module allowance honours a freeLimit override', () => {
    expect(
      canAddModule({ existingCount: 2, tier: 'free', freeLimit: 3, betaMode: false })
    ).toBe(true);
    expect(
      canAddModule({ existingCount: 3, tier: 'free', freeLimit: 3, betaMode: false })
    ).toBe(false);
  });

  it('free may keep three formats; a fourth is paid', () => {
    expect(
      canCreateFormat({ existingCount: 0, tier: 'free', betaMode: false })
    ).toBe(true);
    expect(
      canCreateFormat({ existingCount: MAX_FREE_FORMATS - 1, tier: 'free', betaMode: false })
    ).toBe(true);
    expect(
      canCreateFormat({ existingCount: MAX_FREE_FORMATS, tier: 'free', betaMode: false })
    ).toBe(false);
    expect(
      canCreateFormat({ existingCount: MAX_FREE_FORMATS + 5, tier: 'free', betaMode: false })
    ).toBe(false);

    for (const tier of PAID_TIERS) {
      expect(
        canCreateFormat({ existingCount: 100, tier, betaMode: false })
      ).toBe(true);
    }
  });

  it('the format allowance honours a freeFormatsAllowed override', () => {
    expect(
      canCreateFormat({
        existingCount: 2,
        tier: 'free',
        freeFormatsAllowed: 3,
        betaMode: false,
      })
    ).toBe(true);
    expect(
      canCreateFormat({
        existingCount: 3,
        tier: 'free',
        freeFormatsAllowed: 3,
        betaMode: false,
      })
    ).toBe(false);
  });

  it('flipping the flag changes quota answers, while consent stays protected', () => {
    const addBeyondLimit = (betaMode: boolean) =>
      canAddModule({
        existingCount: MAX_FREE_EXTENSIONS,
        tier: 'free',
        betaMode,
      });
    const fourthFormat = (betaMode: boolean) =>
      canCreateFormat({ existingCount: MAX_FREE_FORMATS, tier: 'free', betaMode });

    expect(addBeyondLimit(true)).toBe(true);
    expect(addBeyondLimit(false)).toBe(false);
    expect(fourthFormat(true)).toBe(true);
    expect(fourthFormat(false)).toBe(false);
    expect(
      canHideSection({
        sectionId: REQUIRED[0],
        requiredSectionIds: REQUIRED,
        tier: 'free',
        betaMode: true,
      })
    ).toBe(false);
  });

  it('formats above the free limit are locked, never deleted, on downgrade', () => {
    const formats = Array.from({ length: 5 }, (_, index) => ({
      id: `fmt_${index}`,
      name: `Formato ${index}`,
      baseTemplateId: GENERAL_MEDICINE_TEMPLATE.id,
      hiddenSectionIds: [],
      sectionOrder: [],
      createdAt: `2026-01-0${index + 1}T00:00:00.000Z`,
      updatedAt: `2026-01-0${index + 1}T00:00:00.000Z`,
    }));
    expect(getLockedFormatIds(formats, 'free', MAX_FREE_FORMATS, false)).toEqual([
      'fmt_3',
      'fmt_4',
    ]);
    expect(getLockedFormatIds(formats, 'pro_monthly', MAX_FREE_FORMATS, false)).toEqual([]);
    expect(getLockedFormatIds(formats, 'free', MAX_FREE_FORMATS, true)).toEqual([]);
  });

  it('optional sections stay hideable on free even with the flag off — the rule is not a wall', () => {
    expect(OPTIONAL.length).toBeGreaterThan(0);
    for (const sectionId of OPTIONAL) {
      expect(
        canHideSection({
          sectionId,
          requiredSectionIds: REQUIRED,
          tier: 'free',
          betaMode: false,
        })
      ).toBe(true);
    }
  });
});
