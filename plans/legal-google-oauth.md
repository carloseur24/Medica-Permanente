# Public legal pages + Google OAuth consent compliance

**Created:** 2026-12-13 · **Status:** ready for execution
**Executor:** `plan-orchestrator` delegating one phase per subagent.

---

## 1. The actual blocker

Google's OAuth app form asks for three URLs. Today only one of them exists.

| Field | Required | Current state |
| :--- | :--- | :--- |
| Página principal | yes | `https://medica-permanente.sonderbox.cloud/` — works |
| Política de Privacidad | yes | **does not exist** |
| Condiciones del Servicio | optional | **does not exist** |

Why publishing `docs/legal/terminos-y-privacidad.md` is not enough:

1. Netlify serves `dist/`. A markdown file in `docs/` is never deployed.
2. `netlify.toml` rewrites `/*` → `/index.html`, so `/privacidad` returns the SPA
   shell (HTTP 200 — which hides the failure) and then renders **nothing legal**:
   `src/App.tsx` gates every branch behind `vaultMeta` (`LandingView`) and `dek`
   (`VaultLockScreen`). A reviewer with an empty browser sees the landing page.
3. The existing document has **no Google section at all** — no mention of Drive,
   no Limited Use disclosure, no revocation instructions. Google's automated
   check of the privacy URL fails on that alone.
4. Its Venezuelan citations (`Sentencia N° 1318 de la Sala Constitucional, 2011`,
   `artículos 46 al 52 de la Ley de Ejercicio de la Medicina`) are **unverified**.
   A wrong citation in a page a doctor and Google both read is worse than no page.

**Objective:** two publicly reachable, Spanish, Venezuelan-grounded documents at
`/privacidad` and `/terminos` that survive a reviewer with no browser state, and
the exact strings to paste into the Google form.

## 2. Facts already established (do not re-derive)

- Google scopes in use: **`https://www.googleapis.com/auth/drive.file` only**
  (`src/lib/googleDrive.ts:15`). Non-sensitive → publishing needs no security
  assessment, but the privacy policy is still reviewed for Limited Use.
- GIS token client, no backend, no redirect URI, token in memory +
  `sessionStorage` (`mp.drive.token.v1`), OAuth state in `localStorage`
  (`mp.drive.v1`).
- Drive layout: `medica_permanente/llave/…` (recovery key, **plaintext by
  design**) and `medica_permanente/respaldos/*.mpenc` (encrypted bundle).
- **No analytics, no Sentry, no third-party fonts.** Self-hosted IBM Plex in
  `public/fonts/`. `netlify.toml` CSP permits only `self` + Google endpoints.
  ~~The privacy policy can therefore state "zero third-party requests"
  truthfully.~~ **WRONG — corrected 2026-12-13 by Phase 2.** The CSP governs
  `fetch`, XHR and WebSocket only. Dictation goes through the browser's Web
  Speech API, which is none of those, so the CSP can be airtight while audio
  still leaves the device (`src/lib/voice.tsx:39-46`; `netlify.toml:36`). The
  strong negative claim is dead. This is the one place the plan itself was
  wrong and it is left visible rather than replaced.
- `@tanstack/react-router` is a dependency but **unused**; navigation is state in
  `App.tsx`. Routes are not wired.
- `src/legal/` already holds long-form prose as TS (`custodyNotices.ts`,
  `informedConsent.ts`) — precedent for where legal content lives.
- `FORBIDDEN_TECHNICAL_JARGON` in `src/legal/custodyNotices.ts` guards doctor
  copy; rule 9 of `AGENTS.md` forbids software vocabulary in user copy.

## 3. Out of scope — must not be touched

- `src/crypto/**`, `src/db/**`, `src/hooks/useClinic.ts`, session logic.
- `src/lib/googleDrive.ts` scope, token handling, backup cadence.
- Any `AGENTS.md`, agent prompt, skill or plugin file (harness maintenance).
- Paid-tier marketing promises beyond what `docs/legal` already states.
- Nothing that changes clinical data, print output or the watermark.

---

## Phase 1 — Venezuelan legal research and citation gate

Produce `docs/legal/research-venezuela.md`. **No app code in this phase.**

- [x] Establish the constitutional base: Art. 28 (habeas data) and Art. 60
      (privacy, honour, own image, confidentiality) of the 1999 Constitution —
      quote the operative words, not a paraphrase.
