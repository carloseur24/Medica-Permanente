import React, { useState } from 'react';
import { Gift, X } from './brandIcons';
import { useTranslation } from 'react-i18next';
import { BETA_MODE_UNLOCK_ALL, BETA_REWARD_MONTHS } from '../../templates/config';

interface BetaBannerProps {
  onOpenPlans: () => void;
}

/**
 * Second navbar: a full-bleed strip that sits flush under the fixed header and
 * scrolls with the page. The message is one short line (clamped to two) plus the
 * link to Cuenta, where the whole beta detail lives.
 */
export const BetaBanner: React.FC<BetaBannerProps> = ({ onOpenPlans }) => {
  const { t } = useTranslation();
  const [dismissed, setDismissed] = useState(false);

  if (!BETA_MODE_UNLOCK_ALL || dismissed) return null;

  return (
    <div className="no-print border-b border-accent bg-accent-soft">
      <div className="flex w-full items-center gap-2 px-4 py-2 text-sm text-ink sm:px-6">
        <Gift className="h-4 w-4 shrink-0 text-accent-ink" />
        <p className="line-clamp-2 min-w-0 flex-1 leading-snug">
          <span className="font-bold">{t('beta.bannerShort', { months: BETA_REWARD_MONTHS })}</span>{' '}
          <button
            type="button"
            onClick={onOpenPlans}
            className="font-semibold text-accent-ink underline-offset-2 hover:underline"
          >
            {t('beta.bannerCta')} →
          </button>
        </p>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={t('common.close')}
          className="rounded p-1 text-ink-muted hover:bg-subtle"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default BetaBanner;
