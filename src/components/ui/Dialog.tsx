import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X } from './brandIcons';

/* One lock shared by every open dialog: the page behind stays still and the
   scroll position is restored when the last modal closes. */
let scrollLocks = 0;
let savedScroll:
  | {
      x: number;
      y: number;
      htmlOverflow: string;
      bodyOverflow: string;
      bodyPosition: string;
      bodyTop: string;
      bodyLeft: string;
      bodyRight: string;
      bodyWidth: string;
      bodyPaddingRight: string;
    }
  | undefined;

function lockPageScroll() {
  if (typeof document === 'undefined') return;
  if (scrollLocks++ > 0) return;
  const body = document.body;
  const html = document.documentElement;
  const scrollbarWidth = window.innerWidth - html.clientWidth;
  savedScroll = {
    x: window.scrollX,
    y: window.scrollY,
    htmlOverflow: html.style.overflow,
    bodyOverflow: body.style.overflow,
    bodyPosition: body.style.position,
    bodyTop: body.style.top,
    bodyLeft: body.style.left,
    bodyRight: body.style.right,
    bodyWidth: body.style.width,
    bodyPaddingRight: body.style.paddingRight,
  };
  if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`;
  body.style.position = 'fixed';
  body.style.top = `-${savedScroll.y}px`;
  body.style.left = '0';
  body.style.right = '0';
  body.style.width = '100%';
  body.style.overflow = 'hidden';
  html.style.overflow = 'hidden';
}

function unlockPageScroll() {
  if (typeof document === 'undefined') return;
  if (scrollLocks === 0) return;
  scrollLocks -= 1;
  if (scrollLocks > 0 || !savedScroll) return;
  const saved = savedScroll;
  savedScroll = undefined;
  const body = document.body;
  const html = document.documentElement;
  html.style.overflow = saved.htmlOverflow;
  body.style.overflow = saved.bodyOverflow;
  body.style.position = saved.bodyPosition;
  body.style.top = saved.bodyTop;
  body.style.left = saved.bodyLeft;
  body.style.right = saved.bodyRight;
  body.style.width = saved.bodyWidth;
  body.style.paddingRight = saved.bodyPaddingRight;
  window.scrollTo(saved.x, saved.y);
}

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
      className="grid h-10 w-10 shrink-0 place-items-center rounded text-ink-muted hover:bg-subtle"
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
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    lockPageScroll();
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const root = dialogRef.current;
    if (root && !root.contains(document.activeElement)) {
      root.focus({ preventScroll: true });
    }
    const focusableSelector =
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !root) return;
      const focusable = Array.from(root.querySelectorAll<HTMLElement>(focusableSelector));
      if (focusable.length === 0) {
        event.preventDefault();
        root.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !root.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !root.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      unlockPageScroll();
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, []);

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

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(event) => {
        if (isInfo && event.target === event.currentTarget) onClose();
      }}
      className={`fixed inset-0 z-[60] flex touch-none justify-center overscroll-none bg-[rgba(20,24,30,0.45)] ${
        isInfo ? 'items-center p-4' : 'items-end p-0 sm:items-center sm:p-4'
      }`}
    >
      {isInfo ? (
        <div
          ref={dialogRef}
          tabIndex={-1}
          className="max-h-[85dvh] w-full max-w-md touch-auto overflow-y-auto overscroll-contain rounded-lg border border-hairline bg-surface p-4 shadow-overlay outline-none sm:p-5"
        >
          {header}
          {body}
          {actions}
        </div>
      ) : (
        <div
          ref={dialogRef}
          tabIndex={-1}
          className="flex h-dvh w-full max-w-none touch-auto flex-col overflow-hidden overscroll-contain border-0 bg-surface p-4 outline-none sm:block sm:h-auto sm:max-h-[92vh] sm:max-w-md sm:overflow-y-auto sm:rounded-lg sm:border sm:border-hairline sm:p-5"
        >
          <div className="shrink-0">{header}</div>
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain sm:block sm:overflow-visible">
            <div className="my-auto">
              {body}
              {actions}
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
};

/** Convenience icon for destructive dialogs. */
export const DialogDangerIcon: React.FC = () => <AlertTriangle className="h-4 w-4" />;

export default Dialog;
