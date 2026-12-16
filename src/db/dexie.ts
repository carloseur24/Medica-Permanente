import Dexie, { type Table } from 'dexie';
import type {
  Consultation,
  CryptoEnvelope,
  CustomFieldExtension,
  CustomFormat,
  DoctorIdentity,
  DoctorPreferences,
  DoctorSettings,
  Patient,
} from '../types';
import { decryptJson, encryptJson, generateVaultId, type VaultMetaRecord } from '../crypto/vault';
import { BUILTIN_TEMPLATES, CUSTOM_FORMAT_TEMPLATE_ID } from '../templates/extensions';

export interface EncryptedRow {
  id: string;
  patientId?: string;
  templateId?: string;
  consultationId?: string;
  updatedAt: string;
  payload: CryptoEnvelope;
}

export class MedicaPermanenteDB extends Dexie {
  vaultMeta!: Table<VaultMetaRecord, string>;
  doctorSettings!: Table<EncryptedRow, string>;
  preferences!: Table<DoctorPreferences, string>;
  patients!: Table<EncryptedRow, string>;
  consultations!: Table<EncryptedRow, string>;
  customExtensions!: Table<EncryptedRow, string>;
  customFormats!: Table<EncryptedRow, string>;
  drafts!: Table<EncryptedRow, string>;

  constructor(name = 'MedicaPermanenteDB') {
    super(name);
    // One schema, no version history: the app is in beta and every install
    // starts empty. Bump this only when there are vaults in the wild to migrate.
    this.version(1).stores({
      vaultMeta: 'id',
      doctorSettings: 'id, updatedAt',
      preferences: 'id, updatedAt',
      patients: 'id, updatedAt',
      consultations: 'id, patientId, templateId, updatedAt',
      customExtensions: 'id, templateId, updatedAt',
    });
    // v2 adds encrypted, transient form drafts so a reload or a hot update
    // never throws away what the doctor was typing.
    this.version(2).stores({
      vaultMeta: 'id',
      doctorSettings: 'id, updatedAt',
      preferences: 'id, updatedAt',
      patients: 'id, updatedAt',
      consultations: 'id, patientId, templateId, updatedAt',
      customExtensions: 'id, templateId, updatedAt',
      drafts: 'id, updatedAt',
    });
    // v3 adds the doctor-authored formats. Only `id` and `updatedAt` are
    // indexed: the name, the base and the section lists all live inside the
    // encrypted payload, so nothing personal leaks into a clear index.
    this.version(3).stores({
      vaultMeta: 'id',
      doctorSettings: 'id, updatedAt',
      preferences: 'id, updatedAt',
      patients: 'id, updatedAt',
      consultations: 'id, patientId, templateId, updatedAt',
      customExtensions: 'id, templateId, updatedAt',
      drafts: 'id, updatedAt',
      customFormats: 'id, updatedAt',
    });
    // v4 lets an extension belong to one history (`consultationId`) instead of
    // the whole template; format modules keep using `templateId` only.
    this.version(4).stores({
      vaultMeta: 'id',
      doctorSettings: 'id, updatedAt',
      preferences: 'id, updatedAt',
      patients: 'id, updatedAt',
      consultations: 'id, patientId, templateId, updatedAt',
      customExtensions: 'id, templateId, consultationId, updatedAt',
      drafts: 'id, updatedAt',
      customFormats: 'id, updatedAt',
    });
  }
}

export const db = new MedicaPermanenteDB();

/**
 * A brand-new install starts completely empty: no prefilled doctor, no clinic.
 * The professional fills their own data the first time they open Configuración.
 */
