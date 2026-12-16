import { webcrypto } from 'node:crypto';
if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
}
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { decryptJson, generateDek } from '../src/crypto/vault';
import {
  deleteCustomFormat,
  listCustomExtensions,
  listCustomFormats,
  MedicaPermanenteDB,
  saveCustomExtension,
  saveCustomFormat,
} from '../src/db/dexie';
import { CUSTOM_FORMAT_TEMPLATE_ID } from '../src/templates/extensions';
import {
  composeCustomTemplate,
  getRequiredSectionIds,
  moveSection,
  nextSectionOrder,
  resolveTemplate,
} from '../src/templates/customFormats';
import { GENERAL_MEDICINE_TEMPLATE } from '../src/templates/generalMedicine';
import { OPTOMETRY_MASTER_TEMPLATE } from '../src/templates/optometry';
import type {
  CustomFieldExtension,
  CustomFormat,
  TemplateSchema,
  TemplateSection,
} from '../src/types';

// Gate seed: 20261213
const SEED = 20261213;

let dbCounter = 0;
function freshDb(): MedicaPermanenteDB {
  dbCounter += 1;
  return new MedicaPermanenteDB(`MedicaPermanenteCustomFormatsTest${dbCounter}`);
}

const BASES: TemplateSchema[] = [OPTOMETRY_MASTER_TEMPLATE, GENERAL_MEDICINE_TEMPLATE];

const FIXED_TIMESTAMP = '2026-01-01T00:00:00.000Z';

function sectionIds(template: TemplateSchema): string[] {
  return template.sections.map((section) => section.id);
}

function makeFormat(overrides: Partial<CustomFormat> = {}): CustomFormat {
  return {
    id: 'fmt_test',
    name: 'Mi formato de prueba',
    baseTemplateId: GENERAL_MEDICINE_TEMPLATE.id,
    hiddenSectionIds: [],
    sectionOrder: nextSectionOrder(GENERAL_MEDICINE_TEMPLATE),
    createdAt: FIXED_TIMESTAMP,
    updatedAt: FIXED_TIMESTAMP,
    ...overrides,
  };
}

function makeExtension(overrides: Partial<CustomFieldExtension> = {}): CustomFieldExtension {
  return {
    id: 'ext_1',
    templateId: 'fmt_test',
    title: 'Presión intraocular',
    kind: 'number',
    createdAt: FIXED_TIMESTAMP,
    ...overrides,
  };
}

/** A composed template must still be a printable template, never a partial one. */
function assertValidTemplate(template: TemplateSchema): void {
  expect(typeof template.id).toBe('string');
  expect(typeof template.name).toBe('string');
  expect(typeof template.specialty).toBe('string');
  expect(typeof template.description).toBe('string');
  expect(Array.isArray(template.sections)).toBe(true);
  for (const section of template.sections) {
    expect(typeof section.id).toBe('string');
    expect(typeof section.title).toBe('string');
    expect(typeof section.kind).toBe('string');
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const EXTENSION_KINDS: CustomFieldExtension['kind'][] = [
  'text',
  'number',
  'yes_no_obs',
  'select',
  'matrix_row',
  'custom_image_canvas',
];

/**
 * `CustomFormat`/`CustomFieldExtension` are TypeScript contracts, so a fuzz row
 * can be malformed in two different ways: values that are legal strings but
 * nonsense (ids, orders), or fields whose runtime type is simply wrong. The
 * strict "always a valid TemplateSchema" promise only applies to the first
 * family; the second must merely fail cleanly. These guards tell them apart.
 */
function isTypeValidFormat(value: unknown): value is CustomFormat {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.baseTemplateId === 'string' &&
    Array.isArray(value.hiddenSectionIds) &&
    value.hiddenSectionIds.every((id) => typeof id === 'string') &&
    Array.isArray(value.sectionOrder) &&
    value.sectionOrder.every((id) => typeof id === 'string') &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
  );
}

function isTypeValidExtension(value: unknown): value is CustomFieldExtension {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.templateId === 'string' &&
    typeof value.title === 'string' &&
    typeof value.kind === 'string' &&
    EXTENSION_KINDS.includes(value.kind as CustomFieldExtension['kind']) &&
    typeof value.createdAt === 'string'
  );
}

