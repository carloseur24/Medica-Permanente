/**
 * One source of truth for how much text and image weight a field may hold.
 *
 * Every history is encrypted into a single record and kept on this device, so
 * an unbounded field is an unbounded record. These caps keep a consultation
 * small enough to save, copy to Drive and print without ever hitting a storage
 * ceiling. They are enforced by the controls themselves, not only on save.
 */

export const FIELD_LIMITS = {
  /** Names, phones, IDs, registries, section titles, matrix cells. */
  short: 120,
  /** Any single-line clinical field. */
  medium: 500,
  /** Multiline clinical narrative: diagnosis, treatment, observations. */
  long: 4000,
} as const;

export type FieldSize = keyof typeof FIELD_LIMITS;

/** Images are stored inline as base64, so their weight is record weight. */
export const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;

/**
 * Weight one clinical history may reach. A single record is encrypted and
 * copied as one piece, so this is the line where adding more would start to
 * fail instead of save.
 */
export const MAX_RECORD_BYTES = 8 * 1024 * 1024;

/** The counter appears once this share of the budget is already typed. */
export const COUNTER_VISIBLE_AT = 0.8;

/** Accurate UTF-8 weight of anything that will be serialised and encrypted. */
export function recordBytes(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}

/**
 * Blocks edits that would push a field past its budget.
 *
 * Text already stored before the budget existed keeps its size, so opening an
 * old history never silently cuts the end of a note: the field can shrink but
 * not grow.
 */
export function limitInput(next: string, current: string, max: number): string {
  const ceiling = Math.max(max, current.length);
  return next.length > ceiling ? current : next;
}

export function formatMegabytes(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return Number.isInteger(mb) ? String(mb) : mb.toFixed(1);
}
