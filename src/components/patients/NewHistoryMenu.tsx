import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Eye,
  FilePlus2,
  FileText,
  Search,
  Sparkles,
  Stethoscope,
  type BrandIconProps,
} from '../ui/brandIcons';
import { useTranslation } from 'react-i18next';
import {
  CUSTOM_FORMAT_TEMPLATE_ID,
  FREE_FORMAT_BASE_SECTIONS,
  getTemplateById,
  listTemplateChoices,
} from '../../templates/extensions';
import { sortByRecentThenName } from '../../lib/recentTemplates';
import { matchesQuery } from '../../lib/search';
import { templateDescription, templateName, templateSpecialty } from '../../i18n/templateText';
import { TextField } from '../ui/FormControls';

interface NewHistoryMenuProps {
  onCreate: (templateId: string) => void;
  disabled?: boolean;
}

/** One glyph per format, so the list reads at a glance. */
const CHOICE_ICONS: Record<string, React.FC<BrandIconProps>> = {
  optometry_master_v1: Eye,
  general_medicine_v1: Stethoscope,
  [CUSTOM_FORMAT_TEMPLATE_ID]: Sparkles,
};

export const NewHistoryMenu: React.FC<NewHistoryMenuProps> = ({ onCreate, disabled }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const choices = useMemo(() => {
    const all = listTemplateChoices().map((choice) => {
      const template = getTemplateById(choice.id);
      const isCustom = choice.id === CUSTOM_FORMAT_TEMPLATE_ID;
      return {
        id: choice.id,
        label: isCustom ? t('newHistory.customLabel') : templateName(t, template),
        specialty: isCustom ? t('newHistory.customSpecialty') : templateSpecialty(t, template),
        hint: isCustom
          ? t('newHistory.customHint', { count: FREE_FORMAT_BASE_SECTIONS })
          : templateDescription(t, template),
        Icon: CHOICE_ICONS[choice.id] ?? FileText,
      };
    });
    const ordered = sortByRecentThenName(all);
    if (!query.trim()) return ordered;
    return ordered.filter((item) => matchesQuery([item.label, item.specialty, item.hint], query));
  }, [query, t]);

  return (
    <div className="relative" ref={containerRef}>
      <button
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

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[min(92vw,26rem)] rounded-md border border-hairline bg-surface shadow-overlay">
          <div className="border-b border-line p-2">
            <TextField
              autoFocus
              value={query}
              onChange={setQuery}
              aria-label={t('newHistory.searchLabel')}
              icon={<Search className="h-4 w-4" />}
            />
          </div>

          <ul className="max-h-72 overflow-y-auto py-1">
            {choices.length === 0 && (
              <li className="px-3 py-3 text-sm text-ink-muted">
                {t('newHistory.noResults', { query })}
              </li>
            )}
            {choices.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setQuery('');
                    onCreate(item.id);
                  }}
                  className="flex w-full items-start gap-2.5 px-3 py-2 text-left hover:bg-subtle"
                >
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-md border border-hairline text-ink-muted">
                    <item.Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-ink">{item.label}</span>
                    <span className="block text-xs text-ink-muted">{item.hint}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default NewHistoryMenu;
