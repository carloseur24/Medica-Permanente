import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  FileText,
  ImagePlus,
  MessageSquarePlus,
  Plus,
  Printer,
  Sparkles,
} from '../ui/brandIcons';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type {
  Consultation,
  CustomFieldExtension,
  DoctorSettings,
  Patient,
  PrintFormatLayer,
} from '../../types';
import {
  FREE_FORMAT_BASE_SECTIONS,
  getTemplateById,
  mergeTemplateWithExtensions,
  validateNewExtension,
} from '../../templates/extensions';
import { getRemainingFreeExtensions, MAX_FREE_EXTENSIONS } from '../../templates/config';
import { fieldLabel, sectionTitle, templateSpecialty } from '../../i18n/templateText';
import { useAutosaveReporter } from '../../lib/autosave';
import { ConfirmDeleteModal } from '../ui/ConfirmDeleteModal';
import { FileField, SelectField, TextField } from '../ui/FormControls';
import { FIELD_LIMITS, MAX_RECORD_BYTES, recordBytes } from '../../lib/limits';
import { CanvasOverlay } from './CanvasOverlay';
import { PrintableDocument } from '../print/PrintableDocument';

interface ConsultationWorkspaceProps {
  consultation: Consultation;
  patient: Patient;
  settings: DoctorSettings;
  watermarkBase64?: string;
  watermarkOpacity?: number;
  extensions: CustomFieldExtension[];
  onSaveConsultation: (next: Consultation) => Promise<void>;
  onAddExtension: (ext: CustomFieldExtension) => Promise<void>;
  onDeleteConsultation: () => Promise<void>;
  onBack: () => void;
  onOpenPlans: () => void;
}

