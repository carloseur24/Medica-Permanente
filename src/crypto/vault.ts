import type { CryptoEnvelope } from '../types';

export interface VaultMetaRecord {
  id: 'primary';
  /**
   * Short, non-identifying handle for this vault. It travels with the backup
   * so a doctor (or a test run with several vaults) can tell which vault a
   * `.mpenc` file belongs to without decrypting it.
   */
  vaultId?: string;
  saltB64: string;
  iterations: number;
  wrappedDekPin: CryptoEnvelope;
  wrappedDekRecovery: CryptoEnvelope;
  wrappedDekPasskey?: CryptoEnvelope;
  passkeyCredentialIdB64?: string;
  passkeyPrfSaltB64?: string;
  recoveryAcknowledgedAt?: string;
  createdAt: string;
}

const DEFAULT_PBKDF2_ITERATIONS = 600_000;

export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

const VAULT_ID_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';

/**
 * 8 random characters without look-alikes (0/o, 1/i/l). Prefix `vlt_` makes a
 * backup name self-describing, for example `respaldo-vlt_7k3m9q2p-…`.
 */
export function generateVaultId(): string {
  const raw = crypto.getRandomValues(new Uint8Array(8));
  const body = Array.from(raw, (b) => VAULT_ID_ALPHABET[b % VAULT_ID_ALPHABET.length]).join('');
  return `vlt_${body}`;
}

export function generateRecoveryKey(): string {
  const raw = crypto.getRandomValues(new Uint8Array(24));
  const hex = Array.from(raw, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return hex.match(/.{1,4}/g)?.join('-') ?? hex;
}

export async function generateDek(): Promise<CryptoKey> {
  return crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

export async function deriveKekFromSecret(
  secret: string,
  salt: Uint8Array,
  iterations = DEFAULT_PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptBytes(key: CryptoKey, plaintext: Uint8Array): Promise<CryptoEnvelope> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ctBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    plaintext as BufferSource
  );
  return {
    v: 1,
    iv: toBase64(iv),
    ct: toBase64(new Uint8Array(ctBuf)),
  };
}

export async function decryptBytes(key: CryptoKey, envelope: CryptoEnvelope): Promise<Uint8Array> {
  if (!envelope || envelope.v !== 1 || typeof envelope.iv !== 'string' || typeof envelope.ct !== 'string') {
    throw new Error('INVALID_CRYPTO_ENVELOPE');
  }
  const iv = fromBase64(envelope.iv);
  const ct = fromBase64(envelope.ct);
  const ptBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    ct as BufferSource
  );
  return new Uint8Array(ptBuf);
}

export async function encryptJson<T>(key: CryptoKey, data: T): Promise<CryptoEnvelope> {
  const encoded = new TextEncoder().encode(JSON.stringify(data));
  return encryptBytes(key, encoded);
}

export async function decryptJson<T>(key: CryptoKey, envelope: CryptoEnvelope): Promise<T> {
  const decrypted = await decryptBytes(key, envelope);
  return JSON.parse(new TextDecoder().decode(decrypted)) as T;
}

export async function wrapDek(dek: CryptoKey, kek: CryptoKey): Promise<CryptoEnvelope> {
  const rawDek = new Uint8Array(await crypto.subtle.exportKey('raw', dek));
  return encryptBytes(kek, rawDek);
}

export async function unwrapDek(wrapped: CryptoEnvelope, kek: CryptoKey): Promise<CryptoKey> {
  const rawDek = await decryptBytes(kek, wrapped);
  return crypto.subtle.importKey(
    'raw',
    rawDek as BufferSource,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

export async function initializeVault(
  pin: string,
  iterations = DEFAULT_PBKDF2_ITERATIONS
): Promise<{ meta: VaultMetaRecord; dek: CryptoKey; recoveryKey: string }> {
  if (pin.trim().length < 4) {
    throw new Error('PIN_TOO_SHORT');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const dek = await generateDek();
  const recoveryKey = generateRecoveryKey();

  const kekPin = await deriveKekFromSecret(pin, salt, iterations);
  const kekRecovery = await deriveKekFromSecret(recoveryKey, salt, iterations);

  const wrappedDekPin = await wrapDek(dek, kekPin);
  const wrappedDekRecovery = await wrapDek(dek, kekRecovery);

  const meta: VaultMetaRecord = {
    id: 'primary',
    vaultId: generateVaultId(),
    saltB64: toBase64(salt),
    iterations,
    wrappedDekPin,
    wrappedDekRecovery,
    createdAt: new Date().toISOString(),
  };

  return { meta, dek, recoveryKey };
}

export async function unlockVaultWithPin(meta: VaultMetaRecord, pin: string): Promise<CryptoKey> {
  const salt = fromBase64(meta.saltB64);
  const kek = await deriveKekFromSecret(pin, salt, meta.iterations);
  return unwrapDek(meta.wrappedDekPin, kek);
}

export async function unlockVaultWithRecoveryKey(
  meta: VaultMetaRecord,
  recoveryKey: string
): Promise<CryptoKey> {
  const salt = fromBase64(meta.saltB64);
  const kek = await deriveKekFromSecret(recoveryKey.trim().toUpperCase(), salt, meta.iterations);
  return unwrapDek(meta.wrappedDekRecovery, kek);
}

export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.credentials)
  );
}

/**
 * True only on devices that actually have a fingerprint / face sensor the
 * browser can use right now (Android, iOS, Windows Hello, Touch ID).
 * The fingerprint step is never shown on devices without it.
 */
