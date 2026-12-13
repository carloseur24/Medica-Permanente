import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  Consultation,
  CustomFieldExtension,
  DoctorSettings,
  Patient,
  PatientFormValues,
} from '../types';
import {
  db,
  deleteConsultation,
  deleteDraft,
  deletePatientData,
  getDoctorIdentity,
  getPreferences,
  listAllConsultations,
  listCustomExtensions,
  listPatients,
  loadDraft,
  saveConsultation,
  saveCustomExtension,
  saveDoctorSettings,
  saveDraft,
  savePatient,
} from '../db/dexie';

export const queryKeys = {
  patients: ['patients'] as const,
  consultations: ['consultations'] as const,
  settings: ['settings'] as const,
  preferences: ['preferences'] as const,
  consultationCounts: ['consultationCounts'] as const,
  extensions: ['extensions'] as const,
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
      invalidate([queryKeys.patients, queryKeys.consultations, queryKeys.consultationCounts]),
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
    onSuccess: () => invalidate([queryKeys.consultations, queryKeys.consultationCounts]),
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
    onSuccess: () => invalidate([queryKeys.extensions]),
  });
}
