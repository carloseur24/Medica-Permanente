import React, { useState } from 'react';
import { Fingerprint, KeyRound, Lock, ShieldAlert, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  enrollPasskeyPrf,
  initializeVault,
  isWebAuthnSupported,
  unlockVaultWithPasskey,
  unlockVaultWithPin,
  unlockVaultWithRecoveryKey,
  type VaultMetaRecord,
} from '../../crypto/vault';
import { saveVaultMeta } from '../../db/dexie';
import { CUSTODY_COPY } from '../../legal/custodyNotices';

interface VaultLockScreenProps {
  vaultMeta: VaultMetaRecord | undefined;
  onUnlocked: (dek: CryptoKey, meta: VaultMetaRecord) => void;
}

export const VaultLockScreen: React.FC<VaultLockScreenProps> = ({ vaultMeta, onUnlocked }) => {
  const { t } = useTranslation();
  const [pin, setPin] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [recoveryInput, setRecoveryInput] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [generatedRecovery, setGeneratedRecovery] = useState<string | null>(null);
  const [pendingUnlock, setPendingUnlock] = useState<{ dek: CryptoKey; meta: VaultMetaRecord } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (pin.trim().length < 4) {
      setError(t('auth.pinTooShort'));
      return;
    }
    if (pin !== pinConfirm) {
      setError(t('auth.pinMismatch'));
      return;
    }
    setBusy(true);
    try {
      const { meta, dek, recoveryKey } = await initializeVault(pin);
      await saveVaultMeta(meta);
      setGeneratedRecovery(recoveryKey);
      setPendingUnlock({ dek, meta });
    } catch {
      setError('No se pudo crear la bóveda en este dispositivo.');
    } finally {
      setBusy(false);
    }
  };

  const handleEnrollBiometric = async () => {
    if (!pendingUnlock) return;
    setBusy(true);
    try {
      const updated = await enrollPasskeyPrf(pendingUnlock.meta, pendingUnlock.dek);
      if (updated) {
        await saveVaultMeta(updated);
        setPendingUnlock({ ...pendingUnlock, meta: updated });
      }
    } catch {
      // Optional enhancement; PIN remains primary fallback
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultMeta) return;
    setError('');
    setBusy(true);
    try {
      const dek = useRecovery
        ? await unlockVaultWithRecoveryKey(vaultMeta, recoveryInput)
        : await unlockVaultWithPin(vaultMeta, pin);
      onUnlocked(dek, vaultMeta);
    } catch {
      setError(t('auth.wrongPin'));
    } finally {
      setBusy(false);
    }
  };

  const handleBiometricUnlock = async () => {
    if (!vaultMeta) return;
    setError('');
    setBusy(true);
    try {
      const dek = await unlockVaultWithPasskey(vaultMeta);
      onUnlocked(dek, vaultMeta);
    } catch {
      setError('No se pudo validar la huella. Usa tu clave personal.');
    } finally {
      setBusy(false);
    }
  };

  if (generatedRecovery && pendingUnlock) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-4">
        <div className="w-full max-w-md space-y-5 rounded-2xl bg-white p-6 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">{t('auth.recoveryTitle')}</h1>
              <p className="text-xs text-slate-500">Solo tú tienes acceso a esta llave</p>
            </div>
          </div>

          <p className="text-sm text-slate-600">{t('auth.recoveryDesc')}</p>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center font-mono text-sm font-bold tracking-wider text-slate-900 select-all">
            {generatedRecovery}
          </div>

          {isWebAuthnSupported() && !pendingUnlock.meta.wrappedDekPasskey && (
            <button
              type="button"
              disabled={busy}
              onClick={handleEnrollBiometric}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              <Fingerprint className="h-4 w-4" /> {t('auth.enableBiometric')}
            </button>
          )}

          <button
            type="button"
            onClick={() => onUnlocked(pendingUnlock.dek, pendingUnlock.meta)}
            className="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800"
          >
            {t('auth.recoveryConfirm')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 p-4">
      <div className="w-full max-w-md space-y-5 rounded-2xl bg-white p-6 shadow-xl">
        <div className="space-y-1 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">{t('app.name')}</h1>
          <p className="text-xs font-medium text-slate-500">{t('app.tagline')}</p>
        </div>

        {/* Zero-Jargon Custody Notice + Premium Auto-Backup CTA */}
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
          <div className="mb-1 flex items-center gap-1.5 font-bold">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" />
            <span>{CUSTODY_COPY.title}</span>
          </div>
          <p className="leading-relaxed text-amber-900">{CUSTODY_COPY.body}</p>
          <p className="mt-2 inline-flex items-center gap-1 font-semibold text-slate-900">
            <Sparkles className="h-3.5 w-3.5 text-blue-600" /> {CUSTODY_COPY.premiumAutoBackupCta}
          </p>
        </div>

        {!vaultMeta ? (
          <form onSubmit={handleSetup} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t('auth.pinLabel')}
              </label>
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                placeholder="••••••"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t('auth.pinConfirmLabel')}
              </label>
              <input
                type="password"
                value={pinConfirm}
                onChange={(e) => setPinConfirm(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                placeholder="••••••"
                required
              />
            </div>
            {error && <p className="text-xs font-medium text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {busy ? 'Protegiendo...' : t('auth.createVault')}
            </button>
          </form>
        ) : (
          <form onSubmit={handleUnlock} className="space-y-3">
            {vaultMeta.wrappedDekPasskey && (
              <button
                type="button"
                disabled={busy}
                onClick={handleBiometricUnlock}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Fingerprint className="h-5 w-5" /> {t('auth.unlockBiometric')}
              </button>
            )}

            {!useRecovery ? (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {t('auth.unlockTitle')}
                </label>
                <input
                  type="password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                  placeholder="Tu clave o PIN"
                  required
                />
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Clave de recuperación
                </label>
                <input
                  type="text"
                  value={recoveryInput}
                  onChange={(e) => setRecoveryInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-xs focus:border-slate-900 focus:outline-none"
                  placeholder="XXXX-XXXX-XXXX-..."
                  required
                />
              </div>
            )}

            {error && <p className="text-xs font-medium text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {busy ? 'Abriendo...' : t('auth.unlockButton')}
            </button>

            <button
              type="button"
              onClick={() => setUseRecovery((v) => !v)}
              className="w-full text-center text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              {useRecovery ? 'Volver a clave personal' : '¿Olvidaste tu clave? Usar clave de recuperación'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