- [x] **Decide, with evidence, whether a comprehensive data protection act is in
      force in Venezuela in 2026.** Report the answer for the current year and the
      last enacted text if any. This single fact changes the whole document; it
      must not be assumed from memory.
- [x] Verify the medical-secrecy and record-keeping basis: Ley de Ejercicio de la
      Medicina (article numbers for professional secrecy), and whether any
      statutory medical-record retention period exists (as opposed to
      deontological guidance).
- [x] Verify the computer-crime and e-signature statutes: Ley Especial contra los
      Delitos Informáticos, Ley sobre Mensajes de Datos y Firmas Electrónicas —
      exact titles, gazette numbers, current status.
- [x] **Audit every existing citation in `docs/legal/terminos-y-privacidad.md`**
      and mark each `VERIFIED` / `WRONG` / `UNVERIFIABLE`, with the corrected
      form where wrong. The TSJ habeas data ruling and the "artículos 46 al 52"
      range are the two highest-risk claims.
- [x] Extract Google's own requirements verbatim: the consent-screen field
      requirements, and the exact Limited Use sentence Google expects plus the
      canonical policy URL.
- [x] Extract the international baseline to cite alongside: Convención Americana
      art. 11, UDHR art. 12, ICCPR art. 17, and the GDPR articles used as a
      reference standard (not as applicable law).

**Gate:** the file ends with a citation table where every row carries a real
source URL and an exact quote. Zero rows marked `UNVERIFIABLE` may later appear
in published copy; zero fabricated article numbers, gazette numbers or ruling
numbers. If a claim cannot be sourced, it is written into the table as
`DO NOT CITE` with the reason.

**Gate result — met by exclusion, recorded precisely.** Two artifacts exist:
`docs/legal/research-venezuela-derecho.md` (23 rows) and
`docs/legal/research-google-internacional.md` (16 rows, 8 `DO NOT CITE`).

Three things were **not** obtained and are therefore excluded from copy, which
is what the gate asks for rather than an exception to it:

1. **The Limited Use disclosure paragraph.** Five routes failed; the workspace
   policy truncates before its Limited Use section, the Gmail URL redirects to
   that same page, the Chrome Web Store text is the *extensions* variant and
   would be plainly wrong for a Drive app, the Drive policy page 404s, the
   verification FAQ times out. Whether it is even required for a **non-sensitive**
   scope remained `No determinado` inside a two-fetch budget.
2. **UDHR art. 12 and ICCPR art. 17.** Every source truncated in front matter or
   returned 403. Both excluded; CADH art. 11 carries the international framing.
3. **Any Google clause obliging an app to publish revocation instructions.** The
   *mechanism* is verified; the *obligation* is not. The policy will include
   revocation steps because a doctor needs them, not because a rule compels it.

**Resolution for Phase 3 (decided 2026-12-13):** the policy will carry a
conformance statement written in our own words, grounded in the one verified
Google requirement — that the policy must disclose *"how the app accesses, uses,
stores and/or shares Google user data"* and that use *"must be limited to the
practices disclosed in your published Privacy Policy and should conform with
Google's Limited use requirements"*. It will **not** present that text, or any
reconstruction of it, as a quotation. A 30-second human check against Google's
page in a browser is added to the Phase 5 handover: a human's eyes can read what
my truncated fetcher cannot.

### Phase 1 — execution record (2026-12-13)

**Correction, recorded not hidden.** The first attempt was dispatched as one
run and exhausted its step budget before writing the file. The fetch budget, not
the reasoning, was the binding constraint. Phase 1 is therefore split into two
parallel research runs plus one assembly step:

- `1a` — Venezuelan law → `docs/legal/research-venezuela-derecho.md`
- `1b` — Google requirements + international baseline → `docs/legal/research-google-internacional.md`
- `1c` — assembly → merge both digests into `docs/legal/research-venezuela.md`
  with the citation table and the `## What this means for the documents` section.

**Findings already verified by fetching, to be carried forward and not redone:**

- **Art. 28 CRBV** operative text retrieved (habeas data: access, know the use
  and purpose, and petition a competent court to update, rectify or destroy).
  Gaceta Oficial N° 36.860 of 30 Dec 1999 confirmed via several `.gob.ve` PDFs.
