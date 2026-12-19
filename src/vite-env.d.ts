/// <reference types="vite/client" />

/**
 * The published legal documents are imported verbatim from `docs/lawMark/`
 * with Vite's `?raw` suffix. They are reviewed prose, not app copy: the file is
 * the source of truth and must never be retyped into TypeScript.
 */
declare module '*.md?raw' {
  const content: string;
  export default content;
}

interface ImportMetaEnv {
  /** WhatsApp concierge number, E.164 without "+" (e.g. 584124675911). */
  readonly VITE_CONCIERGE_WHATSAPP_NUMBER?: string;
  /** Google OAuth 2.0 Web client ID used for the Drive backup channel. */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  /** Optional OCR endpoint. POST { imageBase64 } -> { text }. Empty = on-device OCR only. */
  readonly VITE_OCR_ENDPOINT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
