import React, { useEffect, useState } from 'react';
import { Share, Smartphone, X } from './brandIcons';
import { useTranslation } from 'react-i18next';
import {
  canPromptInstall,
  dismissInstall,
  isInstallDismissed,
  isIosDevice,
  isStandaloneMode,
  promptInstall,
  subscribeInstallPrompt,
} from '../../lib/installPrompt';

interface InstallBannerProps {
  onOpenTips?: () => void;
}

/**
 * Explicit install invitation shown at the top of the patients page. It is
 * dismissible; after dismissal the doctor can always find the guide again in
 * Configuración → Consejos or in the browser menu.
 */
export const InstallBanner: React.FC<InstallBannerProps> = ({ onOpenTips }) => {
  const { t } = useTranslation();
  const [promptAvailable, setPromptAvailable] = useState(canPromptInstall());
  const [dismissed, setDismissed] = useState(isInstallDismissed());
  const [installed, setInstalled] = useState(isStandaloneMode());

  useEffect(
    () =>
      subscribeInstallPrompt(() => {
        setPromptAvailable(canPromptInstall());
        setInstalled(isStandaloneMode());
      }),
    []
  );

  if (installed || dismissed) return null;

  const ios = isIosDevice();

  const handleInstall = async () => {
    const outcome = await promptInstall();
    if (outcome === 'accepted') setInstalled(true);
  };

  const handleDismiss = () => {
    dismissInstall();
    setDismissed(true);
  };

  return (
    <section className="no-print rounded-md border border-accent bg-accent-soft p-3 text-sm text-ink">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-accent-ink" />
          <div className="min-w-0 space-y-1.5">
            <p className="font-bold">{t('install.bannerTitle')}</p>
            <p className="text-base leading-relaxed text-ink-soft">{t('install.bannerBody')}</p>
            {ios ? (
              <p className="inline-flex flex-wrap items-center gap-1.5 rounded border border-accent bg-surface px-2 py-1 font-semibold text-ink">
                <Share className="h-3.5 w-3.5 text-accent-ink" />
                {t('install.iosSteps')}
              </p>
            ) : promptAvailable ? (
              <button type="button" onClick={() => void handleInstall()} className="btn btn-primary text-sm">
                {t('install.installNow')}
              </button>
            ) : (
              <p className="text-base text-ink-soft">{t('install.browserSteps')}</p>
            )}
            {onOpenTips && (
              <button
                type="button"
                onClick={onOpenTips}
                className="text-sm font-semibold text-accent-ink hover:underline"
              >
                {t('install.guideCta')}
              </button>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t('install.dismissAria')}
          className="grid h-10 w-10 shrink-0 place-items-center rounded text-ink-muted hover:bg-subtle"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
};

export default InstallBanner;
