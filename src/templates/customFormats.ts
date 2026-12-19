/**
 * Domain helpers for doctor-authored formats.
 *
 * This module is pure: no React, no Dexie, no hooks. It only imports types and
 * the template registry, so it can be used from the UI, from persistence and
 * from the print layer without dragging an Ionic/Dexie dependency along.
 *
 * Composition contract, in one place:
 *  - hidden sections disappear, except the required consent block;
 *  - `sectionOrder` decides the order of the ids it knows, left to right;
 *  - sections missing from the order keep their base position, appended after it;
 *  - the format's own modules (extensions whose `templateId` is the format id)
 *    are inserted immediately before the consent block, exactly like
 *    `mergeTemplateWithExtensions` does for built-ins;
 *  - the consent block is always last, and no section can appear twice.
 */
import type {
  CustomFieldExtension,
  CustomFormat,
  TemplateSchema,
  TemplateSection,
} from '../types';
import { extensionToSection, getTemplateById } from './extensions';

/**
 * Id the base may never lose: its `consent_block`. Every other section,
 * including the first field group, can be hidden or reordered by the doctor.
 */
export function getRequiredSectionIds(base: TemplateSchema): string[] {
  const consent = base.sections.find((s) => s.kind === 'consent_block');
  return [consent?.id].filter((id): id is string => Boolean(id));
}

/**
 * Default order of a base: every section id once, in template order. This is the
 * value a new format starts with; later reordering goes through `moveSection`.
 */
export function nextSectionOrder(base: TemplateSchema): string[] {
  return base.sections.map((s) => s.id);
}

/**
 * Moves `sectionId` one slot up or down inside an explicit order. Pure: returns
 * a new array and never mutates the input. A missing id or a move past either
 * edge returns a copy of the order unchanged.
 */
export function moveSection(
  order: string[],
  sectionId: string,
  direction: 'up' | 'down'
): string[] {
  const next = [...order];
  const index = next.indexOf(sectionId);
  if (index === -1) return next;

  const target = direction === 'up' ? index - 1 : index + 1;
  if (target < 0 || target >= next.length) return next;

  next[index] = next[target];
  next[target] = sectionId;
  return next;
}

/**
 * Builds the printable template of a format on top of its base.
 *
 * `extensions` is the whole saved list; only rows whose `templateId` equals
 * `format.id` belong to this format, and they are converted with the same
 * `extensionToSection` used by built-in templates. Hidden required ids are
 * ignored, unknown order ids are skipped, and the result always ends with the
 * base's consent block, so a section is never dropped silently or duplicated.
 */
export function composeCustomTemplate(
  format: CustomFormat,
  base: TemplateSchema,
  extensions: CustomFieldExtension[],
  consultationId?: string
): TemplateSchema {
  const required = new Set(getRequiredSectionIds(base));
  const hidden = new Set(format.hiddenSectionIds);

  const visible = base.sections.filter(
    (section) =>
      section.kind === 'consent_block' || required.has(section.id) || !hidden.has(section.id)
  );
  const byId = new Map(visible.map((section) => [section.id, section]));

  const ordered: TemplateSection[] = [];
  const placed = new Set<string>();
  for (const id of format.sectionOrder) {
    const section = byId.get(id);
    if (!section || placed.has(id)) continue;
    placed.add(id);
    ordered.push(section);
  }
  for (const section of visible) {
    if (placed.has(section.id)) continue;
    placed.add(section.id);
    ordered.push(section);
  }

  const formatModules = extensions.filter(
    (ext) => !ext.consultationId && ext.templateId === format.id
  );
  const dynamicModules = consultationId
    ? extensions.filter((ext) => ext.consultationId === consultationId)
    : [];
  const customSections = [...formatModules, ...dynamicModules].map(extensionToSection);

  // Same insertion rule as mergeTemplateWithExtensions: modules land right
  // before the consent block, which is then pinned last.
  const body = ordered.filter((section) => section.kind !== 'consent_block');
  const consent = ordered.filter((section) => section.kind === 'consent_block');

  return {
    ...base,
    id: format.id,
    name: format.name,
    description: base.description,
    sections: [...body, ...customSections, ...consent],
  };
}

/**
 * Resolves any template id to a printable template.
 *
 * Built-ins resolve through `getTemplateById` unchanged; a saved `CustomFormat`
 * resolves through its base and its modules; anything else — including the
 * legacy `custom_format_v1` id still stored on encrypted histories — falls back
 * to General Medicine so old records keep opening.
 */
export function resolveTemplate(
  id: string,
  options: {
    formats: CustomFormat[];
    extensions: CustomFieldExtension[];
    /** Active history: brings its dynamic sections without leaking them elsewhere. */
    consultationId?: string;
  }
): TemplateSchema {
  const format = options.formats.find((item) => item.id === id);
  if (format) {
    const base = getTemplateById(format.baseTemplateId);
    return composeCustomTemplate(format, base, options.extensions, options.consultationId);
  }

  const base = getTemplateById(id);
  /*
   * A built-in template never owns permanent modules: every extension on it
   * is temporary to one history (`consultationId`). Only a saved format keeps
   * permanent modules, handled in `composeCustomTemplate` above.
   */
  const matching = options.consultationId
    ? options.extensions.filter((ext) => ext.consultationId === options.consultationId)
    : [];
  if (matching.length === 0) return base;

  const customSections = matching.map(extensionToSection);
  const consentIdx = base.sections.findIndex((s) => s.kind === 'consent_block');
  if (consentIdx === -1) {
    return { ...base, sections: [...base.sections, ...customSections] };
  }
  return {
    ...base,
    sections: [
      ...base.sections.slice(0, consentIdx),
      ...customSections,
      ...base.sections.slice(consentIdx),
    ],
  };
}
