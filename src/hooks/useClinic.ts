import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  Consultation,
  CustomFieldExtension,
  CustomFormat,
  DoctorSettings,
  LicenseTier,
  Patient,
  PatientFormValues,
} from '../types';
import {
  db,
  deleteConsultation,
  deleteCustomExtension,
  deleteCustomFormat,
  deleteDraft,
  deletePatientData,
  getDoctorIdentity,
  getPreferences,
  listAllConsultations,
  listCustomExtensions,
  listCustomFormats,
  listPatients,
  loadDraft,
  saveConsultation,
  saveCustomExtension,
  saveCustomFormat,
  saveDoctorSettings,
  saveDraft,
  savePatient,
} from '../db/dexie';
import { nextSectionOrder } from '../templates/customFormats';
import { canAddModule, canCreateFormat } from '../templates/entitlements';
import {
  BUILTIN_TEMPLATES,
  CUSTOM_FORMAT_TEMPLATE_ID,
  getTemplateById,
} from '../templates/extensions';

export const queryKeys = {
  patients: ['patients'] as const,
  consultations: ['consultations'] as const,
  settings: ['settings'] as const,
  preferences: ['preferences'] as const,
  consultationCounts: ['consultationCounts'] as const,
  extensions: ['extensions'] as const,
  customFormats: ['customFormats'] as const,
};

export function usePatientsQuery(dek: CryptoKey | null) {
  return useQuery({
    queryKey: queryKeys.patients,
    queryFn: () => listPatients(dek as CryptoKey),
    enabled: Boolean(dek),
    staleTime: Infinity,
  });
}

export function useConsultationsQuery(dek: CryptoKey | null) {
  return useQuery({
    queryKey: queryKeys.consultations,
    queryFn: () => listAllConsultations(dek as CryptoKey),
    enabled: Boolean(dek),
    staleTime: Infinity,
  });
}

/**
 * Preferences are plaintext: readable before unlock, so no key gate. They can
 * still be switched off, which is what keeps the public legal pages from
 * opening the vault database on a browser that has none.
 */
export function usePreferencesQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.preferences,
    queryFn: () => getPreferences(),
    enabled,
    staleTime: Infinity,
  });
}

/** Identity shares the settings key so a single invalidation stays authoritative. */
export function useIdentityQuery(dek: CryptoKey | null) {
  return useQuery({
    queryKey: queryKeys.settings,
    queryFn: () => getDoctorIdentity(dek as CryptoKey),
    enabled: Boolean(dek),
    staleTime: Infinity,
  });
}

async function readConsultationCounts(): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  await db.consultations.each((row) => {
    if (!row.patientId) return;
    counts[row.patientId] = (counts[row.patientId] ?? 0) + 1;
  });
  return counts;
}

export function useConsultationCountsQuery(dek: CryptoKey | null) {
  return useQuery({
    queryKey: queryKeys.consultationCounts,
    queryFn: readConsultationCounts,
    enabled: Boolean(dek),
    staleTime: Infinity,
  });
}

export function useExtensionsQuery(dek: CryptoKey | null) {
  return useQuery({
    queryKey: queryKeys.extensions,
    queryFn: () => listCustomExtensions(dek as CryptoKey),
    enabled: Boolean(dek),
    staleTime: Infinity,
  });
}

/**
 * Saved formats. While the vault is locked nothing is read and the list is
 * empty, so a caller can always treat `data` as an array.
 */
const NO_FORMATS: CustomFormat[] = [];

export function useCustomFormatsQuery(dek: CryptoKey | null) {
  return useQuery({
    queryKey: queryKeys.customFormats,
    queryFn: () => listCustomFormats(dek as CryptoKey),
    enabled: Boolean(dek),
    placeholderData: NO_FORMATS,
    staleTime: Infinity,
  });
}

/** Where a patient form draft lives: one key per patient, or `new`. */
export interface PatientDraftStore {
  load(scope: string): Promise<PatientFormValues | null>;
  save(scope: string, values: PatientFormValues): void;
  clear(scope: string): void;
}

const patientDraftId = (scope: string) => `patient:${scope}`;

/**
 * Encrypted form drafts. Nothing here goes through React Query: a draft is
 * never something a screen renders, it is restored once by the form on mount.
 */
