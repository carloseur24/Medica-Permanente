import type {
  CustomFieldExtension,
  LicenseTier,
  TemplateSchema,
  TemplateSection,
} from '../types';
import { OPTOMETRY_MASTER_TEMPLATE } from './optometry';
import { GENERAL_MEDICINE_TEMPLATE } from './generalMedicine';
import { canAddExtension, MAX_FREE_EXTENSIONS } from './config';

export const BUILTIN_TEMPLATES: TemplateSchema[] = [
  OPTOMETRY_MASTER_TEMPLATE,
  GENERAL_MEDICINE_TEMPLATE,
];

/** A professional's own format always starts from the General Medicine base. */
export const CUSTOM_FORMAT_TEMPLATE_ID = 'custom_format_v1';

/** Free plans may build on the General Medicine base + the extension allowance. */
export const FREE_FORMAT_BASE_SECTIONS = GENERAL_MEDICINE_TEMPLATE.sections.length;

export function buildCustomFormatTemplate(): TemplateSchema {
  return {
    ...GENERAL_MEDICINE_TEMPLATE,
    id: CUSTOM_FORMAT_TEMPLATE_ID,
    name: 'Mi formato propio',
    specialty: 'Formato propio',
    description:
      'Tu propio formato clínico partiendo de la base de Medicina General. Agrega las secciones que necesites.',
  };
}

export interface TemplateChoice {
  id: string;
  label: string;
  specialty: string;
  hint: string;
  requiresPro?: boolean;
}

export function listTemplateChoices(): TemplateChoice[] {
  return [
    ...BUILTIN_TEMPLATES.map((t) => ({
      id: t.id,
      label: t.name,
      specialty: t.specialty,
      hint: t.description,
    })),
    {
      id: CUSTOM_FORMAT_TEMPLATE_ID,
      label: 'Crear mi formato propio',
      specialty: 'Formato propio',
      hint: `Parte de las ${FREE_FORMAT_BASE_SECTIONS} secciones de Medicina General y agrega las tuyas.`,
    },
  ];
}

export function getTemplateById(id: string): TemplateSchema {
  if (id === CUSTOM_FORMAT_TEMPLATE_ID) return buildCustomFormatTemplate();
  return BUILTIN_TEMPLATES.find((t) => t.id === id) ?? GENERAL_MEDICINE_TEMPLATE;
}

export function getTemplateLabel(id: string): string {
  return getTemplateById(id).name;
}

export function getTemplateSpecialty(id: string): string {
  return getTemplateById(id).specialty;
}

export function extensionToSection(ext: CustomFieldExtension): TemplateSection {
  if (ext.kind === 'custom_image_canvas') {
    return {
      id: `ext_${ext.id}`,
      title: ext.title,
      kind: 'custom_image_canvas',
      allowComments: true,
      allowCanvas: true,
      canvasPreset: 'blank',
      customImageBase64: ext.customImageBase64,
      isCustomExtension: true,
    };
  }

  if (ext.kind === 'matrix_row') {
    return {
      id: `ext_${ext.id}`,
      title: ext.title,
      kind: 'matrix_table',
      allowComments: true,
      matrix: {
        rows: ext.rows && ext.rows.length > 0 ? ext.rows : ['Opción 1', 'Opción 2'],
        columns: ext.options && ext.options.length > 0 ? ext.options : ['Valor', 'Referencia', 'Nota'],
      },
      isCustomExtension: true,
    };
  }

  return {
    id: `ext_${ext.id}`,
    title: ext.title,
    kind: 'field_group',
    allowComments: true,
    isCustomExtension: true,
    fields: [
      {
        id: `ext_field_${ext.id}`,
        label: ext.title,
        type: ext.kind === 'select' ? 'select' : ext.kind === 'number' ? 'number' : ext.kind === 'yes_no_obs' ? 'yes_no_obs' : 'text',
        options: ext.options,
        colSpan: 2,
      },
    ],
  };
}

export function mergeTemplateWithExtensions(
  base: TemplateSchema,
  extensions: CustomFieldExtension[]
): TemplateSchema {
  const matching = extensions.filter((e) => e.templateId === base.id);
  if (matching.length === 0) return base;

  const customSections = matching.map(extensionToSection);
  const consentIdx = base.sections.findIndex((s) => s.kind === 'consent_block');

  if (consentIdx === -1) {
    return { ...base, sections: [...base.sections, ...customSections] };
  }

  const nextSections = [
    ...base.sections.slice(0, consentIdx),
    ...customSections,
    ...base.sections.slice(consentIdx),
  ];

  return { ...base, sections: nextSections };
}

export function validateNewExtension(
  existingCount: number,
  tier: LicenseTier,
  input: Partial<CustomFieldExtension>,
  freeLimit = MAX_FREE_EXTENSIONS,
  betaMode?: boolean
): { ok: true } | { ok: false; reason: 'LIMIT_REACHED' | 'INVALID_TITLE' | 'INVALID_KIND' } {
  if (!canAddExtension(existingCount, tier, freeLimit, betaMode)) {
    return { ok: false, reason: 'LIMIT_REACHED' };
  }
  if (!input.title || typeof input.title !== 'string' || input.title.trim().length < 2) {
    return { ok: false, reason: 'INVALID_TITLE' };
  }
  const validKinds = ['text', 'number', 'yes_no_obs', 'select', 'matrix_row', 'custom_image_canvas'];
  if (!input.kind || !validKinds.includes(input.kind)) {
    return { ok: false, reason: 'INVALID_KIND' };
  }
  return { ok: true };
}
