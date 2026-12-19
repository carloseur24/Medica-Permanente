import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { TemplateSection } from '../../types';
import { TextField } from '../ui/FormControls';
import { ChevronDown, X } from '../ui/brandIcons';

interface ClinicalMatrixProps {
  section: TemplateSection;
  values: Record<string, string>;
  onChange: (cellKey: string, value: string) => void;
}

function useIsMobile(): boolean {
  const [mobile, setMobile] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 767px)').matches
      : false
  );
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const update = () => setMobile(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);
  return mobile;
}

const NUMERIC_COLUMN = /ESF|CIL|EJE|ADD|K[12]|DHIV|SAGITA|DIAM|PWR|ORx|P\.?H\.?|DP|DNP/i;
const STEP_COLUMN = /ESF|CIL/i;

function isNumericColumn(column: string): boolean {
  return NUMERIC_COLUMN.test(column);
}

function toggleSign(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '-';
  if (trimmed.startsWith('-')) return trimmed.slice(1);
  if (trimmed.startsWith('+')) return `-${trimmed.slice(1)}`;
  return `-${trimmed}`;
}

function stepValue(value: string, delta: number): string {
  const parsed = Number(value.replace(',', '.').replace(/^\+/, '').trim());
  const base = Number.isFinite(parsed) ? parsed : 0;
  const next = Math.round((base + delta) * 100) / 100;
  if (next > 0) return `+${next.toFixed(2)}`;
  return next.toFixed(2);
}

