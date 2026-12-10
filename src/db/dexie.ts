import Dexie, { type Table } from 'dexie';
import type {
  Consultation,
  CryptoEnvelope,
  CustomFieldExtension,
  DoctorSettings,
  Patient,
} from '../types';
import { decryptJson, encryptJson, type VaultMetaRecord } from '../crypto/vault';

export interface EncryptedRow {
  id: string;
  patientId?: string;
  templateId?: string;
  updatedAt: string;
  payload: CryptoEnvelope;
}

export interface SyncOutboxRow {
  id: string;
  entityType: 'patient' | 'consultation' | 'settings' | 'extension';
  entityId: string;
  operation: 'upsert' | 'delete';
  updatedAt: string;
  synced: number; // 0 = pending, 1 = synced
}

export class MedicaPermanenteDB extends Dexie {
  vaultMeta!: Table<VaultMetaRecord, string>;
  doctorSettings!: Table<EncryptedRow, string>;
  patients!: Table<EncryptedRow, string>;
  consultations!: Table<EncryptedRow, string>;
  customExtensions!: Table<EncryptedRow, string>;
  syncOutbox!: Table<SyncOutboxRow, string>;

  constructor(name = 'MedicaPermanenteDB') {
    super(name);
    this.version(1).stores({
      vaultMeta: 'id',
      doctorSettings: 'id, updatedAt',
      patients: 'id, updatedAt',
      consultations: 'id, patientId, templateId, updatedAt',
      customExtensions: 'id, templateId, updatedAt',
      syncOutbox: 'id, entityType, synced, updatedAt',
    });
  }
}

export const db = new MedicaPermanenteDB();

export const DEFAULT_DOCTOR_SETTINGS: DoctorSettings = {
  id: 'primary',
  fullName: 'Lcdo. Roberto Pacheco',
  specialty: 'Optometría Clínica',
  university: 'Universidad Nacional Experimental Rómulo Gallegos (UNERG)',
  certifications: 'PNF en Optometría · Especialista en Contactología',
  registryId: 'MPPS-00000 / C.I. V-00.000.000',
  clinicName: 'Óptica Opti Rápido Maracay',
  clinicPhone: '0412-000-0000',
  clinicAddress: 'Maracay, Edo. Aragua, Venezuela',
  watermarkBase64: '/assets/optirapido-watermark.png',
  watermarkOpacity: 0.09,
  defaultFontFamily: 'sans',
  licenseTier: 'free',
  updatedAt: new Date().toISOString(),
};

export async function getVaultMeta(database = db): Promise<VaultMetaRecord | undefined> {
  return database.vaultMeta.get('primary');
}

export async function saveVaultMeta(meta: VaultMetaRecord, database = db): Promise<void> {
  await database.vaultMeta.put(meta);
}

export async function getDoctorSettings(dek: CryptoKey, database = db): Promise<DoctorSettings> {
  const row = await database.doctorSettings.get('primary');
  if (!row) return { ...DEFAULT_DOCTOR_SETTINGS };
  return decryptJson<DoctorSettings>(dek, row.payload);
}

export async function saveDoctorSettings(
  dek: CryptoKey,
  settings: DoctorSettings,
  database = db
): Promise<DoctorSettings> {
  const updated: DoctorSettings = { ...settings, id: 'primary', updatedAt: new Date().toISOString() };
  const payload = await encryptJson(dek, updated);
  await database.doctorSettings.put({
    id: 'primary',
    updatedAt: updated.updatedAt,
    payload,
  });
  await queueSync('settings', 'primary', 'upsert', database);
  return updated;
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
  await queueSync('patient', updated.id, 'upsert', database);
  return updated;
}

export async function listPatients(dek: CryptoKey, database = db): Promise<Patient[]> {
  const rows = await database.patients.orderBy('updatedAt').reverse().toArray();
  const result: Patient[] = [];
  for (const row of rows) {
    result.push(await decryptJson<Patient>(dek, row.payload));
  }
  return result;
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
  await queueSync('consultation', updated.id, 'upsert', database);
  return updated;
}

export async function listConsultationsByPatient(
  dek: CryptoKey,
  patientId: string,
  database = db
): Promise<Consultation[]> {
  const rows = await database.consultations.where('patientId').equals(patientId).toArray();
  const decoded: Consultation[] = [];
  for (const row of rows) {
    decoded.push(await decryptJson<Consultation>(dek, row.payload));
  }
  return decoded.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function listAllConsultations(
  dek: CryptoKey,
  database = db
): Promise<Consultation[]> {
  const rows = await database.consultations.toArray();
  const decoded: Consultation[] = [];
  for (const row of rows) {
    decoded.push(await decryptJson<Consultation>(dek, row.payload));
  }
  return decoded;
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
    updatedAt: now,
    payload,
  });
  await queueSync('extension', updated.id, 'upsert', database);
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
  const decoded: CustomFieldExtension[] = [];
  for (const row of rows) {
    decoded.push(await decryptJson<CustomFieldExtension>(dek, row.payload));
  }
  return decoded;
}

export async function deleteCustomExtension(id: string, database = db): Promise<void> {
  await database.customExtensions.delete(id);
  await queueSync('extension', id, 'delete', database);
}

async function queueSync(
  entityType: SyncOutboxRow['entityType'],
  entityId: string,
  operation: SyncOutboxRow['operation'],
  database = db
): Promise<void> {
  await database.syncOutbox.put({
    id: `${entityType}:${entityId}`,
    entityType,
    entityId,
    operation,
    updatedAt: new Date().toISOString(),
    synced: 0,
  });
}

export interface PortableBackupBundle {
  format: 'medica-permanente-backup';
  version: 1;
  exportedAt: string;
  vaultMeta: VaultMetaRecord;
  doctorSettings: EncryptedRow[];
  patients: EncryptedRow[];
  consultations: EncryptedRow[];
  customExtensions: EncryptedRow[];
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
    patients: await database.patients.toArray(),
    consultations: await database.consultations.toArray(),
    customExtensions: await database.customExtensions.toArray(),
  };
  return JSON.stringify(bundle);
}

export async function importEncryptedBackup(
  rawJson: string,
  database = db
): Promise<{ importedPatients: number; importedConsultations: number }> {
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

  const bundle = parsed as PortableBackupBundle;

  await database.transaction(
    'rw',
    [database.doctorSettings, database.patients, database.consultations, database.customExtensions],
    async () => {
      if (Array.isArray(bundle.doctorSettings) && bundle.doctorSettings.length > 0) {
        await database.doctorSettings.bulkPut(bundle.doctorSettings);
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
    }
  );

  return {
    importedPatients: bundle.patients.length,
    importedConsultations: bundle.consultations.length,
  };
}
