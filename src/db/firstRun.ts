import type { Patient } from '../types';
import { listPatients, savePatient } from './dexie';
import { translate as t } from '../i18n';

/**
 * First run of a brand-new account: exactly one demo patient ("Paciente Demo")
 * so the professional can see how a record looks and print it. No doctor data,
 * no clinic, no invented histories. Runs once and never re-creates the patient
 * after it has been deleted.
 */

/** Localized demo name; never hardcoded in components. */
export const DEMO_PATIENT_NAME = t('patients.demoName');
const FIRST_RUN_FLAG = 'mp.firstRun.v1';

export function buildDemoPatient(now = new Date().toISOString()): Patient {
  return {
    id: `pat_demo_${Date.now()}`,
    fullName: DEMO_PATIENT_NAME,
    cedula: t('patients.demoPatient.cedula'),
    age: t('patients.demoPatient.age'),
    sex: t('patients.demoPatient.sex') as Patient['sex'],
    phone: t('patients.demoPatient.phone'),
    occupation: t('patients.demoPatient.occupation'),
    address: t('patients.demoPatient.address'),
    createdAt: now,
    updatedAt: now,
  };
}

export async function ensureFirstRunPatient(dek: CryptoKey): Promise<void> {
  let alreadyDone = false;
  try {
    alreadyDone = localStorage.getItem(FIRST_RUN_FLAG) === '1';
  } catch {
    alreadyDone = false;
  }
  if (alreadyDone) return;

  try {
    const existing = await listPatients(dek);
    if (existing.length === 0) {
      await savePatient(dek, buildDemoPatient());
    }
  } finally {
    try {
      localStorage.setItem(FIRST_RUN_FLAG, '1');
    } catch {
      // Private mode: no flag, the patient is simply not re-created this session
    }
  }
}
