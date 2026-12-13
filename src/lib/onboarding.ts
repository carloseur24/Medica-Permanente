/**
 * Remembers, permanently, that this device already went through onboarding.
 * The landing is a first-run experience: once the account exists it never
 * shows again, even if the vault metadata is wiped.
 */
const ONBOARDED_KEY = 'mp.onboarded.v1';

export function isOnboardingComplete(): boolean {
  try {
    return localStorage.getItem(ONBOARDED_KEY) === '1';
  } catch {
    return false;
  }
}

export function markOnboardingComplete(): void {
  try {
    localStorage.setItem(ONBOARDED_KEY, '1');
  } catch {
    // Storage unavailable: the vault metadata still gates the landing
  }
}
