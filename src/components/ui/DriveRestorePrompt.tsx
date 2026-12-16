import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { restoreEncryptedBackup } from '../../db/dexie';
import { subscribeDriveRestore, takeDriveRestoreCheck } from '../../lib/driveRestore';
import { findLatestBackup, type DriveBackupFound } from '../../lib/googleDrive';
import { clearSession } from '../../lib/session';
import { Dialog } from './Dialog';
import { CloudUpload, ShieldCheck } from './brandIcons';

/**
 * Onboarding-only restore check. It runs once, right after the doctor stores
 * the recovery key in their own Google Drive, and looks for an existing
 * consultorio to import into the vault that was just created.
 *
 * It is intentionally not mounted after onboarding: the Settings screen and
 * later app opens must not offer this again.
 */
export const DriveRestorePrompt: React.FC = () => {
  const { t } = useTranslation();
  const [found, setFound] = useState<DriveBackupFound | null>(null);
  const [busy, setBusy] = useState(false);
  const checking = useRef(false);
  const foundRef = useRef<DriveBackupFound | null>(null);
  foundRef.current = found;

  const check = useCallback(async () => {
    if (checking.current || foundRef.current) return;
    checking.current = true;
    try {
      const result = await findLatestBackup('interactive');
      if (result) setFound(result);
    } catch {
      // The key was already stored; a failed optional check stays silent.
    } finally {
      checking.current = false;
    }
  }, []);

  useEffect(
    () =>
      subscribeDriveRestore(() => {
        takeDriveRestoreCheck();
        void check();
      }),
    [check]
  );

  const close = () => {
    if (!busy) setFound(null);
  };

  const handleRestore = async () => {
    if (!found || busy) return;
    setBusy(true);
    try {
      await restoreEncryptedBackup(found.raw);
      clearSession();
      // A full reload drops every in-memory key and query. The lock screen then
      // reads the restored vault and asks for its PIN or recovery key.
      window.location.reload();
    } catch {
      toast.error(t('toast.driveRestoreFailed'));
      setBusy(false);
    }
  };

  if (!found) return null;

  return (
    <Dialog
      title={t('settings.backup.restoreTitle')}
      titleId="drive-restore-title"
      onClose={close}
      closeLabel={t('common.cancel')}
      icon={<CloudUpload className="h-4 w-4" />}
      variant="info"
      footer={
        <>
          <button
            type="button"
            onClick={close}
            disabled={busy}
            className="btn btn-secondary text-sm disabled:opacity-60"
          >
            {t('settings.backup.restoreLater')}
          </button>
          <button
            type="button"
            onClick={handleRestore}
            disabled={busy}
            className="btn btn-primary text-sm disabled:opacity-60"
          >
            {busy ? t('settings.backup.restoreBusy') : t('settings.backup.restoreOpen')}
          </button>
        </>
      }
    >
      <p>{t('settings.backup.restoreBody', { count: found.summary.patients })}</p>
      <p className="flex items-start gap-2 rounded border border-line bg-muted p-3">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ok" />
        <span>{t('settings.backup.restoreKey')}</span>
      </p>
    </Dialog>
  );
};

export default DriveRestorePrompt;
