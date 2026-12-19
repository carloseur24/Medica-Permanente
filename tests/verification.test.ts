import { webcrypto } from 'node:crypto';
if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
}
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  decryptJson,
  encryptJson,
  fromBase64,
  initializeVault,
  toBase64,
  unlockVaultWithPin,
  unlockVaultWithRecoveryKey,
} from '../src/crypto/vault';
import {
  exportEncryptedBackup,
  importEncryptedBackup,
  listConsultationsByPatient,
  listPatients,
  MedicaPermanenteDB,
  saveConsultation,
  savePatient,
  saveVaultMeta,
} from '../src/db/dexie';
import { MAX_FREE_EXTENSIONS } from '../src/templates/config';
import {
  mergeTemplateWithExtensions,
  validateNewExtension,
} from '../src/templates/extensions';
import { OPTOMETRY_MASTER_TEMPLATE } from '../src/templates/optometry';
import { compileMedicalReport } from '../src/templates/reportCompiler';
import { getBlockStyle, updateBlockStyle } from '../src/print/formatEngine';
import {
  buildWatermarkPrompt,
  buildWatermarkRequestWhatsAppUrl,
  NANO_BANANA_WATERMARK_BASE_CONFIG,
  WATERMARK_STYLE_OPTIONS,
} from '../src/print/watermarkPromptConfig';
import { CUSTODY_COPY, FORBIDDEN_TECHNICAL_JARGON } from '../src/legal/custodyNotices';
import { IOS_INSTALL_WARNING_COPY, isIosNonStandaloneBrowser } from '../src/legal/browserGuards';
import { sanitizeStrokes } from '../src/components/editor/CanvasOverlay';
import type { Consultation, Patient } from '../src/types';

