import type { FieldDef, TemplateSchema } from '../types';
import { FIELD_LIMITS } from './limits';

interface TextDetectionBlock {
  rawText?: string;
}

interface TextDetectorLike {
  detect(source: ImageBitmapSource): Promise<TextDetectionBlock[]>;
}

type DetectorCtor = new () => TextDetectorLike;

/**
 * Reads text from a photographed/scanned paper history.
 *
 * Order of preference:
 *  1. A configured OCR endpoint (`VITE_OCR_ENDPOINT`, same JSON contract:
 *     POST `{ imageBase64 }` -> `{ text }`). It may use a vision model that
 *     handles handwriting better than on-device OCR.
 *  2. The browser's on-device `TextDetector` when available (printed text).
 *
 * No image leaves the device unless the endpoint was explicitly configured by
 * the deployment. Callers keep a manual text editor as fallback either way.
 */
export async function extractPaperText(imageBase64: string): Promise<string> {
  const endpoint = import.meta.env.VITE_OCR_ENDPOINT;
  if (endpoint) {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64 }),
    });
    if (!response.ok) throw new Error('OCR_REQUEST_FAILED');
    const data = (await response.json()) as { text?: unknown };
    if (typeof data?.text === 'string') return data.text;
    throw new Error('OCR_BAD_RESPONSE');
  }

  const Detector = (window as unknown as { TextDetector?: DetectorCtor }).TextDetector;
  if (typeof Detector === 'function') {
    const blob = await (await fetch(imageBase64)).blob();
    const bitmap = await createImageBitmap(blob);
    try {
      const detector = new Detector();
      const blocks = await detector.detect(bitmap);
      return blocks
        .map((block) => (block.rawText ?? '').trim())
        .filter(Boolean)
        .join('\n');
    } finally {
      bitmap.close?.();
    }
  }

  throw new Error('OCR_UNAVAILABLE');
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Heuristic label -> value matching for OCR text. A line is accepted only
 * when it starts with (or contains) the field label followed by a value, so
 * the result is a reviewable first pass, never an unreviewed commit.
 */
export function matchTemplateFields(
  template: TemplateSchema,
  text: string,
  labelFor: (field: FieldDef) => string
): Record<string, string> {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const out: Record<string, string> = {};

  for (const section of template.sections) {
    if (section.kind === 'consent_block' || !section.fields) continue;
    for (const field of section.fields) {
      if (field.type === 'select') continue;
      const label = normalize(labelFor(field));
      if (!label || label.length < 2) continue;
      const limit = field.type === 'textarea' ? FIELD_LIMITS.long : FIELD_LIMITS.medium;
      for (const line of lines) {
        const normalizedLine = normalize(line);
        const index = normalizedLine.indexOf(label);
        if (index === -1) continue;
        // Normalization preserves character count for Spanish accents and the
        // line was already whitespace-collapsed, so the offset maps back to
        // the original line and keeps the value's capitalization/accents.
        const rest = line
          .slice(index + label.length)
          .replace(/^[\s:.;\-–—_]+/, '')
          .trim();
        if (!rest || /^[_\-–—\s.]+$/.test(rest)) continue;
        out[field.id] = rest.slice(0, limit);
        break;
      }
    }
  }
  return out;
}
