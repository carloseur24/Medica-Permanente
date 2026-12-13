import { webcrypto } from 'node:crypto';
if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
}
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { decryptJson, encryptJson, generateDek } from '../src/crypto/vault';
import {
  createDefaultDoctorPreferences,
  exportEncryptedBackup,
  getDoctorIdentity,
  getPreferences,
  importEncryptedBackup,
  MedicaPermanenteDB,
  saveDoctorSettings,
  savePreferences,
  saveVaultMeta,
} from '../src/db/dexie';
import type { DoctorIdentity, DoctorPreferences, LicenseTier } from '../src/types';

let dbCounter = 0;
function freshDb(): MedicaPermanenteDB {
  dbCounter += 1;
  return new MedicaPermanenteDB(`MedicaPermanenteGranularityTest${dbCounter}`);
}

const IDENTITY: DoctorIdentity = {
  id: 'primary',
  fullName: 'Dra. Ana Pérez',
  specialty: 'Oftalmología',
  university: 'UCV',
  certifications: 'MPPS 12345',
  registryId: 'MPPS-12345',
  clinicName: 'Clínica Visión',
  clinicPhone: '584120000000',
  clinicAddress: 'Caracas',
  watermarkBase64: 'data:image/png;base64,AAAA',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const PREFERENCES: DoctorPreferences = {
  id: 'primary',
  watermarkOpacity: 0.14,
  defaultFontFamily: 'serif',
  licenseTier: 'pro_monthly',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('Encryption granularity — preferences live outside the vault', () => {
  it('a fresh install reads defaults without a vault key', async () => {
    const database = freshDb();
    const defaults = createDefaultDoctorPreferences();
    const stored = await getPreferences(database);
    expect(stored.licenseTier).toBe(defaults.licenseTier);
    expect(stored.defaultFontFamily).toBe(defaults.defaultFontFamily);
    expect(stored.watermarkOpacity).toBe(defaults.watermarkOpacity);
    database.close();
  });

  it('identity is encrypted while preferences are readable in clear text', async () => {
    const database = freshDb();
    const dek = await generateDek();

    await saveDoctorSettings(dek, { ...IDENTITY, ...PREFERENCES }, database);

    const preferencesRow = await database.preferences.get('primary');
    expect(preferencesRow?.licenseTier).toBe('pro_monthly');

    const identityRow = await database.doctorSettings.get('primary');
    expect(identityRow?.payload.ct).toBeTruthy();
    expect(JSON.stringify(identityRow)).not.toContain('Ana Pérez');

    const decrypted = await decryptJson<Record<string, unknown>>(dek, identityRow!.payload);
    expect(decrypted.fullName).toBe('Dra. Ana Pérez');
    database.close();
  });

  it('saving settings never pushes preferences or timestamps into identity', async () => {
    const database = freshDb();
    const dek = await generateDek();

    await saveDoctorSettings(dek, { ...IDENTITY, ...PREFERENCES }, database);

    const raw = await database.doctorSettings.get('primary');
    const decrypted = await decryptJson<Record<string, unknown>>(dek, raw!.payload);
    for (const key of ['licenseTier', 'watermarkOpacity', 'defaultFontFamily']) {
      expect(decrypted).not.toHaveProperty(key);
    }

    const stored = await getPreferences(database);
    expect(stored.licenseTier).toBe('pro_monthly');
    expect(stored.defaultFontFamily).toBe('serif');

    const identity = await getDoctorIdentity(dek, database);
    expect(identity.watermarkBase64).toBe('data:image/png;base64,AAAA');
    database.close();
  });

  it('an unreadable identity blob throws for the caller, encrypted data stays sealed', async () => {
    const database = freshDb();
    const dek = await generateDek();

    await database.doctorSettings.put({
      id: 'primary',
      updatedAt: IDENTITY.updatedAt,
      payload: { v: 1, iv: 'AAAAAAAAAAAAAAAA', ct: 'not-a-real-ciphertext' },
    });

    await expect(getDoctorIdentity(dek, database)).rejects.toThrow();
    // Preferences are untouched by a bad identity blob.
    const preferences = await getPreferences(database);
    expect(preferences.licenseTier).toBe('free');
    database.close();
  });

  it('property: preferences round-trip exactly over 100 generated values', async () => {
    const database = freshDb();
    const fontFamily = fc.constantFrom<'sans' | 'serif' | 'mono'>('sans', 'serif', 'mono');
    const tier = fc.constantFrom<LicenseTier>(
      'free',
      'pro_monthly',
      'lifetime',
      'university',
      'team_5',
      'team_10',
      'team_20'
    );

    await fc.assert(
      fc.asyncProperty(
        fc.double({ min: 0.05, max: 0.2, noNaN: true }),
        fontFamily,
        tier,
        async (watermarkOpacity, defaultFontFamily, licenseTier) => {
          await savePreferences(
            {
              id: 'primary',
              watermarkOpacity,
              defaultFontFamily,
              licenseTier,
              updatedAt: '2026-01-01T00:00:00.000Z',
            },
            database
          );
          const output = await getPreferences(database);
          expect(output.watermarkOpacity).toBe(watermarkOpacity);
          expect(output.defaultFontFamily).toBe(defaultFontFamily);
          expect(output.licenseTier).toBe(licenseTier);
        }
      ),
      { numRuns: 100 }
    );

    database.close();
  });

  it('fuzz: malformed backups and envelopes are rejected, never crash, over 200 inputs', async () => {
    const dek = await generateDek();
    const database = freshDb();

    await fc.assert(
      fc.asyncProperty(fc.string({ maxLength: 200 }), async (garbage) => {
        await expect(importEncryptedBackup(garbage, database)).rejects.toThrow();
      }),
      { numRuns: 100 }
    );

    await fc.assert(
      fc.asyncProperty(
        fc.record({
          v: fc.oneof(fc.constant(1), fc.constant(2), fc.constant(0)),
          iv: fc.string({ maxLength: 40 }),
          ct: fc.string({ maxLength: 40 }),
        }),
        async (envelope) => {
          await expect(decryptJson(dek, envelope as never)).rejects.toThrow();
        }
      ),
      { numRuns: 100 }
    );

    database.close();
  });

  it('backup bundle carries preferences so a restore keeps font and tier', async () => {
    const database = freshDb();
    await saveVaultMeta(
      {
        id: 'primary',
        saltB64: 'c2FsdA==',
        iterations: 1000,
        wrappedDekPin: { v: 1, iv: 'aXY=', ct: 'Y3Q=' },
        wrappedDekRecovery: { v: 1, iv: 'aXY=', ct: 'Y3Q=' },
        createdAt: '2026-01-01T00:00:00.000Z',
      },
      database
    );
    await savePreferences(
      {
        id: 'primary',
        watermarkOpacity: 0.12,
        defaultFontFamily: 'mono',
        licenseTier: 'lifetime',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      database
    );

    const parsed = JSON.parse(await exportEncryptedBackup(database)) as {
      preferences?: DoctorPreferences[];
    };
    expect(parsed.preferences?.[0]?.licenseTier).toBe('lifetime');
    expect(parsed.preferences?.[0]?.defaultFontFamily).toBe('mono');

    database.close();
  });
});
