import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type {
  Consultation,
  CustomFieldExtension,
  DoctorSettings,
  Patient,
  PatientFormValues,
} from './types';
import {
  DEFAULT_DOCTOR_IDENTITY,
  DEFAULT_DOCTOR_PREFERENCES,
  getVaultMeta,
  saveVaultMeta,
} from './db/dexie';
import { generateVaultId, type VaultMetaRecord } from './crypto/vault';
import { CUSTOM_FORMAT_TEMPLATE_ID } from './templates/extensions';
import { resolveTemplate } from './templates/customFormats';
import { getLockedFormatIds } from './templates/entitlements';
import { ensureFirstRunPatient } from './db/firstRun';
import { BrandMark } from './components/ui/BrandMark';
import { isOnboardingComplete, markOnboardingComplete } from './lib/onboarding';
import { preloadDriveAuth } from './lib/googleDrive';
import {
  clearSession,
  persistSession,
  restoreSession,
  startInactivityWatch,
} from './lib/session';
import { rememberTemplateUse } from './lib/recentTemplates';
import {
  queryKeys,
  useAddExtension,
  useConsultationCountsQuery,
  useConsultationsQuery,
  useCreateConsultation,
  useCreateCustomFormat,
  useCreatePatient,
  useDeleteConsultation,
  useDeleteExtension,
  useCustomFormatsQuery,
  useDeletePatient,
  useExtensionsQuery,
  useIdentityQuery,
  usePatientDraft,
  usePatientsQuery,
  usePreferencesQuery,
  useSaveConsultation,
  useSaveSettings,
  useUpdatePatient,
} from './hooks/useClinic';
import { AppShell, type NavKey } from './components/layout/AppShell';
import { LandingView } from './components/onboarding/LandingView';
import { OnboardingWizard } from './components/onboarding/OnboardingWizard';
import { VaultLockScreen } from './components/auth/VaultLockScreen';
import { PatientsPage } from './components/patients/PatientsPage';
import { PatientDetailPage } from './components/patients/PatientDetailPage';
import { ConsultationWorkspace } from './components/editor/ConsultationWorkspace';
import { SettingsAndPlansView, type SettingsTab } from './components/settings/SettingsAndPlansView';
import { BetaBanner } from './components/ui/BetaBanner';
import { DriveAutoBackup } from './components/ui/DriveAutoBackup';
import { DriveRestorePrompt } from './components/ui/DriveRestorePrompt';
import { LegalPage } from './components/legal/LegalPage';
import { LegalAcceptance } from './components/legal/LegalAcceptance';
import { acceptLegal, hasAcceptedLegal } from './lib/legalAcceptance';
import { LEGAL_DOCUMENTS, type LegalDocumentId } from './legal/legalDocuments';

/**
 * The two public documents. These URLs are the contract handed to Google's
 * OAuth review and must return the document on a cold browser: they are frozen
 * once the consent screen is published. The text itself lives in
 * `src/legal/legalDocuments.ts` and is never retyped here.
 */
const PUBLIC_LEGAL_ROUTES: Record<string, LegalDocumentId> = {
  '/privacidad': 'privacidad',
  '/terminos': 'terminos',
};

type View =
  | { name: 'patients' }
  | { name: 'patient'; patientId: string }
  | { name: 'consultation'; patientId: string; consultationId: string; isNew?: boolean }
  | { name: 'settings'; tab: SettingsTab };

const SETTINGS_TABS: ReadonlyArray<SettingsTab> = [
  'professional',
  'format',
  'security',
  'plans',
  'tips',
];

/** Rejects stale or malformed history state before using it as a view. */
function isView(value: unknown): value is View {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.name === 'patients') return true;
  if (candidate.name === 'patient') return typeof candidate.patientId === 'string';
  if (candidate.name === 'consultation') {
    return typeof candidate.patientId === 'string' && typeof candidate.consultationId === 'string';
  }
  if (candidate.name === 'settings') {
    return SETTINGS_TABS.includes(candidate.tab as SettingsTab);
  }
  return false;
}

/** A reload keeps the page the doctor was on: the view rides on History state. */
function readInitialView(): View {
  try {
    const state = window.history.state as { mpView?: unknown } | null;
    if (isView(state?.mpView)) return state.mpView;
  } catch {
    // History unavailable (file:// or restricted webview): start at patients.
  }
  return { name: 'patients' };
}

