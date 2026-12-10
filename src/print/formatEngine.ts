import type { PrintBlockStyle, PrintFormatLayer } from '../types';

export const DEFAULT_BLOCK_STYLE: Required<PrintBlockStyle> = {
  fontFamily: 'sans',
  fontSize: 'base',
  bold: false,
  italic: false,
  underline: false,
  listStyle: 'none',
  align: 'left',
};

export function getBlockStyle(
  layer: PrintFormatLayer | undefined,
  blockId: string
): Required<PrintBlockStyle> {
  return {
    ...DEFAULT_BLOCK_STYLE,
    ...(layer?.[blockId] ?? {}),
  };
}

export function updateBlockStyle(
  layer: PrintFormatLayer | undefined,
  blockId: string,
  patch: Partial<PrintBlockStyle>
): PrintFormatLayer {
  const current = layer ?? {};
  const existing = current[blockId] ?? {};
  return {
    ...current,
    [blockId]: {
      ...existing,
      ...patch,
    },
  };
}

export function resolveBlockStyleClasses(style: Required<PrintBlockStyle>): string {
  const classes: string[] = [];

  if (style.fontFamily === 'serif') classes.push('font-serif');
  else if (style.fontFamily === 'mono') classes.push('font-mono');
  else classes.push('font-sans');

  if (style.fontSize === 'sm') classes.push('text-xs');
  else if (style.fontSize === 'lg') classes.push('text-base');
  else classes.push('text-sm');

  if (style.bold) classes.push('font-semibold');
  if (style.italic) classes.push('italic');
  if (style.underline) classes.push('underline');

  if (style.align === 'center') classes.push('text-center');
  else if (style.align === 'right') classes.push('text-right');
  else classes.push('text-left');

  return classes.join(' ');
}

export function splitTextToListItems(text: string): string[] {
  return text
    .split(/\r?\n|;/)
    .map((line) => line.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean);
}
