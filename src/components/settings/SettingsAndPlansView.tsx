import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  Check,
  CloudUpload,
  Download,
  ExternalLink,
  FileText,
  Fingerprint,
  KeyRound,
  MessageCircle,
  ShieldCheck,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from '../ui/brandIcons';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { DoctorSettings } from '../../types';
import type { VaultMetaRecord } from '../../crypto/vault';
import {
  enrollPasskeyPrf,
  hasPasskeyEnrolled,
  isPlatformAuthenticatorAvailable,
  reissueRecoveryKey,
} from '../../crypto/vault';
import { buildConciergeWhatsAppUrl, type ConciergeIntent } from '../../print/watermarkPromptConfig';
import { exportEncryptedBackup, importEncryptedBackup } from '../../db/dexie';
import { localBackupFileName } from '../../lib/backupNaming';
import {
  describeDriveError,
  getDriveState,
  isSameDay,
  saveBackupToDrive,
  subscribeDriveState,
} from '../../lib/googleDrive';
import { BETA_REWARD_MONTHS, canCustomizeWatermark } from '../../templates/config';
import {
  FEATURE_CATEGORIES,
  FEATURE_CATALOG,
  isFeatureUnlocked,
} from '../../templates/features';
import { FileField, RangeField, TextField } from '../ui/FormControls';
import {
  canPromptInstall,
  isStandaloneMode,
  promptInstall,
  subscribeInstallPrompt,
} from '../../lib/installPrompt';
import { FIELD_LIMITS } from '../../lib/limits';
import { ConfirmDeleteModal } from '../ui/ConfirmDeleteModal';
import { RecoveryKeyActions } from '../ui/RecoveryKeyActions';
import { LEGAL_DOCUMENTS } from '../../legal/legalDocuments';
import { useAutosaveReporter, type AutosaveState } from '../../lib/autosave';
import { FormatBuilder } from '../templates/FormatBuilder';

export type SettingsTab = 'professional' | 'format' | 'security' | 'plans' | 'tips';

interface SettingsAndPlansViewProps {
  settings: DoctorSettings;
  vaultMeta?: VaultMetaRecord;
  dek: CryptoKey | null;
  initialTab?: SettingsTab;
  onSaveSettings: (next: DoctorSettings) => Promise<void>;
  onVaultMetaChange: (meta: VaultMetaRecord) => Promise<void>;
  onBackupImported: () => Promise<void>;
}

const TAB_KEYS: Array<{ id: SettingsTab; key: string }> = [
  { id: 'professional', key: 'settings.tabs.professional' },
  { id: 'format', key: 'settings.tabs.format' },
  { id: 'security', key: 'settings.tabs.security' },
  { id: 'plans', key: 'settings.tabs.plans' },
  { id: 'tips', key: 'settings.tabs.tips' },
];

const FREE_ITEMS = ['freeItem1', 'freeItem2', 'freeItem3', 'freeItem4', 'freeItem5', 'freeItem6'];
const PRO_ITEMS = ['proItem1', 'proItem2', 'proItem3', 'proItem4', 'proItem5', 'proItem6'];
const FOUNDER_ITEMS = ['founderItem1', 'founderItem2', 'founderItem3', 'founderItem4'];

