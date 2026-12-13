import type { TFunction } from 'i18next';
import type { TemplateSchema, TemplateSection } from '../types';

/**
 * Clinical templates keep their Spanish strings as the canonical fallback;
 * every visible label is looked up in `templates.<id>.*` first so a new
 * locale only needs to add keys, never touch template code.
 */

export function templateName(t: TFunction, template: Pick<TemplateSchema, 'id' | 'name'>): string {
  return t(`templates.${template.id}.name`, { defaultValue: template.name });
}

export function templateSpecialty(
  t: TFunction,
  template: Pick<TemplateSchema, 'id' | 'specialty'>
): string {
  return t(`templates.${template.id}.specialty`, { defaultValue: template.specialty });
}

export function templateDescription(
  t: TFunction,
  template: Pick<TemplateSchema, 'id' | 'description'>
): string {
  return t(`templates.${template.id}.description`, { defaultValue: template.description });
}

export function sectionTitle(
  t: TFunction,
  templateId: string,
  section: Pick<TemplateSection, 'id' | 'title'>
): string {
  return t(`templates.${templateId}.sections.${section.id}`, { defaultValue: section.title });
}

export function fieldLabel(
  t: TFunction,
  templateId: string,
  field: { id: string; label: string }
): string {
  return t(`templates.${templateId}.fields.${field.id}`, { defaultValue: field.label });
}
