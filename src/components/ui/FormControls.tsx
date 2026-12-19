import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown } from './brandIcons';
import {
  COUNTER_VISIBLE_AT,
  FIELD_LIMITS,
  MAX_IMAGE_BYTES,
  formatMegabytes,
  limitInput,
} from '../../lib/limits';

/* ==================================================================== */
/* TextField — the only text input used by the app                     */
/* ==================================================================== */

export interface TextFieldProps {
  id?: string;
  label?: string;
  hint?: string;
  error?: string;
  /**
   * Example/format hint only. Never replaces `label`: the visible label stays
   * rendered above (floating) so the field keeps its context while typing.
   */
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'password' | 'number' | 'date' | 'search' | 'tel' | 'email';
  inputMode?: 'text' | 'numeric' | 'search' | 'tel' | 'email' | 'decimal';
  multiline?: boolean;
  rows?: number;
  /**
   * Hard character budget. Typing and pasting stop at it, so nothing can grow
   * past what one encrypted record can hold. Defaults by shape of the field.
   */
  maxLength?: number;
  autoComplete?: string;
  autoFocus?: boolean;
  required?: boolean;
  /** Hides the red required mark on single-field screens, where it says nothing. */
  hideRequiredMark?: boolean;
  disabled?: boolean;
  spellCheck?: boolean;
  icon?: React.ReactNode;
  /** `cell` is the compact variant used inside clinical matrices. */
  variant?: 'default' | 'cell';
  className?: string;
  onFocus?: () => void;
  onBlur?: () => void;
  onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  'aria-label'?: string;
  'aria-describedby'?: string;
}