export async function isPlatformAuthenticatorAvailable(): Promise<boolean> {
  if (!isWebAuthnSupported()) return false;
  const pkc = window.PublicKeyCredential as unknown as {
    isUserVerifyingPlatformAuthenticatorAvailable?: () => Promise<boolean>;
  };
  if (typeof pkc.isUserVerifyingPlatformAuthenticatorAvailable !== 'function') return false;
  try {
    return await pkc.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

type PrfExtensionResults = {
  prf?: { enabled?: boolean; results?: { first?: ArrayBuffer } };
};

/**
 * True only when every part of the passkey unlock exists. Older vaults may
 * carry a partial legacy record, which must never be offered as usable.
 */
export function hasPasskeyEnrolled(meta: VaultMetaRecord | undefined): boolean {
  return Boolean(
    meta?.wrappedDekPasskey && meta.passkeyCredentialIdB64 && meta.passkeyPrfSaltB64
  );
}

/**
 * Asks the authenticator for the PRF output with an assertion. Many browsers
 * (notably iOS Safari and Android Chrome) return `prf.enabled` on create but
 * only produce `results.first` on the first get(), so enrollment must do that
 * assertion before deciding the device cannot use quick unlock.
 */
async function evaluatePrf(credentialId: ArrayBuffer, salt: Uint8Array): Promise<ArrayBuffer | null> {
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const assertion = (await navigator.credentials.get({
    publicKey: {
      challenge: challenge as BufferSource,
      allowCredentials: [{ id: credentialId as BufferSource, type: 'public-key' }],
      userVerification: 'required',
      extensions: {
        prf: { eval: { first: salt as BufferSource } },
      } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null;
  if (!assertion) return null;
  const ext = assertion.getClientExtensionResults() as PrfExtensionResults;
  return ext.prf?.results?.first ?? null;
}

export async function enrollPasskeyPrf(
  meta: VaultMetaRecord,
  dek: CryptoKey,
  userName = 'Profesional'
): Promise<VaultMetaRecord | null> {
  if (!isWebAuthnSupported()) return null;

  const prfSalt = crypto.getRandomValues(new Uint8Array(32));
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const userId = crypto.getRandomValues(new Uint8Array(16));

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge: challenge as BufferSource,
      rp: { name: 'Medica Permanente', id: window.location.hostname },
      user: {
        id: userId as BufferSource,
        name: userName,
        displayName: userName,
      },
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' },
        { alg: -257, type: 'public-key' },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred',
      },
      extensions: {
        // Ask for the PRF output during creation; some platforms deliver it
        // immediately, others only on the assertion below.
        prf: { eval: { first: prfSalt as BufferSource } },
      } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null;

  if (!credential) return null;

  const ext = credential.getClientExtensionResults() as PrfExtensionResults;
  let prfSecret = ext.prf?.results?.first ?? null;
  if (!prfSecret) {
    try {
      prfSecret = await evaluatePrf(credential.rawId, prfSalt);
    } catch {
      return null;
    }
  }
  if (!prfSecret) {
    // The authenticator exists but does not expose PRF; keep the PIN path.
    return null;
  }

  const kekPasskey = await crypto.subtle.importKey(
    'raw',
    prfSecret,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
  const wrappedDekPasskey = await wrapDek(dek, kekPasskey);

  return {
    ...meta,
    wrappedDekPasskey,
    passkeyCredentialIdB64: toBase64(new Uint8Array(credential.rawId)),
    passkeyPrfSaltB64: toBase64(prfSalt),
  };
}

export async function unlockVaultWithPasskey(meta: VaultMetaRecord): Promise<CryptoKey> {
  if (!isWebAuthnSupported() || !meta.wrappedDekPasskey || !meta.passkeyCredentialIdB64 || !meta.passkeyPrfSaltB64) {
    throw new Error('PASSKEY_NOT_ENROLLED');
  }

  const prfSalt = fromBase64(meta.passkeyPrfSaltB64);
  const credId = fromBase64(meta.passkeyCredentialIdB64);
  const challenge = crypto.getRandomValues(new Uint8Array(32));

  const assertion = (await navigator.credentials.get({
    publicKey: {
      challenge: challenge as BufferSource,
      allowCredentials: [{ id: credId as BufferSource, type: 'public-key' }],
      userVerification: 'required',
      extensions: {
        prf: { eval: { first: prfSalt as BufferSource } },
      } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null;

  if (!assertion) throw new Error('PASSKEY_CANCELLED');

  const ext = assertion.getClientExtensionResults() as {
    prf?: { results?: { first?: ArrayBuffer } };
  };
  const prfSecret = ext.prf?.results?.first;
  if (!prfSecret) throw new Error('PASSKEY_PRF_UNAVAILABLE');

  const kekPasskey = await crypto.subtle.importKey(
    'raw',
    prfSecret,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
  return unwrapDek(meta.wrappedDekPasskey, kekPasskey);
}

/**
 * Creates a fresh recovery key for an already unlocked vault. The previous
 * recovery key stops working, so the new one must be stored by the doctor.
 */
export async function reissueRecoveryKey(
  meta: VaultMetaRecord,
  dek: CryptoKey
): Promise<{ meta: VaultMetaRecord; recoveryKey: string }> {
  const recoveryKey = generateRecoveryKey();
  const salt = fromBase64(meta.saltB64);
  const kek = await deriveKekFromSecret(recoveryKey, salt, meta.iterations);
  const wrappedDekRecovery = await wrapDek(dek, kek);
  // The new key is not "acknowledged" until the doctor actually stores it.
  const { recoveryAcknowledgedAt: _previous, ...rest } = meta;
  return {
    meta: {
      ...rest,
      wrappedDekRecovery,
    },
    recoveryKey,
  };
}
