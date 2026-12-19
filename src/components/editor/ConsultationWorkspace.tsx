import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  FileText,
  Plus,
  Printer,
  Save,
  Sparkles,
  Trash2,
} from '../ui/brandIcons';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type {
  Consultation,
  CustomFieldExtension,
  CustomFormat,
  DoctorSettings,
  Patient,
  PrintFormatLayer,
} from '../../types';
import {
  getTemplateById,
  mergeTemplateWithExtensions,
} from '../../templates/extensions';
import { resolveTemplate } from '../../templates/customFormats';
import { getRemainingFreeExtensions, MAX_FREE_EXTENSIONS } from '../../templates/config';
import { canCreateFormat, MAX_FREE_FORMATS } from '../../templates/entitlements';
import {
  fieldLabel,
  fieldPlaceholder,
  sectionTitle,
  templateSpecialty,
} from '../../i18n/templateText';
import { useAutosaveReporter } from '../../lib/autosave';
import { ConfirmDeleteModal } from '../ui/ConfirmDeleteModal';
import { Dialog } from '../ui/Dialog';
import { SelectField, TextField } from '../ui/FormControls';
import { FIELD_LIMITS, MAX_RECORD_BYTES, recordBytes } from '../../lib/limits';
import { CanvasOverlay } from './CanvasOverlay';
import { PrintableDocument } from '../print/PrintableDocument';
import { AddModuleDialog, type AddModuleDraft } from '../templates/AddModuleDialog';
import { ClinicalMatrix } from './ClinicalMatrix';
import { ScanPaperDialog } from './ScanPaperDialog';

interface ConsultationWorkspaceProps {
  consultation: Consultation;
  patient: Patient;
  settings: DoctorSettings;
  watermarkBase64?: string;
  watermarkOpacity?: number;
  extensions: CustomFieldExtension[];
  /** Saved formats; a history written on one resolves through its own base. */
  formats: CustomFormat[];
  /** Paper scan is only offered while filling a history created in this visit. */
  isNew?: boolean;
  onSaveConsultation: (next: Consultation) => Promise<void>;
  onAddExtension: (ext: CustomFieldExtension) => Promise<void>;
  onDeleteExtension: (extensionId: string) => Promise<void>;
  /** Saves the structure (and this history's dynamic sections) as a format. */
  onSaveAsFormat: (name: string) => Promise<void>;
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
  formats,
  isNew = false,
  onSaveConsultation,
  onAddExtension,
  onDeleteExtension,
  onSaveAsFormat,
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
  const [showScanModal, setShowScanModal] = useState(false);
  const [showDoctorEdit, setShowDoctorEdit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saveFormatOpen, setSaveFormatOpen] = useState(false);
  const [saveFormatName, setSaveFormatName] = useState('');
  const [saveFormatError, setSaveFormatError] = useState('');
  const [saveFormatBusy, setSaveFormatBusy] = useState(false);
  const [pendingSectionDelete, setPendingSectionDelete] = useState<{
    extensionId: string;
    sectionId: string;
    fieldIds: string[];
    title: string;
  } | null>(null);

