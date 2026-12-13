import React, { useEffect, useRef, useState } from 'react';
import { Sparkles } from '../ui/brandIcons';
import { useTranslation } from 'react-i18next';

interface DemoPatientNoteProps {
  open: boolean;
  onClose: () => void;
}

/** Seconds before the note closes itself. */
const AUTO_CLOSE_SECONDS = 20;

/**
 * One-time explanation of the demo patient, shown on the patients page.
 * Closes with “Entendido” or automatically after 20 seconds.
 */
export const DemoPatientNote: React.FC<DemoPatientNoteProps> = ({ open, onClose }) => {
  const { t } = useTranslation();
  const [seconds, setSeconds] = useState(AUTO_CLOSE_SECONDS);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    setSeconds(AUTO_CLOSE_SECONDS);
    const timer = window.setInterval(() => {
      setSeconds((current) => (current > 0 ? current - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (seconds === 0) onCloseRef.current();
  }, [open, seconds]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-note-title"
      className="fixed inset-0 z-[55] flex items-end justify-center bg-[rgba(20,24,30,0.45)] p-0 sm:items-center sm:p-4"
    >
      <div className="h-dvh w-full max-w-none overflow-y-auto border-0 bg-surface p-4 sm:h-auto sm:max-w-md sm:rounded-lg sm:border sm:border-hairline sm:p-5">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded bg-accent-soft text-accent-ink">
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 id="demo-note-title" className="text-base font-bold text-ink">
              {t('patients.demoNotice.title')}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">
              {t('patients.demoNotice.body')}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-ink-muted" aria-live="polite">
            {t('patients.demoNotice.closing', { seconds })}
          </p>
          <button type="button" onClick={onClose} autoFocus className="btn btn-primary text-sm">
            {t('patients.demoNotice.cta')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DemoPatientNote;