export const SettingsAndPlansView: React.FC<SettingsAndPlansViewProps> = ({
  settings,
  vaultMeta,
  dek,
  initialTab = 'professional',
  onSaveSettings,
  onVaultMetaChange,
  onBackupImported,
}) => {
  const { t } = useTranslation();
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [form, setForm] = useState<DoctorSettings>(settings);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [newRecoveryKey, setNewRecoveryKey] = useState('');
  const [pendingDestructive, setPendingDestructive] = useState<
    'recovery' | 'fingerprint' | 'logo' | null
  >(null);
  const [busy, setBusy] = useState(false);
  const [driveBusy, setDriveBusy] = useState(false);
  const [saveState, setSaveState] = useState<AutosaveState | null>(null);
  const [promptAvailable, setPromptAvailable] = useState(canPromptInstall());
  const [standalone, setStandalone] = useState(isStandaloneMode());
  const canBrand = canCustomizeWatermark(form.licenseTier);
  const isPaid = settings.licenseTier !== 'free';
  const driveState = useSyncExternalStore(subscribeDriveState, getDriveState, getDriveState);
  const backedUpToday = isSameDay(driveState.lastBackupAt);
  const driveBackupTime = driveState.lastBackupAt
    ? new Date(driveState.lastBackupAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';
  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(settings), [form, settings]);

  useAutosaveReporter(saveState);

  useEffect(() => setTab(initialTab), [initialTab]);

  /** Adopt incoming settings only when the form has no unsaved edits. */
  const lastSettings = useRef(settings);
  useEffect(() => {
    const previous = lastSettings.current;
    lastSettings.current = settings;
    setForm((current) =>
      JSON.stringify(current) === JSON.stringify(previous) ? settings : current
    );
  }, [settings]);

  useEffect(() => {
    let active = true;
    isPlatformAuthenticatorAvailable().then((ok) => {
      if (active) setBiometricAvailable(ok);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(
    () =>
      subscribeInstallPrompt(() => {
        setPromptAvailable(canPromptInstall());
        setStandalone(isStandaloneMode());
      }),
    []
  );

  /** Saves run one at a time; the last one decides when "Guardando" ends. */
  const saveChain = useRef<Promise<void>>(Promise.resolve());
  const saveSeq = useRef(0);

  const persist = (next: DoctorSettings) => {
    const seq = ++saveSeq.current;
    setSaveState({ status: 'saving' });
    saveChain.current = saveChain.current
      .then(() => onSaveSettings(next))
      .then(() => {
        if (seq === saveSeq.current) setSaveState({ status: 'saved', savedAt: Date.now() });
      })
      .catch(() => {
        if (seq === saveSeq.current) {
          setSaveState(null);
          toast.error(t('toast.settingsSaveFailed'));
        }
      });
    return saveChain.current;
  };

  useEffect(() => {
    if (!dirty) return;
    setSaveState({ status: 'saving' });
    const timer = window.setTimeout(() => {
      void persist(form);
    }, 1200);
    return () => window.clearTimeout(timer);
    // `persist` closes over the latest `form` and `onSaveSettings`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, dirty]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await persist(form);
  };

  const handleLogoFile = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setForm({ ...form, watermarkBase64: reader.result });
    };
    reader.readAsDataURL(file);
  };

  const handleExport = async () => {
    const json = await exportEncryptedBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = localBackupFileName(vaultMeta);
    link.click();
    URL.revokeObjectURL(url);
    toast.success(t('toast.backupExported'));
  };

  const handleImport = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const res = await importEncryptedBackup(text);
      await onBackupImported();
      toast.success(
        t('toast.backupRestored', {
          patients: res.importedPatients,
          consultations: res.importedConsultations,
        })
      );
    } catch {
      toast.error(t('toast.backupInvalid'));
    }
  };

  const startFingerprint = async () => {
    if (!dek || !vaultMeta) return;
    setBusy(true);
    try {
      const updated = await enrollPasskeyPrf(vaultMeta, dek);
      if (updated) {
        await onVaultMetaChange(updated);
        toast.success(t('toast.fingerprintOn'));
      } else {
        toast.warning(t('toast.fingerprintDenied'));
      }
    } catch {
      toast.error(t('toast.fingerprintFailed'));
    } finally {
      setBusy(false);
    }
  };

  const removeFingerprint = async () => {
    if (!vaultMeta) return;
    const next: VaultMetaRecord = { ...vaultMeta };
    delete next.wrappedDekPasskey;
    delete next.passkeyCredentialIdB64;
    delete next.passkeyPrfSaltB64;
    await onVaultMetaChange(next);
    toast.message(t('toast.fingerprintOff'));
  };

  const renewRecoveryKey = async () => {
    if (!dek || !vaultMeta) return;
    setBusy(true);
    try {
      const { meta, recoveryKey } = await reissueRecoveryKey(vaultMeta, dek);
      await onVaultMetaChange(meta);
      setNewRecoveryKey(recoveryKey);
      toast.success(t('toast.recoveryRenewed'));
    } finally {
      setBusy(false);
    }
  };

  /** Only a download or Drive upload counts as "stored". */
  const markRecoveryStored = async () => {
    if (!vaultMeta) return;
    await onVaultMetaChange({
      ...vaultMeta,
      recoveryAcknowledgedAt: new Date().toISOString(),
    });
  };

  const handleDriveBackup = async () => {
    setDriveBusy(true);
    try {
      await saveBackupToDrive();
      toast.success(t('toast.driveBackupDone'));
    } catch (error) {
      const { key, level } = describeDriveError(error);
      if (level === 'message') toast.message(t(key));
      else toast.error(t(key));
    } finally {
      setDriveBusy(false);
    }
  };

  const contact = useMemo(
    () => ({
      doctorName: form.fullName,
      clinicName: form.clinicName,
      specialty: form.specialty,
    }),
    [form.fullName, form.clinicName, form.specialty]
  );

  const waUrl = (intent: ConciergeIntent) => buildConciergeWhatsAppUrl({ intent, ...contact });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">{t('settings.title')}</h1>
      </div>

      <div className="no-print flex gap-1 overflow-x-auto border-b border-line pb-0">
        {TAB_KEYS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            aria-current={tab === item.id ? 'page' : undefined}
            className={`shrink-0 border-b-2 px-3 py-2 text-sm font-semibold ${
              tab === item.id
                ? 'border-accent text-accent-ink'
                : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            {t(item.key)}
          </button>
        ))}
      </div>

      {tab === 'professional' && (
        <form onSubmit={handleSave} className="space-y-4">
          <section className="surface space-y-3">
            <div>
              <h2 className="text-base font-bold text-ink">{t('settings.professional.title')}</h2>
              <p className="text-base text-ink-muted">{t('settings.professional.lead')}</p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextField
                label={t('settings.professional.fullName')}
                maxLength={FIELD_LIMITS.short}
                value={form.fullName}
                onChange={(value) => setForm({ ...form, fullName: value })}
              />
              <TextField
                label={t('settings.professional.specialty')}
                maxLength={FIELD_LIMITS.short}
                value={form.specialty}
                onChange={(value) => setForm({ ...form, specialty: value })}
              />
              <TextField
                label={t('settings.professional.university')}
                maxLength={FIELD_LIMITS.short}
                value={form.university}
                onChange={(value) => setForm({ ...form, university: value })}
              />
              <TextField
                label={t('settings.professional.registry')}
                maxLength={FIELD_LIMITS.short}
                value={form.registryId}
                onChange={(value) => setForm({ ...form, registryId: value })}
              />
              <TextField
                label={t('settings.professional.clinic')}
                maxLength={FIELD_LIMITS.short}
                value={form.clinicName}
                onChange={(value) => setForm({ ...form, clinicName: value })}
              />
              <TextField
                label={t('settings.professional.phone')}
                maxLength={FIELD_LIMITS.short}
                value={form.clinicPhone}
                onChange={(value) => setForm({ ...form, clinicPhone: value })}
                type="tel"
                inputMode="tel"
              />
              <div className="sm:col-span-2">
                <TextField
                  label={t('settings.professional.address')}
                  maxLength={FIELD_LIMITS.short}
                  value={form.clinicAddress}
                  onChange={(value) => setForm({ ...form, clinicAddress: value })}
                />
              </div>
            </div>
          </section>
        </form>
      )}

      {tab === 'format' && (
        <div className="space-y-5">
          <FormatBuilder dek={dek} licenseTier={form.licenseTier} />
        <form onSubmit={handleSave} className="space-y-4">
          <section className="surface space-y-4">
            <div>
              <h2 className="text-base font-bold text-ink">{t('settings.document.title')}</h2>
              <p className="text-base text-ink-muted">{t('settings.document.lead')}</p>
            </div>

            <div className="space-y-2">
              {form.watermarkBase64 ? (
                <>
                  <div className="flex items-center justify-center rounded border-2 border-dashed border-line bg-muted p-4">
                    <img
                      src={form.watermarkBase64}
                      alt={t('settings.document.currentLogo')}
                      className="h-24 max-w-[12rem] rounded border border-hairline bg-white object-contain p-2"
                    />
                  </div>
                  {canBrand ? (
                    <button
                      type="button"
                      onClick={() => setPendingDestructive('logo')}
                      className="btn btn-danger text-sm"
                    >
                      <Trash2 className="h-4 w-4" /> {t('settings.document.remove')}
                    </button>
                  ) : (
                    <p className="text-base text-ink-soft">
                      {t('settings.document.freeWatermarkNote')}
                    </p>
                  )}
                </>
              ) : canBrand ? (
                <FileField
                  variant="dropzone"
                  accept="image/*"
                  onFile={handleLogoFile}
                  label={
                    <span className="flex flex-col items-center gap-1">
                      <Upload className="h-5 w-5" />
                      <span className="font-semibold text-ink">{t('settings.document.upload')}</span>
                    </span>
                  }
                />
              ) : (
                <p className="text-base text-ink-soft">
                  {t('settings.document.freeWatermarkNote')}
                </p>
              )}
            </div>

            <div className="space-y-2 rounded border-2 border-ink p-3">
              <p className="text-base font-bold text-ink">{t('settings.document.serviceTitle')}</p>
              <p className="text-base text-ink-soft">
                {t('settings.document.whatsappHint', {
                  price: t('settings.document.extraLogoPrice'),
                })}
              </p>
              <a
                href={waUrl('logo')}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary w-full text-sm sm:w-auto"
              >
                <ExternalLink className="h-4 w-4" /> {t('settings.document.whatsapp')}
              </a>
            </div>
          </section>

          <section className="surface space-y-4">
            <div>
              <h2 className="text-base font-bold text-ink">{t('settings.style.title')}</h2>
              <p className="text-base text-ink-muted">{t('settings.style.lead')}</p>
            </div>

            {canBrand ? (
              <RangeField
                label={t('settings.style.opacity')}
                min={0.03}
                max={0.25}
                step={0.01}
                value={form.watermarkOpacity}
                onChange={(value) => setForm({ ...form, watermarkOpacity: value })}
                formatValue={(value) => `${Math.round(value * 100)}%`}
                hint={t('settings.style.opacityHint')}
              />
            ) : (
              <p className="text-base text-ink-soft">{t('settings.document.freeWatermarkNote')}</p>
            )}

            <div>
              <p className="eyebrow mb-1">{t('settings.style.preview')}</p>
              <div
                className="relative mx-auto aspect-[8.5/11] w-full max-w-[320px] overflow-hidden rounded border border-hairline bg-white p-4"
                aria-label={t('settings.style.previewAlt')}
              >
                {form.watermarkBase64 && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <img
                      src={form.watermarkBase64}
                      alt=""
                      className="w-[55%] max-w-[180px] object-contain grayscale"
                      style={{ opacity: form.watermarkOpacity }}
                    />
                  </div>
                )}
                <div className="relative space-y-1.5">
                  <div className="h-2 w-2/3 rounded-full bg-hairline" />
                  <div className="h-1.5 w-1/2 rounded-full bg-line" />
                  <div className="mt-3 space-y-1">
                    {[90, 84, 88, 72, 80, 60].map((w, i) => (
                      <div
                        key={i}
                        className="h-1 rounded-full bg-line"
                        style={{ width: `${w}%` }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded border border-line bg-muted p-3 text-base text-ink-soft">
              <p className="font-semibold text-ink">{t('settings.style.tipsTitle')}</p>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                <li>{t('settings.style.tip1')}</li>
                <li>{t('settings.style.tip2')}</li>
                <li>{t('settings.style.tip3')}</li>
              </ul>
            </div>
          </section>

          <section className="surface space-y-3">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-ink">{t('legal.links.title')}</h2>
              <p className="text-base text-ink-soft">{t('legal.links.lead')}</p>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
              <a
                href={LEGAL_DOCUMENTS.privacidad.path}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary w-full py-3 text-sm sm:w-auto"
              >
                <FileText className="h-4 w-4" /> {t('legal.links.privacy')}
              </a>
              <a
                href={LEGAL_DOCUMENTS.terminos.path}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary w-full py-3 text-sm sm:w-auto"
              >
                <FileText className="h-4 w-4" /> {t('legal.links.terms')}
              </a>
            </div>
          </section>
        </form>
        </div>
      )}

      {tab === 'tips' && (
        <div className="space-y-4">
          <section className="surface space-y-3">
            <div>
              <h2 className="text-base font-bold text-ink">{t('settings.tips.voiceTitle')}</h2>
              <p className="text-base text-ink-soft">{t('settings.tips.voiceLead')}</p>
            </div>
            <ol className="list-decimal space-y-2 pl-5 text-base text-ink-soft">
              <li>{t('settings.tips.voiceStep1')}</li>
              <li>{t('settings.tips.voiceStep2')}</li>
              <li>{t('settings.tips.voiceStep3')}</li>
            </ol>
            <p className="rounded border border-line bg-muted p-3 text-base text-ink-soft">
              {t('settings.tips.voicePrivacy')}
            </p>
          </section>

          <section className="surface space-y-3">
            <div>
              <h2 className="text-base font-bold text-ink">{t('settings.tips.installTitle')}</h2>
              <p className="text-base text-ink-soft">{t('settings.tips.installLead')}</p>
            </div>
            {standalone ? (
              <p className="flex items-center gap-2 text-sm font-semibold text-ok">
                <ShieldCheck className="h-4 w-4" /> {t('install.alreadyInstalled')}
              </p>
            ) : (
              <>
                {promptAvailable && (
                  <button
                    type="button"
                    onClick={() => void promptInstall()}
                    className="btn btn-primary text-sm"
                  >
                    {t('install.installNow')}
                  </button>
                )}
                <div className="space-y-2 text-base text-ink-soft">
                  <p>
                    <span className="font-semibold text-ink">{t('install.iphoneLabel')}</span>{' '}
                    {t('install.iosSteps')}
                  </p>
                  <p>
                    <span className="font-semibold text-ink">{t('install.androidLabel')}</span>{' '}
                    {t('install.androidSteps')}
                  </p>
                  <p>
                    <span className="font-semibold text-ink">{t('install.computerLabel')}</span>{' '}
                    {t('install.browserSteps')}
                  </p>
                </div>
              </>
            )}
          </section>

          <section className="surface space-y-2">
            <h2 className="text-base font-bold text-ink">{t('settings.tips.moreTitle')}</h2>
            <p className="text-base text-ink-soft">{t('settings.tips.moreBody')}</p>
          </section>
        </div>
      )}

      {tab === 'security' && (
        <div className="space-y-4">
          <section className="surface space-y-3">
            <h2 className="text-base font-bold text-ink">{t('settings.security.fingerprintTitle')}</h2>
            {hasPasskeyEnrolled(vaultMeta) ? (
              <>
                <p className="flex items-center gap-2 text-sm font-semibold text-ok">
                  <ShieldCheck className="h-4 w-4" /> {t('settings.security.fingerprintOn')}
                </p>
                <button
                  type="button"
                  onClick={() => setPendingDestructive('fingerprint')}
                  className="btn btn-secondary text-sm"
                >
                  <Trash2 className="h-4 w-4" /> {t('settings.security.fingerprintOff')}
                </button>
              </>
            ) : biometricAvailable ? (
              <>
                <p className="text-base text-ink-soft">{t('settings.security.fingerprintAvailable')}</p>
                <button
                  type="button"
                  onClick={startFingerprint}
                  disabled={busy || !dek}
                  className="btn btn-primary text-sm disabled:opacity-60"
                >
                  <Fingerprint className="h-4 w-4" /> {t('settings.security.fingerprintActivate')}
                </button>
              </>
            ) : (
              <p className="text-base text-ink-soft">{t('settings.security.fingerprintUnavailable')}</p>
            )}
          </section>

          <section className="surface space-y-3">
            <h2 className="text-base font-bold text-ink">{t('settings.security.recoveryTitle')}</h2>
            <p className="text-base text-ink-soft">
              {vaultMeta?.recoveryAcknowledgedAt
                ? t('settings.security.recoverySaved', {
                    date: new Date(vaultMeta.recoveryAcknowledgedAt).toLocaleDateString(),
                  })
                : t('settings.security.recoveryNotSaved')}
            </p>
            <button
              type="button"
              onClick={() => setPendingDestructive('recovery')}
              disabled={busy}
              className={`btn ${vaultMeta?.recoveryAcknowledgedAt ? 'btn-secondary' : 'btn-primary'} text-sm disabled:opacity-60`}
            >
              <KeyRound className="h-4 w-4" />
              {vaultMeta?.recoveryAcknowledgedAt
                ? t('settings.security.recoveryNew')
                : t('settings.security.recoveryCreate')}
            </button>

            {newRecoveryKey && (
              <div className="space-y-2">
                <RecoveryKeyActions recoveryKey={newRecoveryKey} onStored={markRecoveryStored} />
                <p className="text-xs text-ink-muted">{t('settings.security.recoveryNote')}</p>
              </div>
            )}
          </section>

          <section className="surface space-y-3">
            <h2 className="text-base font-bold text-ink">{t('settings.backup.title')}</h2>
            <p className="text-base text-ink-soft">{t('settings.backup.body')}</p>
            {!vaultMeta?.recoveryAcknowledgedAt && (
              <div className="rounded border border-line bg-muted p-3 text-sm">
                <p className="font-semibold text-ink">{t('settings.backup.keyMissingTitle')}</p>
                <p className="mt-1 text-ink-soft">{t('settings.backup.keyMissingBody')}</p>
              </div>
            )}
            <div className="space-y-2">
              {backedUpToday && (
                <p className="flex items-center gap-2 text-sm font-semibold text-ok">
                  <ShieldCheck className="h-4 w-4" />
                  {t('settings.backup.doneToday', { time: driveBackupTime })}
                </p>
              )}
              <button
                type="button"
                onClick={handleDriveBackup}
                disabled={driveBusy}
                className="btn btn-secondary text-sm disabled:opacity-60"
              >
                <CloudUpload className="h-4 w-4" />
                {driveBusy
                  ? t('settings.backup.driveSaving')
                  : driveState.connected
                    ? t('settings.backup.driveNow')
                    : t('settings.backup.drive')}
              </button>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button type="button" onClick={handleExport} className="btn btn-secondary w-full py-3 text-sm">
                  <Download className="h-4 w-4" /> {t('settings.backup.export')}
                </button>
                <FileField
                  accept=".mpenc,.json"
                  onFile={handleImport}
                  className="w-full py-3 text-sm"
                  label={
                    <>
                      <Upload className="h-4 w-4" /> {t('settings.backup.restore')}
                    </>
                  }
                />
              </div>
            </div>
          </section>

          <section className="surface space-y-2">
            <h2 className="text-base font-bold text-ink">{t('settings.security.sessionTitle')}</h2>
            <p className="text-base text-ink-soft">{t('settings.security.sessionBody')}</p>
          </section>
        </div>
      )}

      {tab === 'plans' && (
        <div className="space-y-7">
          <div className="rounded-md border border-accent bg-accent-soft p-4 sm:p-5">
            <p className="text-base font-bold text-ink">
              {t('beta.rewardHeadline', { months: BETA_REWARD_MONTHS })}
            </p>
            <p className="mt-2 text-base text-ink-soft">{t('beta.unlockedNote')}</p>
            <p className="mt-2 text-base text-ink-soft">{t('beta.rewardDetail', { months: BETA_REWARD_MONTHS })}</p>
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-bold tracking-tight text-ink">
              {t('settings.plans.plansTitle')}
            </h2>
            <p className="text-base text-ink-soft">{t('settings.plans.plansLead')}</p>
            <p className="text-sm text-ink-muted">{t('settings.plans.futureNote')}</p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="flex flex-col gap-4 rounded-lg border border-hairline bg-surface p-4 sm:p-5">
              <div className="space-y-2">
                <p className="eyebrow">{t('settings.plans.freeTitle')}</p>
                <p className="text-2xl font-bold text-ink">{t('settings.plans.freePrice')}</p>
                <ul className="space-y-2.5 text-base text-ink-soft">
                  {FREE_ITEMS.map((key) => (
                    <li key={key} className="flex items-start gap-2">
                      <Check className="mt-1 h-4 w-4 shrink-0 text-accent-ink" />{' '}
                      <span>{t(`settings.plans.${key}`)}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {!isPaid && (
                <span className="mt-auto rounded-full border border-hairline px-3 py-1.5 text-center text-xs font-semibold text-ink-soft">
                  {t('settings.plans.current')}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-4 rounded-lg border-2 border-accent bg-surface p-4 sm:p-5">
              <div className="space-y-2">
                <p className="eyebrow text-accent-ink">{t('settings.plans.proEyebrow')}</p>
                <p className="text-2xl font-bold text-ink">
                  {t('settings.plans.proPrice')}{' '}
                  <span className="text-sm font-normal text-ink-muted">{t('settings.plans.proPeriod')}</span>
                </p>
                <p className="text-xs text-ink-muted">{t('settings.plans.priceNote')}</p>
                <ul className="space-y-2.5 text-base text-ink-soft">
                  {PRO_ITEMS.map((key) => (
                    <li key={key} className="flex items-start gap-2">
                      <Check className="mt-1 h-4 w-4 shrink-0 text-accent-ink" />{' '}
                      <span>{t(`settings.plans.${key}`)}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {isPaid ? (
                <span className="mt-auto rounded-full border border-hairline px-3 py-1.5 text-center text-xs font-semibold text-ink-soft">
                  {t('settings.plans.current')}
                </span>
              ) : (
                <a
                  href={waUrl('pro')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary mt-auto w-full py-3 text-sm"
                >
                  {t('settings.plans.proCta')}
                </a>
              )}
            </div>

            <div className="flex flex-col gap-4 rounded-lg border border-hairline bg-surface p-4 sm:p-5">
              <div className="space-y-2">
                <p className="eyebrow">{t('settings.plans.founderEyebrow')}</p>
                <p className="text-2xl font-bold text-ink">
                  {t('settings.plans.founderPrice')}{' '}
                  <span className="text-sm font-normal text-ink-muted">
                    {t('settings.plans.founderPeriod')}
                  </span>
                </p>
                <p className="text-xs text-ink-muted">{t('settings.plans.priceNote')}</p>
                <ul className="space-y-2.5 text-base text-ink-soft">
                  {FOUNDER_ITEMS.map((key) => (
                    <li key={key} className="flex items-start gap-2">
                      <Check className="mt-1 h-4 w-4 shrink-0 text-accent-ink" />{' '}
                      <span>{t(`settings.plans.${key}`)}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <a
                href={waUrl('founder')}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary mt-auto w-full py-3 text-sm"
              >
                {t('settings.plans.founderCta')}
              </a>
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="text-lg font-bold tracking-tight text-ink">
              {t('settings.plans.teamGroupTitle')}
            </h2>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="flex min-w-0 items-stretch rounded-lg border border-hairline bg-surface p-4 sm:p-5">
                <div className="plan-rail bg-plan-clinic-rail">
                  <Users className="h-5 w-5 text-plan-clinic-ink" />
                </div>
                <div className="plan-body">
                  <p className="text-base font-bold text-ink">{t('settings.plans.teamTitle')}</p>
                  <p className="text-base text-ink-soft">{t('settings.plans.teamBody')}</p>
                  <a
                    href={waUrl('team')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-accent-ink hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> {t('settings.plans.teamCta')}
                  </a>
                </div>
              </div>
              <div className="flex min-w-0 items-stretch rounded-lg border border-hairline bg-surface p-4 sm:p-5">
                <div className="plan-rail bg-plan-uni-rail">
                  <Sparkles className="h-5 w-5 text-plan-uni-ink" />
                </div>
                <div className="plan-body">
                  <p className="text-base font-bold text-ink">{t('settings.plans.uniTitle')}</p>
                  <p className="text-base text-ink-soft">{t('settings.plans.uniBody')}</p>
                  <a
                    href={waUrl('university')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-accent-ink hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> {t('settings.plans.uniCta')}
                  </a>
                </div>
              </div>
            </div>
          </div>

          <section className="space-y-4 rounded-lg border border-hairline bg-surface p-4 sm:p-5">
            <div className="space-y-2">
              <h2 className="text-lg font-bold tracking-tight text-ink">
                {t('settings.plans.benefitsGroupTitle')}
              </h2>
              <p className="text-base text-ink-soft">{t('settings.plans.featuresLead')}</p>
            </div>
            <div className="space-y-6">
              {FEATURE_CATEGORIES.map((category) => {
                const items = FEATURE_CATALOG.filter((feature) => feature.category === category);
                if (items.length === 0) return null;
                return (
                  <div key={category}>
                    <h3 className="eyebrow mb-2">{t(`features.categories.${category}`)}</h3>
                    <ul className="divide-y divide-line">
                      {items.map((feature) => {
                        const unlocked = isFeatureUnlocked(feature, settings.licenseTier);
                        return (
                          <li
                            key={feature.id}
                            className="flex items-start justify-between gap-3 py-3 text-base"
                          >
                            <span
                              className={`min-w-0 flex-1 ${
                                unlocked ? 'text-ink-soft' : 'text-ink-muted line-through'
                              }`}
                            >
                              {t(`features.items.${feature.id}`)}
                            </span>
                            <span
                              className={`shrink-0 rounded border px-2 py-0.5 text-xs font-semibold ${
                                feature.tier === 'free'
                                  ? 'border-hairline text-ink-soft'
                                  : feature.tier === 'pro'
                                    ? 'border-accent text-accent-ink'
                                    : 'border-warn-line bg-warn-soft text-warn-ink'
                              }`}
                            >
                              {t(`features.tier.${feature.tier}`)}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="space-y-4 rounded-lg border border-hairline bg-surface p-4 sm:p-5">
            <div className="space-y-2">
              <h2 className="text-lg font-bold tracking-tight text-ink">{t('settings.contact.title')}</h2>
              <p className="text-base text-ink-soft">{t('settings.contact.lead')}</p>
            </div>
            <a
              href={waUrl('support')}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary w-full py-3 text-sm sm:w-auto"
            >
              <MessageCircle className="h-4 w-4" /> {t('settings.contact.cta')}
            </a>
          </section>
        </div>
      )}

      {pendingDestructive && (
        <ConfirmDeleteModal
          title={
            pendingDestructive === 'recovery'
              ? t('settings.security.recoveryRenewTitle')
              : pendingDestructive === 'fingerprint'
                ? t('settings.security.fingerprintOffTitle')
                : t('settings.document.removeTitle')
          }
          description={
            pendingDestructive === 'recovery'
              ? t('settings.security.recoveryRenewBody')
              : pendingDestructive === 'fingerprint'
                ? t('settings.security.fingerprintOffBody')
                : t('settings.document.removeBody')
          }
          onCancel={() => setPendingDestructive(null)}
          onConfirm={async () => {
            if (pendingDestructive === 'recovery') await renewRecoveryKey();
            else if (pendingDestructive === 'fingerprint') await removeFingerprint();
            else setForm({ ...form, watermarkBase64: '' });
            setPendingDestructive(null);
          }}
        />
      )}

      <div
        className={`no-print sticky bottom-[var(--shell-bottom)] z-30 -mx-4 border-t border-line bg-canvas/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 ${
          tab === 'professional' || tab === 'format' ? '' : 'hidden'
        }`}
      >

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void persist(form)}
            className="btn btn-primary text-sm shadow-overlay"
          >
            <Save className="h-4 w-4" /> {t('common.save')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsAndPlansView;
