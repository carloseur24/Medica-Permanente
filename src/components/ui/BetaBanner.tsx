import React, { useState } from 'react';
import { Gift, Sparkles, X } from 'lucide-react';
import { BETA_MODE_UNLOCK_ALL } from '../../templates/config';
import { BETA_PROGRAM_COPY } from '../../legal/betaNotice';

interface BetaBannerProps {
  onOpenPlans: () => void;
}

export const BetaBanner: React.FC<BetaBannerProps> = ({ onOpenPlans }) => {
  const [dismissed, setDismissed] = useState(false);

  if (!BETA_MODE_UNLOCK_ALL || dismissed) return null;

  return (
    <div className="no-print mb-4 rounded-xl border border-indigo-200 bg-indigo-50/90 p-3.5 text-xs text-indigo-950 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <Gift className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white">
                {BETA_PROGRAM_COPY.badge}
              </span>
              <span className="font-bold text-indigo-950">{BETA_PROGRAM_COPY.bannerTitle}</span>
            </div>
            <p className="leading-relaxed text-indigo-900">{BETA_PROGRAM_COPY.bannerBody}</p>
            <button
              type="button"
              onClick={onOpenPlans}
              className="mt-1 inline-flex items-center gap-1 font-semibold text-indigo-700 hover:underline"
            >
              <Sparkles className="h-3.5 w-3.5" /> {BETA_PROGRAM_COPY.bannerCta} →
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Ocultar aviso Beta"
          className="rounded-md p-1 text-indigo-700 hover:bg-indigo-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
