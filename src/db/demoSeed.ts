import type { Consultation, DoctorSettings, Patient } from '../types';
import { saveConsultation, savePatient } from './dexie';

export async function seedDemoData(dek: CryptoKey, settings: DoctorSettings): Promise<void> {
  const now = new Date().toISOString();
  const doctorSnapshot = {
    fullName: settings.fullName,
    specialty: settings.specialty,
    university: settings.university,
    certifications: settings.certifications,
    registryId: settings.registryId,
    clinicName: settings.clinicName,
    clinicPhone: settings.clinicPhone,
    clinicAddress: settings.clinicAddress,
    watermarkBase64: settings.watermarkBase64,
    watermarkOpacity: settings.watermarkOpacity,
    defaultFontFamily: settings.defaultFontFamily,
  };

  const p1: Patient = {
    id: 'demo-pat-1',
    fullName: 'María Fernanda Pérez',
    cedula: 'V-24.812.390',
    age: '31',
    sex: 'F',
    phone: '0412-555-0192',
    occupation: 'Diseñadora Gráfica',
    address: 'Urb. Base Aragua, Maracay',
    createdAt: now,
    updatedAt: now,
  };

  const p2: Patient = {
    id: 'demo-pat-2',
    fullName: 'Carlos Eduardo Mendoza',
    cedula: 'V-16.402.118',
    age: '48',
    sex: 'M',
    phone: '0424-555-0844',
    occupation: 'Ingeniero Industrial',
    address: 'La Floresta, Maracay',
    createdAt: now,
    updatedAt: now,
  };

  await savePatient(dek, p1);
  await savePatient(dek, p2);

  const c1: Consultation = {
    id: 'demo-cons-1',
    patientId: p1.id,
    historyNumber: 'OPT-2026-001',
    templateId: 'optometry_master_v1',
    consultationDate: '2026-12-12',
    doctorSnapshot,
    values: {
      motivo_consulta: 'Fatiga visual frente a pantalla y visión borrosa de lejos en horas nocturnas.',
      enfermedades_sist: 'Niega patologías sistémicas.',
      alergias: 'Ninguna conocida.',
      habitos_pantallas: '9 horas diarias en monitor y teléfono.',
      dp_dnp: '61 mm (30.5 / 30.5)',
      ojo_dominante: 'O.D (Derecho)',
      rx_ultima_montura: {
        'O.D__ESF': '-1.25',
        'O.D__CIL': '-0.50',
        'O.D__EJE': '180°',
        'O.D__AV LEJOS': '20/25',
        'O.I__ESF': '-1.00',
        'O.I__CIL': '-0.75',
        'O.I__EJE': '175°',
        'O.I__AV LEJOS': '20/30',
      },
      rx_final: {
        'O.D__ESF': '-1.50',
        'O.D__CIL': '-0.75',
        'O.D__EJE': '180°',
        'O.D__AV LEJOS': '20/20',
        'O.D__AV CERCA': '20/20',
        'O.I__ESF': '-1.25',
        'O.I__CIL': '-0.75',
        'O.I__EJE': '175°',
        'O.I__AV LEJOS': '20/20',
        'O.I__AV CERCA': '20/20',
      },
      cover_test_lejos: 'Ortoforia',
      cover_test_cerca: 'Exoforia fisiológica leve',
      pupilas: 'PIRRLA normorreactivas',
      worth: 'Fusión (4 luces)',
      diagnostico: 'Astigmatismo miópico compuesto en ambos ojos + astenopía digital.',
      tratamiento: 'Lentes monofocales con filtro antirreflejo azul. Lubricante ocular sin conservantes cada 8h. Control anual.',
    },
    drawings: {},
    sectionComments: {
      rx_ultima_montura: 'Montura anterior presenta micro-rayaduras que reducen contraste nocturno.',
      tests_motores_visuales: 'Convergencia conservada (PPC 6 cm). Fusión estable en Luces de Worth.',
      rx_final: 'Mejoría subjetiva inmediata a 20/20 en ambos ojos con comodidad binocular.',
    },
    printFormatting: {},
    createdAt: now,
    updatedAt: now,
  };

  await saveConsultation(dek, c1);
}