/** Invariants that hold for every composed template, typed rows or not. */
function assertComposedShape(template: TemplateSchema): void {
  expect(Array.isArray(template.sections)).toBe(true);
  for (const section of template.sections) {
    expect(section).toBeTruthy();
    expect(typeof section.id).toBe('string');
  }
  const consents = template.sections.filter((section) => section.kind === 'consent_block');
  expect(consents.length).toBeLessThanOrEqual(1);
  if (consents.length === 1) {
    expect(template.sections.at(-1)?.kind).toBe('consent_block');
  }
}

function visibleIds(base: TemplateSchema, hiddenSectionIds: string[]): string[] {
  const required = new Set(getRequiredSectionIds(base));
  const hidden = new Set(hiddenSectionIds);
  return base.sections
    .filter((section) => required.has(section.id) || !hidden.has(section.id))
    .map((section) => section.id);
}

describe('Custom format composition', () => {
  it('the consent block is the only required section', () => {
    for (const base of BASES) {
      const required = getRequiredSectionIds(base);
      const consent = base.sections.find((section) => section.kind === 'consent_block');

      expect(consent).toBeTruthy();
      expect(required).toEqual([consent!.id]);
      expect(required).toHaveLength(1);
      // Every required id really exists on the base it was derived from.
      for (const id of required) expect(sectionIds(base)).toContain(id);
    }
  });

  it('hiding removes only the chosen optional sections and keeps consent last', () => {
    const base = GENERAL_MEDICINE_TEMPLATE;
    const hidden = 'signos_vitales';
    const format = makeFormat({ hiddenSectionIds: [hidden] });

    const composed = composeCustomTemplate(format, base, []);

    expect(sectionIds(composed)).not.toContain(hidden);
    expect(sectionIds(composed)).toEqual(
      sectionIds(base).filter((id) => id !== hidden)
    );
    expect(composed.sections.at(-1)?.kind).toBe('consent_block');
    expect(composed.id).toBe(format.id);
    expect(composed.name).toBe(format.name);
    // The base is never mutated: hiding is reversible.
    expect(sectionIds(base)).toContain(hidden);
  });

  it('a hidden required section is ignored, not applied', () => {
    const base = GENERAL_MEDICINE_TEMPLATE;
    const required = getRequiredSectionIds(base);
    const format = makeFormat({ hiddenSectionIds: required });

    const composed = composeCustomTemplate(format, base, []);

    for (const id of required) expect(sectionIds(composed)).toContain(id);
    expect(sectionIds(composed)).toEqual(sectionIds(base));
  });

  it('sectionOrder reorders known ids and appends the ids it does not mention', () => {
    const base = GENERAL_MEDICINE_TEMPLATE;
    const bodyIds = sectionIds(base).filter((id) => id !== 'consentimiento');
    const order = bodyIds.slice().reverse();
    // Only the last two body sections are reordered explicitly.
    const format = makeFormat({ sectionOrder: order.slice(0, 2) });

    const composed = composeCustomTemplate(format, base, []);
    const ids = sectionIds(composed).filter((id) => id !== 'consentimiento');

    expect(ids.slice(0, 2)).toEqual(order.slice(0, 2));
    expect(ids).toHaveLength(bodyIds.length);
    expect(new Set(ids).size).toBe(ids.length);
    // The sections missing from the order keep their base position afterwards.
    expect(ids.slice(2)).toEqual(bodyIds.filter((id) => !order.slice(0, 2).includes(id)));
  });

  it('unknown ids in sectionOrder and hiddenSectionIds are ignored', () => {
    const base = GENERAL_MEDICINE_TEMPLATE;
    const format = makeFormat({
      hiddenSectionIds: ['ghost_section', '__proto__', 'constructor'],
      sectionOrder: ['ghost_section', '__proto__', ...sectionIds(base)],
    });

    const composed = composeCustomTemplate(format, base, []);

    expect(sectionIds(composed)).toEqual(sectionIds(base));
    expect(composed.sections.every((section) => section.id !== 'ghost_section')).toBe(true);
  });

  it('duplicate ids in sectionOrder never duplicate a section', () => {
    const base = GENERAL_MEDICINE_TEMPLATE;
    const duplicated = sectionIds(base)[0];
    const format = makeFormat({
      sectionOrder: [duplicated, ...sectionIds(base), duplicated, sectionIds(base)[1]],
    });

    const composed = composeCustomTemplate(format, base, []);
    const ids = sectionIds(composed);

    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter((id) => id === duplicated)).toHaveLength(1);
  });

  it('modules are inserted immediately before the consent block, only for this format', () => {
    const base = GENERAL_MEDICINE_TEMPLATE;
    const format = makeFormat();
    const extensions = [
      makeExtension({ id: 'a', title: 'Módulo A' }),
      makeExtension({ id: 'b', title: 'Módulo B', kind: 'matrix_row' }),
      makeExtension({ id: 'c', templateId: 'another_format', title: 'Ajeno' }),
      makeExtension({ id: 'd', templateId: base.id, title: 'De la base' }),
    ];

    const composed = composeCustomTemplate(format, base, extensions);
    const ids = sectionIds(composed);
    const consentIndex = ids.indexOf('consentimiento');

    expect(ids).toContain('ext_a');
    expect(ids).toContain('ext_b');
    expect(ids).not.toContain('ext_c');
    expect(ids).not.toContain('ext_d');
    expect(ids.slice(consentIndex - 2, consentIndex)).toEqual(['ext_a', 'ext_b']);
    expect(composed.sections.at(-1)?.kind).toBe('consent_block');
    expect(composed.sections.find((section) => section.id === 'ext_a')?.isCustomExtension).toBe(
      true
    );
  });

  it('every non-consent section can be hidden while modules survive', () => {
    const base = GENERAL_MEDICINE_TEMPLATE;
    const required = getRequiredSectionIds(base);
    const hidden = sectionIds(base).filter((id) => !required.includes(id));
    const format = makeFormat({ hiddenSectionIds: hidden });
    const extension = makeExtension({ id: 'solo' });

    const composed = composeCustomTemplate(format, base, [extension]);

    expect(sectionIds(composed)).toEqual(['ext_solo', required[0]]);
    expect(composed.sections.map((section) => section.kind)).toEqual([
      'field_group',
      'consent_block',
    ]);
  });

  it('nextSectionOrder lists every base id exactly once, in base order', () => {
    for (const base of BASES) {
      const order = nextSectionOrder(base);
      expect(order).toEqual(sectionIds(base));
      expect(new Set(order).size).toBe(order.length);
    }
  });

  it('moveSection swaps one slot, never mutates, and clamps at the edges', () => {
    const order = ['a', 'b', 'c'];

    expect(moveSection(order, 'b', 'up')).toEqual(['b', 'a', 'c']);
    expect(moveSection(order, 'b', 'down')).toEqual(['a', 'c', 'b']);
    expect(moveSection(order, 'a', 'up')).toEqual(['a', 'b', 'c']);
    expect(moveSection(order, 'c', 'down')).toEqual(['a', 'b', 'c']);
    expect(moveSection(order, 'missing', 'up')).toEqual(['a', 'b', 'c']);
    expect(order).toEqual(['a', 'b', 'c']);
  });

  it('built-in resolution is unchanged, even with saved formats present', () => {
    const saved = makeFormat({ id: 'fmt_saved' });
    const extension = makeExtension({ id: 'x', templateId: 'fmt_saved' });
    const options = { formats: [saved], extensions: [extension] };

    expect(resolveTemplate(OPTOMETRY_MASTER_TEMPLATE.id, options)).toBe(
      OPTOMETRY_MASTER_TEMPLATE
    );
    expect(resolveTemplate(GENERAL_MEDICINE_TEMPLATE.id, options)).toBe(
      GENERAL_MEDICINE_TEMPLATE
    );
  });

  it('a saved format resolves through its base and carries its own modules', () => {
    const format = makeFormat({
      id: 'fmt_opto',
      baseTemplateId: OPTOMETRY_MASTER_TEMPLATE.id,
      sectionOrder: nextSectionOrder(OPTOMETRY_MASTER_TEMPLATE),
    });
    const extension = makeExtension({ id: 'pt', templateId: 'fmt_opto' });

    const resolved = resolveTemplate(format.id, { formats: [format], extensions: [extension] });

    expect(resolved.id).toBe('fmt_opto');
    expect(resolved.name).toBe(format.name);
    expect(resolved.specialty).toBe(OPTOMETRY_MASTER_TEMPLATE.specialty);
    const baseIds = sectionIds(OPTOMETRY_MASTER_TEMPLATE);
    expect(sectionIds(resolved)).toEqual([
      ...baseIds.slice(0, -1),
      'ext_pt',
      'consentimiento',
    ]);
    expect(resolved.sections.at(-1)?.kind).toBe('consent_block');
  });

  it('legacy custom_format_v1 and unknown ids fall back to General Medicine', () => {
    const options = { formats: [], extensions: [] };

    const legacy = resolveTemplate(CUSTOM_FORMAT_TEMPLATE_ID, options);
    expect(legacy.sections).toEqual(GENERAL_MEDICINE_TEMPLATE.sections);
    expect(legacy.sections.at(-1)?.kind).toBe('consent_block');

    expect(resolveTemplate('a_format_that_never_existed', options)).toBe(
      GENERAL_MEDICINE_TEMPLATE
    );
    expect(resolveTemplate('', options)).toBe(GENERAL_MEDICINE_TEMPLATE);
    expect(resolveTemplate('__proto__', options)).toBe(GENERAL_MEDICINE_TEMPLATE);
  });

  it('a saved format named custom_format_v1 wins over the legacy shim', () => {
    const format = makeFormat({
      id: CUSTOM_FORMAT_TEMPLATE_ID,
      name: 'Formato migrado',
      baseTemplateId: OPTOMETRY_MASTER_TEMPLATE.id,
    });

    const resolved = resolveTemplate(format.id, { formats: [format], extensions: [] });

    expect(resolved.id).toBe(CUSTOM_FORMAT_TEMPLATE_ID);
    expect(resolved.name).toBe('Formato migrado');
    expect(resolved.specialty).toBe(OPTOMETRY_MASTER_TEMPLATE.specialty);
  });
});

