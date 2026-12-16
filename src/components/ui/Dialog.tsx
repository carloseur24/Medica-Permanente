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
  /**
   * `form` (default) is the full-height sheet on phones for forms and typed
   * confirmations: header pinned at the top and body centered vertically.
   * `info` is a compact card for short explanations/accept prompts, so it
   * never eats the whole mobile screen.
   */
  variant?: 'form' | 'info';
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
  variant = 'form',
}) => {
  const isInfo = variant === 'info';
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const header = (
    <DialogHeader
      title={title}
      titleId={titleId}
      onClose={onClose}
      closeLabel={closeLabel}
      icon={icon}
      tone={tone}
    />
  );
  const body = <div className="space-y-2 text-base text-ink-soft">{children}</div>;
  const actions = footer && (
    <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{footer}</div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(event) => {
        if (isInfo && event.target === event.currentTarget) onClose();
      }}
      className={`fixed inset-0 z-[60] flex justify-center bg-[rgba(20,24,30,0.45)] ${
        isInfo ? 'items-center p-4' : 'items-end p-0 sm:items-center sm:p-4'
      }`}
    >
      {isInfo ? (
        <div className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-lg border border-hairline bg-surface p-4 shadow-overlay sm:p-5">
          {header}
          {body}
          {actions}
        </div>
      ) : (
        <div className="flex h-dvh w-full max-w-none flex-col overflow-hidden border-0 bg-surface p-4 sm:block sm:h-auto sm:max-h-[92vh] sm:max-w-md sm:overflow-y-auto sm:rounded-lg sm:border sm:border-hairline sm:p-5">
          <div className="shrink-0">{header}</div>
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto sm:block sm:overflow-visible">
            <div className="my-auto">
              {body}
              {actions}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/** Convenience icon for destructive dialogs. */
export const DialogDangerIcon: React.FC = () => <AlertTriangle className="h-4 w-4" />;

export default Dialog;
