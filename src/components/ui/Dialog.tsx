import React, { useEffect } from 'react';
import { AlertTriangle, X } from './brandIcons';

/* ==================================================================== */
/* Dialog — one shell for every modal in the app                       */
/* ==================================================================== */

export interface DialogHeaderProps {
  title: string;
  titleId: string;
  onClose: () => void;
  closeLabel: string;
  icon?: React.ReactNode;
  /** Tints the icon badge; destructive dialogs use `danger`. */
  tone?: 'neutral' | 'danger';
}

/**
 * The header is only icon + title + close. Copy never lives here: it belongs
 * to the body, which starts on its own row and uses the full width, so long
 * paragraphs are not squeezed between two columns.
 */
export const DialogHeader: React.FC<DialogHeaderProps> = ({
  title,
  titleId,
  onClose,
  closeLabel,
  icon,
  tone = 'neutral',
}) => (
  <div className="mb-3 flex items-center justify-between gap-3">
    <div className="flex min-w-0 items-center gap-2">
      {icon && (
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded ${
            tone === 'danger' ? 'bg-danger-soft text-danger' : 'bg-subtle text-ink-soft'
          }`}
        >
          {icon}
        </span>
      )}
      <h2 id={titleId} className="min-w-0 text-base font-bold text-ink">
        {title}
      </h2>
    </div>
    <button
      type="button"
      onClick={onClose}
      aria-label={closeLabel}
      className="shrink-0 rounded p-1 text-ink-muted hover:bg-subtle"
    >
      <X className="h-4 w-4" />
    </button>
  </div>
);

export interface DialogProps {
  title: string;
  titleId: string;
  onClose: () => void;
  closeLabel: string;
  children: React.ReactNode;
  /** Optional action row rendered under the body. */
  footer?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: 'neutral' | 'danger';
}

export const Dialog: React.FC<DialogProps> = ({
  title,
  titleId,
  onClose,
  closeLabel,
  children,
  footer,
  icon,
  tone = 'neutral',
}) => {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[rgba(20,24,30,0.45)] p-0 sm:items-center sm:p-4"
    >
      <div className="h-dvh w-full max-w-none overflow-y-auto border-0 bg-surface p-4 sm:h-auto sm:max-h-[92vh] sm:max-w-md sm:rounded-lg sm:border sm:border-hairline sm:p-5">
        <DialogHeader
          title={title}
          titleId={titleId}
          onClose={onClose}
          closeLabel={closeLabel}
          icon={icon}
          tone={tone}
        />

        <div className="space-y-2 text-sm text-ink-soft">{children}</div>

        {footer && <div className="mt-4 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
};

/** Convenience icon for destructive dialogs. */
export const DialogDangerIcon: React.FC = () => <AlertTriangle className="h-4 w-4" />;

export default Dialog;
