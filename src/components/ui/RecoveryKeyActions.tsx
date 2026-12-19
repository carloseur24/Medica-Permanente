import React, { useState } from 'react';
import { CloudUpload, Download } from './brandIcons';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { describeDriveError, saveRecoveryKeyToDrive } from '../../lib/googleDrive';
import { requestDriveRestoreCheck } from '../../lib/driveRestore';
import { downloadRecoveryFile } from '../../lib/recoveryKeyFile';

interface RecoveryKeyActionsProps {
  recoveryKey: string;
  onStored?: () => void | Promise<void>;
  /** First Google connection: look for an existing consultorio afterwards. */
  detectExistingVault?: boolean;
}

/**
 * The only two doors for the recovery key. The key itself is never rendered,
 * so nobody can photograph it off the screen.
 */
export const RecoveryKeyActions: React.FC<RecoveryKeyActionsProps> = ({
  recoveryKey,
  onStored,
  detectExistingVault = false,
}) => {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);

  const handleDownload = () => {
    downloadRecoveryFile(recoveryKey);
    toast.success(t('toast.recoveryDownloaded'));
    onStored?.();
  };

  const handleDrive = async () => {
    setBusy(true);
    try {
      await saveRecoveryKeyToDrive(recoveryKey);
      toast.success(t('toast.recoveryInDrive'));
      await onStored?.();
      if (detectExistingVault) requestDriveRestoreCheck('interactive');
    } catch (error) {
      const { key, level } = describeDriveError(error);
      if (level === 'message') toast.message(t(key));
      else toast.error(t(key));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <button type="button" onClick={handleDownload} className="btn btn-secondary text-sm">
        <Download className="h-4 w-4" /> {t('onboarding.recovery.download')}
      </button>
      <button
        type="button"
        onClick={handleDrive}
        disabled={busy}
        className="btn btn-secondary text-sm disabled:opacity-60"
      >
        <CloudUpload className="h-4 w-4" />
        <span className="sm:hidden">
          {busy ? t('onboarding.recovery.driveSavingShort') : t('onboarding.recovery.driveShort')}
        </span>
        <span className="hidden sm:inline">
          {busy ? t('onboarding.recovery.driveSaving') : t('onboarding.recovery.drive')}
        </span>
      </button>
    </div>
  );
};

export default RecoveryKeyActions;
