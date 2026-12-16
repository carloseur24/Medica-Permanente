import React, { useEffect, useState } from 'react';
import { Fingerprint, KeyRound, ShieldCheck, X } from '../ui/brandIcons';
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
import { LegalAcceptance } from '../legal/LegalAcceptance';

interface OnboardingWizardProps {
  onComplete: (dek: CryptoKey, meta: VaultMetaRecord) => void;
  onCancel: () => void;
  /** True when the current legal version was already accepted on this device. */
  legalAccepted: boolean;
  onAcceptLegal: () => void;
}

// First run order: create the key, accept the documents, store the recovery
// key, then optional quick unlock. Existing doctors with an outdated policy
// are still gated separately before unlocking.
type Step = 'clave' | 'politica' | 'recuperacion' | 'huella' | 'fin';

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  onComplete,
  onCancel,
  legalAccepted,
  onAcceptLegal,
}) => {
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
      // The vault is only written when the wizard finishes. Closing the modal
      // now discards this in-memory key and leaves no usable half-made vault.
      const created = await initializeVault(pin);
      setRecoveryKey(created.recoveryKey);
      setSession({ dek: created.dek, meta: created.meta });
      setStep(legalAccepted ? 'recuperacion' : 'politica');
    } catch {
      setError(t('onboarding.key.createFailed'));
    } finally {
      setBusy(false);
    }
  };

  const persistAndComplete = async (dek: CryptoKey, meta: VaultMetaRecord) => {
    await saveVaultMeta(meta);
    onComplete(dek, meta);
  };

  const markRecoveryStored = async () => {
    if (!session || session.meta.recoveryAcknowledgedAt) return;
    const meta: VaultMetaRecord = {
      ...session.meta,
      recoveryAcknowledgedAt: new Date().toISOString(),
    };
    setSession({ ...session, meta });
  };

  const continueAfterRecovery = async () => {
    if (!session || !session.meta.recoveryAcknowledgedAt) return;
    setBusy(true);
    try {
      const available = await isPlatformAuthenticatorAvailable();
      setBiometricAvailable(available);
      if (available) {
        setStep('huella');
      } else {
        setStep('fin');
        await persistAndComplete(session.dek, session.meta);
      }
    } catch {
      setError(t('onboarding.finishFailed'));
      setStep('recuperacion');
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
      try {
        await persistAndComplete(session.dek, updated);
      } catch {
        setError(t('onboarding.finishFailed'));
      }
    } catch {
      setError(t('onboarding.fingerprint.failed'));
    } finally {
      setBusy(false);
    }
  };

  const canCreateKey = pin.trim().length >= 4 && pin === pinConfirm;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-eyebrow"
      className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-[rgba(20,24,30,0.45)] p-0 sm:items-center sm:p-6"
    >
      <div className="flex h-dvh w-full max-w-none flex-col overflow-hidden border-0 bg-surface p-4 sm:block sm:h-auto sm:max-h-[94vh] sm:max-w-[616px] sm:overflow-y-auto sm:rounded-lg sm:border sm:border-hairline sm:p-6">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <p id="onboarding-eyebrow" className="eyebrow">
            {t('onboarding.eyebrow')}
          </p>
          {/* Step badges were removed on purpose: each step's title and lead explain it. */}
          <button
            type="button"
            onClick={onCancel}
            aria-label={t('common.close')}
            className="rounded p-1 text-ink-muted hover:bg-subtle"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto sm:block sm:overflow-visible">
        <div className="my-auto pt-5">
          {step === 'clave' && (
            <form onSubmit={handleCreateKey} className="space-y-5">
              <div>
                <h1 className="text-xl font-bold text-ink">{t('onboarding.key.title')}</h1>
                <p className="mt-1.5 text-base text-ink-soft">{t('onboarding.key.lead')}</p>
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

              <button
                type="submit"
                disabled={busy || !canCreateKey}
                className="btn btn-primary w-full py-3 disabled:cursor-not-allowed disabled:border-hairline disabled:bg-subtle disabled:text-ink-muted"
              >
                {busy ? t('onboarding.key.preparing') : t('onboarding.key.continue')}
              </button>

              <p className="flex items-start gap-2 text-base text-ink-muted">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-ink" />
                {t('onboarding.key.privacy')}
              </p>
            </form>
          )}

          {step === 'politica' && (
            <LegalAcceptance
              embedded
              onAccepted={() => {
                onAcceptLegal();
                setStep('recuperacion');
              }}
            />
          )}

          {step === 'recuperacion' && (
            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-hairline bg-accent-soft text-accent-ink">
                  <KeyRound className="h-4 w-4" />
                </span>
                <div>
                  <h1 className="text-xl font-bold text-ink">{t('onboarding.recovery.title')}</h1>
                  <p className="mt-1 text-base text-ink-soft">{t('onboarding.recovery.lead')}</p>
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
                disabled={busy || !session?.meta.recoveryAcknowledgedAt}
                className="btn btn-primary w-full py-3 disabled:cursor-not-allowed disabled:border-hairline disabled:bg-subtle disabled:text-ink-muted"
              >
                {busy ? t('common.saving') : t('onboarding.recovery.continue')}
              </button>

              <p className="text-center text-base text-ink-muted">{t('onboarding.recovery.laterNote')}</p>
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
                  <p className="mt-1 text-base text-ink-soft">{t('onboarding.fingerprint.lead')}</p>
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
                onClick={() => {
                  if (!session) return;
                  setBusy(true);
                  setStep('fin');
                  void persistAndComplete(session.dek, session.meta).catch(() => {
                    setError(t('onboarding.finishFailed'));
                    setStep('huella');
                    setBusy(false);
                  });
                }}
                disabled={busy}
                className="btn btn-secondary w-full py-3 disabled:opacity-60"
              >
                {t('onboarding.fingerprint.skip')}
              </button>

              <p className="text-base text-ink-muted">{t('onboarding.fingerprint.laterNote')}</p>
            </div>
          )}

          {step === 'fin' && (
            <div className="space-y-4">
              <h1 className="text-xl font-bold text-ink">{t('onboarding.done.title')}</h1>
              <p className="text-base text-ink-soft">{t('onboarding.done.lead')}</p>
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
};

export default OnboardingWizard;
