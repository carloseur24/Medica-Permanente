import type {
  CompiledMedicalReport,
  Consultation,
  Patient,
  TemplateSchema,
} from '../types';

export function compileMedicalReport(
  consultation: Consultation,
  patient: Patient,
  template: TemplateSchema,
  /** Optional translator for section titles (keeps this module i18n-free). */
  titleOf?: (sectionTitle: string, sectionId: string) => string
): CompiledMedicalReport {
  const sectionFindings: CompiledMedicalReport['sectionFindings'] = [];

  for (const section of template.sections) {
    const rawComment = consultation.sectionComments?.[section.id];
    if (typeof rawComment === 'string' && rawComment.trim().length > 0) {
      sectionFindings.push({
        sectionId: section.id,
        sectionTitle: titleOf ? titleOf(section.title, section.id) : section.title,
        comment: rawComment.trim(),
      });
    }
  }

  const rxFinalVal = consultation.values?.['rx_final'];
  const rxFinal =
    rxFinalVal && typeof rxFinalVal === 'object'
      ? (rxFinalVal as Record<string, string>)
      : undefined;

  const diagnosis =
    typeof consultation.values?.['diagnostico'] === 'string'
      ? consultation.values['diagnostico'].trim()
      : '';

  const treatment =
    typeof consultation.values?.['tratamiento'] === 'string'
      ? consultation.values['tratamiento'].trim()
      : '';

  return {
    consultationId: consultation.id,
    historyNumber: consultation.historyNumber,
    consultationDate: consultation.consultationDate,
    doctor: consultation.doctorSnapshot,
    patient,
    rxFinal,
    diagnosis,
    treatment,
    sectionFindings,
  };
}
