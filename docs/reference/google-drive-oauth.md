# Google Drive backup channel (OAuth)

The app is a static PWA with no backend, so Drive access uses Google Identity
Services (GIS) in the browser. Google handles the consent screen in a popup and
returns the access token directly to the app; there is no redirect URI and no
refresh token stored anywhere.

- Scope: `https://www.googleapis.com/auth/drive.file`. The app can only see and
  touch files and folders **it created itself**. It cannot read the rest of the
  doctor's Drive.
- The access token lives in memory plus `sessionStorage`, so it disappears when
  the tab closes. Nothing about the doctor's Google account enters the encrypted
  vault.
- Revoking access: the doctor can remove the app from
  <https://myaccount.google.com/permissions> at any time.

## What gets written where

```
medica_permanente/
├── llave/       llave-de-respaldo-… .txt   (recovery key, created in onboarding)
└── respaldos/   respaldo-vlt_XXXXXXXX-YYYY-MM-DD-HHmm.mpenc  (encrypted backup bundle)
```

Folder and file names are plain Spanish so the doctor recognizes them in Drive.
Nothing inside the folders is decrypted by Google: the backup bundle keeps the
same AES-GCM envelope as the local database.

## One-time setup (5 minutes)

> Create a project **exclusively** for this app. The Drive API enabled in
> another project does not carry over, and an isolated project keeps consent
> screens, quotas and revocation separate.
>
> What you need from the “Create credentials” menu: **OAuth client ID** only.
> An **API key** is not used by this app, and a **service account** is not used
> either (no server).

1. Open <https://console.cloud.google.com/> → project selector → **New project**
   (`Medica Permanente`). Switch to it before doing anything else.
2. **APIs & Services → Library → Google Drive API → Enable** (inside the new
   project).
3. **APIs & Services → Google Auth Platform** (older consoles call it *OAuth
   consent screen*):
   - **Get started / Branding:** app name `Medica Permanente`, user support
     email, developer contact email, audience **External**.
   - **Data access → Add or remove scopes:** add
     `https://www.googleapis.com/auth/drive.file` only. It is a
     **non-sensitive** scope, so publishing does not require a security
     assessment.
   - **Audience → Test users:** while the app is in *Testing*, add your own
     Gmail and every doctor testing it. When real doctors will use it, press
     **Publish app** (non-sensitive scopes go live without a review).
4. **APIs & Services → Credentials → Create credentials → OAuth client ID:**
   - Application type: **Web application**.
   - **Authorized JavaScript origins** (scheme + host + port only, no path, no
     trailing slash):
     - `http://localhost:5173` (Vite dev)
     - `http://localhost:5199` if you use the alternate dev port
     - the production origin, e.g. `https://<site>.netlify.app` plus the custom
       domain if there is one.
   - **Authorized redirect URIs:** leave empty. The token model does not use a
     redirect.
   - Create and copy the **client ID** (`…apps.googleusercontent.com`). The
     client secret is created too but this app never uses it — keep it out of
     the frontend.
5. Wire the value:

   - Local: create `.env` (ignored by git) → `VITE_GOOGLE_CLIENT_ID=…`
   - Netlify: **Site configuration → Environment variables →
     `VITE_GOOGLE_CLIENT_ID`**, then redeploy.

6. Redeploy. `netlify.toml` already allows `accounts.google.com` in
   `script-src`/`connect-src` and `www.googleapis.com` in `connect-src`.

### Verifying it works

- Local: `npm run dev`, create the vault, press **Guardar en Google Drive**.
  The Google consent popup must list only the `drive.file` permission, and the
  app must return to the wizard on its own.
- Drive should then show `medica_permanente/llave/…` and later
  `medica_permanente/respaldos/respaldo-vlt_XXXXXXXX-….mpenc`. The
  `vlt_XXXXXXXX` segment is the vault handle: it lets a doctor tell copies from
  different vaults apart without opening them.
- If the popup says *origin mismatch* or *invalid client*, the origin is
  missing or has a trailing slash.

## Product behavior

| Moment | What the doctor sees |
| :--- | :--- |
| Onboarding → *Tu respaldo* | The key is never printed. Two buttons: **Descargar** and **Guardar en Google Drive**. |
| Download | Toast: “Descargado. Recuerda guardar tu llave en un lugar seguro.” |
| First Drive use | Google consent popup, then the wizard resumes on its own. |
| Drive saved | Toast: “Podrás encontrar tu llave en la carpeta medica_permanente de tu Drive.” |
| Settings → Profesional (free) | Manual **Guardar en Google Drive** button. |
| Settings → Profesional (Pro) | `Respaldado hoy a las HH:mm` label once the daily backup succeeded. |
| Pro, every 6 h | `DriveAutoBackup` uploads the encrypted bundle up to **3 times a day**, six hours apart. If the app was closed, it catches up on the next open, never past the 3-per-day cap. |

Automatic backups only run while the app is open: a static PWA cannot wake up
in the background, so the label always reflects the last real upload.

## Why this is not a security regression

- `drive.file` cannot enumerate the rest of the Drive.
- The backup file stays encrypted; Google only stores bytes.
- The recovery key is written to `llave/` because that is the only way a doctor
  can recover the vault without us. It is the doctor's own Drive, under their
  own Google account.
