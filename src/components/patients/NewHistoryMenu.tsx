import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronDown,
  Eye,
  FilePlus2,
  FileText,
  Search,
  Sparkles,
  Stethoscope,
  Tooth,
  X,
  type BrandIconProps,
} from '../ui/brandIcons';
import { useTranslation } from 'react-i18next';
import type { CustomFormat } from '../../types';
import { getTemplateById, listTemplateChoices } from '../../templates/extensions';
import { sortByRecentThenName } from '../../lib/recentTemplates';
import { matchesQuery } from '../../lib/search';
import { templateDescription, templateSpecialty } from '../../i18n/templateText';
import { TextField } from '../ui/FormControls';

interface NewHistoryMenuProps {
  /** Built-ins on their own; `listTemplateChoices` appends one row per saved format. */
  formats: CustomFormat[];
  onCreate: (templateId: string) => void;
  /** Navigation into the builder — never a silent clone of a base template. */
  onCreateFormat: () => void;
  disabled?: boolean;
  /** Formats above the free allowance stay readable but cannot start a new history. */
  lockedFormatIds?: string[];
}

/** One glyph per format, so the list reads at a glance. */
const CHOICE_ICONS: Record<string, React.FC<BrandIconProps>> = {
  optometry_master_v1: Eye,
  general_medicine_v1: Stethoscope,
  odontology_master_v1: Tooth,
};

interface MenuPosition {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

const GAP = 6;
const VIEWPORT_MARGIN = 8;
const MENU_MAX_HEIGHT = 430;

export const NewHistoryMenu: React.FC<NewHistoryMenuProps> = ({
  formats,
  onCreate,
  onCreateFormat,
  disabled,
  lockedFormatIds = [],
}) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 639px)').matches
      : false
  );
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
    const viewportWidth = window.visualViewport?.width ?? window.innerWidth;
    const width = Math.min(Math.max(rect.width, 280), viewportWidth - VIEWPORT_MARGIN * 2);
    const left = Math.max(
      VIEWPORT_MARGIN,
      Math.min(rect.left, viewportWidth - width - VIEWPORT_MARGIN)
    );
    const spaceBelow = viewportHeight - rect.bottom - GAP - VIEWPORT_MARGIN;
    const spaceAbove = rect.top - GAP - VIEWPORT_MARGIN;
    const openUp = spaceBelow < 240 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(
      180,
      Math.min(MENU_MAX_HEIGHT, openUp ? spaceAbove : spaceBelow)
    );
    setPosition(
      openUp
        ? { left, width, bottom: Math.max(VIEWPORT_MARGIN, viewportHeight - rect.top + GAP), maxHeight }
        : { left, width, top: rect.bottom + GAP, maxHeight }
    );
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  useLayoutEffect(() => {
    if (!open || isMobile) {
      setPosition(null);
      return;
    }
    updatePosition();
  }, [open, isMobile, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const onViewportChange = () => updatePosition();
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
    window.visualViewport?.addEventListener('resize', onViewportChange);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
      window.visualViewport?.removeEventListener('resize', onViewportChange);
    };
  }, [open, updatePosition]);

  const choices = useMemo(() => {
    const locked = new Set(lockedFormatIds);
    const formatById = new Map(formats.map((format) => [format.id, format]));
    const all = listTemplateChoices(formats).map((choice) => {
      const format = formatById.get(choice.id);
      if (format) {
        // The doctor's own name wins; the hint explains the base it was built on.
        const base = getTemplateById(format.baseTemplateId);
        return {
          id: format.id,
          label: format.name,
          hint: templateDescription(t, base),
          Icon: CHOICE_ICONS[format.baseTemplateId] ?? Sparkles,
          locked: locked.has(format.id),
        };
      }
      // A built-in keeps the short specialty as its label.
      const template = getTemplateById(choice.id);
      return {
        id: choice.id,
        label: templateSpecialty(t, template),
        hint: templateDescription(t, template),
        Icon: CHOICE_ICONS[choice.id] ?? FileText,
        locked: false,
      };
    });
    const ordered = sortByRecentThenName(all);
    if (!query.trim()) return ordered;
    return ordered.filter((item) => matchesQuery([item.label, item.hint], query));
  }, [formats, query, t, lockedFormatIds]);

  const closeMenu = () => {
    setOpen(false);
    setQuery('');
  };

  const menu =
    open && (isMobile || position)
      ? createPortal(
          <div
            ref={menuRef}
            role="dialog"
            aria-modal="true"
            aria-label={t('newHistory.button')}
            style={
              isMobile
                ? undefined
                : {
                    position: 'fixed',
                    left: position?.left,
                    top: position?.top,
                    bottom: position?.bottom,
                    width: position?.width,
                    maxHeight: position?.maxHeight,
                    zIndex: 70,
                  }
            }
            className={
              isMobile
                ? 'fixed inset-0 z-[80] flex h-dvh w-full flex-col overflow-hidden bg-canvas'
                : 'flex flex-col overflow-hidden rounded-md border border-hairline bg-surface shadow-overlay'
            }
          >
            {isMobile && (
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-hairline bg-surface px-4 py-3">
                <h2 className="min-w-0 text-base font-bold text-ink">{t('newHistory.button')}</h2>
                <button
                  type="button"
                  onClick={closeMenu}
                  aria-label={t('common.close')}
                  className="grid h-10 w-10 place-items-center rounded border border-hairline text-ink-muted hover:bg-subtle"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            <div className={`shrink-0 border-b border-line ${isMobile ? 'bg-surface p-3' : 'p-2'}`}>
              <TextField
                autoFocus
                value={query}
                onChange={setQuery}
                label={t('newHistory.searchLabel')}
                aria-label={t('newHistory.searchLabel')}
                icon={<Search className="h-4 w-4" />}
              />
            </div>

            <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-1">
              {choices.length === 0 && (
                <li className="px-3 py-3 text-base text-ink-muted">
                  {t('newHistory.noResults', { query })}
                </li>
              )}
              {choices.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    disabled={item.locked}
                    onClick={() => {
                      if (item.locked) return;
                      closeMenu();
                      onCreate(item.id);
                    }}
                    className={`flex w-full items-start gap-2.5 text-left hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-55 ${isMobile ? 'min-h-16 px-4 py-3' : 'min-h-11 px-3 py-2'}`}
                  >
                    <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-md border border-hairline text-ink-muted">
                      <item.Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block break-words text-sm font-semibold text-ink">
                        {item.label}
                      </span>
                      <span className="block break-words text-xs text-ink-muted">
                        {item.locked ? t('newHistory.lockedHint') : item.hint}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            {/* Navigation, not a template: it opens the builder instead of creating a history. */}
            <button
              type="button"
              onClick={() => {
                closeMenu();
                onCreateFormat();
              }}
              className={`flex w-full shrink-0 items-start gap-2.5 border-t border-line text-left hover:bg-subtle ${isMobile ? 'min-h-16 bg-surface px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]' : 'min-h-11 px-3 py-2'}`}
            >
              <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-md border border-hairline text-accent-ink">
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-ink">
                  {t('newHistory.customLabel')}
                </span>
                <span className="block text-xs text-ink-muted">{t('settings.format.lead')}</span>
              </span>
            </button>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="true"
        className="btn btn-primary text-sm disabled:opacity-50"
      >
        <FilePlus2 className="h-4 w-4" /> {t('newHistory.button')}
        <ChevronDown className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {menu}
    </>
  );
};

export default NewHistoryMenu;
