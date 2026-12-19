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
/**
 * On-device text detection allocates native memory on low-end phones, so the
 * bitmap handed to it never exceeds this edge. The stored photo can be larger.
 */
const OCR_MAX_SIDE = 1024;

/** Decode the data URL without fetch(), avoiding an extra copy of the image. */
function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(',');
  if (!dataUrl.startsWith('data:') || comma === -1) throw new Error('OCR_BAD_IMAGE');
  const meta = dataUrl.slice(5, comma);
  const mime = meta.split(';')[0] || 'image/jpeg';
  const binary = atob(dataUrl.slice(comma + 1));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: mime });
}

function downscaleForOcr(bitmap: ImageBitmap): {
  source: ImageBitmapSource;
  cleanup: () => void;
} {
  const longest = Math.max(bitmap.width, bitmap.height);
  if (longest <= OCR_MAX_SIDE) return { source: bitmap, cleanup: () => {} };
  const scale = OCR_MAX_SIDE / longest;
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { source: bitmap, cleanup: () => {} };
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  return {
    source: canvas,
    cleanup: () => {
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}

function toOcrError(error: unknown): Error {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  if (/memory|memoria|allocat|out of|too large|too big|size limit|exceed/i.test(text)) {
    return new Error('OCR_TOO_HEAVY');
  }
  return new Error('OCR_FAILED');
}

export async function extractPaperText(imageBase64: string): Promise<string> {
  const endpoint = import.meta.env.VITE_OCR_ENDPOINT;
  if (endpoint) {
    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64 }),
      });
    } catch {
      throw new Error('OCR_REQUEST_FAILED');
    }
    if (!response.ok) throw new Error('OCR_REQUEST_FAILED');
    const data = (await response.json()) as { text?: unknown };
    if (typeof data?.text === 'string') return data.text;
    throw new Error('OCR_BAD_RESPONSE');
  }

  const Detector = (window as unknown as { TextDetector?: DetectorCtor }).TextDetector;
  if (typeof Detector !== 'function' || typeof createImageBitmap !== 'function') {
    throw new Error('OCR_UNAVAILABLE');
  }

  let bitmap: ImageBitmap | null = null;
  try {
    const blob = dataUrlToBlob(imageBase64);
    bitmap = await createImageBitmap(blob);
    const { source, cleanup } = downscaleForOcr(bitmap);
    try {
      const detector = new Detector();
      const blocks = await detector.detect(source);
      return blocks
        .map((block) => (block.rawText ?? '').trim())
        .filter(Boolean)
        .join('\n');
    } finally {
      cleanup();
    }
  } catch (error) {
    if (error instanceof Error && (error.message === 'OCR_BAD_IMAGE' || error.message === 'OCR_TOO_HEAVY')) {
      throw error;
    }
    throw toOcrError(error);
  } finally {
    bitmap?.close?.();
  }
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
