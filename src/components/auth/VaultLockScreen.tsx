import React, { useEffect, useState } from 'react';
import { ChevronRight, Fingerprint, KeyRound } from '../ui/brandIcons';
import { useTranslation } from 'react-i18next';
import {
  hasPasskeyEnrolled,
  isPlatformAuthenticatorAvailable,
  unlockVaultWithPasskey,
  unlockVaultWithPin,
  unlockVaultWithRecoveryKey,
  type VaultMetaRecord,
} from '../../crypto/vault';
import { TextField } from '../ui/FormControls';

interface VaultLockScreenProps {
  vaultMeta: VaultMetaRecord;
  onUnlocked: (dek: CryptoKey, meta: VaultMetaRecord) => void;
}

const WHAT_IS_KEYS = ['offline', 'private', 'free', 'pro'] as const;

export const VaultLockScreen: React.FC<VaultLockScreenProps> = ({ vaultMeta, onUnlocked }) => {
  const { t } = useTranslation();
  const [pin, setPin] = useState('');
  const [recoveryInput, setRecoveryInput] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [fingerprintReady, setFingerprintReady] = useState(false);

  useEffect(() => {
    let active = true;
    if (!hasPasskeyEnrolled(vaultMeta)) return;
    isPlatformAuthenticatorAvailable().then((ok) => {
      if (active) setFingerprintReady(ok);
    });
    return () => {
      active = false;
    };
  }, [vaultMeta]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const dek = useRecovery
        ? await unlockVaultWithRecoveryKey(vaultMeta, recoveryInput)
        : await unlockVaultWithPin(vaultMeta, pin);
      onUnlocked(dek, vaultMeta);
    } catch {
      setError(useRecovery ? t('lock.wrongRecovery') : t('lock.wrongKey'));
    } finally {
      setBusy(false);
    }
  };

  const handleBiometricUnlock = async () => {
    setError('');
    setBusy(true);
    try {
      const dek = await unlockVaultWithPasskey(vaultMeta);
      onUnlocked(dek, vaultMeta);
    } catch {
      setError(t('lock.fingerprintFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-fill flex flex-col bg-hope-center">
      <h1 className="sr-only">{t('app.name')}</h1>

      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col justify-center px-4 pb-24 pt-6">
        {/*
          The card is the only thing in the column. The disclosure below is
          absolutely positioned, so opening it grows downward and can never
          re-centre (and therefore never move) the login.
        */}
        <div className="relative">
          <div className="surface space-y-4 sm:p-6">
            <p className="text-xs text-ink-muted">{t('lock.sessionNote')}</p>

            <form onSubmit={handleUnlock} className="space-y-3">
              {!useRecovery ? (
                <TextField
                  id="unlock-pin"
                  label={t('lock.keyPrompt')}
                  type="password"
                  value={pin}
                  onChange={setPin}
                  autoComplete="current-password"
                  required
                  hideRequiredMark
                />
              ) : (
                <TextField
                  id="unlock-recovery"
                  label={t('lock.recoveryLabel')}
                  value={recoveryInput}
                  onChange={setRecoveryInput}
                  className="uppercase"
                  autoComplete="off"
                  spellCheck={false}
                  required
                />
              )}

              {error && <p className="text-sm font-semibold text-danger">{error}</p>}

              <button type="submit" disabled={busy} className="btn btn-primary w-full py-3 disabled:opacity-60">
                {busy ? t('lock.opening') : t('lock.enter')}
              </button>
            </form>

            {fingerprintReady && (
              <button
                type="button"
                disabled={busy}
                onClick={handleBiometricUnlock}
                className="btn btn-secondary w-full py-3"
              >
                <Fingerprint className="h-4 w-4 text-accent-ink" /> {t('lock.fingerprint')}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setUseRecovery((v) => !v);
                setError('');
              }}
              className="flex w-full items-center justify-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
            >
              <KeyRound className="h-3.5 w-3.5" />
              {useRecovery ? t('lock.useKey') : t('lock.useRecovery')}
            </button>
          </div>

          {/*
            Everything under the card lives in one absolute stack. The card is
            the only in-flow element, so it is centred on the viewport and the
            disclosure can open without ever re-centring (moving) it.
          */}
          <div className="absolute left-0 right-0 top-full mt-6 space-y-6">
            <details className="group border-t border-hairline pt-3 text-base text-ink-soft">
              <summary className="flex cursor-pointer list-none items-center gap-2 text-left text-xs font-semibold text-ink-muted hover:text-ink [&::-webkit-details-marker]:hidden">
                <ChevronRight className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-90" />
                {t('lock.whatIs')}
              </summary>
              <ul className="mt-2 space-y-1.5 pl-5 text-base">
                {WHAT_IS_KEYS.map((key) => (
                  <li key={key}>· {t(`lock.whatIsPoints.${key}`)}</li>
                ))}
              </ul>
            </details>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VaultLockScreen;