export const ConsultationWorkspace: React.FC<ConsultationWorkspaceProps> = ({
  consultation,
  patient,
  settings,
  watermarkBase64,
  watermarkOpacity,
  extensions,
  onSaveConsultation,
  onAddExtension,
  onDeleteConsultation,
  onBack,
  onOpenPlans,
}) => {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<Consultation>(consultation);
  const [viewMode, setViewMode] = useState<'data' | 'print' | 'report'>('data');
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [showExtModal, setShowExtModal] = useState(false);
  const [extTitle, setExtTitle] = useState('');
  const [extKind, setExtKind] = useState<CustomFieldExtension['kind']>('text');
  const [extImage, setExtImage] = useState<string>('');
  const [extRows, setExtRows] = useState('');
  const [extError, setExtError] = useState('');
  const [showDoctorEdit, setShowDoctorEdit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const draftRef = useRef(draft);
  const pendingRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);

  // Autosave feedback lives in the top bar, never in a floating block
  useAutosaveReporter({ status: saveState, savedAt: lastSavedAt?.getTime() });

  const baseTemplate = getTemplateById(draft.templateId);
  const activeTemplate = mergeTemplateWithExtensions(baseTemplate, extensions);
  const remaining = getRemainingFreeExtensions(extensions.length, settings.licenseTier);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  const flush = useCallback(async () => {
    if (!pendingRef.current) return;
    pendingRef.current = false;
    await onSaveConsultation(draftRef.current);
    setLastSavedAt(new Date());
    setSaveState('saved');
  }, [onSaveConsultation]);

  useEffect(() => {
    const onHide = () => {
      if (pendingRef.current) void flush();
    };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      if (pendingRef.current) void flush();
    };
  }, [flush]);

  const scheduleSave = (next: Consultation) => {
    setDraft(next);
    draftRef.current = next;
    pendingRef.current = true;
    setSaveState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void flush();
    }, 400);
  };

  const updateFieldValue = (fieldId: string, val: string) => {
    scheduleSave({ ...draft, values: { ...draft.values, [fieldId]: val } });
  };

  const updateMatrixValue = (sectionId: string, cellKey: string, val: string) => {
    const prev = (draft.values[sectionId] as Record<string, string>) ?? {};
    scheduleSave({
      ...draft,
      values: { ...draft.values, [sectionId]: { ...prev, [cellKey]: val } },
    });
  };

  const updateSectionComment = (sectionId: string, text: string) => {
    scheduleSave({
      ...draft,
      sectionComments: { ...draft.sectionComments, [sectionId]: text },
    });
  };

  const updatePrintFormatting = (next: PrintFormatLayer) => {
    scheduleSave({ ...draft, printFormatting: next });
  };

  const handleImageUpload = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const projected = recordBytes({
        ...draft,
        pendingImage: reader.result,
      });
      if (projected > MAX_RECORD_BYTES) {
        toast.error(t('toast.imageTooHeavy'));
        return;
      }
      setExtImage(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCreateExtension = async (e: React.FormEvent) => {
    e.preventDefault();
    setExtError('');
    const check = validateNewExtension(extensions.length, settings.licenseTier, {
      title: extTitle,
      kind: extKind,
    });
    if (!check.ok) {
      setExtError(
        check.reason === 'LIMIT_REACHED'
          ? t('editor.extLimit', { max: MAX_FREE_EXTENSIONS })
          : t('editor.extInvalid')
      );
      return;
    }
    await onAddExtension({
      id: `ext_${Date.now()}`,
      templateId: draft.templateId,
      title: extTitle.trim(),
      kind: extKind,
      rows:
        extKind === 'matrix_row'
          ? extRows
              .split(',')
              .map((row) => row.trim())
              .filter((row) => row.length > 0)
          : undefined,
      customImageBase64: extKind === 'custom_image_canvas' ? extImage : undefined,
      createdAt: new Date().toISOString(),
    });
    setExtTitle('');
    setExtImage('');
    setExtRows('');
    setShowExtModal(false);
    toast.success(t('toast.sectionAdded'));
  };

  return (
    <div className="space-y-4 pb-12">
      <div className="no-print sticky top-[57px] z-20 flex flex-wrap items-center gap-2 rounded-md border border-hairline bg-surface p-2.5">
        <button type="button" onClick={onBack} className="btn btn-ghost px-2 text-sm">
          <ArrowLeft className="h-4 w-4" /> {t('common.back')}
        </button>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-ink">
            {patient.fullName || t('editor.patient')}
          </p>
          <p className="truncate text-xs text-ink-muted">
            {draft.historyNumber} · {templateSpecialty(t, baseTemplate)}
          </p>
        </div>

        <div className="flex items-center gap-1 rounded border border-hairline bg-muted p-0.5 text-sm">
          <button
            type="button"
            onClick={() => setViewMode('data')}
            className={`rounded px-2 py-1 ${viewMode === 'data' ? 'bg-surface font-semibold text-ink' : 'text-ink-soft'}`}
          >
            {t('editor.data')}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('print')}
            className={`inline-flex items-center gap-1 rounded px-2 py-1 ${viewMode === 'print' ? 'bg-surface font-semibold text-ink' : 'text-ink-soft'}`}
          >
            <Printer className="h-3.5 w-3.5" /> {t('editor.print')}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('report')}
            className={`inline-flex items-center gap-1 rounded px-2 py-1 ${viewMode === 'report' ? 'bg-surface font-semibold text-ink' : 'text-ink-soft'}`}
          >
            <FileText className="h-3.5 w-3.5" /> {t('editor.report')}
          </button>
        </div>
      </div>

      {viewMode !== 'data' ? (
        <PrintableDocument
          mode={viewMode === 'report' ? 'report' : 'history'}
          consultation={draft}
          patient={patient}
          template={activeTemplate}
          watermarkBase64={watermarkBase64}
          watermarkOpacity={watermarkOpacity}
          onUpdatePrintFormatting={updatePrintFormatting}
        />
      ) : (
        <div className="space-y-4">
          <section className="surface space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="eyebrow">{t('editor.doctorEyebrow')}</p>
                <p className="text-sm font-semibold text-ink">
                  {draft.doctorSnapshot.fullName || t('editor.doctorEmpty')}
                  {draft.doctorSnapshot.clinicName ? ` · ${draft.doctorSnapshot.clinicName}` : ''}
                </p>
                <p className="text-xs text-ink-muted">{t('editor.doctorHint')}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowDoctorEdit((v) => !v)}
                className="text-sm font-semibold text-accent-ink hover:underline"
              >
                {showDoctorEdit ? t('editor.doctorHide') : t('editor.doctorEdit')}
              </button>
            </div>
            {showDoctorEdit && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <TextField
                  label={t('editor.doctorName')}
                  maxLength={FIELD_LIMITS.short}
                  value={draft.doctorSnapshot.fullName}
                  onChange={(v) =>
                    scheduleSave({ ...draft, doctorSnapshot: { ...draft.doctorSnapshot, fullName: v } })
                  }
                />
                <TextField
                  label={t('editor.doctorSpecialty')}
                  maxLength={FIELD_LIMITS.short}
                  value={draft.doctorSnapshot.specialty}
                  onChange={(v) =>
                    scheduleSave({ ...draft, doctorSnapshot: { ...draft.doctorSnapshot, specialty: v } })
                  }
                />
                <TextField
                  label={t('editor.doctorClinic')}
                  maxLength={FIELD_LIMITS.short}
                  value={draft.doctorSnapshot.clinicName}
                  onChange={(v) =>
                    scheduleSave({ ...draft, doctorSnapshot: { ...draft.doctorSnapshot, clinicName: v } })
                  }
                />
                <TextField
                  label={t('editor.doctorRegistry')}
                  maxLength={FIELD_LIMITS.short}
                  value={draft.doctorSnapshot.registryId}
                  onChange={(v) =>
                    scheduleSave({ ...draft, doctorSnapshot: { ...draft.doctorSnapshot, registryId: v } })
                  }
                />
              </div>
            )}
          </section>

          {activeTemplate.sections.map((section) => {
            if (section.kind === 'consent_block') return null;

            return (
              <section key={section.id} className="surface space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-ink">
                    {sectionTitle(t, activeTemplate.id, section)}
                  </h2>
                  {section.isCustomExtension && (
                    <span className="rounded border border-hairline px-2 py-0.5 text-xs font-semibold text-accent-ink">
                      {t('editor.customSection')}
                    </span>
                  )}
                </div>

                {section.fields && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {section.fields.map((field) => {
                      const val =
                        typeof draft.values[field.id] === 'string'
                          ? (draft.values[field.id] as string)
                          : '';
                      const label = fieldLabel(t, activeTemplate.id, field);
                      return (
                        <div key={field.id} className={field.colSpan === 2 ? 'sm:col-span-2' : ''}>
                          <label className="mb-1 block text-sm font-medium text-ink-soft" htmlFor={field.id}>
                            {label}
                          </label>
                          {field.type === 'select' ? (
                            <SelectField
                              value={val}
                              onChange={(next) => updateFieldValue(field.id, next)}
                              emptyOptionLabel={t('common.select')}
                              options={(field.options ?? []).map((opt) => ({ value: opt, label: opt }))}
                              aria-label={label}
                            />
                          ) : (
                            <TextField
                              id={field.id}
                              value={val}
                              onChange={(next) => updateFieldValue(field.id, next)}
                              multiline={field.type === 'textarea'}
                              type={field.type === 'number' ? 'number' : 'text'}
                              aria-label={label}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {section.matrix && (
                  <div className="overflow-x-auto rounded border border-hairline">
                    <table className="w-full border-collapse text-sm">
                      <thead>
                        <tr className="bg-subtle">
                          <th className="border-b border-r border-hairline px-2 py-1.5 text-left font-semibold text-ink-soft">
                            {section.matrix.rowHeader ?? t('editor.rowLabel')}
                          </th>
                          {section.matrix.columns.map((col) => (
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
                        {section.matrix.rows.map((row) => {
                          const matrixVals =
                            (draft.values[section.id] as Record<string, string>) ?? {};
                          return (
                            <tr key={row} className="border-b border-line last:border-b-0">
                              <td className="border-r border-hairline bg-subtle px-2 py-1.5 font-semibold text-ink">
                                {row}
                              </td>
                              {section.matrix!.columns.map((col) => {
                                const cellKey = `${row}__${col}`;
                                return (
                                  <td key={col} className="border-r border-line p-0.5 last:border-r-0">
                                    <TextField
                                      variant="cell"
                                      value={matrixVals[cellKey] ?? ''}
                                      onChange={(next) => updateMatrixValue(section.id, cellKey, next)}
                                      aria-label={`${row} ${col}`}
                                    />
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {(section.allowCanvas || section.kind === 'custom_image_canvas') && (
                  <CanvasOverlay
                    strokes={draft.drawings[section.id]?.strokes ?? []}
                    preset={section.canvasPreset}
                    customImageBase64={section.customImageBase64}
                    onChange={(strokes) =>
                      scheduleSave({
                        ...draft,
                        drawings: {
                          ...draft.drawings,
                          [section.id]: {
                            sectionId: section.id,
                            strokes,
                            backgroundImageBase64: section.customImageBase64,
                          },
                        },
                      })
                    }
                  />
                )}

                {section.allowComments && (
                  <div className="rounded border border-line bg-muted p-2.5">
                    <label className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-ink-soft">
                      <MessageSquarePlus className="h-4 w-4 text-accent-ink" />
                      {t('editor.commentsLabel')}
                    </label>
                    <TextField
                      value={draft.sectionComments[section.id] ?? ''}
                      onChange={(text) => updateSectionComment(section.id, text)}
                      aria-label={t('editor.commentsLabel')}
                      multiline
                    />
                  </div>
                )}
              </section>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed border-hairline p-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">{t('editor.extraTitle')}</p>
              <p className="text-sm text-ink-soft">
                {remaining === 'beta_unlimited'
                  ? t('editor.extraBeta', { count: FREE_FORMAT_BASE_SECTIONS })
                  : remaining === 'unlimited'
                    ? t('editor.extraUnlimited')
                    : t('editor.extraRemaining', {
                        remaining,
                        max: MAX_FREE_EXTENSIONS,
                      })}
              </p>
            </div>
            {remaining === 0 ? (
              <button type="button" onClick={onOpenPlans} className="btn btn-primary text-sm">
                <Sparkles className="h-4 w-4" /> {t('editor.extraUnlock')}
              </button>
            ) : (
              <button type="button" onClick={() => setShowExtModal(true)} className="btn btn-primary text-sm">
                <Plus className="h-4 w-4" /> {t('editor.extraAdd')}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <p className="text-xs text-ink-muted">{t('editor.deleteNote')}</p>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="btn btn-danger text-sm"
            >
              {t('editor.deleteButton')}
            </button>
          </div>
        </div>
      )}

      {confirmDelete && (
        <ConfirmDeleteModal
          title={t('delete.historyTitle')}
          description={t('delete.historyBody', {
            number: draft.historyNumber,
            name: patient.fullName || t('histories.noName'),
          })}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={onDeleteConsultation}
        />
      )}

      {showExtModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(20,24,30,0.45)] p-0 sm:items-center sm:p-4">
          <form
            onSubmit={handleCreateExtension}
            className="h-dvh w-full max-w-none space-y-4 overflow-y-auto border-0 bg-surface p-4 sm:h-auto sm:max-h-[92vh] sm:max-w-md sm:rounded-lg sm:border sm:border-hairline sm:p-5"
          >
            <h3 className="text-base font-bold text-ink">{t('editor.extTitle')}</h3>
            <TextField
              label={t('editor.extName')}
              maxLength={FIELD_LIMITS.short}
              value={extTitle}
              onChange={setExtTitle}
              required
            />
            <SelectField
              label={t('editor.extKind')}
              value={extKind}
              onChange={(value) => setExtKind(value as CustomFieldExtension['kind'])}
              options={[
                { value: 'text', label: t('editor.extKindText') },
                { value: 'number', label: t('editor.extKindNumber') },
                { value: 'matrix_row', label: t('editor.extKindMatrix') },
                { value: 'custom_image_canvas', label: t('editor.extKindImage') },
              ]}
            />
            {extKind === 'matrix_row' && (
              <TextField
                label={t('editor.extRows')}
                value={extRows}
                onChange={setExtRows}
              />
            )}
            {extKind === 'custom_image_canvas' && (
              <div className="space-y-2">
                <FileField
                  accept="image/*"
                  onFile={handleImageUpload}
                  className="w-full"
                  label={
                    <>
                      <ImagePlus className="h-4 w-4" />
                      {extImage ? t('editor.extImageLoaded') : t('editor.extImageUpload')}
                    </>
                  }
                />
                {extImage && (
                  <img
                    src={extImage}
                    alt={t('editor.extPreviewAlt')}
                    className="mx-auto max-h-32 rounded border object-contain"
                  />
                )}
              </div>
            )}
            {extError && <p className="text-sm font-semibold text-danger">{extError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowExtModal(false)} className="btn btn-ghost text-sm">
                {t('common.cancel')}
              </button>
              <button type="submit" className="btn btn-primary text-sm">
                {t('editor.extSave')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default ConsultationWorkspace;