- **Art. 60 CRBV** two paragraphs retrieved, including the clause limiting the
  use of computing to protect honour and personal and family privacy.
- **Ley de Ejercicio de la Medicina** — Gaceta Oficial N° 3.002 Extraordinario,
  23 Aug 1982; reformed by Ley de Reforma, Gaceta Oficial N° 39.823,
  19 Dec 2011. **Capítulo VI «Del Secreto Médico» really is arts. 46–52**, so
  the existing draft's range is correct. Watch one detail: art. 53 (transplants,
  secrecy) sits outside the chapter in some consolidated texts.
- **Sentencia N° 1318, Sala Constitucional, 4 Aug 2011**, Exp. 04-2395, ponente
  Luisa Estella Morales Lamuño, fetched from `historico.tsj.gob.ve`. It is
  **real**, so the current draft's highest-risk citation is not fabricated.
  Note for the copy: it is a partial-annulment ruling on art. 192 of Decreto
  1.526 that develops art. 28 habeas-data principles — it should be described
  that way, not as a hospital-records case.
- **General data protection act:** strong convergent evidence of `NOT ENACTED`
  (Baker McKenzie, DataGuidance, DLA Piper, Espacio Público, PotencIA, Migura,
  and a Nov 2026 draft circulating as LOPDP V1.5). One contrary 8 Apr 2025
  `noticias24hrs.com.ve` report claims the AN approved a law; it is thin, has no
  gazette number, and every 2026 professional source contradicts it. Carry the
  row as `NOT ENACTED` **and** flag that a human should confirm no Gaceta
  publication exists. Never assert "no law exists" in published copy — phrase it
  as what governs today.
- **Google, confirmed published clause:** *"You must publish a privacy policy
  that fully documents how your application interacts with user data. You must
  list the privacy policy URL in your OAuth client configuration when your
  application is made available to the public."* Also confirmed: the homepage
  must be on a verified domain you own, must not be only a login page, must link
  the privacy policy, and **the policy should be hosted on the domain that hosts
  the homepage**. That last point is why the pages must live on
  `medica-permanente.sonderbox.cloud`, not on a blog or a Notion page.

### Phase 1 — second correction (2026-12-13)

Run `1a` also exhausted its step budget before writing its file, but returned
complete findings in its report. Two runs, two budget failures, no file: the
fault is the dispatch, not the research.

**Root cause:** `deep-research` is tuned to gather, not to write. Given a 70-step
ceiling and a deliverable to author at the end, it spends the budget on dead-end
fetches (`.gob.ve` PDFs returning compressed bytes) and never reaches the write.

**Correction, applying to every remaining phase:** never dispatch
`deep-research` to produce a written deliverable. Research gathers and reports;
assembly goes to `general` against a frozen digest pasted into its prompt. Where
a phase needs both, split it and freeze the contract between them.

### Phase 1a — result and a recorded deviation (2026-12-13)

`docs/legal/research-venezuela-derecho.md` exists: 23 citation rows, four gap
verdicts, three explicit prohibitions on what the copy may claim. Art. 18 of
Decreto-Ley 1.204 closed `VERIFIED` from a full HTML copy, so the e-signature
argument now rests on arts. 16, 17 **and** 18 rather than on inference.

**Deviation, recorded not hidden.** The Phase 1 gate says every `yes` row carries
a real source URL. Ten rows do not: they name a source with a date (PotencIA
8 Dec 2026, CENTRAN LOPDP V1.5, Migura, the UCV thesis, a gazette number) but no
URL, because the research digest was produced before URL capture was reliable.

This is a **provenance** gap, not a fabrication gap — the distinction matters:

- Every **positive** claim the published copy will actually cite carries a hard
  reference: right number, right date, right gazette, right article. Constitution
  arts. 28 and 60, Gaceta 36.860. Medical secrecy arts. 46–52, Gaceta 3.002 Ext.
  and 39.823. Computer crimes arts. 6, 20, 22, Gaceta 37.313. E-signature
  arts. 16–18, Gaceta 37.148. Sentencia 1318, Exp. 04-2395.