export const App: React.FC = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [vaultMeta, setVaultMeta] = useState<VaultMetaRecord | undefined>(undefined);
  const [metaLoaded, setMetaLoaded] = useState(false);
  /*
   * Read from storage in the initialiser, before the first paint: the consent
   * door is closed for a doctor whose acceptance is missing or was written for
   * an older legal version, whether or not a vault already exists.
   */
  const [legalAccepted, setLegalAccepted] = useState<boolean>(() => hasAcceptedLegal());
  const [dek, setDek] = useState<CryptoKey | null>(null);
  const [phase, setPhase] = useState<'landing' | 'wizard'>('landing');
  const [view, setView] = useState<View>(readInitialView);
  const viewRef = useRef(view);
  /** Every in-app navigation pushes a history entry so phone back gestures navigate the app. */
  const goTo = useCallback((next: View) => {
    viewRef.current = next;
    setView(next);
    try {
      window.history.pushState({ mpView: next }, '');
    } catch {
      // History unavailable (file:// or restricted webview): state navigation still works.
    }
  }, []);

  /* Browser / phone back gesture walks the app history instead of closing the web app. */
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const currentState = window.history.state as { mpView?: unknown } | null;
    if (!isView(currentState?.mpView)) {
      try {
        window.history.replaceState({ mpView: viewRef.current }, '');
      } catch {
        // Ignore: no History API access.
      }
    }
    const onPopState = (event: PopStateEvent) => {
      const next = (event.state as { mpView?: View } | null)?.mpView;
      const resolved: View =
        next && typeof next === 'object' && 'name' in next ? next : { name: 'patients' };
      viewRef.current = resolved;
      setView(resolved);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const [online, setOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  /*
   * Public legal pages come before every gate below. Google's OAuth review
   * opens /privacidad (and /terminos) on a browser with no vault at all, and the
   * SPA rewrite in netlify.toml always serves the shell — so the document has to
   * win over the landing, the wizard and the lock screen. No router: the
   * pathname is read once, the trailing slash is normalised, and every other
   * path falls through to the app below.
   */
  const legalDocument = useMemo(() => {
    const path = window.location.pathname.replace(/\/+$/, '').toLowerCase() || '/';
    const id = PUBLIC_LEGAL_ROUTES[path];
    return id ? LEGAL_DOCUMENTS[id] : null;
  }, []);

  const patientsQuery = usePatientsQuery(dek);
  const consultationsQuery = useConsultationsQuery(dek);
  const identityQuery = useIdentityQuery(dek);
  const preferencesQuery = usePreferencesQuery(!legalDocument);
  const countsQuery = useConsultationCountsQuery(dek);
  const extensionsQuery = useExtensionsQuery(dek);
  const formatsQuery = useCustomFormatsQuery(dek);

  const createPatient = useCreatePatient(dek);
  const updatePatient = useUpdatePatient(dek);
  const deletePatient = useDeletePatient(dek);
  const createConsultation = useCreateConsultation(dek);
  const saveConsultation = useSaveConsultation(dek);
  const deleteConsultationMutation = useDeleteConsultation(dek);
  const saveSettings = useSaveSettings(dek);
  const addExtension = useAddExtension(dek);
  const deleteExtension = useDeleteExtension(dek);
  const drafts = usePatientDraft(dek);

  const patients = patientsQuery.data ?? [];
  const consultations = consultationsQuery.data ?? [];
  const extensions = extensionsQuery.data ?? [];
  const customFormats = formatsQuery.data ?? [];
  const preferences = preferencesQuery.data ?? DEFAULT_DOCTOR_PREFERENCES;
  const identity = identityQuery.data ?? DEFAULT_DOCTOR_IDENTITY;
  const settings = useMemo(() => ({ ...identity, ...preferences }), [identity, preferences]);
  const createFormat = useCreateCustomFormat(dek, settings.licenseTier);

  /* ---------- boot: metadata + session (reload never logs you out) ---------- */
  useEffect(() => {
    let active = true;
    // A public legal page needs no vault, no Drive client and no session. It is
    // read by strangers with empty storage; warming any of that would only put
    // a Google request on the page that describes it.
    if (legalDocument) return;
    preloadDriveAuth();
    const boot = async () => {
      let meta = await getVaultMeta();
      if (!active) return;
      // Vaults created before the ID existed get one on the next open, so
      // every backup from now on carries a stable, readable vault handle.
      if (meta && !meta.vaultId) {
        meta = { ...meta, vaultId: generateVaultId() };
        await saveVaultMeta(meta);
      }
      setVaultMeta(meta);
      if (meta && !isOnboardingComplete()) markOnboardingComplete();
      if (meta) {
        const restored = await restoreSession();
        if (active && restored) {
          setDek(restored);
          await ensureFirstRunPatient(restored);
        }
      }
      setMetaLoaded(true);
    };
    void boot();

    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      active = false;
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [legalDocument]);

  /* ---------- 30-minute inactivity lock ---------- */
  useEffect(() => {
    if (!dek) return;
    return startInactivityWatch(() => {
      clearSession();
      setDek(null);
      goTo({ name: 'patients' });
      // The query cache holds the decrypted arrays; dropping it is what makes
      // the lock actually forget patient data instead of only hiding it.
      queryClient.clear();
    });
  }, [dek, queryClient]);

  const lockNow = useCallback(() => {
    clearSession();
    setDek(null);
    goTo({ name: 'patients' });
    // Same reason as the inactivity path: no decrypted rows may outlive the lock.
    queryClient.clear();
  }, [queryClient]);

  const handleLegalAccepted = useCallback(() => {
    acceptLegal();
    // `acceptLegal()` never throws. If the browser refused the write, this
    // session still proceeds on the state below and the next visit asks again —
    // a repeat prompt beats a permanent lockout. Re-read the record so the
    // failure is reported instead of silently swallowed.
    if (!hasAcceptedLegal()) {
      toast(t('legal.accept.notSaved'), { duration: 8000 });
    }
    setLegalAccepted(true);
  }, [t]);

  const handleUnlocked = async (key: CryptoKey, meta: VaultMetaRecord) => {
    markOnboardingComplete();
    setVaultMeta(meta);
    setDek(key);
    goTo({ name: 'patients' });
    await persistSession(key);
    await ensureFirstRunPatient(key);
  };

  const consultationCounts = countsQuery.data ?? {};

  const navigate = (key: NavKey) => {
    if (key === 'patients') goTo({ name: 'patients' });
    else goTo({ name: 'settings', tab: 'professional' });
  };

  const handleCreatePatient = async (values: PatientFormValues) => {
    if (!dek) return;
    const now = new Date().toISOString();
    const created = await createPatient.mutateAsync({
      id: `pat_${Date.now()}`,
      ...values,
      createdAt: now,
      updatedAt: now,
    });
    toast.success(t('toast.patientCreated'));
    goTo({ name: 'patient', patientId: created.id });
  };

  const handleUpdatePatient = async (patientId: string, values: PatientFormValues) => {
    const current = patients.find((p) => p.id === patientId);
    if (!current) return;
    await updatePatient.mutateAsync({ ...current, ...values });
    toast.success(t('toast.patientUpdated'));
  };

  const handleCreateConsultation = async (patient: Patient, templateId: string) => {
    if (!dek) return;
    // "Recientes" tracks the id the doctor actually picked, never the resolved one.
    rememberTemplateUse(templateId);
    const template = resolveTemplate(templateId, { formats: customFormats, extensions });
    const now = new Date().toISOString();
    /*
     * History-number prefixes, one per origin and never reused:
     *  - OPT  Optometría
     *  - MED  Medicina General and any other built-in fallback
     *  - PRO  the legacy `custom_format_v1` id still stored on old histories
     *  - FOR  a saved custom format, so it cannot be mistaken for a built-in
     */
    const prefix =
      templateId === 'optometry_master_v1'
        ? 'OPT'
        : templateId === 'odontology_master_v1'
          ? 'ODO'
          : templateId === CUSTOM_FORMAT_TEMPLATE_ID
            ? 'PRO'
            : customFormats.some((format) => format.id === templateId)
              ? 'FOR'
              : 'MED';
    const sequence = consultations.filter((c) => c.patientId === patient.id).length + 1;

    const created = await createConsultation.mutateAsync({
      id: `cons_${Date.now()}`,
      patientId: patient.id,
      historyNumber: `${prefix}-${now.slice(0, 4)}-${String(sequence).padStart(3, '0')}`,
      templateId: template.id,
      consultationDate: now.slice(0, 10),
      doctorSnapshot: {
        fullName: settings.fullName,
        specialty: template.specialty || settings.specialty,
        university: settings.university,
        certifications: settings.certifications,
        registryId: settings.registryId,
        clinicName: settings.clinicName,
        clinicPhone: settings.clinicPhone,
        clinicAddress: settings.clinicAddress,
      },
      values: {},
      drawings: {},
      sectionComments: {},
      printFormatting: {},
      createdAt: now,
      updatedAt: now,
    });

    toast.success(t('toast.historyCreated'));
    goTo({ name: 'consultation', patientId: patient.id, consultationId: created.id, isNew: true });
  };

  /* ------------------------------ render ------------------------------ */

  // Resolved before `metaLoaded`, `vaultMeta` and `dek`: no vault may stand
  // between a reviewer and the policy. Every other path falls through below.
  if (legalDocument) {
    return <LegalPage doc={legalDocument} />;
  }

  if (!metaLoaded) {
    return (
      <div className="page-fill flex flex-col items-center justify-center gap-3 bg-canvas text-sm text-ink-muted">
        <BrandMark variant="isotipo" decorative className="h-12 w-12" />
        {t('app.boot')}
      </div>
    );
  }

  /*
   * A brand-new doctor sees the landing first; the setup wizard asks for the
   * key and then, as step 2, for accepting the documents. Existing doctors
   * whose acceptance is missing or outdated still pass the consent door before
   * the lock screen, so no vault opens under an unaccepted policy.
   */
  if (!vaultMeta) {
    return (
      <>
        <LandingView
          hasAccount={false}
          onStart={() => setPhase('wizard')}
          onOpenExisting={() => setPhase('wizard')}
        />
        {phase === 'wizard' && (
          <OnboardingWizard
            legalAccepted={legalAccepted}
            onAcceptLegal={handleLegalAccepted}
            onCancel={async () => {
              const existing = await getVaultMeta();
              if (existing) {
                markOnboardingComplete();
                setVaultMeta(existing);
              }
              setPhase('landing');
            }}
            onComplete={async (key, meta) => {
              await handleUnlocked(key, meta);
            }}
          />
        )}
        <DriveRestorePrompt />
      </>
    );
  }

  if (!legalAccepted) {
    return <LegalAcceptance onAccepted={handleLegalAccepted} />;
  }

  if (!dek) {
    return (
      <VaultLockScreen
        vaultMeta={vaultMeta}
        onUnlocked={(key, meta) => {
          void handleUnlocked(key, meta);
        }}
      />
    );
  }

  const activeNav: NavKey = view.name === 'settings' ? 'settings' : 'patients';

  const renderContent = () => {
    if (
      patientsQuery.isLoading ||
      consultationsQuery.isLoading ||
      identityQuery.isLoading ||
      // A history on a saved format must not paint its General Medicine
      // fallback first: typing in that window would land under the wrong ids.
      // The formats query serves `[]` as placeholder data, so `isPlaceholderData`
      // is what flags the first paint, not `isLoading`.
      (view.name === 'consultation' && (formatsQuery.isLoading || formatsQuery.isPlaceholderData))
    ) {
      return <p className="text-sm text-ink-muted">{t('app.loading')}</p>;
    }

    if (view.name === 'settings') {
      return (
        <SettingsAndPlansView
          settings={settings}
          vaultMeta={vaultMeta}
          dek={dek}
          initialTab={view.tab}
          onSaveSettings={async (next: DoctorSettings) => {
            await saveSettings.mutateAsync(next);
          }}
          onVaultMetaChange={async (meta) => {
            await saveVaultMeta(meta);
            setVaultMeta(meta);
          }}
          onBackupImported={async () => {
            // A restored bundle replaces identity and preferences too.
            await Promise.all([
              patientsQuery.refetch(),
              consultationsQuery.refetch(),
              extensionsQuery.refetch(),
              formatsQuery.refetch(),
              identityQuery.refetch(),
              preferencesQuery.refetch(),
              countsQuery.refetch(),
            ]);
          }}
        />
      );
    }

    if (view.name === 'consultation') {
      const patient = patients.find((p) => p.id === view.patientId);
      const consultation = consultations.find((c) => c.id === view.consultationId);
      if (!patient || !consultation) {
        return (
          <div className="surface text-sm text-ink-soft">
            {t('errors.historyGone')}{' '}
            <button
              type="button"
              className="font-semibold text-accent-ink hover:underline"
              onClick={() => goTo({ name: 'patients' })}
            >
              {t('errors.backToPatients')}
            </button>
          </div>
        );
      }
      return (
        <ConsultationWorkspace
          key={consultation.id}
          consultation={consultation}
          patient={patient}
          settings={settings}
          watermarkBase64={identity.watermarkBase64}
          watermarkOpacity={preferences.watermarkOpacity}
          extensions={extensions.filter(
            (e) =>
              (!e.consultationId &&
                customFormats.some((format) => format.id === e.templateId && format.id === consultation.templateId)) ||
              e.consultationId === consultation.id
          )}
          formats={customFormats}
          isNew={Boolean(view.isNew)}
          onSaveConsultation={async (next: Consultation) => {
            try {
              await saveConsultation.mutateAsync(next);
            } catch {
              /* A full device or a blocked quota must never look like success. */
              toast.error(t('toast.settingsSaveFailed'));
            }
          }}
          onAddExtension={async (ext: CustomFieldExtension) => {
            await addExtension.mutateAsync(ext);
          }}
          onDeleteExtension={async (extensionId: string) => {
            await deleteExtension.mutateAsync(extensionId);
          }}
          onSaveAsFormat={async (name: string) => {
            await createFormat.mutateAsync({
              name,
              sourceTemplateId: consultation.templateId,
              consultationId: consultation.id,
            });
            toast.success(t('settings.format.created'));
          }}
          onDeleteConsultation={async () => {
            await deleteConsultationMutation.mutateAsync(consultation.id);
            toast.success(t('toast.historyDeleted'));
            goTo({ name: 'patient', patientId: patient.id });
          }}
          onBack={() => goTo({ name: 'patient', patientId: patient.id })}
          onOpenPlans={() => goTo({ name: 'settings', tab: 'plans' })}
        />
      );
    }

    if (view.name === 'patient') {
      const patient = patients.find((p) => p.id === view.patientId);
      if (!patient) {
        return (
          <div className="surface text-sm text-ink-soft">
            {t('errors.patientGone')}{' '}
            <button
              type="button"
              className="font-semibold text-accent-ink hover:underline"
              onClick={() => goTo({ name: 'patients' })}
            >
              {t('errors.backToPatients')}
            </button>
          </div>
        );
      }
      return (
        <PatientDetailPage
          key={patient.id}
          patient={patient}
          consultations={consultations.filter((c) => c.patientId === patient.id)}
          drafts={drafts}
          formats={customFormats}
          extensions={extensions}
          onBack={() => goTo({ name: 'patients' })}
          onCreateFormat={() => goTo({ name: 'settings', tab: 'format' })}
          lockedFormatIds={getLockedFormatIds(customFormats, settings.licenseTier)}
          onCreateHistory={(templateId) => void handleCreateConsultation(patient, templateId)}
          onOpenConsultation={(consultation) =>
            goTo({ name: 'consultation', patientId: patient.id, consultationId: consultation.id })
          }
          onDeleteConsultation={async (consultation) => {
            await deleteConsultationMutation.mutateAsync(consultation.id);
            toast.success(t('toast.historyDeleted'));
          }}
          onUpdatePatient={async (values) => {
            await handleUpdatePatient(patient.id, values);
          }}
          onDeletePatient={async () => {
            await deletePatient.mutateAsync(patient.id);
            toast.success(t('toast.patientDeleted'));
            goTo({ name: 'patients' });
          }}
        />
      );
    }

    return (
      <PatientsPage
        patients={patients}
        consultationCounts={consultationCounts}
        drafts={drafts}
        onCreatePatient={handleCreatePatient}
        onOpenPatient={(patient) => goTo({ name: 'patient', patientId: patient.id })}
        onOpenTips={() => goTo({ name: 'settings', tab: 'tips' })}
        onDeletePatient={async (patient) => {
          await deletePatient.mutateAsync(patient.id);
          toast.success(t('toast.patientDeleted'));
        }}
      />
    );
  };

  return (
    <AppShell
      activeNav={activeNav}
      onNavigate={navigate}
      online={online}
      onLock={lockNow}
      banner={<BetaBanner onOpenPlans={() => goTo({ name: 'settings', tab: 'plans' })} />}
    >
      <div className="space-y-4">
        <DriveAutoBackup ready={preferencesQuery.isSuccess} tier={settings.licenseTier} />
        {renderContent()}
      </div>
    </AppShell>
  );
};

export default App;
