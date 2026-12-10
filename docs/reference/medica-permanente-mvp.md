# Medica Permanente MVP — Technical Reference

## Architecture & Contracts
- **Entry points:** `src/main.tsx`, `src/App.tsx`, `netlify.toml`, `public/sw.js`, `public/manifest.webmanifest`.
- **Core types:** `src/types/index.ts` defines `Patient`, `Consultation` (`1:N` per patient), `PrintFormatLayer`, `TemplateSchema`, `CustomFieldExtension`, `DoctorSettings`, `DoctorSnapshot`, `WatermarkStyleOption`, `CryptoEnvelope`, and `LicenseTier`.
- **i18n:** `src/i18n/index.ts` and `src/i18n/es.json` (100% Spanish default, zero hardcoded technical jargon).

## Zero-Knowledge Encryption & Offline Storage
- `src/crypto/vault.ts`: Client-side Envelope Encryption (`AES-256-GCM`, 256-bit random `DEK`, 12-byte random IV per record). `DEK` is wrapped by `PBKDF2-SHA256` (600,000 iterations) for PIN/passphrase unlock, a printable Recovery Key wrapper, and optional **WebAuthn PRF** biometric unlock on mobile/Windows Hello.
- `src/db/dexie.ts`: Dexie.js IndexedDB tables (`vaultMeta`, `doctorSettings`, `patients`, `consultations`, `customExtensions`, `syncOutbox`). All clinical payloads are encrypted before writes. Portable encrypted backups export/import via `.mpenc` JSON bundles.
- `src/db/demoSeed.ts`: Preloads realistic Optometry cases for Óptica Opti Rápido Maracay.

## Dynamic Templates, Canvas Drawing & Print Layer
- `src/templates/config.ts`: Exports `MAX_FREE_EXTENSIONS = 5` (configurable) and tier helpers (Free vs. Pro \$15/mo, Lifetime \$45, University, Team 10%/15%/20%).
- `src/templates/optometry.ts` & `src/templates/generalMedicine.ts`: Built-in specialty templates.
- `src/templates/extensions.ts`: Merges custom fields and `custom_image_canvas` (doctor-uploaded drawable images) while enforcing free-tier limits.
- `src/templates/reportCompiler.ts`: Deterministically compiles non-empty per-section comments + RX Final + Dx/Tx into the final **Informe Médico**.
- `src/print/formatEngine.ts` & `src/components/print/PrintableDocument.tsx`: Presentation-only `PrintFormatLayer` (font, bold, italic, underline, bullets) stored separately from clinical `values`, Letter-size `@media print` (`src/styles/index.css`), repeatable centered watermark (`public/assets/optirapido-watermark.png`), and Venezuelan medico-legal footer.
- `src/print/watermarkPromptConfig.ts`: Stores the exact Nano Banana base prompt configuration, 4 selectable watermark styles, and the MVP WhatsApp concierge URL builder (`CONCIERGE_WHATSAPP_NUMBER` should be updated to Carlos's production WhatsApp number before launch).

## UI Components & Legal Compliance
- `src/components/auth/VaultLockScreen.tsx`: First-run onboarding with plain-language custody notice (`src/legal/custodyNotices.ts`), PIN/Recovery Key setup, and biometric enrollment.
- `src/components/ui/DictationField.tsx`: Focus-triggered native Speech-to-Text (`es-VE`) with graceful offline fallback.
- `src/components/editor/CanvasOverlay.tsx` & `src/components/editor/ConsultationWorkspace.tsx`: PointerEvents drawing over clinical presets and uploaded images, section comments, and seamless Data ↔ Print ↔ Report view switching.
- `src/components/settings/SettingsAndPlansView.tsx`: Unified Doctor Identity + Watermark Settings + 4-style WhatsApp concierge + Zero-Ads Plans view.
- `src/legal/informedConsent.ts` & `docs/legal/terminos-y-privacidad.md`: Venezuelan Zero-Knowledge legal pack.

## Verification & Gotchas
- **Tests:** `tests/verification.test.ts` (Vitest + `fast-check` + `fake-indexeddb`) verifies AES-256-GCM 200-run round-trip & tamper rejection, 200-run `PrintFormatLayer` isolation + `MAX_FREE_EXTENSIONS` + comment compiler, 200-run fuzzing of backup/extension/stroke parsers, Dexie CRUD parity, watermark config, and zero technical jargon in custody copy.
- **Gotchas:**
  - `CONCIERGE_WHATSAPP_NUMBER` in `src/print/watermarkPromptConfig.ts` is currently a placeholder (`584120000000`); update before sharing with live clinics.
  - Web Speech API on desktop Chrome requires internet connectivity; `DictationField` intentionally falls back without throwing when offline.
  - Service Worker (`public/sw.js`) registers only in production builds (`import.meta.env.PROD`).
