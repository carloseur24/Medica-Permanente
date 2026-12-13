# Plan: Custom format builder

## Spec

Turn "Crear mi formato propio" from a hidden clone of Medicina General (`src/templates/extensions.ts:22-31`) into a real builder: the doctor picks a base — Optometría or Medicina General — then hides sections and adds modules, unlimited, from a new Configuración tab. A custom format is saved, named, listed in "Nueva historia", and resolved into a printable template exactly like a built-in one, with custom modules still stored as `CustomFieldExtension` rows and inserted before the consent block.

**Beta is fully unlocked.** `BETA_MODE_UNLOCK_ALL = true` (`src/templates/config.ts:8`) makes every limit inert, so this plan ships unlimited formats and unlimited modules with zero lock UI. The future paywall (free = chosen base with non-mandatory sections hidden; extra modules and extra formats paid) is written down as an explicit policy module and documented, not enforced. Flipping the flag must be the only future change.

**Assumptions:**
- Multiple named custom formats per account, all encrypted; `CUSTOM_FORMAT_TEMPLATE_ID` stops meaning "a template" and becomes a legacy id only, because histories already reference `custom_format_v1` and encrypted rows cannot be rewritten safely.
- Required minimum of a base = its `consent_block` + its first `field_group`. Optometry and General Medicine both end in a consent section (`optometry.ts:128`, `generalMedicine.ts:57`), so that anchor already exists.
- Hiding is reversible: hidden ids stay stored on the format, the base is never mutated.
- `npm test` runs once, in Phase 6 only; gates (`npm run verify`) run freely everywhere else.

**Out of scope:** reordering individual fields inside a section, editing a built-in template in place, drag-and-drop, per-patient formats.

Waves: 1 → {2,3,5} → 4 → 6 → 7

## Phase 1: Domain model and template composition
**Depends on:** none
**Files:** src/types/index.ts, src/templates/customFormats.ts, src/templates/extensions.ts

- [ ] Add `CustomFormat` to `src/types/index.ts`: `id, name, baseTemplateId, hiddenSectionIds: string[], sectionOrder: string[], createdAt, updatedAt`.
- [ ] Create `src/templates/customFormats.ts` with pure, dependency-free helpers: `getRequiredSectionIds(base)`, `composeCustomTemplate(format, base, extensions)`, `nextSectionOrder`, `moveSection`, and `resolveTemplate(id, { formats, extensions })`.
- [ ] `composeCustomTemplate` must filter `hiddenSectionIds`, apply `sectionOrder` for known ids, append any section missing from the order, and insert the format's custom sections immediately before `consent_block` (same rule as `extensions.ts:117-138`).
- [ ] `resolveTemplate` resolves built-ins through `getTemplateById`, resolves a `CustomFormat` through its base, and falls back to `GENERAL_MEDICINE_TEMPLATE` for `custom_format_v1` or any unknown id, so existing encrypted histories still open.
- [ ] Replace `buildCustomFormatTemplate` in `src/templates/extensions.ts` with a documented legacy shim and make `listTemplateChoices` accept the saved formats as an argument instead of emitting a fake clone.
- [ ] **Gate:** deferred → Phase 6

## Phase 2: Persistence for formats
**Depends on:** Phase 1
**Files:** src/db/dexie.ts, src/hooks/useClinic.ts

- [ ] Add Dexie version 3 with a `customFormats` table indexed `id, updatedAt`, carrying the encrypted payload the same way `customExtensions` does (`dexie.ts:27,40,50,253-268`).
- [ ] Add `saveCustomFormat(dek, format)`, `listCustomFormats(dek)` and `deleteCustomFormat(id)`; keep the format name inside the encrypted payload so nothing personal leaks into the clear index.
- [ ] Include the new table in export, import, merge and wipe paths alongside `customExtensions` (`dexie.ts:354,369,409,425,478,488,505`).
- [ ] Add `queryKeys.customFormats`, `useCustomFormatsQuery`, `useCreateCustomFormat`, `useUpdateCustomFormat`, `useDeleteCustomFormat`, and the missing `useDeleteExtension` (`useClinic.ts:34,97-104,205-211`).
- [ ] Make every format and extension mutation invalidate both `queryKeys.extensions` and `queryKeys.customFormats`.
- [ ] **Gate:** deferred → Phase 6

## Phase 3: Builder UI in Configuración
**Depends on:** Phase 1
**Files:** src/components/settings/SettingsAndPlansView.tsx, src/components/templates/FormatBuilder.tsx, src/components/templates/AddModuleDialog.tsx, src/components/editor/ConsultationWorkspace.tsx, src/i18n/es.json