export function usePatientDraft(dek: CryptoKey | null): PatientDraftStore {
  return useMemo<PatientDraftStore>(
    () => ({
      load: async (scope) =>
        dek ? loadDraft<PatientFormValues>(dek, patientDraftId(scope)) : null,
      save: (scope, values) => {
        if (!dek) return;
        void saveDraft(dek, patientDraftId(scope), values).catch(() => {
          // Storage full or private mode: the form still works, it just
          // cannot recover a draft after a reload.
        });
      },
      clear: (scope) => {
        void deleteDraft(patientDraftId(scope)).catch(() => undefined);
      },
    }),
    [dek]
  );
}

function useInvalidateClinic() {
  const client = useQueryClient();
  return async (keys: ReadonlyArray<readonly unknown[]>) => {
    await Promise.all(keys.map((key) => client.invalidateQueries({ queryKey: key as unknown[] })));
  };
}

export function useCreatePatient(dek: CryptoKey | null) {
  const invalidate = useInvalidateClinic();
  return useMutation({
    mutationFn: (patient: Patient) => savePatient(dek as CryptoKey, patient),
    onSuccess: () => invalidate([queryKeys.patients]),
  });
}

export function useUpdatePatient(dek: CryptoKey | null) {
  const invalidate = useInvalidateClinic();
  return useMutation({
    mutationFn: (patient: Patient) => savePatient(dek as CryptoKey, patient),
    onSuccess: () => invalidate([queryKeys.patients]),
  });
}

export function useDeletePatient(dek: CryptoKey | null) {
  const invalidate = useInvalidateClinic();
  return useMutation({
    mutationFn: (patientId: string) => deletePatientData(patientId),
    onSuccess: () =>
      invalidate([
        queryKeys.patients,
        queryKeys.consultations,
        queryKeys.consultationCounts,
        queryKeys.extensions,
      ]),
  });
}

export function useCreateConsultation(dek: CryptoKey | null) {
  const invalidate = useInvalidateClinic();
  return useMutation({
    mutationFn: (consultation: Consultation) => saveConsultation(dek as CryptoKey, consultation),
    onSuccess: () => invalidate([queryKeys.consultations, queryKeys.consultationCounts]),
  });
}

export function useSaveConsultation(dek: CryptoKey | null) {
  const invalidate = useInvalidateClinic();
  return useMutation({
    mutationFn: (consultation: Consultation) => saveConsultation(dek as CryptoKey, consultation),
    // Saving never changes how many histories a patient has, and this fires on
    // every autosave flush — do not rescan the table here.
    onSuccess: () => invalidate([queryKeys.consultations]),
  });
}

export function useDeleteConsultation(dek: CryptoKey | null) {
  const invalidate = useInvalidateClinic();
  return useMutation({
    mutationFn: (consultationId: string) => deleteConsultation(consultationId),
    onSuccess: () =>
      invalidate([
        queryKeys.consultations,
        queryKeys.consultationCounts,
        queryKeys.extensions,
      ]),
  });
}

export function useSaveSettings(dek: CryptoKey | null) {
  const invalidate = useInvalidateClinic();
  return useMutation({
    mutationFn: (settings: DoctorSettings) => saveDoctorSettings(dek as CryptoKey, settings),
    onSuccess: () => invalidate([queryKeys.settings, queryKeys.preferences]),
  });
}

export function useAddExtension(dek: CryptoKey | null) {
  const invalidate = useInvalidateClinic();
  return useMutation({
    mutationFn: (ext: CustomFieldExtension) => saveCustomExtension(dek as CryptoKey, ext),
    // A module is a section of some format, so both lists go stale together.
    onSuccess: () => invalidate([queryKeys.extensions, queryKeys.customFormats]),
  });
}

export function useDeleteExtension(dek: CryptoKey | null) {
  const invalidate = useInvalidateClinic();
  return useMutation({
    mutationFn: (extensionId: string) => deleteCustomExtension(extensionId),
    onSuccess: () => invalidate([queryKeys.extensions, queryKeys.customFormats]),
  });
}

export interface CreateCustomFormatInput {
  name: string;
  baseTemplateId?: string;
  /**
   * Built-in id or saved-format id used as a preset. A saved format also
   * copies its hide/order configuration and its permanent modules.
   */
  sourceTemplateId?: string;
  /** When set, dynamic sections of this history become permanent modules. */
  consultationId?: string;
}

