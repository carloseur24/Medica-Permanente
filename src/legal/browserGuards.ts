import { translate as t } from '../i18n';

/**
 * Detects iOS / iPadOS browsers running outside standalone Home Screen mode,
 * where Safari may evict local site data after 7 days of inactivity.
 */
export function isIosNonStandaloneBrowser(
  userAgent?: string,
  isStandalone?: boolean,
  maxTouchPoints = 0
): boolean {
  if (isStandalone) return false;
  const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const isIosDevice =
    /iPad|iPhone|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1);
  return isIosDevice;
}

export const IOS_INSTALL_WARNING_COPY = {
  get title() {
    return t('iosInstall.title');
  },
  get body() {
    return t('iosInstall.body');
  },
  get dismiss() {
    return t('iosInstall.dismiss');
  },
  get shareStep() {
    return t('iosInstall.shareStep');
  },
  get backupCta() {
    return t('iosInstall.backupCta');
  },
};
