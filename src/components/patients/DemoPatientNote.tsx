import React, { useEffect, useRef, useState } from 'react';
import { Sparkles } from '../ui/brandIcons';
import { useTranslation } from 'react-i18next';
import { Dialog } from '../ui/Dialog';

interface DemoPatientNoteProps {
  open: boolean;
  onClose: () => void;
}

/** Seconds before the note closes itself. */
const AUTO_CLOSE_SECONDS = 20;

/**
 * One-time explanation of the demo patient, shown on the patients page.
 * Uses the compact info dialog so it does not cover the whole phone screen.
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
    <Dialog
      title={t('patients.demoNotice.title')}
      titleId="demo-note-title"
      onClose={onClose}
      closeLabel={t('common.close')}
      icon={<Sparkles className="h-4 w-4" />}
      variant="info"
      footer={
        <>
          <p className="flex-1 text-xs text-ink-muted" aria-live="polite">
            {t('patients.demoNotice.closing', { seconds })}
          </p>
          <button type="button" onClick={onClose} autoFocus className="btn btn-primary text-sm">
            {t('patients.demoNotice.cta')}
          </button>
        </>
      }
    >
      <p className="leading-relaxed">{t('patients.demoNotice.body')}</p>
    </Dialog>
  );
};

export default DemoPatientNote;
