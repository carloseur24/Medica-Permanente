# AGENTS.md — Medica Permanente

Clinical records PWA for Venezuela: offline-first, zero-knowledge, ad-free.
Spanish is the source language; every visible string goes through i18n.

## Reference
- **Architecture, vault, templates, print layer, onboarding, session:** `docs/reference/medica-permanente-mvp.md`.
- **Legal pack:** `docs/legal/terminos-y-privacidad.md`.

## Commands
| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Vite dev server |
| `npm run build` | Runs **all gates**, then `tsc` + production build |
| `npm run check` | `check:ui` + `check:i18n` + `check:tokens` |
| `npm run check:ui` | Fails if a raw `<input>`, `<select>` or `<textarea>` exists outside `src/components/ui/`, or if an icon is imported from a foreign icon library |
| `npm run check:i18n` | Fails on hardcoded copy (JSX text, literal `placeholder`/`title`/`aria-label`/`alt`/`label`) and on `t('…')` keys missing from `src/i18n/es.json` |
| `npm run check:tokens` | Fails on arbitrary font sizes, hex colors in `className`/`style`, hardcoded radii |
| `npm run verify` | Gates + typecheck, no bundle |
| `npm test` | Vitest suite — **only when the human asks for it** |

## Non-negotiable rules (the seam)