describe('Phase 7 Verification — Crypto, Offline DB, Templates, Print Layer & Compliance', () => {
  it('Vault initializes, rejects wrong PIN, and recovers via Recovery Key', async () => {
    const { meta, dek, recoveryKey } = await initializeVault('123456', 1000);
    const unlockedPin = await unlockVaultWithPin(meta, '123456');
    expect(unlockedPin).toBeTruthy();

    await expect(unlockVaultWithPin(meta, 'wrong-pin')).rejects.toThrow();

    const unlockedRec = await unlockVaultWithRecoveryKey(meta, recoveryKey);
    const env = await encryptJson(dek, { secret: 'rx-final-od-1.50' });
    const decoded = await decryptJson<{ secret: string }>(unlockedRec, env);
    expect(decoded.secret).toBe('rx-final-od-1.50');
  });

  it('Property Gate 1: AES-256-GCM round-trip preserves exact clinical payload & rejects bit-flipped ciphertext over 200 generated inputs', async () => {
    const { dek } = await initializeVault('9988', 1000);

    await fc.assert(
      fc.asyncProperty(
        fc.record({
          motivo: fc.string({ maxLength: 80 }),
          rxOdEsf: fc.string({ maxLength: 10 }),
          comment: fc.string({ maxLength: 120 }),
          bold: fc.boolean(),
          italic: fc.boolean(),
        }),
        async (payload) => {
          const env = await encryptJson(dek, payload);
          const dec = await decryptJson<typeof payload>(dek, env);
          expect(dec).toEqual(payload);

          // Tamper 1 bit in ciphertext and verify AEAD rejects it
          const rawCt = fromBase64(env.ct);
          rawCt[0] = rawCt[0] ^ 0x01;
          const tampered = { ...env, ct: toBase64(rawCt) };
          await expect(decryptJson(dek, tampered)).rejects.toThrow();
        }
      ),
      { numRuns: 200 }
    );
  });

  it('Property Gate 2: PrintFormatLayer never mutates clinical values, comment compiler preserves all findings, and MAX_FREE_EXTENSIONS is enforced over 200 states', () => {
    fc.assert(
      fc.property(
        fc.dictionary(fc.constantFrom('rx_ultima_montura', 'rx_final', 'tests_motores_visuales'), fc.string({ maxLength: 60 })),
        fc.integer({ min: 0, max: 15 }),
        fc.boolean(),
        fc.boolean(),
        (comments, extCount, bold, italic) => {
          const baseValues = { motivo_consulta: 'Visión borrosa', diagnostico: 'Miopía' };
          const originalSnapshot = JSON.stringify(baseValues);

          const layer = updateBlockStyle({}, 'diagnostico', { bold, italic, listStyle: 'bullet' });
          const resolved = getBlockStyle(layer, 'diagnostico');
          expect(resolved.bold).toBe(bold);
          expect(resolved.italic).toBe(italic);
          expect(JSON.stringify(baseValues)).toBe(originalSnapshot);

          const dummyPatient: Patient = {
            id: 'p1',
            fullName: 'Paciente Test',
            cedula: 'V-12345678',
            createdAt: '2026-12-08',
            updatedAt: '2026-12-08',
          };

          const dummyConsultation: Consultation = {
            id: 'c1',
            patientId: 'p1',
            historyNumber: 'OPT-001',
            templateId: OPTOMETRY_MASTER_TEMPLATE.id,
            consultationDate: '2026-12-12',
            doctorSnapshot: {
              fullName: 'Dr. Test',
              specialty: 'Optometría',
              university: 'UNERG',
              certifications: '',
              registryId: 'MPPS-1',
              clinicName: 'Opti Rápido',
              clinicPhone: '',
              clinicAddress: '',
              watermarkBase64: '',
              watermarkOpacity: 0.09,
              defaultFontFamily: 'sans',
            },
            values: baseValues,
            drawings: {},
            sectionComments: comments,
            printFormatting: layer,
            createdAt: '2026-12-08',
            updatedAt: '2026-12-08',
          };

          const report = compileMedicalReport(dummyConsultation, dummyPatient, OPTOMETRY_MASTER_TEMPLATE);
          const expectedNonEmpty = Object.values(comments).filter((v) => v.trim().length > 0).length;
          expect(report.sectionFindings.length).toBe(expectedNonEmpty);

          const freeCheck = validateNewExtension(extCount, 'free', {
            title: 'Diagrama Corneal',
            kind: 'custom_image_canvas',
          }, MAX_FREE_EXTENSIONS, false);
          const betaCheck = validateNewExtension(extCount, 'free', {
            title: 'Diagrama Corneal',
            kind: 'custom_image_canvas',
          }, MAX_FREE_EXTENSIONS, true);
          expect(betaCheck.ok).toBe(true);
          if (extCount >= MAX_FREE_EXTENSIONS) {
            expect(freeCheck.ok).toBe(false);
          } else {
            expect(freeCheck.ok).toBe(true);
          }

          const proCheck = validateNewExtension(extCount, 'lifetime', {
            title: 'Diagrama Corneal',
            kind: 'custom_image_canvas',
          });
          expect(proCheck.ok).toBe(true);
        }
      ),
      { numRuns: 200 }
    );
  });

  it('Fuzz Gate: backup importer, extension validator, and canvas stroke sanitizer survive 200 malformed inputs', async () => {
    const testDb = new MedicaPermanenteDB(`FuzzDB_${Date.now()}`);
    await fc.assert(
      fc.asyncProperty(fc.anything(), fc.string(), async (anythingVal, randomStr) => {
        // 1. Canvas stroke sanitizer never throws
        const strokes = sanitizeStrokes(anythingVal);
        expect(Array.isArray(strokes)).toBe(true);

        // 2. Extension validator never throws
        const extRes = validateNewExtension(0, 'free', (anythingVal ?? {}) as Record<string, unknown>);
        expect(typeof extRes.ok).toBe('boolean');

        // 3. Backup importer fails cleanly with controlled Error on malformed JSON
        try {
          await importEncryptedBackup(randomStr, testDb);
        } catch (err) {
          expect(err).toBeInstanceOf(Error);
        }
      }),
      { numRuns: 200 }
    );
    await testDb.delete();
  });

  it('Dexie offline CRUD (Patient 1:N Consultations) and encrypted backup export/import parity', async () => {
    const dbA = new MedicaPermanenteDB(`DbA_${Date.now()}`);
    const dbB = new MedicaPermanenteDB(`DbB_${Date.now()}`);
    const { meta, dek } = await initializeVault('4321', 1000);
    await saveVaultMeta(meta, dbA);
    await saveVaultMeta(meta, dbB);

    const pat = await savePatient(
      dek,
      {
        id: 'p-100',
        fullName: 'Ana Sofía Rivas',
        cedula: 'V-20.111.222',
        createdAt: '2026-12-08',
        updatedAt: '2026-12-08',
      },
      dbA
    );

    await saveConsultation(
      dek,
      {
        id: 'c-100',
        patientId: pat.id,
        historyNumber: 'OPT-2026-100',
        templateId: OPTOMETRY_MASTER_TEMPLATE.id,
        consultationDate: '2026-12-12',
        doctorSnapshot: {
          fullName: 'Lcdo. Roberto Pacheco',
          specialty: 'Optometría',
          university: 'UNERG',
          certifications: '',
          registryId: 'MPPS-123',
          clinicName: 'Óptica Opti Rápido',
          clinicPhone: '',
          clinicAddress: '',
          watermarkBase64: '/assets/optirapido-watermark.png',
          watermarkOpacity: 0.09,
          defaultFontFamily: 'sans',
        },
        values: { diagnostico: 'Miopía leve' },
        drawings: {},
        sectionComments: { rx_final: 'Buena tolerancia' },
        printFormatting: { diagnostico: { bold: true } },
        createdAt: '2026-12-08',
        updatedAt: '2026-12-08',
      },
      dbA
    );

    const backupJson = await exportEncryptedBackup(dbA);
    const res = await importEncryptedBackup(backupJson, dbB);
    expect(res.importedPatients).toBe(1);
    expect(res.importedConsultations).toBe(1);

    const patientsB = await listPatients(dek, dbB);
    const consB = await listConsultationsByPatient(dek, pat.id, dbB);
    expect(patientsB[0].fullName).toBe('Ana Sofía Rivas');
    expect(consB[0].printFormatting.diagnostico?.bold).toBe(true);

    await dbA.delete();
    await dbB.delete();
  });

  it('Watermark Nano Banana config has 4 styles, valid WhatsApp URI, and custody notices contain zero technical jargon', () => {
    expect(WATERMARK_STYLE_OPTIONS).toHaveLength(4);
    expect(NANO_BANANA_WATERMARK_BASE_CONFIG.aspect_ratio).toBe('1:1');
    expect(NANO_BANANA_WATERMARK_BASE_CONFIG.outputColorHex).toBe('#0F2D3A');

    const prompt = buildWatermarkPrompt('emblem_text', 'Óptica Opti Rápido');
    expect(prompt).toContain('Óptica Opti Rápido');

    const waUrl = buildWatermarkRequestWhatsAppUrl({
      doctorName: 'Lcdo. Roberto Pacheco',
      clinicName: 'Opti Rápido',
      specialty: 'Optometría',
      styleId: 'clinical_outline',
    });
    expect(waUrl.startsWith('https://wa.me/')).toBe(true);
    expect(waUrl).toContain('clinical_outline');

    const combinedCustody = `${CUSTODY_COPY.title} ${CUSTODY_COPY.body} ${CUSTODY_COPY.recommendation}`.toLowerCase();
    for (const term of FORBIDDEN_TECHNICAL_JARGON) {
      expect(combinedCustody).not.toContain(term);
    }

    const merged = mergeTemplateWithExtensions(
      OPTOMETRY_MASTER_TEMPLATE,
      [
        {
          id: 'img1',
          templateId: OPTOMETRY_MASTER_TEMPLATE.id,
          consultationId: 'cons_1',
          title: 'Mapa Corneal',
          kind: 'custom_image_canvas',
          customImageBase64: 'data:image/png;base64,abc',
          createdAt: '2026-12-08',
        },
      ],
      'cons_1'
    );
    expect(merged.sections.some((s) => s.kind === 'custom_image_canvas')).toBe(true);

    // A dynamic section never leaks into a different history.
    const other = mergeTemplateWithExtensions(OPTOMETRY_MASTER_TEMPLATE, [
      {
        id: 'img1',
        templateId: OPTOMETRY_MASTER_TEMPLATE.id,
        consultationId: 'cons_1',
        title: 'Mapa Corneal',
        kind: 'custom_image_canvas',
        customImageBase64: 'data:image/png;base64,abc',
        createdAt: '2026-12-08',
      },
    ], 'cons_2');
    expect(other.sections.some((s) => s.kind === 'custom_image_canvas')).toBe(false);
  });

  it('iOS Safari non-standalone guard triggers only on iPhone/iPad browser tabs and uses zero technical jargon', () => {
    const iphoneUa = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Mobile/15E148 Safari/604.1';
    const androidUa = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
    const macDesktopUa = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15';

    expect(isIosNonStandaloneBrowser(iphoneUa, false, 5)).toBe(true);
    expect(isIosNonStandaloneBrowser(iphoneUa, true, 5)).toBe(false);
    expect(isIosNonStandaloneBrowser(androidUa, false, 5)).toBe(false);
    expect(isIosNonStandaloneBrowser(macDesktopUa, false, 0)).toBe(false);
    expect(isIosNonStandaloneBrowser(macDesktopUa, false, 5)).toBe(true); // iPadOS desktop UA

    const text = `${IOS_INSTALL_WARNING_COPY.title} ${IOS_INSTALL_WARNING_COPY.body}`.toLowerCase();
    for (const term of FORBIDDEN_TECHNICAL_JARGON) {
      expect(text).not.toContain(term);
    }
  });
});
