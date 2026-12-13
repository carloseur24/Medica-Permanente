import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { getDriveState, getDueBackups, saveBackupToDrive } from '../../lib/googleDrive';

interface DriveAutoBackupProps {
  ready: boolean;
}

/**
 * Every doctor, free or Pro, gets three backups a day six hours apart once
 * Drive is connected. On every app open it checks how many 6-hour slots have
 * passed and catches up (never past the 3-per-day cap).
 *
 * Failures stay silent: a doctor opening the app offline must never see an
 * error. Anything still owed is retried on the next visit.
 */
export const DriveAutoBackup: React.FC<DriveAutoBackupProps> = ({ ready }) => {
  const { t } = useTranslation();
  const running = useRef(false);

  useEffect(() => {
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
  }, [ready, t]);

  return null;
};

export default DriveAutoBackup;