describe('Custom format composition — generated inputs', () => {
  const UNKNOWN_IDS = ['ghost_section', '', '__proto__', 'constructor', 'ext_ghost'];

  const MODULE_KINDS: CustomFieldExtension['kind'][] = [
    'text',
    'number',
    'yes_no_obs',
    'select',
    'matrix_row',
    'custom_image_canvas',
  ];

  const moduleArb = fc.record({
    kind: fc.constantFrom(...MODULE_KINDS),
    title: fc.string({ maxLength: 40 }),
    options: fc.array(fc.string({ maxLength: 12 }), { maxLength: 3 }),
    rows: fc.array(fc.string({ maxLength: 12 }), { maxLength: 3 }),
  });

  const baseArb = fc.constantFrom(...BASES);

  const composeCaseArb = baseArb.chain((base) => {
    const ids = sectionIds(base);
    return fc.record({
      base: fc.constant(base),
      hidden: fc.subarray(ids),
      order: fc.shuffledSubarray([...ids, ...UNKNOWN_IDS]),
      duplicate: fc.option(fc.constantFrom(...ids), { nil: undefined }),
      name: fc.string({ maxLength: 30 }),
      modules: fc.array(moduleArb, { maxLength: 4 }),
      foreignModules: fc.array(moduleArb, { maxLength: 2 }),
    });
  });

  // Gate seed: 20261213
  it('property: never drops, duplicates or misplaces a section over 1000 inputs', () => {
    fc.assert(
      fc.property(composeCaseArb, (prompt) => {
        const { base } = prompt;
        const format: CustomFormat = makeFormat({
          id: 'fmt_prop',
          name: prompt.name,
          baseTemplateId: base.id,
          hiddenSectionIds: [...prompt.hidden],
          sectionOrder: prompt.duplicate
            ? [...prompt.order, prompt.duplicate]
            : [...prompt.order],
        });

        const modules: CustomFieldExtension[] = prompt.modules.map((module, index) => ({
          id: `m${index}`,
          templateId: format.id,
          title: module.title || `Módulo ${index}`,
          kind: module.kind,
          options: module.options,
          rows: module.rows,
          createdAt: FIXED_TIMESTAMP,
        }));
        const foreign: CustomFieldExtension[] = prompt.foreignModules.map((module, index) => ({
          id: `f${index}`,
          templateId: 'otro_formato',
          title: module.title || `Ajeno ${index}`,
          kind: module.kind,
          createdAt: FIXED_TIMESTAMP,
        }));
        const extensions = [...modules, ...foreign];

        const baseSnapshot = JSON.parse(JSON.stringify(base)) as TemplateSchema;
        const formatSnapshot = JSON.parse(JSON.stringify(format)) as CustomFormat;

        const composed = composeCustomTemplate(format, base, extensions);
        assertValidTemplate(composed);

        const ids = sectionIds(composed);
        const expectedVisible = visibleIds(base, format.hiddenSectionIds);
        const expectedModuleIds = modules.map((module) => `ext_${module.id}`);

        // Nothing appears twice, ever.
        expect(new Set(ids).size).toBe(ids.length);

        // Every visible base section appears exactly once.
        for (const id of expectedVisible) {
          expect(ids.filter((candidate) => candidate === id)).toHaveLength(1);
        }

        // Every module of this format appears exactly once; foreign modules never do.
        for (const id of expectedModuleIds) {
          expect(ids.filter((candidate) => candidate === id)).toHaveLength(1);
        }
        expect(ids).not.toContain('ext_f0');
        expect(ids).not.toContain('ext_f1');

        // No dropped sections: exactly visible base sections plus own modules.
        expect(ids).toHaveLength(expectedVisible.length + expectedModuleIds.length);

        // Required ids are always there, and consent is always last.
        for (const id of getRequiredSectionIds(base)) expect(ids).toContain(id);
        expect(composed.sections.at(-1)?.kind).toBe('consent_block');
        expect(
          composed.sections.filter((section: TemplateSection) => section.kind === 'consent_block')
        ).toHaveLength(1);

        // Composition is a pure read: neither input changed.
        expect(JSON.parse(JSON.stringify(base))).toEqual(baseSnapshot);
        expect(JSON.parse(JSON.stringify(format))).toEqual(formatSnapshot);

        expect(composed.id).toBe(format.id);
        expect(composed.name).toBe(format.name);
      }),
      { numRuns: 1000, seed: SEED }
    );
  });
});

