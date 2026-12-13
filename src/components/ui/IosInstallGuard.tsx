import React, { useEffect, useState } from 'react';
import { Share, Smartphone, X } from './brandIcons';
import { useTranslation } from 'react-i18next';
import { IOS_INSTALL_WARNING_COPY, isIosNonStandaloneBrowser } from '../../legal/browserGuards';

interface IosInstallGuardProps {
  onOpenPlans?: () => void;
}

export const IosInstallGuard: React.FC<IosInstallGuardProps> = ({ onOpenPlans }) => {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    setVisible(
      isIosNonStandaloneBrowser(navigator.userAgent, standalone, navigator.maxTouchPoints ?? 0)
    );
  }, []);

  if (!visible) return null;

  return (
    <div className="no-print rounded border border-warn-line bg-warn-soft p-3 text-sm text-warn-ink">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <Smartphone className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0 space-y-1.5">
            <p className="font-bold">{IOS_INSTALL_WARNING_COPY.title}</p>
            <p className="leading-relaxed">{IOS_INSTALL_WARNING_COPY.body}</p>
            <div className="flex flex-wrap items-center gap-3 pt-0.5">
              <span className="inline-flex items-center gap-1 rounded border border-warn-line bg-surface px-2 py-1 font-semibold text-ink">
                <Share className="h-3.5 w-3.5 text-accent-ink" /> {t('iosInstall.shareStep')}
              </span>
              {onOpenPlans && (
                <button
                  type="button"
                  onClick={onOpenPlans}
                  className="font-semibold text-accent-ink hover:underline"
                >
                  {t('iosInstall.backupCta')}
                </button>
              )}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setVisible(false)}
          aria-label={IOS_INSTALL_WARNING_COPY.dismiss}
          className="rounded p-1 hover:bg-subtle"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default IosInstallGuard;
