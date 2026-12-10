import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  ImagePlus,
  MessageSquarePlus,
  Plus,
  Printer,
  Sparkles,
} from 'lucide-react';
import type {
  Consultation,
  CustomFieldExtension,
  DoctorSettings,
  Patient,
  PrintFormatLayer,
} from '../../types';
import { getTemplateById, mergeTemplateWithExtensions, validateNewExtension } from '../../templates/extensions';
import { getRemainingFreeExtensions, MAX_FREE_EXTENSIONS } from '../../templates/config';
import { DictationField } from '../ui/DictationField';
import { CanvasOverlay } from './CanvasOverlay';
import { PrintableDocument } from '../print/PrintableDocument';

interface ConsultationWorkspaceProps {
  consultation: Consultation;
  patient: Patient;
  settings: DoctorSettings;
  extensions: CustomFieldExtension[];
  onSaveConsultation: (next: Consultation) => Promise<void>;
  onAddExtension: (ext: CustomFieldExtension) => Promise<void>;
  onBack: () => void;
  onOpenPlans: () => void;
}

export const ConsultationWorkspace: React.FC<ConsultationWorkspaceProps> = ({
  consultation,
  patient,
  settings,
  extensions,
  onSaveConsultation,
  onAddExtension,
  onBack,
  onOpenPlans,
}) => {
  const [draft, setDraft] = useState<Consultation>(consultation);
  const [viewMode, setViewMode] = useState<'data' | 'print' | 'report'>('data');
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [showExtModal, setShowExtModal] = useState(false);
  const [extTitle, setExtTitle] = useState('');
  const [extKind, setExtKind] = useState<CustomFieldExtension['kind']>('text');
  const [extImage, setExtImage] = useState<string>('');
  const [extError, setExtError] = useState('');
  const [showDoctorEdit, setShowDoctorEdit] = useState(false);
  const saveTimerRef = useRef<number | null>(null);

  const baseTemplate = getTemplateById(draft.templateId);
  const activeTemplate = mergeTemplateWithExtensions(baseTemplate, extensions);
  const remaining = getRemainingFreeExtensions(extensions.length, settings.licenseTier);

  const scheduleSave = (next: Consultation) => {
    setDraft(next);
    setSaveState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      await onSaveConsultation(next);
      setSaveState('saved');
    }, 300);
  };

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const updateFieldValue = (fieldId: string, val: string) => {
    scheduleSave({
      ...draft,
      values: { ...draft.values, [fieldId]: val },
    });
  };

  const updateMatrixValue = (sectionId: string, cellKey: string, val: string) => {
    const prev = (draft.values[sectionId] as Record<string, string>) ?? {};
    scheduleSave({
      ...draft,
      values: {
        ...draft.values,
        [sectionId]: { ...prev, [cellKey]: val },
      },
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
      if (typeof reader.result === 'string') setExtImage(reader.result);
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
          ? `Límite gratuito alcanzado (${MAX_FREE_EXTENSIONS} extensiones).`
          : 'Escribe un nombre válido para el campo o sección.'
      );
      return;
    }
    const newExt: CustomFieldExtension = {
      id: `ext_${Date.now()}`,
      templateId: draft.templateId,
      title: extTitle.trim(),
      kind: extKind,
      customImageBase64: extKind === 'custom_image_canvas' ? extImage : undefined,
      createdAt: new Date().toISOString(),
    };
    await onAddExtension(newExt);
    setExtTitle('');
    setExtImage('');
    setShowExtModal(false);
  };

  return (
    <div className="space-y-4 pb-12">
      {/* Sticky Top Action Bar */}
      <div className="no-print sticky top-0 z-20 flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white/95 py-2.5 backdrop-blur">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" /> Volver
        </button>

        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-slate-900">{patient.fullName}</p>
          <p className="text-[11px] text-slate-500">
            {draft.historyNumber} · {baseTemplate.specialty}
          </p>
        </div>

        <div className="ml-auto flex items-center gap-1 rounded-lg bg-slate-100 p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => setViewMode('data')}
            className={`rounded-md px-2.5 py-1 ${
              viewMode === 'data' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Datos
          </button>
          <button
            type="button"
            onClick={() => setViewMode('print')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 ${
              viewMode === 'print' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <Printer className="h-3.5 w-3.5" /> Imprimir
          </button>
          <button
            type="button"
            onClick={() => setViewMode('report')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 ${
              viewMode === 'report' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <FileText className="h-3.5 w-3.5" /> Informe
          </button>
        </div>

        <span className="hidden items-center gap-1 text-xs text-emerald-700 sm:inline-flex">
          <CheckCircle2 className="h-3.5 w-3.5" />
          {saveState === 'saving' ? 'Guardando...' : 'Guardado local'}
        </span>
      </div>

      {viewMode !== 'data' ? (
        <PrintableDocument
          mode={viewMode === 'report' ? 'report' : 'history'}
          consultation={draft}
          patient={patient}
          template={activeTemplate}
          onUpdatePrintFormatting={updatePrintFormatting}
        />
      ) : (
        <div className="space-y-4">
          {/* Pre-filled Doctor Header (Editable per-history) */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Profesional tratante (prellenado de Configuración)
                </p>
                <p className="text-sm font-semibold text-slate-900">
                  {draft.doctorSnapshot.fullName} · {draft.doctorSnapshot.clinicName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDoctorEdit((v) => !v)}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                {showDoctorEdit ? 'Ocultar' : 'Editar en esta historia'}
              </button>
            </div>
            {showDoctorEdit && (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <DictationField
                  value={draft.doctorSnapshot.fullName}
                  onChange={(v) =>
                    scheduleSave({ ...draft, doctorSnapshot: { ...draft.doctorSnapshot, fullName: v } })
                  }
                  placeholder="Nombre del profesional"
                />
                <DictationField
                  value={draft.doctorSnapshot.specialty}
                  onChange={(v) =>
                    scheduleSave({ ...draft, doctorSnapshot: { ...draft.doctorSnapshot, specialty: v } })
                  }
                  placeholder="Especialidad"
                />
                <DictationField
                  value={draft.doctorSnapshot.clinicName}
                  onChange={(v) =>
                    scheduleSave({ ...draft, doctorSnapshot: { ...draft.doctorSnapshot, clinicName: v } })
                  }
                  placeholder="Consultorio / Óptica"
                />
                <DictationField
                  value={draft.doctorSnapshot.registryId}
                  onChange={(v) =>
                    scheduleSave({ ...draft, doctorSnapshot: { ...draft.doctorSnapshot, registryId: v } })
                  }
                  placeholder="Registro MPPS / Colegio"
                />
              </div>
            )}
          </div>

          {/* Dynamic Template Sections */}
          {activeTemplate.sections.map((section) => {
            if (section.kind === 'consent_block') return null;

            return (
              <section
                key={section.id}
                className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">{section.title}</h2>
                  {section.isCustomExtension && (
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                      Extensión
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
                      return (
                        <div key={field.id} className={field.colSpan === 2 ? 'sm:col-span-2' : ''}>
                          <label className="mb-1 block text-xs font-medium text-slate-700">
                            {field.label}
                          </label>
                          {field.type === 'select' ? (
                            <select
                              value={val}
                              onChange={(e) => updateFieldValue(field.id, e.target.value)}
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                            >
                              <option value="">Seleccionar...</option>
                              {field.options?.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <DictationField
                              value={val}
                              onChange={(next) => updateFieldValue(field.id, next)}
                              multiline={field.type === 'textarea'}
                              type={field.type === 'number' ? 'number' : 'text'}
                              placeholder={field.placeholder}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {section.matrix && (
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50">
                          <th className="border-b border-r border-slate-200 px-2 py-1.5 text-left font-semibold text-slate-600">
                            Ojo / Fila
                          </th>
                          {section.matrix.columns.map((col) => (
                            <th
                              key={col}
                              className="border-b border-r border-slate-200 px-2 py-1.5 text-center font-semibold text-slate-600 last:border-r-0"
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
                            <tr key={row} className="border-b border-slate-200 last:border-b-0">
                              <td className="border-r border-slate-200 bg-slate-50 px-2 py-1.5 font-bold text-slate-800">
                                {row}
                              </td>
                              {section.matrix!.columns.map((col) => {
                                const cellKey = `${row}__${col}`;
                                return (
                                  <td key={col} className="border-r border-slate-200 p-1 last:border-r-0">
                                    <input
                                      type="text"
                                      value={matrixVals[cellKey] ?? ''}
                                      onChange={(e) =>
                                        updateMatrixValue(section.id, cellKey, e.target.value)
                                      }
                                      className="w-full min-w-[58px] rounded px-1.5 py-1 text-center text-xs focus:bg-blue-50 focus:outline-none"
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
                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                    <label className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                      <MessageSquarePlus className="h-3.5 w-3.5 text-blue-600" />
                      Comentarios de esta sección (compilan en el Informe Médico)
                    </label>
                    <DictationField
                      value={draft.sectionComments[section.id] ?? ''}
                      onChange={(text) => updateSectionComment(section.id, text)}
                      placeholder="Añade notas clínicas o hallazgos para el informe final..."
                    />
                  </div>
                )}
              </section>
            );
          })}

          {/* Add Custom Extension CTA */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 bg-white p-4">
            <div>
              <p className="text-sm font-semibold text-slate-900">¿Necesitas un campo o diagrama propio?</p>
              <p className="text-xs text-slate-500">
                {remaining === 'beta_unlimited'
                  ? 'Fase Beta activa: extensiones e imágenes dibujables sin límites (recibirás 3 meses Pro gratis al lanzamiento).'
                  : remaining === 'unlimited'
                  ? 'Extensiones ilimitadas activas en tu plan.'
                  : `Te quedan ${remaining} de ${MAX_FREE_EXTENSIONS} extensiones gratuitas (incluye imágenes dibujables).`}
              </p>
            </div>
            {remaining === 0 ? (
              <button
                type="button"
                onClick={onOpenPlans}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Sparkles className="h-4 w-4" /> Desbloquear extensiones ilimitadas
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowExtModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" /> Agregar campo o imagen dibujable
              </button>
            )}
          </div>
        </div>
      )}

      {/* Modal: Add Custom Field or Drawable Image */}
      {showExtModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleCreateExtension}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl"
          >
            <h3 className="text-base font-bold text-slate-900">Nueva extensión para esta plantilla</h3>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Nombre del campo o sección</label>
              <input
                type="text"
                value={extTitle}
                onChange={(e) => setExtTitle(e.target.value)}
                placeholder="Ej. Topografía corneal / Diagrama de retina"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Tipo</label>
              <select
                value={extKind}
                onChange={(e) => setExtKind(e.target.value as CustomFieldExtension['kind'])}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="text">Campo de texto + comentarios</option>
                <option value="number">Campo numérico</option>
                <option value="matrix_row">Tabla comparativa O.D / O.I</option>
                <option value="custom_image_canvas">Imagen personalizada para dibujar encima</option>
              </select>
            </div>
            {extKind === 'custom_image_canvas' && (
              <div className="space-y-2">
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 p-4 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  <ImagePlus className="h-4 w-4" />
                  <span>{extImage ? 'Imagen cargada (clic para cambiar)' : 'Subir diagrama o imagen (PNG/JPG)'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageUpload(e.target.files?.[0] ?? null)}
                  />
                </label>
                {extImage && (
                  <img src={extImage} alt="Preview" className="mx-auto max-h-32 rounded border object-contain" />
                )}
              </div>
            )}
            {extError && <p className="text-xs font-medium text-red-600">{extError}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowExtModal(false)}
                className="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Guardar extensión
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
