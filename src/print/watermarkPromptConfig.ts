import type { WatermarkStyleOption } from '../types';

export interface WatermarkPreset {
  id: WatermarkStyleOption;
  label: string;
  description: string;
  promptModifier: string;
}

/**
 * Exact Nano Banana base configuration verified with the Óptica Opti Rápido emblem.
 * Stored here so Phase 2/3 can switch seamlessly from WhatsApp concierge to Flux / Nano Banana API.
 */
export const NANO_BANANA_WATERMARK_BASE_CONFIG = {
  modelTarget: 'nano-banana-or-flux',
  aspect_ratio: '1:1',
  outputColorHex: '#222222',
  background: 'pure transparent',
  printOpacityDefault: 0.09,
  basePrompt:
    "Create a crisp, ultra-clean, high-resolution minimalist vector-style logo emblem extracted from the central icon in the reference image paired cleanly with the text '{{CLINIC_NAME}}' underneath in clean bold geometric sans-serif typography. Render it in sleek monochrome dark charcoal gray (#222222) on a pure transparent background, flat vector precision, razor-sharp edges, no colored background, no clutter, no shadows, designed specifically to be used as a high-quality medical document watermark.",
} as const;

export const WATERMARK_STYLE_OPTIONS: WatermarkPreset[] = [
  {
    id: 'emblem_text',
    label: 'Emblema + Texto Minimalista',
    description: 'Ícono principal limpio con el nombre de tu consultorio debajo (estilo Opti Rápido).',
    promptModifier: 'Central minimalist icon paired with bold geometric clinic name underneath.',
  },
  {
    id: 'icon_only',
    label: 'Solo Ícono Central',
    description: 'Únicamente el símbolo de tu logo centrado para máxima limpieza detrás de tablas.',
    promptModifier: 'Isolate only the central graphic symbol with zero text, centered symmetrically.',
  },
  {
    id: 'clinical_outline',
    label: 'Línea Fina Clínica',
    description: 'Trazado line-art delgado de bajo consumo de tinta ideal para impresoras blanco y negro.',
    promptModifier: 'Convert emblem into ultra-clean thin monochrome line-art outlines with zero solid fills.',
  },
  {
    id: 'institutional_seal',
    label: 'Sello Institucional Circular',
    description: 'Emblema enmarcado en doble aro circular con nombre y especialidad tipo sello médico.',
    promptModifier: 'Frame the icon inside a refined double-ring circular medical seal with clinic name arched around it.',
  },
];

// Replace with Carlos's production WhatsApp number (E.164 without '+') before Saturday demo
export const CONCIERGE_WHATSAPP_NUMBER = '584120000000';

export function buildWatermarkPrompt(styleId: WatermarkStyleOption, clinicName: string): string {
  const preset = WATERMARK_STYLE_OPTIONS.find((p) => p.id === styleId) ?? WATERMARK_STYLE_OPTIONS[0];
  const base = NANO_BANANA_WATERMARK_BASE_CONFIG.basePrompt.replace(
    '{{CLINIC_NAME}}',
    clinicName.trim() || 'MI CONSULTORIO'
  );
  return `${base} Style direction: ${preset.promptModifier}`;
}

export function buildWatermarkRequestWhatsAppUrl(params: {
  doctorName: string;
  clinicName: string;
  specialty: string;
  styleId: WatermarkStyleOption;
  whatsappNumber?: string;
}): string {
  const preset =
    WATERMARK_STYLE_OPTIONS.find((p) => p.id === params.styleId) ?? WATERMARK_STYLE_OPTIONS[0];
  const phone = (params.whatsappNumber || CONCIERGE_WHATSAPP_NUMBER).replace(/\D/g, '');
  const message = [
    'Hola Carlos, uso Medica Permanente y quiero convertir mi logo en marca de agua profesional.',
    `• Profesional: ${params.doctorName || 'Sin especificar'}`,
    `• Consultorio: ${params.clinicName || 'Sin especificar'}`,
    `• Especialidad: ${params.specialty || 'Sin especificar'}`,
    `• Estilo elegido: ${preset.label} (${preset.id})`,
    'Te adjunto mi logo a continuación:',
  ].join('\n');

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