1. **Copy lives in i18n.** Every user-facing string is `t('namespace.key')` from `src/i18n/es.json`. No literal Spanish in JSX, props, alerts or messages. Interpolate counts/names (`{{count}}`, `{{name}}`). Never concatenate sentences.
2. **One control set.** All form controls come from `src/components/ui/FormControls.tsx` (`TextField`, `SelectField`, `RangeField`, `CheckboxField`, `FileField`). Add a new variant there, never a one-off input in a page. Icons come from `src/components/ui/brandIcons.tsx` — the same gate fails on `lucide-react`, `react-icons` or any other icon package. A missing shape is drawn on that file's grid, not imported. **Labels are mandatory; placeholders are optional format examples** (e.g. `Ej: 120/80`) passed through `TextField`'s `placeholder` prop and translated in i18n — never used as the only label. Modals use the `Dialog` shell in `src/components/ui/Dialog.tsx`, whose header is only icon + title + close, with the copy in a full-width body above the actions. Use `variant="info"` for short informative/accept dialogs (compact card, never full-screen on mobile) and the default `form` variant for forms and typed `BORRAR` confirmations.
3. **Tokens, not values.** Colors, spacing, radii and type scale come from `src/styles/index.css` custom properties exposed through `tailwind.config.js`. No hex in components, no `text-[13px]`, no `style={{ color }}`. Root is `100%` (16px by default, honours the doctor's OS text size) and the theme scale is `xs` 13 / `sm` 15 / `base` 17 / `lg` 19 / `xl` 22 / `2xl` 26 / `3xl` 32 / `4xl` 38 px. Never write a size outside those steps; body copy is at least `base`, labels at least `sm`, and `xs` is reserved for meta/badges.
4. **Mobile-first surfaces.** A card is `className="surface"`: on phones it is borderless/paddingless (only page padding), from `sm:` it gains border, fill and inner padding. Never add extra padding on top of `.surface` for phones.
5. **Data through one door.** Components read/write with the TanStack Query hooks in `src/hooks/useClinic.ts`. No page imports `dexie` write helpers directly. Every mutation invalidates its query keys.
6. **Session contract.** Reload never logs out. Session ends only on the top-bar **Bloquear** or after 30 minutes without activity (`src/lib/session.ts`). The unlocked key lives only in `sessionStorage`; `clearSession()` on lock.
7. **Destructive actions are typed.** Every deletion or destruction (patient, history, recovery key, fingerprint) opens `ConfirmDeleteModal` and requires typing the same word, `BORRAR`. No `window.confirm`, no one-click deletes.
8. **Print is a separate layer.** Sheets are pure white, the watermark is centered on every page, and `PrintFormatLayer` never touches clinical `values`. Verify print changes in both preview and PDF.
9. **Zero technical jargon for doctors.** No storage, encryption, browser or API vocabulary in user copy. Technical detail belongs to doctor-facing settings/legal areas. `FORBIDDEN_TECHNICAL_JARGON` in `src/legal/custodyNotices.ts` guards the custody copy.
10. **Config via environment.** External numbers/keys come from `VITE_*` variables (`.env.example`, Netlify `[build.environment]`) with an explicit documented fallback. Never hardcode a phone number or secret in a component.
11. **Voice is the phone keyboard, never an in-app recogniser.** Dictation uses the native microphone of the phone/computer keyboard on normal `TextField`/textarea fields; there is no `VoiceProvider` and no Web Speech call. The guide lives in Configuración → **Consejos** (together with installation help and future usage videos), not as a floating microphone, and never on the landing, lock or onboarding screens.
12. **WhatsApp links state intent.** Every concierge link is built with `buildConciergeWhatsAppUrl({ intent, ... })` so the first line says what the person wants.
13. **Clinical content is data, labels are i18n.** Templates keep their structure; visible template/section/field labels are resolved with `src/i18n/templateText.ts` (`templates.<id>.*` with the template string as fallback).
14. **Accessibility defaults.** Every control has a label or `aria-label` (translated), visible `:focus-visible` ring, and touch targets ≥ 40px.
15. **Notifications have one surface.** Transient feedback is a sonner toast (`import { toast } from 'sonner'`), rendered once by `AppToaster`. Never add an inline coloured block that appears and disappears. The autosave exception: it is reported with `useAutosaveReporter` and rendered in the **top-bar right corner**, only on pages that actually autosave. Persistent, dismissible guidance (beta banner, iOS install hint) may stay inline because it never auto-hides.
16. **Onboarding is a first-run experience.** The landing only exists until the account is created; `markOnboardingComplete()` stores that permanently (`mp.onboarded.v1`) and the setup wizard always opens as a dialog **over** the landing (never a separate page). Do not bring the marketing page back for returning users.
17. **Tests are explicit.** Never run `npm test` unless the human asks. Gates and typecheck are always safe to run.
18. **The brand is artwork, never type.** Wherever the product presents *itself* — app header, lock screen, splash, hero, any logo lock-up — render `<BrandMark variant="…" />` (`src/components/ui/BrandMark.tsx`), which serves the vector masters from `public/brand/`. Never set the name in a font and never fake the wordmark with CSS: if the mark is missing, it belongs in the brand pack. Prose, legal copy and WhatsApp messages keep the name in words, because a sentence needs a name. Splashes and watermarks pass `decorative` so assistive tech is not told the name twice.
19. **Custom formats are built, never cloned with the legacy id.** `src/templates/customFormats.ts` owns composition and resolution: a saved format is a `CustomFormat` whose sections are composed over its base with `composeCustomTemplate`, and every screen resolves an id through `resolveTemplate` (passing `consultationId` when resolving a history). `custom_format_v1` is a legacy id for histories already written — never write new records with it. The consent block is the only mandatory section (always last); every other section can be hidden/reordered. A format that already has histories cannot be deleted. **Modules added while filling a history are dynamic**: stored with `consultationId` and never appear in other histories; permanent modules use `templateId = format.id`. "Guardar como formato" (from a history or duplicating a preset) creates a real `CustomFormat` with cloned module ids and never copies patient values.

## Definition of done
- [ ] `npm run verify` passes (gates + typecheck).
- [ ] New copy added to `src/i18n/es.json` under a sensible namespace; no orphan keys left behind.
- [ ] New interactive element is a component in `src/components/ui/` or reuses one.
- [ ] Layout checked at 360px width: no double padding, no horizontal scroll.
- [ ] Print/PDF checked if the change touches records, styles or the watermark.
- [ ] Session still survives a reload and still locks after inactivity.
- [ ] Copy re-read out loud: a doctor understands it, no software words.
- [ ] Feedback follows rule 15: manual saves delete/import → toast; typing/autosave → top bar, never a floating block.

## Adding a feature (recipe)
1. Add the i18n keys first (Spanish), then the UI using `t()`.
2. Extend `src/hooks/useClinic.ts` for data access; keep encryption in `src/crypto/vault.ts` and storage in `src/db/dexie.ts`. New settings fields go to `preferences` (plaintext) only if they identify nobody; anything naming a person, clinic, patient or file belongs in the encrypted `doctorSettings`/identity blob.
3. Build UI from `FormControls` + `.surface` + tokens.
4. If it deletes something, reuse `ConfirmDeleteModal`.
5. Run `npm run verify` and, when asked, `npm test`.

## Known constants
- `MAX_FREE_EXTENSIONS = 3` (`src/templates/config.ts`, own sections per history/format once beta ends), `BETA_MODE_UNLOCK_ALL` (beta switch; today everything is free).
- `MAX_FREE_FORMATS = 3` (`src/templates/entitlements.ts`; formats above the limit are locked for new histories on free, never deleted, and their histories stay usable/printable/editable); `CUSTOM_FORMAT_TEMPLATE_ID` (`src/templates/extensions.ts`) is a legacy id only.
- Plan policy and the full feature catalogue live in `src/templates/entitlements.ts`, `src/templates/config.ts` and `src/templates/features.ts`; keep plan copy, limits and gates coherent. Automatic Drive backup and watermark personalization are Pro after beta (included during beta). Cloud subscription sync/reminders are pending backend integration; the tier layer is local (`preferences.licenseTier`).
- `VITE_CONCIERGE_WHATSAPP_NUMBER` → WhatsApp concierge (production `584124675911`).
