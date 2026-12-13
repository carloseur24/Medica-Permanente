import React, { useEffect, useState } from 'react';
import { Check, Fingerprint, KeyRound, ShieldCheck, X } from '../ui/brandIcons';
import { useTranslation } from 'react-i18next';
import {
  enrollPasskeyPrf,
  initializeVault,
  isPlatformAuthenticatorAvailable,
  type VaultMetaRecord,
} from '../../crypto/vault';
import { saveVaultMeta } from '../../db/dexie';
import { TextField } from '../ui/FormControls';
import { RecoveryKeyActions } from '../ui/RecoveryKeyActions';

interface OnboardingWizardProps {
  onComplete: (dek: CryptoKey, meta: VaultMetaRecord) => void;
  onCancel: () => void;
}

// The legal step lives above the wizard now (`App` gates the whole app), so by
// the time this dialog mounts the doctor has already accepted the documents.
type Step = 'clave' | 'recuperacion' | 'huella' | 'fin';
const STEP_ORDER: Step[] = ['clave', 'recuperacion', 'huella'];

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({ onComplete, onCancel }) => {
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>('clave');
  const [pin, setPin] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [recoveryKey, setRecoveryKey] = useState('');
  const [session, setSession] = useState<{ dek: CryptoKey; meta: VaultMetaRecord } | null>(null);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    isPlatformAuthenticatorAvailable().then((ok) => {
      if (active) setBiometricAvailable(ok);
    });
    return () => {
      active = false;
    };
  }, []);

  const stepLabel = (key: Step) => {
    if (key === 'clave') return t('onboarding.steps.key');
    if (key === 'recuperacion') return t('onboarding.steps.recovery');
    return t('onboarding.steps.fingerprint');
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (pin.trim().length < 4) {
      setError(t('onboarding.key.tooShort'));
      return;
    }
    if (pin !== pinConfirm) {
      setError(t('onboarding.key.mismatch'));
      return;
    }
    setBusy(true);
    try {
      const created = await initializeVault(pin);
      await saveVaultMeta(created.meta);
      setRecoveryKey(created.recoveryKey);
      setSession({ dek: created.dek, meta: created.meta });
      setStep('recuperacion');
    } catch {
      setError(t('onboarding.key.createFailed'));
    } finally {
      setBusy(false);
    }
  };

  const markRecoveryStored = async () => {
    if (!session || session.meta.recoveryAcknowledgedAt) return;
    const meta: VaultMetaRecord = {
      ...session.meta,
      recoveryAcknowledgedAt: new Date().toISOString(),
    };
    await saveVaultMeta(meta);
    setSession({ ...session, meta });
  };

  const continueAfterRecovery = async () => {
    if (!session) return;
    setBusy(true);
    try {
      const available = await isPlatformAuthenticatorAvailable();
      setBiometricAvailable(available);
      if (available) {
        setStep('huella');
      } else {
        setStep('fin');
        onComplete(session.dek, session.meta);
      }
    } finally {
      setBusy(false);
    }
  };

  const activateFingerprint = async () => {
    if (!session) return;
    setError('');
    setBusy(true);
    try {
      const updated = await enrollPasskeyPrf(session.meta, session.dek);
      if (!updated) {
        // Do not leave onboarding: the fingerprint was not configured, so the
        // doctor stays here and can retry or explicitly choose “Ahora no”.
        setError(t('onboarding.fingerprint.unavailable'));
        return;
      }
      await saveVaultMeta(updated);
      onComplete(session.dek, updated);
    } catch {
      setError(t('onboarding.fingerprint.failed'));
    } finally {
      setBusy(false);
    }
  };

  const activeStep: Step = step === 'fin' ? 'huella' : step;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-eyebrow"
      className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-[rgba(20,24,30,0.45)] p-0 sm:items-center sm:p-6"
    >
      <div className="h-dvh w-full max-w-none overflow-y-auto border-0 bg-surface p-4 sm:h-auto sm:max-h-[94vh] sm:max-w-[616px] sm:rounded-lg sm:border sm:border-hairline sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <p id="onboarding-eyebrow" className="eyebrow">
            {t('onboarding.eyebrow')}
          </p>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t('common.close')}
            className="rounded p-1 text-ink-muted hover:bg-subtle"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ol className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold">
          {STEP_ORDER.map((item, index) => {
            if (item === 'huella' && !biometricAvailable) return null;
            const currentIndex = STEP_ORDER.indexOf(activeStep);
            const state = index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'next';
            return (
              <li
                key={item}
                className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 ${
                  state === 'current'
                    ? 'border-accent bg-accent-soft text-accent-ink'
                    : state === 'done'
                      ? 'border-hairline bg-surface text-ink-soft'
                      : 'border-line bg-transparent text-ink-muted'
                }`}
              >
                {state === 'done' ? <Check className="h-3 w-3" /> : <span>{index + 1}</span>}
                {stepLabel(item)}
              </li>
            );
          })}
        </ol>

        <div className="mt-5">
          {step === 'clave' && (
            <form onSubmit={handleCreateKey} className="space-y-5">
              <div>
                <h1 className="text-xl font-bold text-ink">{t('onboarding.key.title')}</h1>
                <p className="mt-1.5 text-sm text-ink-soft">{t('onboarding.key.lead')}</p>
              </div>

              <div className="space-y-3">
                <TextField
                  id="pin"
                  label={t('onboarding.key.label')}
                  type="password"
                  value={pin}
                  onChange={setPin}
                  autoComplete="new-password"
                  required
                />
                <TextField
                  id="pin2"
                  label={t('onboarding.key.confirmLabel')}
                  type="password"
                  value={pinConfirm}
                  onChange={setPinConfirm}
                  autoComplete="new-password"
                  required
                />
              </div>

              {error && <p className="text-sm font-semibold text-danger">{error}</p>}

              <button type="submit" disabled={busy} className="btn btn-primary w-full py-3 disabled:opacity-60">
                {busy ? t('onboarding.key.preparing') : t('onboarding.key.continue')}
              </button>

              <p className="flex items-start gap-2 text-xs text-ink-muted">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-ink" />
                {t('onboarding.key.privacy')}
              </p>
            </form>
          )}

          {step === 'recuperacion' && (
            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-hairline bg-accent-soft text-accent-ink">
                  <KeyRound className="h-4 w-4" />
                </span>
                <div>
                  <h1 className="text-xl font-bold text-ink">{t('onboarding.recovery.title')}</h1>
                  <p className="mt-1 text-sm text-ink-soft">{t('onboarding.recovery.lead')}</p>
                </div>
              </div>

              <RecoveryKeyActions
                recoveryKey={recoveryKey}
                onStored={markRecoveryStored}
                detectExistingVault
              />

              {error && <p className="text-sm font-semibold text-danger">{error}</p>}

              <button
                type="button"
                onClick={continueAfterRecovery}
                disabled={busy}
                className="btn btn-primary w-full py-3 disabled:opacity-50"
              >
                {busy ? t('common.saving') : t('onboarding.recovery.continue')}
              </button>

              <p className="text-center text-xs text-ink-muted">{t('onboarding.recovery.laterNote')}</p>
            </div>
          )}

          {step === 'huella' && (
            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-hairline bg-accent-soft text-accent-ink">
                  <Fingerprint className="h-4 w-4" />
                </span>
                <div>
                  <h1 className="text-xl font-bold text-ink">{t('onboarding.fingerprint.title')}</h1>
                  <p className="mt-1 text-sm text-ink-soft">{t('onboarding.fingerprint.lead')}</p>
                </div>
              </div>

              {error && <p className="text-sm font-semibold text-danger">{error}</p>}

              <button
                type="button"
                onClick={activateFingerprint}
                disabled={busy}
                className="btn btn-primary w-full py-3 disabled:opacity-60"
              >
                <Fingerprint className="h-4 w-4" />
                {busy ? t('onboarding.fingerprint.activating') : t('onboarding.fingerprint.activate')}
              </button>

              <button
                type="button"
                onClick={() => session && onComplete(session.dek, session.meta)}
                disabled={busy}
                className="btn btn-secondary w-full py-3 disabled:opacity-60"
              >
                {t('onboarding.fingerprint.skip')}
              </button>

              <p className="text-xs text-ink-muted">{t('onboarding.fingerprint.laterNote')}</p>
            </div>
          )}

          {step === 'fin' && (
            <div className="space-y-4">
              <h1 className="text-xl font-bold text-ink">{t('onboarding.done.title')}</h1>
              <p className="text-sm text-ink-soft">{t('onboarding.done.lead')}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default OnboardingWizard;
