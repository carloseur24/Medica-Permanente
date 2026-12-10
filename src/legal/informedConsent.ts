import type { DoctorSnapshot, Patient } from '../types';

export function buildInformedConsentText(patient: Patient, doctor: DoctorSnapshot): string {
  const patientName = patient.fullName || '________________________________________';
  const cedula = patient.cedula || '____________________';
  const doctorName = doctor.fullName || '________________________________________';
  const specialty = doctor.specialty || 'profesional de la salud';

  return `Yo, ${patientName}, titular de la Cédula de Identidad N° ${cedula}, en pleno uso de mis facultades mentales, de manera libre, informada y espontánea, declaro que los datos suministrados en esta historia clínica son ciertos y AUTORIZO a ${doctorName} (${specialty}) a realizar las evaluaciones, pruebas diagnósticas y procedimientos indicados conforme a mi motivo de consulta. Asimismo, autorizo el registro confidencial de mis datos de salud con fines exclusivamente asistenciales y de seguimiento clínico, conforme a los artículos 28 y 60 de la Constitución de la República Bolivariana de Venezuela, los principios de la Sentencia N° 1318 de la Sala Constitucional del TSJ, la Ley Orgánica de Salud y el deber de secreto profesional previsto en la Ley de Ejercicio de la Medicina (Art. 46 al 52), entendiendo que puedo solicitar copia o revocar esta autorización en cualquier momento.`;
}
