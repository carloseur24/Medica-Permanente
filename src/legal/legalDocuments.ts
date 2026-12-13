import privacidadMarkdown from '../../docs/lawMark/privacidad.md?raw';
import terminosMarkdown from '../../docs/lawMark/terminos.md?raw';

/**
 * The two published legal documents.
 *
 * `docs/lawMark/` is the reviewed corpus and the only source of truth for the
 * body text. Nothing here retypes a sentence: the markdown is imported raw and
 * rendered as-is, the same way templates keep their clinical structure and only
 * their labels are translated. Title and date are read back out of the file so
 * the page shell can never drift from the document it is framing.
 */

export type LegalDocumentId = 'privacidad' | 'terminos';

export interface LegalDocument {
  id: LegalDocumentId;
  /** Public path, normalised: no trailing slash. */
  path: string;
  /** The document's own H1. Empty when the file has none. */
  title: string;
  /** Date printed in the document header, or null when absent. */
  updated: string | null;
  /** The reviewed text, exactly as written in `docs/lawMark/`. */
  markdown: string;
}

const firstHeading = (markdown: string): string =>
  markdown
    .split(/\r?\n/)
    .find((line) => /^#\s+/.test(line))
    ?.replace(/^#\s+/, '')
    .trim() ?? '';

const updatedDate = (markdown: string): string | null => {
  const match = /Última actualización:\s*([^·\n]+)/.exec(markdown);
  return match ? match[1].trim() : null;
};

const build = (id: LegalDocumentId, path: string, markdown: string): LegalDocument => ({
  id,
  path,
  title: firstHeading(markdown),
  updated: updatedDate(markdown),
  markdown,
});

export const LEGAL_DOCUMENTS: Record<LegalDocumentId, LegalDocument> = {
  privacidad: build('privacidad', '/privacidad', privacidadMarkdown),
  terminos: build('terminos', '/terminos', terminosMarkdown),
};

/** Stable order for footers and in-page navigation. */
export const LEGAL_DOCUMENT_LIST: LegalDocument[] = [
  LEGAL_DOCUMENTS.privacidad,
  LEGAL_DOCUMENTS.terminos,
];
