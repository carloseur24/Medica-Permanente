import { translate } from '../i18n';

/**
 * The recovery key never sits on screen: it travels straight to the doctor's
 * device (download) or to their own Drive (upload).
 */
export function recoveryKeyFileName(): string {
  return translate('onboarding.recovery.fileName');
}

export function buildRecoveryFileText(recoveryKey: string): string {
  return [
    translate('onboarding.recovery.fileTitle'),
    '',
    translate('onboarding.recovery.fileBody'),
    translate('onboarding.recovery.fileHint'),
    '',
    `${translate('onboarding.recovery.fileKeyLabel')}: ${recoveryKey}`,
    '',
    `${translate('onboarding.recovery.fileCreatedLabel')}: ${new Date().toLocaleDateString()}`,
  ].join('\n');
}

export function downloadRecoveryFile(recoveryKey: string): void {
  const blob = new Blob([buildRecoveryFileText(recoveryKey)], {
    type: 'text/plain;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = recoveryKeyFileName();
  link.click();
  URL.revokeObjectURL(url);
}