/** Ids are opaque and never personal: the name lives in the sealed payload. */
function newCustomFormatId(): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  return `format_${uuid ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`}`;
}

function newExtensionId(): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  return `ext_${uuid ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`}`;
}

/**
 * Creates a format either from a built-in base, from another saved format
 * (a preset/copy), or from a history (structure + its dynamic sections, never
 * the patient's values). Modules are cloned with fresh ids so deleting the
 * source format can never orphan the copy.
 */
export function useCreateCustomFormat(dek: CryptoKey | null, licenseTier: LicenseTier) {
  const invalidate = useInvalidateClinic();
  return useMutation({
    mutationFn: async ({
      name,
      baseTemplateId,
      sourceTemplateId,
      consultationId,
    }: CreateCustomFormatInput) => {
      const key = dek as CryptoKey;
      const existingFormats = await listCustomFormats(key);
      if (
        !canCreateFormat({
          existingCount: existingFormats.length,
          tier: licenseTier,
        })
      ) {
        throw new Error('CUSTOM_FORMAT_LIMIT_REACHED');
      }
      const sourceFormat = sourceTemplateId
        ? existingFormats.find((item) => item.id === sourceTemplateId)
        : undefined;
      const builtinIds = new Set(BUILTIN_TEMPLATES.map((template) => template.id));
      const resolvedBaseId = sourceFormat
        ? sourceFormat.baseTemplateId
        : sourceTemplateId && builtinIds.has(sourceTemplateId)
          ? sourceTemplateId
          : sourceTemplateId === CUSTOM_FORMAT_TEMPLATE_ID
            ? 'general_medicine_v1'
            : baseTemplateId && builtinIds.has(baseTemplateId)
              ? baseTemplateId
              : BUILTIN_TEMPLATES[0].id;
      const base = getTemplateById(resolvedBaseId);

      const allExtensions = await listCustomExtensions(key);
      const sourceModules = [
        ...(sourceFormat
          ? allExtensions.filter(
              (ext) => !ext.consultationId && ext.templateId === sourceFormat.id
            )
          : []),
        ...(consultationId
          ? allExtensions.filter((ext) => ext.consultationId === consultationId)
          : []),
      ];
      for (let index = 0; index < sourceModules.length; index += 1) {
        if (!canAddModule({ existingCount: index, tier: licenseTier })) {
          throw new Error('CUSTOM_FORMAT_MODULE_LIMIT_REACHED');
        }
      }

      const now = new Date().toISOString();
      const format: CustomFormat = {
        id: newCustomFormatId(),
        name: name.trim(),
        baseTemplateId: base.id,
        hiddenSectionIds: sourceFormat ? [...sourceFormat.hiddenSectionIds] : [],
        sectionOrder: sourceFormat ? [...sourceFormat.sectionOrder] : nextSectionOrder(base),
        createdAt: now,
        updatedAt: now,
      };
      const saved = await saveCustomFormat(key, format);

      for (const module of sourceModules) {
        await saveCustomExtension(key, {
          id: newExtensionId(),
          templateId: saved.id,
          title: module.title,
          kind: module.kind,
          options: module.options ? [...module.options] : undefined,
          rows: module.rows ? [...module.rows] : undefined,
          customImageBase64: module.customImageBase64,
          createdAt: now,
        });
      }
      return saved;
    },
    onSuccess: () => invalidate([queryKeys.extensions, queryKeys.customFormats]),
  });
}

/** Rename, hide and reorder all save the whole format; the store bumps `updatedAt`. */
export function useUpdateCustomFormat(dek: CryptoKey | null) {
  const invalidate = useInvalidateClinic();
  return useMutation({
    mutationFn: (format: CustomFormat) => saveCustomFormat(dek as CryptoKey, format),
    onSuccess: () => invalidate([queryKeys.extensions, queryKeys.customFormats]),
  });
}

export function useDeleteCustomFormat(dek: CryptoKey | null) {
  const invalidate = useInvalidateClinic();
  return useMutation({
    mutationFn: (formatId: string) => deleteCustomFormat(formatId),
    onSuccess: () => invalidate([queryKeys.extensions, queryKeys.customFormats]),
  });
}