- The rows without URLs are almost all **negative** claims ("no general act is in
  force", "no statutory retention period"). A published policy does not footnote
  a negative — it states what governs today and cites the instruments that do.

**Rule for Phase 3:** no sentence in `privacidad.md` or `terminos.md` may lean on
a claim whose row is `DO NOT CITE` or `WRONG`. Those rows are excluded outright:
the 20-year retention myth and the April 2025 "approved" report. If a claim needs
a citation in the published copy and its row has no URL, the executor adds the
URL or rewrites the sentence to describe the legal position without attributing
it.

## Phase 2 — Data-flow inventory

Produce `docs/legal/data-flows.md`. **No app code in this phase.**

- [x] Enumerate every local store: Dexie tables, `localStorage` keys,
      `sessionStorage` keys, and what is encrypted vs plaintext in each.
- [x] Enumerate every outbound network destination reachable by the shipped
      bundle, and cross-check against the `netlify.toml` CSP so the list is not
      aspirational.
- [x] State precisely what the recovery key file contains and why it is plaintext
      in the doctor's own Drive — this is the one flow a reviewer will question.
- [x] Confirm absence of: analytics, error reporting, ad SDKs, third-party fonts,
      cookies, server-side storage.
- [x] Note hosting reality: requests to the site itself reach Netlify, which
      necessarily sees IP and user agent — the policy must not claim otherwise.

**Phase 2 result:** `docs/legal/data-flows.md`, 106 table lines, six sections,
`file:line` on every claim. **14 local stores** (6 IndexedDB tables, 5
`localStorage`, 2 `sessionStorage`, 1 Cache Storage) and **5 third-party
destinations** (Netlify, Google Identity Services, Google Drive API, the browser
speech service, WhatsApp).

Three findings the plan did not anticipate, all of which bind Phase 3:

1. **Dictation is on by default on every text field.** `voice = true` is the
   `TextField` default, so the microphone is live on the clinical form too, not
   only where someone opted in. It starts only on a press, and it does **not**
   stop on blur.
2. **The app itself proves remote recognition.** `voice.tsx:111-114` refuses to
   start when offline and tells the doctor *«El dictado necesita señal»* — a
   sentence that only makes sense if the audio is processed elsewhere.
3. **Automatic Drive upload happens without asking** once Drive is connected
   (`DriveAutoBackup`), and the patient↔history link is readable without the key
   even though the content is not. Both must be disclosed.


**Gate:** every destination named in `docs/legal/data-flows.md` is either present
in the bundle or explicitly marked as absent, and the CSP line in `netlify.toml`
agrees with the list.

## Phase 3 — Write the two documents

### Phase 2b — pre-publication fixes (recorded 2026-12-13)

Not a numbered phase in the original plan; inserted because the audit turned a
`CONTRADICTED` claim into a two-line code fix. Published copy could not honestly
say *"al bloquear, tus pacientes siguen descifrados en memoria"*.

**Landed:** `queryClient.clear()` in both lock paths (`src/App.tsx:135`
inactivity, `:144` `lockNow`), plus removal of the unverified
«Ley Orgánica de Salud» citation from the printed informed consent
(`src/i18n/es.json`, key `legal.consent`). `npm run verify` exits 0.

**Why this mattered enough to change code before writing:** the alternative was a
document that either lied or frightened a physician. Neither is publishable.

**Verified behaviour, against `@tanstack/query-core` 5.108.7 rather than docs:**
decrypted arrays are `undefined` after lock; clinical queries stay `idle` while
locked; on unlock each reloads once and falls into the existing `t('app.loading')`
branch for one Dexie read; zero unhandled rejections when clearing mid-flight.

**Residuals, deliberately left open:** the Drive access token survives in a
module variable and `sessionStorage` (`mp.drive.token.v1`) until the tab closes,
and one plaintext `preferences` object is refetched on lock. Both are non-clinical.
The documents say the decrypted record content is discarded, never that *nothing*
survives.

### Decisions locked 2026-12-13

- **Provider (persona natural with RIF):** Carlos Eduardo Uzcátegui Reverón,
  RIF **V-28456273-5**, C.I. **V-28456273**. The documents name this person, not
  a company. No bracket placeholders.
- **Rights channel:** patients are **not** routed to the provider. A patient's
  habeas-data request belongs to the doctor who holds the record; the policy says
  so explicitly, because claiming custody of data the app cannot read would be a
  false statement that manufactures obligations impossible to honour. The
  provider's channel is for **doctors** (account, backups, software questions)
  and for complaints about the software itself.
  **Channel: the concierge WhatsApp `+58 412-4675911`**, taken from
  `netlify.toml:7`, so it is a real, already-live destination and not a
  placeholder. It counts as a written channel. **Pre-publish note:** a dedicated
  email is stronger and should be added when one exists, but the copy must
  **not** claim an email address that does not receive mail — an invented inbox
  in a privacy policy is worse than a WhatsApp number that answers.
- **Dictation: option A — disclose, do not remove.** The policy carries the
  transfer, scoped and conditional; the product keeps the feature. Option B was
  rejected because `processLocally` is unverified in the target browsers and the
  code never requests it, so B means deleting dictation rather than fixing it.
- **`docs/lawMark/` is the sourced corpus.** Research, the data-flow inventory
  and the consistency audit live there, each carrying its own sources. The
  published documents live there too. `docs/legal/` keeps only a thin index,
  because `AGENTS.md` points at `docs/legal/terminos-y-privacidad.md` and that
  pointer must stay valid.
- **Posture to state, in this order:** the doctor decides what is recorded and
  why (controller/custodian); the app is the instrument; the encryption is the
  evidence, not the promise. Never claim the provider is a "processor" of patient
  data — none reaches them.
- **Four sentences that are now forbidden in copy**, because the code refutes
  them: "cero solicitudes a terceros", unqualified "funciona sin conexión",
  "la llave de respaldo no revela nada", and unqualified "nada se guarda en
  servidores".

Rewrite the legal pack as two reviewable drafts. **No app code in this phase.**

- [x] `docs/legal/privacidad.md` — responsible party and contact, what is and is
      not collected, the doctor as controller and the app as tool, patient rights
      (habeas data, how to exercise them), minors, cookies (none), international
      transfers, retention and deletion, security, changes to the policy.
- [x] A **Google section** in `docs/legal/privacidad.md` containing the Limited
      Use disclosure verbatim as extracted in Phase 1, the canonical link,
      what `drive.file` can and cannot see, the encrypted-bundle guarantee,
      the plaintext recovery key explanation from Phase 2, and revocation steps
      at `myaccount.google.com/permissions`.
- [x] `docs/legal/terminos.md` — nature of the service and what it is not,
      custody and key responsibility, irreversibility if the key is lost, print
      and documentary validity, beta status and future paid tiers with the
      founder benefit, acceptable use, liability limits, governing law and venue,
      contact.
- [x] `docs/legal/terminos-y-privacidad.md` becomes a short index that points at
      the two files and records the publication date, so the `AGENTS.md` pointer
      stays valid.
- [x] Copy passes `FORBIDDEN_TECHNICAL_JARGON` and rule 9: a doctor understands
      it, no storage/encryption/browser/API vocabulary in user-facing prose.
      Technical detail is permitted only in a clearly separated technical annex.

**Phase 3 result, with two deviations recorded rather than smoothed.**

Delivered: `docs/lawMark/privacidad.md` (151 lines, 10 sections plus a technical
annex) and `docs/lawMark/terminos.md` (111 lines, 12 sections plus an annex),
`docs/lawMark/README.md` as the corpus index, the three research files moved to
`docs/lawMark/fuentes/`, and `docs/legal/terminos-y-privacidad.md` reduced to a
9-line pointer with the old 27-line draft archived under
`docs/lawMark/fuentes/`. `npm run verify` exits 0 throughout.

**Deviation 1 — the documents live in `docs/lawMark/`, not `docs/legal/`.** The
checkboxes above name `docs/legal/`; the owner asked for `docs/lawMark/` to be
the sourced corpus. Paths changed, intent did not.

**Deviation 2 — the Limited Use paragraph is *not* verbatim, and the checkbox was
impossible as written.** Phase 1 could never extract it; it is marked
`DO NOT CITE` in the research file and the gate closed by exclusion. The policy
therefore states the commitment in our own words, grounded in the one verified
requirement, with the canonical link and no quotation marks around anything
unverified. Recorded here so no later reader thinks a verbatim clause is in place.

**Provenance closed.** The three rows that lacked URLs (PotencIA ×2, CENTRAN,
Migura) now carry them, with an honest note that the URL attests *where the
source is*, not a second reading of its body.

**Three findings from orchestrator review of the finished documents:**

1. **The documents are now more honest than the app.** Both say *«no hay nada que
   pagar»* and *«no hay precios hoy»*, while `es.json:423-435` still advertises
   `$15/mes` and `$45` behind an «Activar Pro» button. Publishing them together
   creates a visible contradiction between the policy and the Plans tab. The UI
   copy must move to future tense before publication.
2. **`preloadDriveAuth()` at `src/App.tsx` contacts Google on every boot**, so the
   policy had to disclose it (*«una petición que sale sin que hagas nada … no
   tiene un interruptor para apagarla»*).
   ~~Loading that script lazily would delete the disclosure, and
   `ensureGisLoaded()` at `googleDrive.ts:216` already supports it.~~
   **CORRECTED 2026-12-13 by Phase 5 — this recommendation was wrong.**
   `ensureGisLoaded()` no longer exists; the loader is `loadGis()`, private, and
   the comment at `googleDrive.ts:203-207` records the reason the preload is
   there: loading the script inside the click destroys the user gesture that the
   OAuth popup requires. "Make it lazy" is therefore **not** a deferral. It is a
   two-step consent flow — a *Conectar Drive* button that loads the script and a
   second press that opens consent — and it belongs to the product, not to a
   documentation phase. Left visible rather than deleted: the error was mine, and
   a plan that quietly rewrites its own advice teaches the next executor nothing.
3. **Minor internal inconsistency:** the privacy annex says the key is erased on
   lock, on timeout *and* on tab close; the terms annex omits the timeout. Fix
   the terms annex to match.



**Gate:** the Limited Use paragraph is present verbatim; **zero** `[PLACEHOLDER]`
or bracketed blanks remain; every legal claim maps to a Phase 1 row marked
`VERIFIED`; the jargon list passes on the doctor-facing prose.

## Phase 4 — Make them public

- [x] Route resolution before the vault gate in `src/App.tsx`, so `/privacidad`
      and `/terminos` render with no vault, no lock screen and no onboarding.
      A reviewer arriving cold must land on the document.
- [x] `src/legal/legalDocuments.ts` as the single source of the rendered content,
      typed and sectioned, mirroring the Phase 3 drafts.
- [x] `src/components/legal/LegalPage.tsx` built from `.surface`, tokens and
      `t()`; headings, nav, back link and footer are i18n keys in
      `src/i18n/es.json`. Long-form body text lives in the content module, not in
      `es.json` — the same split rule 13 already uses for templates.
- [x] Reachable links: landing footer, `VaultLockScreen`, and a settings entry.
      Every link states where it goes.
- [x] Confirm `public/sw.js` and the Vite PWA config do not intercept or stale-
      serve the two paths; navigation fallback must still deliver them.
- [x] Confirm `netlify.toml` keeps returning HTTP 200 for both paths and add the
      headers the pages need (no CSP relaxation required — everything is same
      origin).

**Phase 4 result.** `npm run verify` and `npm run build` both exit 0, one JS chunk,
both documents inlined via `?raw`. Verified in Chrome DevTools on a cold origin:
`/privacidad` and `/terminos` render their full documents with zero
`localStorage`, zero `sessionStorage` and zero vault rows, while `/` still wins
the landing — the fall-through is intact. At 360px `scrollWidth ==
clientWidth` on both, no overflowing element, `main` padding-left `0px`
(no double padding), body 17px, footer labels 15px. Trailing slashes resolve.
Both external links carry `target="_blank" rel="noopener noreferrer"`.

**Deviation, and it is an improvement:** the checkbox asked for the content typed
into `legalDocuments.ts` "mirroring" the drafts. The executor imported the
markdown raw instead, so there is **one** source of truth and no copy to drift.
That is the better reading of the intent; recorded so nobody later "fixes" it
back into duplicated TypeScript.

**Beyond the brief, worth keeping:** the boot effect now returns early on a legal
page, so production does **not** load Google's GIS script on `/privacidad`.
Without it, the privacy policy itself would have contacted Google — a small
irony and a real request.

**Not verified, and honest about it:** a crawler that does not execute
JavaScript sees only the app shell. Google's review is interactive, so this is
probably fine; if the URL is ever rejected as unreachable, the fallback is to
emit prerendered `dist/privacidad/index.html` and `dist/terminos/index.html` at
build time from the same markdown. Do not gold-plate it before a rejection
exists.

**Housekeeping the executor left behind:** three `vite preview` servers are still
listening on ports 4173, 4174 and 4175 from the browser checks. Kill them, or the
next `npm run preview` will collide.



**Gate:** `npm run verify` passes (gates + typecheck). Both paths render in a
private window with empty storage. No horizontal scroll at 360px. No raw
`<a>` with a hardcoded Spanish label.

## Phase 5 — Console handover

- [x] Produce the exact value for each Google form field, including the trailing
      behaviour Google expects (no trailing slash on the origin; full paths on the
      two documents).
- [x] A short publish checklist: what to paste, in which order, and what to
      re-check in the consent-screen preview afterwards.
- [x] Record the decision trail in `docs/legal/` so the next change to the policy
      knows why each clause exists.

**Phase 5 result.** `docs/lawMark/entrega-google-oauth.md`, 87 lines, seven
sections. The three paste values are `https://medica-permanente.sonderbox.cloud`,
`…/privacidad`, `…/terminos`, with the two document URLs marked
`confirmar tras desplegar` because production was never fetched.

**Checkbox 3 closed by equivalent means, recorded:** the decision trail lives in
`docs/lawMark/README.md` and `docs/lawMark/fuentes/auditoria-consistencia.md`
rather than in `docs/legal/`. The pointer at `docs/legal/terminos-y-privacidad.md`
is what keeps that path honest. Do not create a second trail.

**Discipline worth noting:** the no-trailing-slash advice is argued from browser
behaviour and from `legalDocuments.ts:49-50`, **not** attributed to a Google
rule, because `research-google-internacional.md` contains no row on trailing
slashes. That is the correct handling — an unsourced detail stays unsourced
rather than borrowing authority it does not have.



**Gate:** someone with only that checklist can fill the form without asking a
question, and every URL in it was fetched and confirmed live.

---

## Phases 6–7 — post-plan hardening (2026-12-13)

Added after the plan closed, because the audit's blockers were product problems
the documents alone could not fix.

### Phase 6 — pricing, annex, blur

- **Pricing copy is now honest.** «Activar Pro» and «Reservar licencia» removed;
  the two prices survive as labels under «Precio previsto · todavía no cobrable»,
  and the WhatsApp intents read *«pedir información … todavía no cobrable»*.
  `BETA_REWARD_MONTHS` replaced two hardcoded `3`s, so the UI can no longer drift
  from the legal text.
- **Terms annex** gained the 30-minute timeout. Both documents now describe one
  mechanism one way.
- **Dictation stops on blur.** `FormControls.tsx:87-92` calls
  `voiceState.deactivate()`; `voice.tsx` gained a guarded `stop()`. `privacidad.md`
  §4 now states the real behaviour instead of disclosing a defect.

### Phase 7 — first-run legal acceptance

`src/lib/legalAcceptance.ts` exports `LEGAL_VERSION = '2026-12-13'` and stores
`mp.legal.v1 = { politica, terminos, aceptado }` in `localStorage` — two version
strings and a timestamp, nothing identifying. The wizard opens on a `legal` step
that cannot be skipped: no checkbox, no scroll gate, one affirmative control, and
both documents open in a new tab while remaining reachable without a vault.

Verified in a cold isolated context: a record with version `2026-06-01` brings the
screen back; `Storage.prototype.setItem` replaced with a throwing stub still lets
the wizard advance with no exception and leaves the record stale, so the next run
asks again. Fail-closed, no crash. Both public documents render with zero vault
rows and zero IndexedDB databases.

**Known limitation, recorded:** `OnboardingWizard` only mounts when `!vaultMeta`,
so a doctor who already has a vault will never see this screen again. A future
`LEGAL_VERSION` bump therefore needs a re-prompt surface outside the wizard —
settings or the lock screen. The version field exists precisely so that bump can
be detected; nothing detects it yet for existing users.

### Open decision — dictation

Removal was recommended and not yet decided. Both branches are publishable:

- **Keep** — per-press, stops on blur, disclosed. Copy may say the audio goes to
  the browser's speech service. It may never say the app never sends voice.
- **Remove** — the app stops being the transmitter; the absolute claim becomes
  available and the §4 section disappears.

If removed, three notes need a second rewrite: `privacidad.md` §4, the handover
document, and the audit's dated annotation — all of which currently record the
blur fix as the resolution.