export function createDefaultDoctorIdentity(): DoctorIdentity {
  return {
    id: 'primary',
    fullName: '',
    specialty: '',
    university: '',
    certifications: '',
    registryId: '',
    clinicName: '',
    clinicPhone: '',
    clinicAddress: '',
    watermarkBase64: '',
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultDoctorPreferences(): DoctorPreferences {
  return {
    id: 'primary',
    watermarkOpacity: 0.09,
    defaultFontFamily: 'sans',
    licenseTier: 'free',
    updatedAt: new Date().toISOString(),
  };
}

export const DEFAULT_DOCTOR_IDENTITY: DoctorIdentity = createDefaultDoctorIdentity();
export const DEFAULT_DOCTOR_PREFERENCES: DoctorPreferences = createDefaultDoctorPreferences();

export async function getVaultMeta(database = db): Promise<VaultMetaRecord | undefined> {
  return database.vaultMeta.get('primary');
}

export async function saveVaultMeta(meta: VaultMetaRecord, database = db): Promise<void> {
  await database.vaultMeta.put(meta);
}

/** Preferences never need the vault key: they are readable before unlock. */
export async function getPreferences(database = db): Promise<DoctorPreferences> {
  const row = await database.preferences.get('primary');
  return row ? { ...row } : createDefaultDoctorPreferences();
}

export async function savePreferences(
  preferences: DoctorPreferences,
  database = db
): Promise<DoctorPreferences> {
  const updated: DoctorPreferences = {
    ...preferences,
    id: 'primary',
    updatedAt: new Date().toISOString(),
  };
  await database.preferences.put(updated);
  return updated;
}

export async function getDoctorIdentity(
  dek: CryptoKey,
  database = db
): Promise<DoctorIdentity> {
  const row = await database.doctorSettings.get('primary');
  if (!row) return createDefaultDoctorIdentity();
  return decryptJson<DoctorIdentity>(dek, row.payload);
}

export async function saveDoctorIdentity(
  dek: CryptoKey,
  identity: DoctorIdentity,
  database = db
): Promise<DoctorIdentity> {
  const updated: DoctorIdentity = {
    ...identity,
    id: 'primary',
    updatedAt: new Date().toISOString(),
  };
  const payload = await encryptJson(dek, updated);
  await database.doctorSettings.put({
    id: 'primary',
    updatedAt: updated.updatedAt,
    payload,
  });
  return updated;
}

export async function saveDoctorSettings(
  dek: CryptoKey,
  settings: DoctorSettings,
  database = db
): Promise<DoctorSettings> {
  const {
    watermarkOpacity,
    defaultFontFamily,
    licenseTier,
    ...identityFields
  } = settings;
  const identity = await saveDoctorIdentity(dek, identityFields, database);
  const preferences = await savePreferences(
    { id: 'primary', watermarkOpacity, defaultFontFamily, licenseTier, updatedAt: identity.updatedAt },
    database
  );
  return { ...identity, ...preferences };
}


export async function savePatient(
  dek: CryptoKey,
  patient: Patient,
  database = db
): Promise<Patient> {
  const now = new Date().toISOString();
  const updated: Patient = {
    ...patient,
    createdAt: patient.createdAt || now,
    updatedAt: now,
  };
  const payload = await encryptJson(dek, updated);
  await database.patients.put({
    id: updated.id,
    updatedAt: updated.updatedAt,
    payload,
  });
  return updated;
}

export async function listPatients(dek: CryptoKey, database = db): Promise<Patient[]> {
  const rows = await database.patients.orderBy('updatedAt').reverse().toArray();
  return Promise.all(rows.map((row) => decryptJson<Patient>(dek, row.payload)));
}

export async function getPatient(
  dek: CryptoKey,
  patientId: string,
  database = db
): Promise<Patient | undefined> {
  const row = await database.patients.get(patientId);
  if (!row) return undefined;
  return decryptJson<Patient>(dek, row.payload);
}

export async function saveConsultation(
  dek: CryptoKey,
  consultation: Consultation,
  database = db
): Promise<Consultation> {
  const now = new Date().toISOString();
  const updated: Consultation = {
    ...consultation,
    createdAt: consultation.createdAt || now,
    updatedAt: now,
  };
  const payload = await encryptJson(dek, updated);
  await database.consultations.put({
    id: updated.id,
    patientId: updated.patientId,
    templateId: updated.templateId,
    updatedAt: updated.updatedAt,
    payload,
  });
  return updated;
}

export async function listConsultationsByPatient(
  dek: CryptoKey,
  patientId: string,
  database = db
): Promise<Consultation[]> {
  const rows = await database.consultations.where('patientId').equals(patientId).toArray();
  const decoded = await Promise.all(
    rows.map((row) => decryptJson<Consultation>(dek, row.payload))
  );
  return decoded.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function listAllConsultations(
  dek: CryptoKey,
  database = db
): Promise<Consultation[]> {
  const rows = await database.consultations.toArray();
  return Promise.all(rows.map((row) => decryptJson<Consultation>(dek, row.payload)));
}

export async function getConsultation(
  dek: CryptoKey,
  consultationId: string,
  database = db
): Promise<Consultation | undefined> {
  const row = await database.consultations.get(consultationId);
  if (!row) return undefined;
  return decryptJson<Consultation>(dek, row.payload);
}

export async function saveCustomExtension(
  dek: CryptoKey,
  ext: CustomFieldExtension,
  database = db
): Promise<CustomFieldExtension> {
  const now = new Date().toISOString();
  const updated: CustomFieldExtension = { ...ext, createdAt: ext.createdAt || now };
  const payload = await encryptJson(dek, updated);
  await database.customExtensions.put({
    id: updated.id,
    templateId: updated.templateId,
    consultationId: updated.consultationId,
    updatedAt: now,
    payload,
  });
  return updated;
}

export async function listCustomExtensions(
  dek: CryptoKey,
  templateId?: string,
  database = db
): Promise<CustomFieldExtension[]> {
  const rows = templateId
    ? await database.customExtensions.where('templateId').equals(templateId).toArray()
    : await database.customExtensions.toArray();
  const decoded = await Promise.all(
    rows.map((row) => decryptJson<CustomFieldExtension>(dek, row.payload))
  );
  /*
   * Rows written before v4 indexed `consultationId`, or restored from an older
   * backup, only carry it inside the encrypted payload. Heal the clear index
   * so deleting a history can cascade to its dynamic modules again.
   */
  await Promise.all(
    rows.map((row, index) => {
      const consultationId = decoded[index].consultationId;
      if (!consultationId || row.consultationId === consultationId) return undefined;
      return database.customExtensions.update(row.id, { consultationId });
    })
  );
  return decoded;
}

export async function deleteCustomExtension(id: string, database = db): Promise<void> {
  await database.customExtensions.delete(id);
}

/**
 * A format's name, base, hidden ids and order are all personal, so the whole
 * record travels encrypted; only `id` and `updatedAt` are visible in the table.
 */
export async function saveCustomFormat(
  dek: CryptoKey,
  format: CustomFormat,
  database = db
): Promise<CustomFormat> {
  /*
   * `resolveTemplate` prefers a saved format over `getTemplateById`, so an id
   * that shadows a built-in (or the legacy id) would silently change every
   * history that uses it, and deleting the format would take those rows with it.
   * Nothing in the app generates such ids; this guards restored bundles.
   */
  const builtinIds = new Set(BUILTIN_TEMPLATES.map((template) => template.id));
  if (builtinIds.has(format.id) || format.id === CUSTOM_FORMAT_TEMPLATE_ID) {
    throw new Error('CUSTOM_FORMAT_ID_RESERVED');
  }
  if (!builtinIds.has(format.baseTemplateId)) {
    throw new Error('CUSTOM_FORMAT_BASE_INVALID');
  }
  const now = new Date().toISOString();
  const updated: CustomFormat = {
    ...format,
    createdAt: format.createdAt || now,
    updatedAt: now,
  };
  const payload = await encryptJson(dek, updated);
  await database.customFormats.put({
    id: updated.id,
    updatedAt: updated.updatedAt,
    payload,
  });
  return updated;
}

export async function listCustomFormats(
  dek: CryptoKey,
  database = db
): Promise<CustomFormat[]> {
  const rows = await database.customFormats.orderBy('updatedAt').reverse().toArray();
  const formats: CustomFormat[] = [];
  for (const row of rows) {
    try {
      formats.push(await decryptJson<CustomFormat>(dek, row.payload));
    } catch {
      // A format from another vault cannot be read; skip it, keep the rest.
    }
  }
  return formats;
}

/**
 * Removes a format together with the modules it added: those rows only exist
 * because of this format, so leaving them behind would keep orphan sections
 * alive in every future history.
 */
export async function deleteCustomFormat(id: string, database = db): Promise<void> {
  await database.transaction(
    'rw',
    [database.customFormats, database.customExtensions],
    async () => {
      await database.customExtensions.where('templateId').equals(id).delete();
      await database.customFormats.delete(id);
    }
  );
}

/** Removes one clinical history and the dynamic modules that live in it. */
export async function deleteConsultation(
  consultationId: string,
  database = db
): Promise<void> {
  await database.transaction(
    'rw',
    [database.consultations, database.customExtensions],
    async () => {
      await database.customExtensions.where('consultationId').equals(consultationId).delete();
      await database.consultations.delete(consultationId);
    }
  );
}

/**
 * Drafts are what the doctor is typing right now: encrypted with the same
 * vault key as the records, and never part of a backup. Their id says which
 * form they belong to (`patient:<patientId>` or `patient:new`).
 */
export async function saveDraft<T>(
  dek: CryptoKey,
  id: string,
  value: T,
  database = db
): Promise<void> {
  await database.drafts.put({
    id,
    updatedAt: new Date().toISOString(),
    payload: await encryptJson(dek, value),
  });
}

export async function loadDraft<T>(
  dek: CryptoKey,
  id: string,
  database = db
): Promise<T | null> {
  const row = await database.drafts.get(id);
  if (!row) return null;
  try {
    return await decryptJson<T>(dek, row.payload);
  } catch {
    // A draft from another vault is worthless, not fatal: ignore it.
    return null;
  }
}

export async function deleteDraft(id: string, database = db): Promise<void> {
  await database.drafts.delete(id);
}

/** Removes a patient together with every history and module that belongs to them. */
export async function deletePatientData(patientId: string, database = db): Promise<void> {
  await database.transaction(
    'rw',
    [database.patients, database.consultations, database.customExtensions, database.drafts],
    async () => {
      const consultationIds = await database.consultations
        .where('patientId')
        .equals(patientId)
        .primaryKeys();
      if (consultationIds.length > 0) {
        await database.customExtensions
          .where('consultationId')
          .anyOf(consultationIds)
          .delete();
      }
      await database.consultations.where('patientId').equals(patientId).delete();
      await database.patients.delete(patientId);
      await database.drafts.delete(`patient:${patientId}`);
    }
  );
}

export interface PortableBackupBundle {
  format: 'medica-permanente-backup';
  version: 1;
  exportedAt: string;
  vaultMeta: VaultMetaRecord;
  doctorSettings: EncryptedRow[];
  preferences?: DoctorPreferences[];
  patients: EncryptedRow[];
  consultations: EncryptedRow[];
  customExtensions: EncryptedRow[];
  /** Added in the format builder; older bundles simply omit it. */
  customFormats: EncryptedRow[];
}

export async function exportEncryptedBackup(database = db): Promise<string> {
  const meta = await database.vaultMeta.get('primary');
  if (!meta) throw new Error('VAULT_NOT_INITIALIZED');
  const bundle: PortableBackupBundle = {
    format: 'medica-permanente-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    vaultMeta: meta,
    doctorSettings: await database.doctorSettings.toArray(),
    preferences: await database.preferences.toArray(),
    patients: await database.patients.toArray(),
    consultations: await database.consultations.toArray(),
    customExtensions: await database.customExtensions.toArray(),
    customFormats: await database.customFormats.toArray(),
  };
  return JSON.stringify(bundle);
}

function parseBackupBundle(rawJson: string): PortableBackupBundle {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('INVALID_BACKUP_JSON');
  }

  if (
    !parsed ||
    typeof parsed !== 'object' ||
    (parsed as PortableBackupBundle).format !== 'medica-permanente-backup' ||
    (parsed as PortableBackupBundle).version !== 1 ||
    !Array.isArray((parsed as PortableBackupBundle).patients) ||
    !Array.isArray((parsed as PortableBackupBundle).consultations)
  ) {
    throw new Error('INVALID_BACKUP_SCHEMA');
  }

  return parsed as PortableBackupBundle;
}

export async function importEncryptedBackup(
  rawJson: string,
  database = db
): Promise<{ importedPatients: number; importedConsultations: number }> {
  const bundle = parseBackupBundle(rawJson);

  await database.transaction(
    'rw',
    [
      database.doctorSettings,
      database.preferences,
      database.patients,
      database.consultations,
      database.customExtensions,
      database.customFormats,
    ],
    async () => {
      if (Array.isArray(bundle.doctorSettings) && bundle.doctorSettings.length > 0) {
        await database.doctorSettings.bulkPut(bundle.doctorSettings);
      }
      if (Array.isArray(bundle.preferences) && bundle.preferences.length > 0) {
        await database.preferences.bulkPut(bundle.preferences);
      }
      if (bundle.patients.length > 0) {
        await database.patients.bulkPut(bundle.patients);
      }
      if (bundle.consultations.length > 0) {
        await database.consultations.bulkPut(bundle.consultations);
      }
      if (Array.isArray(bundle.customExtensions) && bundle.customExtensions.length > 0) {
        await database.customExtensions.bulkPut(bundle.customExtensions);
      }
      if (Array.isArray(bundle.customFormats) && bundle.customFormats.length > 0) {
        await database.customFormats.bulkPut(bundle.customFormats);
      }
    }
  );

  return {
    importedPatients: bundle.patients.length,
    importedConsultations: bundle.consultations.length,
  };
}

export interface RestoredBackupResult {
  restoredPatients: number;
  restoredConsultations: number;
  vaultId: string;
}

/**
 * Replaces the whole local vault with a backup bundle, including its
 * `vaultMeta`. This is what makes a restore possible on a device that created
 * a new vault: the rows are encrypted with the backup's DEK, so the app must
 * adopt that vault and let the doctor unlock it with the PIN or recovery key
 * that belongs to it. Callers must lock the session and reload afterwards.
 */
export async function restoreEncryptedBackup(
  rawJson: string,
  database = db
): Promise<RestoredBackupResult> {
  const bundle = parseBackupBundle(rawJson);
  const meta = bundle.vaultMeta;
  if (
    !meta ||
    meta.id !== 'primary' ||
    typeof meta.saltB64 !== 'string' ||
    typeof meta.iterations !== 'number' ||
    !meta.wrappedDekPin ||
    !meta.wrappedDekRecovery
  ) {
    throw new Error('INVALID_BACKUP_SCHEMA');
  }

  const restoredMeta: VaultMetaRecord = meta.vaultId
    ? meta
    : { ...meta, vaultId: generateVaultId() };

  await database.transaction(
    'rw',
    [
      database.vaultMeta,
      database.doctorSettings,
      database.preferences,
      database.patients,
      database.consultations,
      database.customExtensions,
      database.customFormats,
      database.drafts,
    ],
    async () => {
      // A restore must not mix two consultorios: the copy is the whole vault.
      await Promise.all([
        database.doctorSettings.clear(),
        database.preferences.clear(),
        database.patients.clear(),
        database.consultations.clear(),
        database.customExtensions.clear(),
        database.customFormats.clear(),
        database.drafts.clear(),
      ]);
      await database.vaultMeta.put(restoredMeta);
      if (Array.isArray(bundle.doctorSettings) && bundle.doctorSettings.length > 0) {
        await database.doctorSettings.bulkPut(bundle.doctorSettings);
      }
      if (Array.isArray(bundle.preferences) && bundle.preferences.length > 0) {
        await database.preferences.bulkPut(bundle.preferences);
      }
      if (bundle.patients.length > 0) {
        await database.patients.bulkPut(bundle.patients);
      }
      if (bundle.consultations.length > 0) {
        await database.consultations.bulkPut(bundle.consultations);
      }
      if (Array.isArray(bundle.customExtensions) && bundle.customExtensions.length > 0) {
        await database.customExtensions.bulkPut(bundle.customExtensions);
      }
      if (Array.isArray(bundle.customFormats) && bundle.customFormats.length > 0) {
        await database.customFormats.bulkPut(bundle.customFormats);
      }
    }
  );

  return {
    restoredPatients: bundle.patients.length,
    restoredConsultations: bundle.consultations.length,
    vaultId: restoredMeta.vaultId ?? '',
  };
}