describe('Custom format resolution — malformed inputs', () => {
  const garbageIdArb = fc.oneof(
    fc.constantFrom(
      '',
      '__proto__',
      'prototype',
      'constructor',
      'toString',
      CUSTOM_FORMAT_TEMPLATE_ID,
      OPTOMETRY_MASTER_TEMPLATE.id,
      GENERAL_MEDICINE_TEMPLATE.id,
      'fmt_garbage'
    ),
    fc.string({ maxLength: 10000 }),
    fc.string({ minLength: 500, maxLength: 2000 }),
    fc.integer(),
    fc.constant(null),
    fc.constant(undefined)
  );

  const stringishArb = fc.oneof(
    fc.string({ maxLength: 40 }),
    fc.string({ minLength: 500, maxLength: 10000 }),
    fc.constantFrom(
      '',
      '__proto__',
      'prototype',
      'constructor',
      'toString',
      'hasOwnProperty',
      'consentimiento',
      'motivo_enfermedad'
    )
  );

  // Type-shaped rows whose values are still garbage: the interesting family.
  const typeValidFormatArb = fc.record({
    id: stringishArb,
    name: stringishArb,
    baseTemplateId: fc.oneof(
      stringishArb,
      fc.constantFrom(
        OPTOMETRY_MASTER_TEMPLATE.id,
        GENERAL_MEDICINE_TEMPLATE.id,
        CUSTOM_FORMAT_TEMPLATE_ID
      )
    ),
    hiddenSectionIds: fc.array(stringishArb, { maxLength: 6 }),
    sectionOrder: fc.array(stringishArb, { maxLength: 8 }),
    createdAt: stringishArb,
    updatedAt: stringishArb,
  });

  // Rows whose fields have the wrong runtime type, or that are not rows at all.
  const malformedFormatArb = fc.oneof(
    fc.constantFrom(null, undefined, {}, [], 0, 'fmt_garbage'),
    typeValidFormatArb,
    fc.record({
      id: fc.jsonValue(),
      name: fc.jsonValue(),
      baseTemplateId: fc.jsonValue(),
      hiddenSectionIds: fc.jsonValue(),
      sectionOrder: fc.jsonValue(),
      createdAt: fc.jsonValue(),
      updatedAt: fc.jsonValue(),
    }),
    fc.record({
      id: fc.constant('fmt_garbage'),
      hiddenSectionIds: fc.oneof(
        fc.constant('no-es-un-array'),
        fc.array(fc.jsonValue(), { maxLength: 6 }),
        fc.constant(null)
      ),
      sectionOrder: fc.oneof(
        fc.constant({}),
        fc.array(fc.jsonValue(), { maxLength: 6 }),
        fc.constant(undefined)
      ),
      baseTemplateId: fc.oneof(fc.constant(''), fc.constant('__proto__'), fc.jsonValue()),
    })
  );

  const typeValidExtensionArb = fc.record({
    id: stringishArb,
    templateId: fc.oneof(stringishArb, fc.constant('fmt_garbage')),
    title: stringishArb,
    kind: fc.constantFrom(...EXTENSION_KINDS),
    options: fc.option(fc.array(stringishArb, { maxLength: 3 }), { nil: undefined }),
    rows: fc.option(fc.array(stringishArb, { maxLength: 3 }), { nil: undefined }),
    createdAt: stringishArb,
  });

  const malformedExtensionArb = fc.oneof(
    fc.constantFrom(null, undefined, 0, 'x', [], {}),
    typeValidExtensionArb,
    fc.record({
      id: fc.jsonValue(),
      templateId: fc.oneof(fc.constant('fmt_garbage'), fc.jsonValue()),
      title: fc.jsonValue(),
      kind: fc.jsonValue(),
    })
  );

  const envelopeArb = fc.oneof(
    fc.constantFrom(null, undefined, {}, [], 'not-an-envelope', 0),
    fc.record({
      v: fc.oneof(fc.integer(), fc.constant(null), fc.string({ maxLength: 4 })),
      iv: fc.oneof(fc.string({ maxLength: 60 }), fc.integer(), fc.constant(null)),
      ct: fc.oneof(
        fc.string({ maxLength: 60 }),
        fc.string({ minLength: 1000, maxLength: 8000 }),
        fc.constant(null)
      ),
    })
  );

  // Gate seed: 20261213
  it('fuzz: resolveTemplate and the payload decoder never leak an exception over 500 inputs', async () => {
    const dek = await generateDek();

    await fc.assert(
      fc.asyncProperty(
        garbageIdArb,
        fc.array(malformedFormatArb, { maxLength: 3 }),
        fc.array(malformedExtensionArb, { maxLength: 4 }),
        envelopeArb,
        async (garbageId, formats, extensions, envelope) => {
          // 1. Resolution: a template, or a catchable Error. Never a crash.
          let resolved: TemplateSchema | undefined;
          let threw = false;
          try {
            resolved = resolveTemplate(garbageId as string, {
              formats: formats as unknown as CustomFormat[],
              extensions: extensions as unknown as CustomFieldExtension[],
            });
          } catch (error) {
            threw = true;
            expect(error).toBeInstanceOf(Error);
          }

          if (!threw) {
            expect(resolved).toBeTruthy();
            // Structural promises hold even when a stored row is corrupt.
            assertComposedShape(resolved!);

            // When the rows are at least type-correct, the full schema promise
            // applies: string metadata, one section per id, nothing duplicated.
            const rowsAreTyped =
              formats.every(isTypeValidFormat) &&
              extensions.every(isTypeValidExtension) &&
              new Set(extensions.map((extension) => extension.id)).size === extensions.length;
            if (rowsAreTyped) {
              assertValidTemplate(resolved!);
              const ids = resolved!.sections.map((section) => section.id);
              expect(new Set(ids).size).toBe(ids.length);
            }
          }

          // 2. Decoder: malformed or oversized ciphertext must reject cleanly.
          let decoded: unknown;
          let decodingFailed = false;
          try {
            decoded = await decryptJson(dek, envelope as never);
          } catch (error) {
            decodingFailed = true;
            expect(error).toBeInstanceOf(Error);
          }
          if (!decodingFailed) {
            // A well-formed envelope decrypts to something; it must never be a
            // half-decoded object smuggled out of a corrupt record.
            expect(typeof decoded).toBe('object');
          }
        }
      ),
      { numRuns: 500, seed: SEED }
    );

    // Nothing escaped a try/catch even for the worst literal input.
    expect(() => resolveTemplate('__proto__', { formats: [], extensions: [] })).not.toThrow();
  });
});

