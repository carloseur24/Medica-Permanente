import type { DoctorSnapshot, Patient } from '../types';
import { translate as t } from '../i18n';

/**
 * Informed consent text lives in `src/i18n/es.json` (`legal.consent`) with
 * placeholders, so it can be translated without touching this module.
 */
export function buildInformedConsentText(patient: Patient, doctor: DoctorSnapshot): string {
  return t('legal.consent', {
    patientName: patient.fullName || t('legal.consentFallbackName'),
    cedula: patient.cedula || t('legal.consentFallbackCedula'),
    doctorName: doctor.fullName || t('legal.consentFallbackName'),
    specialty: doctor.specialty || t('legal.consentFallbackSpecialty'),
  });
}
