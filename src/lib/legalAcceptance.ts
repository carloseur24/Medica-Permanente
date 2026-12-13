/**
 * Records that the doctor accepted the published legal documents.
 *
 * This is deliberately tiny and dependency-free: it runs before the vault
 * exists, stores nothing that identifies anybody, and never throws. When the
 * browser refuses to store the record (private mode, full quota) the check
 * fails closed — the acceptance screen shows again — because a consent we
 * cannot prove we kept is not a consent we can claim.
 *
 * `LEGAL_VERSION` is the date printed in the header of the documents in
 * `docs/lawMark/`. Bumping it makes every older acceptance invalid, so the
 * doctor is asked again the next time onboarding starts. Retrofitting that
 * behaviour later is how consent records stop being worth anything.
 */
export const LEGAL_VERSION = '2026-12-13';

const STORAGE_KEY = 'mp.legal.v1';

interface LegalAcceptanceRecord {
  politica: string;
  terminos: string;
  aceptado: string;
}

/** True only when a record exists and it covers the current version. */
export function hasAcceptedLegal(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== 'object') return false;
    const record = parsed as Partial<LegalAcceptanceRecord>;
    return record.politica === LEGAL_VERSION && record.terminos === LEGAL_VERSION;
  } catch {
    // Unreadable or unavailable: treat it as not accepted.
    return false;
  }
}

/** Stores the acceptance for the current version. Never throws. */
export function acceptLegal(): void {
  const record: LegalAcceptanceRecord = {
    politica: LEGAL_VERSION,
    terminos: LEGAL_VERSION,
    aceptado: new Date().toISOString(),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Storage unavailable: the screen simply appears again next time.
  }
}
