import type { TemplateSchema } from '../types';

export const GENERAL_MEDICINE_TEMPLATE: TemplateSchema = {
  id: 'general_medicine_v1',
  name: 'Medicina General (Consulta Externa)',
  specialty: 'Medicina General',
  description: 'Plantilla ágil multi-especialidad para anamnesis, signos vitales, examen físico, diagnóstico y tratamiento.',
  sections: [
    {
      id: 'motivo_enfermedad',
      title: 'Anamnesis y Enfermedad Actual',
      kind: 'field_group',
      allowComments: true,
      fields: [
        { id: 'motivo_consulta', label: 'Motivo de consulta', type: 'textarea', colSpan: 2 },
        { id: 'enfermedad_actual', label: 'Enfermedad actual', type: 'textarea', colSpan: 2 },
        { id: 'antecedentes_personales', label: 'Antecedentes personales y alergias', type: 'textarea', colSpan: 2 },
      ],
    },
    {
      id: 'signos_vitales',
      title: 'Signos Vitales y Antropometría',
      kind: 'matrix_table',
      allowComments: true,
      matrix: {
        rows: ['Registro'],
        columns: ['PA (mmHg)', 'FC (lpm)', 'FR (rpm)', 'Temp (°C)', 'Peso (kg)', 'Talla (m)', 'SatO2 (%)'],
      },
    },
    {
      id: 'examen_fisico',
      title: 'Examen Físico por Sistemas',
      kind: 'visual_test_canvas',
      allowComments: true,
      allowCanvas: true,
      canvasPreset: 'blank',
      fields: [
        { id: 'cardiopulmonar', label: 'Cardiopulmonar', type: 'text' },
        { id: 'abdomen', label: 'Abdomen', type: 'text' },
        { id: 'neurologico', label: 'Neurológico', type: 'text' },
        { id: 'otros_hallazgos', label: 'Otros hallazgos', type: 'text' },
      ],
    },
    {
      id: 'diagnostico_tratamiento',
      title: 'Diagnóstico (Dx) y Plan Terapéutico (Tx)',
      kind: 'field_group',
      allowComments: true,
      fields: [
        { id: 'diagnostico', label: 'Diagnóstico (Dx)', type: 'textarea', colSpan: 2 },
        { id: 'tratamiento', label: 'Tratamiento e Indicaciones (Tx)', type: 'textarea', colSpan: 2 },
      ],
    },
    {
      id: 'consentimiento',
      title: 'Consentimiento Informado y Privacidad',
      kind: 'consent_block',
      allowComments: false,
    },
  ],
};