export const TextField: React.FC<TextFieldProps> = ({
  id,
  label,
  hint,
  error,
  placeholder,
  value,
  onChange,
  type = 'text',
  inputMode,
  multiline = false,
  rows = 3,
  maxLength,
  autoComplete,
  autoFocus,
  required,
  hideRequiredMark = false,
  disabled,
  spellCheck,
  icon,
  variant = 'default',
  className = '',
  onFocus,
  onBlur,
  onKeyDown,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
}) => {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;
  const counterId = `${fieldId}-counter`;
  const { t } = useTranslation();
  const [focused, setFocused] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const handleFocus = () => {
    setFocused(true);
    onFocus?.();
  };

  const handleBlur = () => {
    setFocused(false);
    onBlur?.();
  };

  const requiredMark = required && !hideRequiredMark ? ' *' : '';
  const isCell = variant === 'cell';
  const limit =
    maxLength ?? (isCell ? FIELD_LIMITS.short : multiline ? FIELD_LIMITS.long : FIELD_LIMITS.medium);
  const showCounter = value.length >= Math.ceil(limit * COUNTER_VISIBLE_AT);
  const atLimit = value.length >= limit;
  /* Textareas and selects keep the label up; inputs float it on demand. */
  const floated = !isCell && (multiline || focused || value.length > 0);
  const controlClass = [
    isCell
      ? 'w-full min-w-[58px] rounded bg-transparent px-1.5 py-1 text-center text-sm focus:bg-accent-soft focus:outline-none'
      : 'field-input',
    icon ? 'pl-9' : '',
    isCell && error ? 'border-danger' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const describedBy =
    [ariaDescribedBy, hint ? hintId : null, error ? errorId : null, showCounter ? counterId : null]
      .filter(Boolean)
      .join(' ') || undefined;

  const controlProps = {
    id: fieldId,
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onChange(limitInput(e.target.value, value, limit)),
    onFocus: handleFocus,
    onBlur: handleBlur,
    onKeyDown,
    autoComplete,
    autoFocus,
    required,
    disabled,
    spellCheck,
    'aria-label': ariaLabel,
    'aria-describedby': describedBy,
    'aria-invalid': error ? true : undefined,
    className: controlClass,
  } as const;

  /*
   * A single invisible space is the resting state: it keeps `:placeholder-shown`
   * meaningful so the floating label can sit inside an empty field. The CSS
   * hides the hint until focus, where the label has already moved up.
   */
  const control = multiline ? (
    <textarea
      {...controlProps}
      rows={rows}
      placeholder={placeholder ?? ' '}
      data-multiline={isCell ? undefined : 'true'}
    />
  ) : (
    <input {...controlProps} type={type} inputMode={inputMode} placeholder={placeholder ?? ' '} />
  );

  const footnote = (
    <>
      {showCounter && (
        <p
          id={counterId}
          className={`mt-1 text-xs ${atLimit ? 'font-semibold text-danger' : 'text-ink-muted'}`}
        >
          {t('common.charCount', { count: value.length, max: limit })}
        </p>
      )}
      {hint && !error && (
        <p id={hintId} className="mt-1 text-xs text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1 text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </>
  );

  if (isCell) {
    return (
      <div className="min-w-0" ref={containerRef}>
        {label && (
          <label htmlFor={fieldId} className="mb-1 block text-sm font-semibold text-ink">
            {label}
            {requiredMark && (
              <span aria-hidden="true" className="text-danger">
                {requiredMark}
              </span>
            )}
          </label>
        )}
        <div className="relative">{control}</div>
        {footnote}
      </div>
    );
  }

  return (
    <div className="min-w-0" ref={containerRef}>
      <div
        className="field-float"
        data-floated={floated}
        data-icon={icon ? 'true' : undefined}
        data-error={error ? 'true' : 'false'}
      >
        {icon && (
          <span className="pointer-events-none absolute left-3 top-1/2 z-[2] h-4 w-4 -translate-y-1/2 text-ink-muted">
            {icon}
          </span>
        )}

        {control}

        {/*
          The outline is a fieldset so its legend can cut the notch the label
          slides into — the only way to get a true Material notch without a
          dependency. It stays after the control so `~` can react to state.
        */}
        <fieldset className="field-notch" aria-hidden="true">
          <legend className="field-legend">
            <span>{label && requiredMark ? label + requiredMark : label}</span>
          </legend>
        </fieldset>

        {label && (
          <label htmlFor={fieldId} className="field-label">
            {label}
            {requiredMark && (
              <span aria-hidden="true" className="text-danger">
                {requiredMark}
              </span>
            )}
          </label>
        )}
      </div>

      {footnote}
    </div>
  );
};

/* ==================================================================== */
/* SelectField — a controlled listbox dropdown, never a native <select> */
/* ==================================================================== */

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectFieldProps {
  id?: string;
  label?: string;
  hint?: string;
  error?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  /** Adds an empty first choice so the selection can be cleared. */
  emptyOptionLabel?: string;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}

/** Keeps the menu readable on a phone without covering the whole screen. */
const MENU_MAX_HEIGHT = 288;
const MENU_MIN_HEIGHT = 96;
const MENU_GAP = 4;
const VIEWPORT_MARGIN = 8;

interface MenuPosition {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

export const SelectField: React.FC<SelectFieldProps> = ({
  id,
  label,
  hint,
  error,
  value,
  onChange,
  options,
  emptyOptionLabel,
  disabled,
  className = '',
  'aria-label': ariaLabel,
}) => {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const labelId = `${fieldId}-label`;
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;
  const listboxId = `${fieldId}-listbox`;

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [position, setPosition] = useState<MenuPosition | null>(null);

  const items: SelectOption[] =
    emptyOptionLabel !== undefined ? [{ value: '', label: emptyOptionLabel }, ...options] : options;
  const selected = items.find((option) => option.value === value);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - MENU_GAP - VIEWPORT_MARGIN;
    const spaceAbove = rect.top - MENU_GAP - VIEWPORT_MARGIN;
    const openUp = spaceBelow < MENU_MIN_HEIGHT && spaceAbove > spaceBelow;
    const maxHeight = Math.max(
      MENU_MIN_HEIGHT,
      Math.min(MENU_MAX_HEIGHT, openUp ? spaceAbove : spaceBelow)
    );
    const width = Math.min(rect.width, window.innerWidth - VIEWPORT_MARGIN * 2);
    const left = Math.max(VIEWPORT_MARGIN, Math.min(rect.left, window.innerWidth - width - VIEWPORT_MARGIN));
    setPosition(
      openUp
        ? { left, width, bottom: window.innerHeight - rect.top + MENU_GAP, maxHeight }
        : { left, width, top: rect.bottom + MENU_GAP, maxHeight }
    );
  }, []);

  /* Measure before paint so the menu never flashes at the wrong place. */
  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }
    updatePosition();
  }, [open, updatePosition]);

  /* Close on outside press, and follow the trigger when the page scrolls. */
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onViewportChange = () => updatePosition();
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
    };
  }, [open, updatePosition]);

  /* Keep the keyboard-active row visible inside the scrollable menu. */
  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const node = menuRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    node?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  const selectedIndex = items.findIndex((option) => option.value === value);

  const openMenu = (start: 'selected' | 'first' | 'last') => {
    if (disabled) return;
    const fallback = selectedIndex >= 0 ? selectedIndex : 0;
    setActiveIndex(
      start === 'last' ? Math.max(items.length - 1, 0) : start === 'first' ? 0 : fallback
    );
    setOpen(true);
  };

  const choose = (index: number) => {
    const option = items[index];
    if (!option || option.disabled) return;
    onChange(option.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (!open) openMenu('selected');
        else setActiveIndex((current) => Math.min(current + 1, items.length - 1));
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (!open) openMenu('last');
        else setActiveIndex((current) => Math.max(current - 1, 0));
        break;
      case 'Home':
        if (!open) return;
        event.preventDefault();
        setActiveIndex(0);
        break;
      case 'End':
        if (!open) return;
        event.preventDefault();
        setActiveIndex(items.length - 1);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (!open) openMenu('selected');
        else choose(activeIndex);
        break;
      case 'Escape':
        if (!open) return;
        event.preventDefault();
        setOpen(false);
        break;
      case 'Tab':
        setOpen(false);
        break;
      default:
        break;
    }
  };

  const describedBy =
    [hint && !error ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className="min-w-0">
      <div
        className="field-float"
        data-floated="true"
        data-open={open ? 'true' : 'false'}
        data-error={error ? 'true' : 'false'}
      >
        <button
          ref={triggerRef}
          id={fieldId}
          type="button"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          aria-activedescendant={
            open && activeIndex >= 0 ? `${fieldId}-option-${activeIndex}` : undefined
          }
          aria-labelledby={!ariaLabel && label ? labelId : undefined}
          aria-label={ariaLabel}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          disabled={disabled}
          onClick={() => (open ? setOpen(false) : openMenu('selected'))}
          onKeyDown={handleKeyDown}
          className={`select-trigger field-input flex items-center gap-2 text-left disabled:opacity-60 ${className}`}
        >
          <span className={`min-w-0 flex-1 truncate ${selected ? '' : 'text-ink-muted'}`}>
            {selected?.label ?? ''}
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-ink-muted transition ${open ? 'rotate-180' : ''}`}
          />
        </button>

        <fieldset className="field-notch" aria-hidden="true">
          <legend className="field-legend">
            <span>{label}</span>
          </legend>
        </fieldset>

        {label && (
          <span id={labelId} className="field-label">
            {label}
          </span>
        )}
      </div>

      {open &&
        position &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              position: 'fixed',
              left: position.left,
              top: position.top,
              bottom: position.bottom,
              width: position.width,
              maxHeight: position.maxHeight,
              zIndex: 70,
            }}
            className="overflow-y-auto rounded-md border border-hairline bg-surface py-1 shadow-overlay"
          >
            <ul
              id={listboxId}
              role="listbox"
              aria-labelledby={!ariaLabel && label ? labelId : undefined}
              aria-label={ariaLabel}
              tabIndex={-1}
              className="m-0 list-none p-0"
            >
              {items.map((option, index) => {
                const isSelected = option.value === value;
                const isActive = index === activeIndex;
                return (
                  <li
                    key={option.value === '' ? `empty-${index}` : option.value}
                    id={`${fieldId}-option-${index}`}
                    role="option"
                    aria-selected={isSelected}
                    aria-disabled={option.disabled || undefined}
                    data-index={index}
                    onPointerMove={() => setActiveIndex(index)}
                    onClick={() => choose(index)}
                    className={`flex cursor-pointer items-center gap-2 px-3 py-2 text-sm ${
                      option.disabled
                        ? 'cursor-not-allowed text-ink-muted opacity-60'
                        : isActive
                          ? 'bg-accent-soft text-ink'
                          : 'text-ink-soft'
                    } ${isSelected ? 'font-semibold' : ''}`}
                  >
                    <span className="min-w-0 flex-1 truncate">{option.label}</span>
                    {isSelected && <Check className="h-4 w-4 shrink-0 text-accent-ink" />}
                  </li>
                );
              })}
            </ul>
          </div>,
          document.body
        )}

      {hint && !error && (
        <p id={hintId} className="mt-1 text-xs text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1 text-sm font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
};

/* ==================================================================== */
/* RangeField                                                           */
/* ==================================================================== */

export interface RangeFieldProps {
  id?: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  formatValue?: (value: number) => string;
  hint?: string;
}

export const RangeField: React.FC<RangeFieldProps> = ({
  id,
  label,
  value,
  onChange,
  min,
  max,
  step = 0.01,
  formatValue,
  hint,
}) => {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <div className="min-w-0">
      <label htmlFor={fieldId} className="mb-1 flex items-center justify-between text-sm font-semibold text-ink">
        <span>{label}</span>
        <span className="font-normal text-ink-muted">
          {formatValue ? formatValue(value) : value}
        </span>
      </label>
      <input
        id={fieldId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[color:var(--accent-primary)]"
      />
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
    </div>
  );
};

/* ==================================================================== */
/* CheckboxField                                                        */
/* ==================================================================== */

export interface CheckboxFieldProps {
  id?: string;
  label: React.ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export const CheckboxField: React.FC<CheckboxFieldProps> = ({ id, label, checked, onChange }) => {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <div className="flex items-start gap-2">
      <input
        id={fieldId}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-4 w-4 shrink-0 accent-[color:var(--accent-primary)]"
      />
      <label htmlFor={fieldId} className="text-sm text-ink-soft">
        {label}
      </label>
    </div>
  );
};

/* ==================================================================== */
/* FileField — styled picker, no raw <input type="file"> in the app     */
/* ==================================================================== */

export interface FileFieldProps {
  label: React.ReactNode;
  accept?: string;
  onFile: (file: File | null) => void;
  className?: string;
  hint?: string;
  /** Rejects heavier files before they are ever read into memory. */
  maxBytes?: number;
  /** `dropzone` is the full-width dashed target used for images (logo). */
  variant?: 'button' | 'dropzone';
  /** Hints phones to open the rear camera directly (scanned paper pages). */
  capture?: 'environment' | 'user';
}

export const FileField: React.FC<FileFieldProps> = ({
  label,
  accept,
  onFile,
  className = '',
  hint,
  maxBytes = MAX_IMAGE_BYTES,
  variant = 'button',
  capture,
}) => {
  const inputId = useId();
  const { t } = useTranslation();
  const [tooHeavy, setTooHeavy] = useState(false);
  return (
    <div className="min-w-0">
      <label
        htmlFor={inputId}
        className={
          variant === 'dropzone'
            ? `flex min-h-24 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded border-2 border-dashed border-line bg-muted px-4 py-5 text-center text-sm text-ink-muted transition hover:border-accent hover:text-accent-ink ${className}`
            : `btn btn-secondary cursor-pointer text-sm ${className}`
        }
      >
        {label}
      </label>
      <input
        id={inputId}
        type="file"
        accept={accept}
        capture={capture}
        className="sr-only"
        onChange={(e) => {
          const picked = e.target.files?.[0] ?? null;
          const rejected = picked !== null && picked.size > maxBytes;
          setTooHeavy(rejected);
          onFile(rejected ? null : picked);
          e.target.value = '';
        }}
      />
      {tooHeavy ? (
        <p className="mt-1 text-sm font-semibold text-danger">
          {t('common.fileTooLarge', { max: formatMegabytes(maxBytes) })}
        </p>
      ) : (
        hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>
      )}
    </div>
  );
};