- [ ] Extract the add-extension modal and its state from `ConsultationWorkspace.tsx:67-72,165-200,501-566` into `components/templates/AddModuleDialog.tsx`, using the `Dialog` shell and `FormControls` only, and have the editor render it.
- [ ] Add a `format` tab to `SettingsAndPlansView.tsx:58-61` and a `FormatBuilder` sub-view that lists saved formats with create, rename and delete.
- [ ] Delete a format only through `ConfirmDeleteModal` with the typed word `BORRAR`; warn that its added modules are removed with it.
- [ ] Base picker offers exactly the built-in templates, with the two existing icons (`Eye`, `Stethoscope`) and the existing i18n names/specialties.
- [ ] Section list per format: every section of the base with a show/hide toggle, a "Obligatoria" badge for required ids that cannot be hidden, and move up / move down buttons with translated `aria-label`s.
- [ ] "Agregar módulo" opens the shared dialog; in beta it is always enabled and shows no remaining-count copy.
- [ ] Save explicitly with a toast on success; no inline coloured blocks, no placeholder text.
- [ ] Add every new string to `src/i18n/es.json` under `settings.format.*` and `templates.addModule.*`, removed none that are still referenced.
- [ ] **Gate:** deferred → Phase 6

## Phase 4: Resolve formats everywhere
**Depends on:** Phase 2, Phase 3
**Files:** src/App.tsx, src/components/patients/NewHistoryMenu.tsx, src/components/patients/PatientDetailPage.tsx, src/components/editor/ConsultationWorkspace.tsx

- [ ] Load formats and extensions in `App.tsx` (`:120-134`) and pass them to the menu, patient detail and editor instead of the synchronous `getTemplateById` where a custom id can appear (`App.tsx:19,252`).
- [ ] Use `resolveTemplate` for the history prefix at `App.tsx:252-255` and give custom formats their own prefix that cannot collide with `OPT/PRO/MED`.
- [ ] `NewHistoryMenu.tsx` lists built-ins plus saved formats, each with its icon, and offers "Crear mi formato propio" as a navigation action into the builder (no silent clone, no create-on-the-fly).
- [ ] `PatientDetailPage.tsx:55-61,175` searches and labels histories through the resolver so a renamed format shows its new name.
- [ ] `ConsultationWorkspace.tsx:83-84` builds `activeTemplate` with `resolveTemplate` and keeps `mergeTemplateWithExtensions` only as the legacy path for built-ins.
- [ ] Verify the print sheet still receives the unresolved-less template (`PrintableDocument.tsx:363`) and that hidden sections never print.
- [ ] **Gate:** deferred → Phase 6

## Phase 5: Entitlements, documented not enforced
**Depends on:** Phase 1
**Files:** src/templates/entitlements.ts, src/templates/config.ts

- [ ] Create `src/templates/entitlements.ts` stating the future rule in one place: free keeps the base with non-mandatory sections hidden, additional modules draw on `MAX_FREE_EXTENSIONS`, additional formats are paid.
- [ ] Expose `canHideSection`, `canAddModule` and `canCreateFormat` that all defer to `BETA_MODE_UNLOCK_ALL` and `isPaidTier`, reusing `canAddExtension` rather than duplicating its arithmetic.
- [ ] Extend the comments in `config.ts` so the beta switch and the future paywall read as one decision, with the exact steps to activate it later.
- [ ] Keep every builder control unlocked while the flag is true; no dead "Pro" badges in the UI.
- [ ] **Gate:** deferred → Phase 6

## Phase 6: Verification
**Depends on:** Phase 1, Phase 2, Phase 3, Phase 4, Phase 5
**Files:** tests/customFormats.test.ts, tests/entitlements.test.ts

- [ ] Test composition: hiding, ordering, additions before consent, unknown section ids ignored, legacy `custom_format_v1` falling back, built-in resolution unchanged.
- [ ] Test policy: with the flag true every action is allowed; with the flag false a free tier cannot hide a required section, cannot exceed `MAX_FREE_EXTENSIONS`, and a paid tier can.
- [ ] Test persistence round-trip through `saveCustomFormat`/`listCustomFormats` with a stub dek.
- [ ] Run `npm test` once for this plan (authorised by the Spec) and record the seed of any generated case.
- [ ] **Gate:** adversarial review → no P0/P1 findings open
- [ ] **Gate:** property: composeCustomTemplate never drops or duplicates a section and always keeps consent last for any generated format over 1000 generated inputs
- [ ] **Gate:** fuzz: resolveTemplate and the format payload decoder survive 500 malformed or oversized inputs with no uncaught exception

## Phase 7: Closeout
**Depends on:** Phase 1, Phase 2, Phase 3, Phase 4, Phase 5, Phase 6
**Files:** docs/reference/medica-permanente-mvp.md, AGENTS.md, docs/plan-custom-format-builder.md

- [ ] Rewrite the custom-format paragraphs in `docs/reference/medica-permanente-mvp.md:42-45` to describe the builder, the storage, the legacy id and the documented paywall.
- [ ] Add the reference pointer and any new known constant to `AGENTS.md`.
- [ ] Update stale docs the feature touched, including the constants list if `CUSTOM_FORMAT_TEMPLATE_ID` changes meaning.
- [ ] Delete this plan file.
- [ ] **Gate:** plan file no longer exists; reference doc exists and every path it cites exists; the pointer resolves to it