const ClassicTable: React.FC<ClinicalMatrixProps & { stickyFirstColumn?: boolean }> = ({
  section,
  values,
  onChange,
  stickyFirstColumn = false,
}) => {
  const { t } = useTranslation();
  const matrix = section.matrix;
  if (!matrix) return null;
  return (
    <div className="overflow-x-auto overscroll-x-contain rounded border border-hairline">
      <table className="w-full min-w-max border-collapse text-sm">
        <thead>
          <tr className="bg-subtle">
            <th className="sticky left-0 z-10 border-b border-r border-hairline bg-subtle px-2 py-1.5 text-left font-semibold text-ink-soft">
              {matrix.rowHeader ?? t('editor.rowLabel')}
            </th>
            {matrix.columns.map((col) => (
              <th
                key={col}
                className="border-b border-r border-hairline px-2 py-1.5 text-center font-semibold text-ink-soft last:border-r-0"
              >
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.rows.map((row) => (
            <tr key={row} className="border-b border-line last:border-b-0">
              <td
                className={`${
                  stickyFirstColumn ? 'sticky left-0 z-10 bg-subtle shadow-overlay' : 'bg-subtle'
                } border-r border-hairline px-2 py-1.5 font-semibold text-ink`}
              >
                {row}
              </td>
              {matrix.columns.map((col) => {
                const cellKey = `${row}__${col}`;
                return (
                  <td key={col} className="border-r border-line p-0.5 last:border-r-0">
                    <TextField
                      variant="cell"
                      value={values[cellKey] ?? ''}
                      onChange={(next) => onChange(cellKey, next)}
                      aria-label={`${row} ${col}`}
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

/**
 * One schema, three presentations. Desktop and print keep the classic table;
 * phones (<768px) swap for the task-shaped pattern named in the template:
 * segmented OD/OI pairs, card list + bottom sheet, or sticky comparison.
 */
export const ClinicalMatrix: React.FC<ClinicalMatrixProps> = ({ section, values, onChange }) => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const matrix = section.matrix;
  const rows = matrix?.rows ?? [];
  const columns = matrix?.columns ?? [];
  const layout = useMemo(() => {
    if (!matrix) return 'card-sheet' as const;
    if (matrix.mobileLayout) return matrix.mobileLayout;
    return matrix.rows.length <= 2 && matrix.columns.length >= 4
      ? ('segmented-pair' as const)
      : ('card-sheet' as const);
  }, [matrix]);

  const [activeRowIndex, setActiveRowIndex] = useState(0);
  const [quickColumn, setQuickColumn] = useState(() => {
    return columns.find((col) => STEP_COLUMN.test(col)) ?? columns.find(isNumericColumn) ?? '';
  });
  const [editingRow, setEditingRow] = useState<string | null>(null);

  useEffect(() => {
    if (activeRowIndex >= rows.length) setActiveRowIndex(0);
  }, [activeRowIndex, rows.length]);

  useEffect(() => {
    if (!editingRow) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setEditingRow(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [editingRow]);

  if (!matrix || !section.matrix) return null;
  if (!isMobile) return <ClassicTable section={section} values={values} onChange={onChange} />;

  if (layout === 'sticky-compare') {
    return (
      <ClassicTable
        section={section}
        values={values}
        onChange={onChange}
        stickyFirstColumn
      />
    );
  }

  const activeRow = rows[Math.min(activeRowIndex, Math.max(rows.length - 1, 0))] ?? '';
  const stepColumns = columns.filter((col) => STEP_COLUMN.test(col));
  const quickColumns = stepColumns.length > 0 ? stepColumns : columns.filter(isNumericColumn).slice(0, 1);
  const selectedQuickColumn = quickColumns.includes(quickColumn)
    ? quickColumn
    : (quickColumns[0] ?? '');

  const copyFirstRow = () => {
    if (rows.length < 2) return;
    const [first, ...rest] = rows;
    for (const row of rest) {
      for (const col of columns) {
        const source = values[`${first}__${col}`] ?? '';
        if (source !== (values[`${row}__${col}`] ?? '')) {
          onChange(`${row}__${col}`, source);
        }
      }
    }
    toast.success(t('editor.matrixCopied'));
  };

  if (layout === 'segmented-pair' && rows.length >= 1) {
    const rowSummary = rows.map((row) => ({
      row,
      parts: columns
        .map((col) => ({ col, value: (values[`${row}__${col}`] ?? '').trim() }))
        .filter((item) => item.value.length > 0),
    }));
    return (
      <div className="space-y-3">
        <div
          role="tablist"
          aria-label={t('editor.matrixTabsLabel')}
          className="grid grid-cols-2 gap-1 rounded-md border border-hairline bg-muted p-1"
        >
          {rows.map((row, index) => (
            <button
              key={row}
              type="button"
              role="tab"
              aria-selected={activeRowIndex === index}
              onClick={() => setActiveRowIndex(index)}
              className={`min-h-12 rounded px-3 py-2 text-sm font-semibold transition ${
                activeRowIndex === index
                  ? 'bg-surface text-ink shadow-overlay'
                  : 'text-ink-soft hover:text-ink'
              }`}
            >
              {row}
            </button>
          ))}
        </div>

        {rows.length >= 2 && (
          <button
            type="button"
            onClick={copyFirstRow}
            className="btn btn-secondary min-h-12 w-full py-3 text-sm"
          >
            {t('editor.matrixCopyOdOi')}
          </button>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          {columns.map((col) => {
            const cellKey = `${activeRow}__${col}`;
            const numeric = isNumericColumn(col);
            return (
              <div key={col} className="flex min-w-0 items-end gap-1">
                <div className="min-w-0 flex-1">
                  <TextField
                    label={col}
                    value={values[cellKey] ?? ''}
                    onChange={(next) => onChange(cellKey, next)}
                    inputMode={numeric ? 'decimal' : 'text'}
                    onFocus={() => {
                      if (quickColumns.includes(col)) setQuickColumn(col);
                    }}
                  />
                </div>
                {numeric && (
                  <button
                    type="button"
                    onClick={() => onChange(cellKey, toggleSign(values[cellKey] ?? ''))}
                    aria-label={t('editor.matrixSign', { field: `${activeRow} ${col}` })}
                    className="grid h-12 w-12 shrink-0 place-items-center rounded border border-hairline bg-surface text-base font-bold text-ink-soft hover:bg-subtle"
                  >
                    ±
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {selectedQuickColumn && (
          <div className="rounded-md border border-line bg-muted p-2.5">
            <p className="text-sm font-semibold text-ink-soft">
              {t('editor.matrixQuick', { field: `${activeRow} ${selectedQuickColumn}` })}
            </p>
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {[
                { delta: -0.5, label: '-0.50', aria: t('editor.matrixStep50') },
                { delta: -0.25, label: '-0.25', aria: t('editor.matrixStep25') },
                { delta: 0.25, label: '+0.25', aria: t('editor.matrixPlus25') },
                { delta: 0.5, label: '+0.50', aria: t('editor.matrixPlus50') },
              ].map((step) => (
                <button
                  key={step.label}
                  type="button"
                  aria-label={step.aria}
                  onClick={() => {
                    if (!selectedQuickColumn) return;
                    const key = `${activeRow}__${selectedQuickColumn}`;
                    onChange(key, stepValue(values[key] ?? '', step.delta));
                  }}
                  className="min-h-12 rounded border border-hairline bg-surface px-1 text-sm font-semibold text-ink-soft tabular-nums hover:bg-subtle"
                >
                  {step.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="sticky bottom-2 z-10 rounded-md bg-mp-petrol px-3 py-2.5 text-white shadow-overlay">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/70">
            {t('editor.matrixSummary')}
          </p>
          <div className="mt-1 space-y-1">
            {rowSummary.map((item) => (
              <p key={item.row} className="break-words text-sm leading-snug tabular-nums">
                <span className="font-bold">{item.row}</span>{' '}
                {item.parts.length > 0
                  ? item.parts
                      .map((part) => `${part.col} ${part.value}`)
                      .join(' · ')
                  : t('editor.matrixEmptyRow')}
              </p>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // card-sheet: scannable cards, tap to edit in a bottom sheet.
  const editingIndex = editingRow ? rows.indexOf(editingRow) : -1;
  const goNextRow = () => {
    if (editingIndex === -1 || rows.length === 0) {
      setEditingRow(null);
      return;
    }
    const next = (editingIndex + 1) % rows.length;
    if (rows.length === 1 || next === 0) setEditingRow(null);
    else setEditingRow(rows[next]);
  };

  return (
    <div className="space-y-2">
      {rows.map((row) => {
        const parts = columns
          .map((col) => ({ col, value: (values[`${row}__${col}`] ?? '').trim() }))
          .filter((item) => item.value.length > 0);
        return (
          <button
            key={row}
            type="button"
            onClick={() => setEditingRow(row)}
            className="flex min-h-14 w-full items-start justify-between gap-3 rounded-md border border-hairline bg-surface p-3 text-left hover:bg-subtle"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold text-ink">{row}</span>
              <span className="mt-0.5 block break-words text-sm text-ink-muted tabular-nums">
                {parts.length > 0
                  ? parts
                      .slice(0, 4)
                      .map((part) => `${part.col}: ${part.value}`)
                      .join(' · ')
                  : t('editor.matrixEmptyRow')}
              </span>
            </span>
            <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-ink-muted" />
          </button>
        );
      })}

      {editingRow && (
        <div
          className="fixed inset-0 z-[65] flex items-end justify-center bg-[rgba(20,24,30,0.45)]"
          onClick={(event) => {
            if (event.target === event.currentTarget) setEditingRow(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('editor.matrixEditRow', { row: editingRow })}
            className="max-h-[88dvh] w-full overflow-y-auto rounded-t-lg border border-hairline bg-surface p-4 shadow-overlay sm:max-w-md sm:rounded-lg"
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="min-w-0 text-base font-bold text-ink">
                {editingRow} · {t('editor.matrixRowTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                aria-label={t('editor.matrixSheetClose')}
                className="grid h-12 w-12 shrink-0 place-items-center rounded border border-hairline text-ink-muted hover:bg-subtle"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {columns.map((col) => {
                const key = `${editingRow}__${col}`;
                const numeric = isNumericColumn(col);
                return (
                  <div key={col} className="flex min-w-0 items-end gap-1">
                    <div className="min-w-0 flex-1">
                      <TextField
                        label={col}
                        value={values[key] ?? ''}
                        onChange={(next) => onChange(key, next)}
                        inputMode={numeric ? 'decimal' : 'text'}
                      />
                    </div>
                    {numeric && (
                      <button
                        type="button"
                        onClick={() => onChange(key, toggleSign(values[key] ?? ''))}
                        aria-label={t('editor.matrixSign', { field: `${editingRow} ${col}` })}
                        className="grid h-12 w-12 shrink-0 place-items-center rounded border border-hairline bg-surface text-base font-bold text-ink-soft hover:bg-subtle"
                      >
                        ±
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              onClick={goNextRow}
              className="btn btn-primary mt-4 w-full py-3 text-sm"
            >
              {t('editor.matrixSaveNext')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ClinicalMatrix;