  const draftRef = useRef(draft);
  const pendingRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);

  // Autosave feedback lives in the top bar, never in a floating block
  useAutosaveReporter({ status: saveState, savedAt: lastSavedAt?.getTime() });

  /*
   * A saved format resolves through `resolveTemplate`: its base, minus the
   * sections the doctor hid, in the doctor's order, plus its own modules.
   * Built-ins keep the legacy merge so their printable output is unchanged.
   * Either way the hidden sections are simply absent from the template handed
   * to `PrintableDocument`, so they can never reach the sheet.
   */
  const savedFormat = formats.find((format) => format.id === draft.templateId);
  const baseTemplate = getTemplateById(draft.templateId);
  const activeTemplate = savedFormat
    ? resolveTemplate(draft.templateId, { formats, extensions, consultationId: draft.id })
    : mergeTemplateWithExtensions(baseTemplate, extensions, draft.id);
  /*
   * Saved formats have no i18n keys of their own for base sections and field
   * examples; look those up under the built-in base they were composed from.
   */
  const labelTemplateId = savedFormat ? savedFormat.baseTemplateId : activeTemplate.id;
  const dynamicExtensions = extensions.filter((ext) => ext.consultationId === draft.id);
  /*
   * The free allowance is per history/format: a saved format's own permanent
   * modules already consume slots, so only the remainder may be added as
   * temporary sections in this history.
   */
  const formatModules = savedFormat
    ? extensions.filter((ext) => !ext.consultationId && ext.templateId === savedFormat.id)
    : [];
  const extensionCountInUse = formatModules.length + dynamicExtensions.length;
  const templateLabel = savedFormat ? savedFormat.name : templateSpecialty(t, baseTemplate);
  const remaining = getRemainingFreeExtensions(extensionCountInUse, settings.licenseTier);
  const canSaveFormat = canCreateFormat({
    existingCount: formats.length,
    tier: settings.licenseTier,
  });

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

  const handleCreateExtension = async (module: AddModuleDraft) => {
    /*
     * A module with an image adds its weight to this history's single encrypted
     * record. Refuse it here, where the draft is known, before it is stored.
     */
    if (
      module.customImageBase64 &&
      recordBytes({ ...draft, pendingImage: module.customImageBase64 }) > MAX_RECORD_BYTES
    ) {
      toast.error(t('toast.imageTooHeavy'));
      // Keep the dialog open with the draft intact so another image can be chosen.
      throw new Error('RECORD_TOO_HEAVY');
    }
    const uuid = globalThis.crypto?.randomUUID?.();
    await onAddExtension({
      id: `ext_${uuid ?? Date.now()}`,
      templateId: '',
      consultationId: draft.id,
      title: module.title,
      kind: module.kind,
      rows: module.rows,
      customImageBase64: module.customImageBase64,
      createdAt: new Date().toISOString(),
    });
    toast.success(t('toast.sectionAdded'));
  };

  const handleScanApplyText = (sectionId: string, text: string) => {
    const previous = draft.sectionComments[sectionId]?.trim();
    const next = previous ? `${previous}\n${text}` : text;
    scheduleSave({
      ...draft,
      sectionComments: { ...draft.sectionComments, [sectionId]: next },
    });
  };

  const handleScanApplyFields = (values: Record<string, string>) => {
    scheduleSave({ ...draft, values: { ...draft.values, ...values } });
  };

  const handleScanAttachImage = async (imageBase64: string) => {
    if (
      recordBytes({ ...draft, pendingImage: imageBase64 }) > MAX_RECORD_BYTES
    ) {
      throw new Error('RECORD_TOO_HEAVY');
    }
    const uuid = globalThis.crypto?.randomUUID?.();
    await onAddExtension({
      id: `ext_${uuid ?? Date.now()}`,
      templateId: '',
      consultationId: draft.id,
      title: t('editor.scanSectionTitle'),
      kind: 'custom_image_canvas',
      customImageBase64: imageBase64,
      createdAt: new Date().toISOString(),
    });
    toast.success(t('editor.scanAttached'));
  };

  const handleConfirmSectionDelete = async () => {
    if (!pendingSectionDelete) return;
    const target = pendingSectionDelete;
    const values = { ...draft.values };
    delete values[target.sectionId];
    for (const fieldId of target.fieldIds) delete values[fieldId];
    const sectionComments = { ...draft.sectionComments };
    delete sectionComments[target.sectionId];
    const drawings = { ...draft.drawings };
    delete drawings[target.sectionId];
    await onDeleteExtension(target.extensionId);
    scheduleSave({ ...draft, values, sectionComments, drawings });
    setPendingSectionDelete(null);
    toast.success(t('toast.sectionRemoved'));
  };

  const handleSaveFormat = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = saveFormatName.trim();
    if (!name) {
      setSaveFormatError(t('settings.format.nameRequired'));
      return;
    }
    setSaveFormatError('');
    setSaveFormatBusy(true);
    try {
      await onSaveAsFormat(name);
      setSaveFormatOpen(false);
      setSaveFormatName('');
    } catch (error) {
      const code = error instanceof Error ? error.message : '';
      setSaveFormatError(
        code === 'CUSTOM_FORMAT_MODULE_LIMIT_REACHED'
          ? t('settings.format.moduleLimitReached')
          : code === 'CUSTOM_FORMAT_LIMIT_REACHED'
            ? t('settings.format.limitReached', { max: MAX_FREE_FORMATS })
            : t('settings.format.saveFailed')
      );
    } finally {
      setSaveFormatBusy(false);
    }
  };

  return (
    <div className="space-y-4 pb-12">
      <div className="no-print sticky top-[var(--shell-top)] z-20 flex flex-col gap-2 rounded-md border border-hairline bg-surface p-2.5 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="flex min-w-0 items-center gap-2">
          <button type="button" onClick={onBack} className="btn btn-ghost btn-inline px-2 text-sm">
            <ArrowLeft className="h-4 w-4" /> {t('common.back')}
          </button>

          <div className="min-w-0 flex-1">
            <p className="break-words text-sm font-bold text-ink">
              {patient.fullName || t('editor.patient')}
            </p>
            <p className="break-words text-xs text-ink-muted">
              {draft.historyNumber} · {templateLabel}
            </p>
          </div>
        </div>

        <div className="grid w-full grid-cols-3 items-center gap-1 rounded border border-hairline bg-muted p-0.5 text-sm sm:flex sm:w-auto">
          <button
            type="button"
            onClick={() => setViewMode('data')}
            className={`min-h-10 rounded px-2 py-1 ${viewMode === 'data' ? 'bg-surface font-semibold text-ink' : 'text-ink-soft'}`}
          >
            {t('editor.data')}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('print')}
            className={`inline-flex min-h-10 items-center justify-center gap-1 rounded px-2 py-1 ${viewMode === 'print' ? 'bg-surface font-semibold text-ink' : 'text-ink-soft'}`}
          >
            <Printer className="h-3.5 w-3.5" /> {t('editor.print')}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('report')}
            className={`inline-flex min-h-10 items-center justify-center gap-1 rounded px-2 py-1 ${viewMode === 'report' ? 'bg-surface font-semibold text-ink' : 'text-ink-soft'}`}
          >
            <FileText className="h-3.5 w-3.5" /> {t('editor.report')}
          </button>
        </div>
        {isNew && (
          <button
            type="button"
            onClick={() => setShowScanModal(true)}
            className="btn btn-secondary w-full text-sm sm:ml-auto sm:w-auto"
          >
            <FileText className="h-4 w-4" /> {t('editor.scanButton')}
          </button>
        )}
      </div>

      {viewMode !== 'data' ? (
        <PrintableDocument
          mode={viewMode === 'report' ? 'report' : 'history'}
          consultation={draft}
          patient={patient}
          template={activeTemplate}
          labelTemplateId={labelTemplateId}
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
                <p className="text-base text-ink-muted">{t('editor.doctorHint')}</p>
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
            const dynamicExtension =
              section.isCustomExtension
                ? dynamicExtensions.find((ext) => `ext_${ext.id}` === section.id)
                : undefined;

            return (
              <section key={section.id} className="surface space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="min-w-0 text-base font-bold text-ink">
                    {sectionTitle(t, labelTemplateId, section)}
                  </h2>
                  {section.isCustomExtension && (
                    <div className="flex items-center gap-2">
                      <span className="rounded border border-hairline px-2 py-0.5 text-xs font-semibold text-accent-ink">
                        {t('editor.customSection')}
                      </span>
                      {dynamicExtension && (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingSectionDelete({
                              extensionId: dynamicExtension.id,
                              sectionId: section.id,
                              fieldIds: (section.fields ?? []).map((field) => field.id),
                              title: sectionTitle(t, labelTemplateId, section),
                            })
                          }
                          aria-label={t('editor.removeSectionAria', {
                            title: sectionTitle(t, labelTemplateId, section),
                          })}
                          className="grid h-10 w-10 place-items-center rounded border border-hairline text-ink-muted hover:text-danger"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {section.fields && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {section.fields.map((field) => {
                      const val =
                        typeof draft.values[field.id] === 'string'
                          ? (draft.values[field.id] as string)
                          : '';
                      const label = fieldLabel(t, labelTemplateId, field);
                      return (
                        <div key={field.id} className={field.colSpan === 2 ? 'sm:col-span-2' : ''}>
                          {field.type === 'select' ? (
                            <SelectField
                              label={label}
                              value={val}
                              onChange={(next) => updateFieldValue(field.id, next)}
                              emptyOptionLabel={t('common.select')}
                              options={(field.options ?? []).map((opt) => ({ value: opt, label: opt }))}
                            />
                          ) : (
                            <TextField
                              id={field.id}
                              label={label}
                              placeholder={fieldPlaceholder(t, labelTemplateId, field)}
                              value={val}
                              onChange={(next) => updateFieldValue(field.id, next)}
                              multiline={field.type === 'textarea'}
                              type={field.type === 'number' ? 'number' : 'text'}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {section.matrix && (
                  <ClinicalMatrix
                    section={section}
                    values={(draft.values[section.id] as Record<string, string>) ?? {}}
                    onChange={(cellKey, next) => updateMatrixValue(section.id, cellKey, next)}
                  />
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
                    <TextField
                      label={t('editor.commentsLabel')}
                      placeholder={t('editor.placeholderComments')}
                      value={draft.sectionComments[section.id] ?? ''}
                      onChange={(text) => updateSectionComment(section.id, text)}
                      multiline
                    />
                  </div>
                )}
              </section>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed border-hairline p-4">
            <div className="min-w-0">
              <p className="text-base font-semibold text-ink">{t('editor.extraTitle')}</p>
              <p className="text-base text-ink-soft">
                {remaining === 'beta_unlimited'
                  ? t('editor.extraBeta')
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

          <section className="surface space-y-3">
            <div className="min-w-0">
              <p className="text-base font-semibold text-ink">{t('editor.saveFormatTitle')}</p>
              <p className="text-base text-ink-soft">{t('editor.saveFormatLead')}</p>
            </div>
            {canSaveFormat ? (
              <button
                type="button"
                onClick={() => {
                  setSaveFormatName(
                    savedFormat ? `${savedFormat.name} ${t('settings.format.copySuffix')}` : ''
                  );
                  setSaveFormatError('');
                  setSaveFormatOpen(true);
                }}
                className="btn btn-secondary text-sm"
              >
                <Save className="h-4 w-4" /> {t('editor.saveFormatButton')}
              </button>
            ) : (
              <p className="text-base text-ink-soft">
                {t('settings.format.limitReached', { max: MAX_FREE_FORMATS })}
              </p>
            )}
          </section>

          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <p className="text-base text-ink-muted">{t('editor.deleteNote')}</p>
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

      {saveFormatOpen && (
        <Dialog
          title={t('editor.saveFormatTitle')}
          titleId="save-history-format-title"
          onClose={() => !saveFormatBusy && setSaveFormatOpen(false)}
          closeLabel={t('common.close')}
          icon={<Save className="h-4 w-4" />}
          footer={
            <>
              <button
                type="button"
                onClick={() => setSaveFormatOpen(false)}
                disabled={saveFormatBusy}
                className="btn btn-secondary text-sm disabled:opacity-60"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                form="save-history-format-form"
                disabled={saveFormatBusy}
                className="btn btn-primary text-sm disabled:opacity-60"
              >
                {t('editor.saveFormatButton')}
              </button>
            </>
          }
        >
          <p>{t('editor.saveFormatLead')}</p>
          <form id="save-history-format-form" onSubmit={handleSaveFormat} className="pt-1">
            <TextField
              label={t('settings.format.name')}
              maxLength={FIELD_LIMITS.short}
              value={saveFormatName}
              onChange={setSaveFormatName}
              placeholder={t('settings.format.namePlaceholder')}
              required
              autoFocus
              error={saveFormatError || undefined}
            />
          </form>
        </Dialog>
      )}

      {pendingSectionDelete && (
        <ConfirmDeleteModal
          title={t('editor.removeSectionTitle')}
          description={t('editor.removeSectionBody', {
            title: pendingSectionDelete.title,
          })}
          onCancel={() => setPendingSectionDelete(null)}
          onConfirm={handleConfirmSectionDelete}
        />
      )}

      {isNew && (
        <ScanPaperDialog
          open={showScanModal}
          onClose={() => setShowScanModal(false)}
          template={activeTemplate}
          labelTemplateId={labelTemplateId}
          onApplyText={handleScanApplyText}
          onApplyFields={handleScanApplyFields}
          onAttachImage={handleScanAttachImage}
        />
      )}

      <AddModuleDialog
        open={showExtModal}
        onClose={() => setShowExtModal(false)}
        onSubmit={handleCreateExtension}
        existingCount={extensionCountInUse}
        licenseTier={settings.licenseTier}
      />
    </div>
  );
};

export default ConsultationWorkspace;
