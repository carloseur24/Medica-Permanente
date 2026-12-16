import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { getDriveState, getDueBackups, saveBackupToDrive } from '../../lib/googleDrive';
import { isAutomationAllowed, BETA_MODE_UNLOCK_ALL } from '../../templates/config';
import type { LicenseTier } from '../../types';

interface DriveAutoBackupProps {
  ready: boolean;
  tier?: LicenseTier;
}

/**
 * Automatic Drive backup: included for every tier during Beta, Pro-only once
 * the paywall is active (`isAutomationAllowed`). Manual backup stays free.
 * Three backups a day six hours apart once Drive is connected; opening the app
 * catches up any owed slots, never past the daily cap.
 *
 * Failures stay silent: a doctor opening the app offline must never see an
 * error. Anything still owed is retried on the next visit.
 */
export const DriveAutoBackup: React.FC<DriveAutoBackupProps> = ({ ready, tier = 'free' }) => {
  const { t } = useTranslation();
  const running = useRef(false);

  useEffect(() => {
    if (!BETA_MODE_UNLOCK_ALL && !isAutomationAllowed(tier)) return;
    if (!ready || running.current) return;
    const due = getDueBackups(getDriveState());
    if (due <= 0) return;

    let active = true;
    let stored = 0;
    running.current = true;

    const run = async () => {
      try {
        for (let index = 0; index < due; index += 1) {
          await saveBackupToDrive('silent');
          stored += 1;
        }
      } catch {
        // Stop the catch-up: whatever is still owed is retried next visit.
      } finally {
        running.current = false;
        if (active && stored > 0) toast.success(t('toast.driveAutoDone'));
      }
    };

    void run();

    return () => {
      active = false;
    };
  }, [ready, t, tier]);

  return null;
};

export default DriveAutoBackup;
