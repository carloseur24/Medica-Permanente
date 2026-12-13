import { translate as t } from '../i18n';

/**
 * Plain-language custody notices for healthcare professionals. The strings
 * live in `src/i18n/es.json` (`legal.custody*`); nothing is duplicated here.
 * No software vocabulary: no storage names, no encryption acronyms.
 */
export const CUSTODY_COPY = {
  get title() {
    return t('legal.custodyTitle');
  },
  get body() {
    return t('legal.custodyBody');
  },
  get recommendation() {
    return t('legal.custodyRecommendation');
  },
  get manualCta() {
    return t('legal.custodyManualCta');
  },
  get premiumAutoBackupCta() {
    return t('legal.custodyPremiumCta');
  },
};

export const FORBIDDEN_TECHNICAL_JARGON = [
  'indexeddb',
  'dexie',
  'localstorage',
  'caché',
  'cache',
  'blob',
  'ciphertext',
  'aes-256',
  'webauthn',
  'pbkdf2',
];
