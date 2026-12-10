import React, { useEffect, useState } from 'react';
import { Share, Smartphone, Sparkles, X } from 'lucide-react';
import {
  IOS_INSTALL_WARNING_COPY,
  isIosNonStandaloneBrowser,
} from '../../legal/browserGuards';
import { CUSTODY_COPY } from '../../legal/custodyNotices';

interface IosInstallGuardProps {
  onOpenPlans?: () => void;
}

export const IosInstallGuard: React.FC<IosInstallGuardProps> = ({ onOpenPlans }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    const shouldWarn = isIosNonStandaloneBrowser(
      navigator.userAgent,
      standalone,
      navigator.maxTouchPoints ?? 0
    );
    setVisible(shouldWarn);
  }, []);

  if (!visible) return null;

  return (
    <div className="no-print mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div className="space-y-1.5">
            <p className="font-bold text-amber-950">{IOS_INSTALL_WARNING_COPY.title}</p>
            <p className="leading-relaxed text-amber-900">
              {IOS_INSTALL_WARNING_COPY.body}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <span className="inline-flex items-center gap-1 rounded-md bg-white/80 px-2 py-1 font-semibold text-slate-800">
                <Share className="h-3.5 w-3.5 text-blue-600" /> Compartir → Agregar a pantalla de inicio
              </span>
              {onOpenPlans && (
                <button
                  type="button"
                  onClick={onOpenPlans}
                  className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                >
                  <Sparkles className="h-3.5 w-3.5" /> {CUSTODY_COPY.premiumAutoBackupCta}
                </button>
              )}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setVisible(false)}
          aria-label={IOS_INSTALL_WARNING_COPY.dismiss}
          className="rounded-md p-1 text-amber-800 hover:bg-amber-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
