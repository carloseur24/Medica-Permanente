import type { CryptoEnvelope } from '../types';

export interface VaultMetaRecord {
  id: 'primary';
  saltB64: string;
  iterations: number;
  wrappedDekPin: CryptoEnvelope;
  wrappedDekRecovery: CryptoEnvelope;
  wrappedDekPasskey?: CryptoEnvelope;
  passkeyCredentialIdB64?: string;
  passkeyPrfSaltB64?: string;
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
        prf: { eval: { first: prfSalt as BufferSource } },
      } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null;

  if (!credential) return null;

  const ext = credential.getClientExtensionResults() as {
    prf?: { enabled?: boolean; results?: { first?: ArrayBuffer } };
  };

  const prfSecret = ext.prf?.results?.first;
  if (!prfSecret) {
    // Device supports Passkeys but not PRF-on-create; return null gracefully so PIN remains active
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
