import type { VaultMetaRecord } from '../crypto/vault';

/** Name shown when a vault was created before it had a `vaultId`. */
export const UNKNOWN_VAULT_TAG = 'vlt_sin-id';

/**
 * The part of the name that identifies the vault. Kept in one place so a
 * downloaded copy and a Drive copy of the same vault are easy to match.
 */
export function vaultTag(meta?: Pick<VaultMetaRecord, 'vaultId'> | null): string {
  return meta?.vaultId?.trim() || UNKNOWN_VAULT_TAG;
}

function localDayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function localTimeKey(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}${minutes}`;
}

/** `respaldo-vlt_7k3m9q2p-2026-12-13-1529[-2].mpenc` inside Drive. */
export function driveBackupFileName(
  meta: Pick<VaultMetaRecord, 'vaultId'> | null | undefined,
  date: Date,
  sequence = 1
): string {
  const suffix = sequence > 1 ? `-${sequence}` : '';
  return `respaldo-${vaultTag(meta)}-${localDayKey(date)}-${localTimeKey(date)}${suffix}.mpenc`;
}

/** `medica-permanente-respaldo-vlt_7k3m9q2p-2026-12-13.mpenc` on download. */
export function localBackupFileName(
  meta: Pick<VaultMetaRecord, 'vaultId'> | null | undefined,
  date = new Date()
): string {
  return `medica-permanente-respaldo-${vaultTag(meta)}-${localDayKey(date)}.mpenc`;
}