describe('Custom formats — encrypted persistence', () => {
  it('round-trips save/list/delete and keeps the payload opaque', async () => {
    const database = freshDb();
    const dek = await generateDek();
    const base = GENERAL_MEDICINE_TEMPLATE;

    const first = makeFormat({
      id: 'fmt_a',
      name: 'Mi formato de prueba',
      hiddenSectionIds: ['signos_vitales'],
      sectionOrder: ['diagnostico_tratamiento', ...sectionIds(base)],
    });
    const second = makeFormat({
      id: 'fmt_b',
      name: 'Control rápido',
      baseTemplateId: OPTOMETRY_MASTER_TEMPLATE.id,
      sectionOrder: nextSectionOrder(OPTOMETRY_MASTER_TEMPLATE),
      createdAt: FIXED_TIMESTAMP,
    });

    const savedFirst = await saveCustomFormat(dek, first, database);
    // Distinguish `updatedAt` so the list order is unambiguous (ms resolution).
    await new Promise((resolve) => setTimeout(resolve, 5));
    const savedSecond = await saveCustomFormat(dek, second, database);

    expect(savedFirst.id).toBe('fmt_a');
    expect(savedFirst.createdAt).toBe(FIXED_TIMESTAMP);
    expect(savedFirst.updatedAt >= FIXED_TIMESTAMP).toBe(true);

    const restored = await listCustomFormats(dek, database);
    expect(restored).toHaveLength(2);
    expect(restored.map((format) => format.name)).toEqual(['Control rápido', 'Mi formato de prueba']);
    expect(restored.map((format) => format.id)).toEqual(
      [savedSecond, savedFirst]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map((format) => format.id)
    );
    expect(restored[1].hiddenSectionIds).toEqual(['signos_vitales']);
    expect(restored[1].sectionOrder[0]).toBe('diagnostico_tratamiento');
    expect(restored[0].baseTemplateId).toBe(OPTOMETRY_MASTER_TEMPLATE.id);

    // The name and the base never appear in the clear row.
    const raw = await database.customFormats.get('fmt_a');
    expect(raw).toBeTruthy();
    expect(Object.keys(raw!).sort()).toEqual(['id', 'payload', 'updatedAt']);
    const serialized = JSON.stringify(raw);
    expect(serialized).not.toContain('Mi formato de prueba');
    expect(serialized).not.toContain('hiddenSectionIds');
    expect(serialized).not.toContain(GENERAL_MEDICINE_TEMPLATE.id);
    expect(raw!.payload.ct).toBeTruthy();

    // Deleting a format takes its modules with it, and nothing else.
    await saveCustomExtension(
      dek,
      makeExtension({ id: 'ext_a1', templateId: 'fmt_a', title: 'Extra de A' }),
      database
    );
    await saveCustomExtension(
      dek,
      makeExtension({ id: 'ext_b1', templateId: 'fmt_b', title: 'Extra de B' }),
      database
    );
    expect(await listCustomExtensions(dek, undefined, database)).toHaveLength(2);

    await deleteCustomFormat('fmt_a', database);

    const afterDelete = await listCustomFormats(dek, database);
    expect(afterDelete.map((format) => format.id)).toEqual(['fmt_b']);
    expect(await database.customExtensions.where('templateId').equals('fmt_a').count()).toBe(0);
    const remainingExtensions = await listCustomExtensions(dek, undefined, database);
    expect(remainingExtensions.map((extension) => extension.id)).toEqual(['ext_b1']);

    database.close();
  });
});
