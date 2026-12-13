import type { WatermarkStyleOption } from '../types';
import { translate as t } from '../i18n';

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
  outputColorHex: '#0F2D3A',
  background: 'pure transparent',
  printOpacityDefault: 0.09,
  basePrompt:
    "Create a crisp, ultra-clean, high-resolution minimalist vector-style logo emblem extracted from the central icon in the reference image paired cleanly with the text '{{CLINIC_NAME}}' underneath in clean bold geometric sans-serif typography. Render it in sleek monochrome deep clinical petrol (#0F2D3A) on a pure transparent background, flat vector precision, razor-sharp edges, no colored background, no clutter, no shadows, designed specifically to be used as a high-quality medical document watermark.",
} as const;

export const WATERMARK_STYLE_OPTIONS: WatermarkPreset[] = [
  {
    id: 'emblem_text',
    get label() {
      return t('watermarkStyles.emblem_text.label');
    },
    get description() {
      return t('watermarkStyles.emblem_text.description');
    },
    promptModifier: 'Central minimalist icon paired with bold geometric clinic name underneath.',
  },
  {
    id: 'icon_only',
    get label() {
      return t('watermarkStyles.icon_only.label');
    },
    get description() {
      return t('watermarkStyles.icon_only.description');
    },
    promptModifier: 'Isolate only the central graphic symbol with zero text, centered symmetrically.',
  },
  {
    id: 'clinical_outline',
    get label() {
      return t('watermarkStyles.clinical_outline.label');
    },
    get description() {
      return t('watermarkStyles.clinical_outline.description');
    },
    promptModifier: 'Convert emblem into ultra-clean thin monochrome line-art outlines with zero solid fills.',
  },
  {
    id: 'institutional_seal',
    get label() {
      return t('watermarkStyles.institutional_seal.label');
    },
    get description() {
      return t('watermarkStyles.institutional_seal.description');
    },
    promptModifier: 'Frame the icon inside a refined double-ring circular medical seal with clinic name arched around it.',
  },
];

/** Production concierge: +58 412 467 5911 (E.164 without the plus). */
const FALLBACK_CONCIERGE_NUMBER = '584124675911';

function readEnvNumber(): string {
  const fromEnv =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.VITE_CONCIERGE_WHATSAPP_NUMBER
      : undefined;
  const digits = String(fromEnv ?? '').replace(/\D/g, '');
  return digits.length >= 10 ? digits : FALLBACK_CONCIERGE_NUMBER;
}

/** Comes from `VITE_CONCIERGE_WHATSAPP_NUMBER`, with the production number as fallback. */
export const CONCIERGE_WHATSAPP_NUMBER = readEnvNumber();

export type ConciergeIntent =
  | 'logo'
  | 'pro'
  | 'founder'
  | 'team'
  | 'university'
  | 'backup'
  | 'support';

/**
 * WhatsApp copy lives in `src/i18n/es.json` (`concierge.*`). The first line
 * always states the intention so the reply needs no follow-up questions.
 */
export function conciergeIntentLine(intent: ConciergeIntent): string {
  return t(`concierge.intents.${intent}`);
}

export interface ConciergeRequestParams {
  intent: ConciergeIntent;
  doctorName?: string;
  clinicName?: string;
  specialty?: string;
  details?: string;
  whatsappNumber?: string;
}

/** Builds a wa.me link whose first line states the intention explicitly. */
export function buildConciergeWhatsAppUrl(params: ConciergeRequestParams): string {
  const phone = (params.whatsappNumber || CONCIERGE_WHATSAPP_NUMBER).replace(/\D/g, '');
  const unspecified = t('concierge.unspecified');
  const lines = [
    t('concierge.greeting'),
    conciergeIntentLine(params.intent),
    t('concierge.professional', { value: params.doctorName?.trim() || unspecified }),
    t('concierge.clinic', { value: params.clinicName?.trim() || unspecified }),
    t('concierge.specialty', { value: params.specialty?.trim() || unspecified }),
  ];
  if (params.details?.trim()) lines.push(t('concierge.detail', { value: params.details.trim() }));
  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
}

/** Kept for backwards compatibility: the single "generate my logo" button. */
export function buildLogoRequestWhatsAppUrl(params: {
  doctorName?: string;
  clinicName?: string;
  specialty?: string;
  whatsappNumber?: string;
}): string {
  return buildConciergeWhatsAppUrl({ ...params, intent: 'logo' });
}

export function buildWatermarkPrompt(styleId: WatermarkStyleOption, clinicName: string): string {
  const preset = WATERMARK_STYLE_OPTIONS.find((p) => p.id === styleId) ?? WATERMARK_STYLE_OPTIONS[0];
  const base = NANO_BANANA_WATERMARK_BASE_CONFIG.basePrompt.replace(
    '{{CLINIC_NAME}}',
    clinicName.trim() || 'MI CONSULTORIO'
  );
  return `${base} Style direction: ${preset.promptModifier}`;
}

/** Legacy helper (4 style presets) — the UI no longer asks for a style. */
export function buildWatermarkRequestWhatsAppUrl(params: {
  doctorName: string;
  clinicName: string;
  specialty: string;
  styleId: WatermarkStyleOption;
  whatsappNumber?: string;
}): string {
  return buildConciergeWhatsAppUrl({
    intent: 'logo',
    doctorName: params.doctorName,
    clinicName: params.clinicName,
    specialty: params.specialty,
    details: params.styleId,
    whatsappNumber: params.whatsappNumber,
  });
}
