/**
 * Google Drive backup channel.
 *
 * The app is a static PWA, so authorization uses Google Identity Services'
 * token model (popup + PKCE handled by the Google script). The access token
 * lives only in memory and in `sessionStorage`, never in the encrypted vault.
 *
 * Scope: `drive.file` — the app can only see the files it created itself, which
 * is exactly the `medica_permanente` folder and nothing else in the doctor's
 * Drive.
 */
import {
  exportEncryptedBackup,
  getVaultMeta,
  type PortableBackupBundle,
} from '../db/dexie';
import { driveBackupFileName } from './backupNaming';
import { buildRecoveryFileText, recoveryKeyFileName } from './recoveryKeyFile';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const GIS_SRC = 'https://accounts.google.com/gsi/client';
const ROOT_FOLDER = 'medica_permanente';
const KEY_FOLDER = 'llave';
const BACKUPS_FOLDER = 'respaldos';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const STATE_KEY = 'mp.drive.v1';
const TOKEN_KEY = 'mp.drive.token.v1';

export type DriveErrorCode = 'not_configured' | 'cancelled' | 'denied' | 'failed';

export class DriveError extends Error {
  constructor(readonly code: DriveErrorCode) {
    super(code);
    this.name = 'DriveError';
  }
}

/** Maps a failure to the toast key the UI should show, in doctor language. */
export function describeDriveError(error: unknown): { key: string; level: 'message' | 'error' } {
  if (error instanceof DriveError && error.code === 'cancelled') {
    return { key: 'toast.driveCancelled', level: 'message' };
  }
  if (error instanceof DriveError && error.code === 'not_configured') {
    return { key: 'toast.driveUnavailable', level: 'error' };
  }
  if (error instanceof DriveError && error.code === 'denied') {
    return { key: 'toast.driveDenied', level: 'error' };
  }
  return { key: 'toast.driveFailed', level: 'error' };
}

export interface DriveState {
  connected: boolean;
  lastBackupAt: string | null;
  /** Local day (`YYYY-MM-DD`) the counter below belongs to. */
  backupDay: string | null;
  /** Uploads already done on `backupDay`, capped by DAILY_BACKUP_LIMIT. */
  backupCount: number;
}

interface TokenResponse {
  access_token?: string;
  expires_in?: number | string;
  error?: string;
  error_description?: string;
}

interface TokenClient {
  requestAccessToken: (overrides?: { prompt?: string }) => void;
}

interface TokenClientError {
  type?: string;
}

interface GisNamespace {
  accounts: {
    oauth2: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        callback: (response: TokenResponse) => void;
        error_callback?: (error: TokenClientError) => void;
      }) => TokenClient;
    };
  };
}

declare global {
  interface Window {
    google?: GisNamespace;
  }
}

/* ------------------------------ reactive state ----------------------------- */

/** Pro backups are capped at three per day, at least six hours apart. */
export const BACKUP_INTERVAL_HOURS = 6;
export const DAILY_BACKUP_LIMIT = 3;

const INTERVAL_MS = BACKUP_INTERVAL_HOURS * 60 * 60 * 1000;

const EMPTY_STATE: DriveState = {
  connected: false,
  lastBackupAt: null,
  backupDay: null,
  backupCount: 0,
};

function localDayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function readState(): DriveState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return EMPTY_STATE;
    const parsed = JSON.parse(raw) as Partial<DriveState>;
    const lastBackupAt = typeof parsed.lastBackupAt === 'string' ? parsed.lastBackupAt : null;
    const lastBackupDate = lastBackupAt ? new Date(lastBackupAt) : null;
    const derivedDay =
      lastBackupDate && !Number.isNaN(lastBackupDate.getTime())
        ? localDayKey(lastBackupDate)
        : null;
    return {
      connected: parsed.connected === true,
      lastBackupAt,
      backupDay: typeof parsed.backupDay === 'string' ? parsed.backupDay : derivedDay,
      backupCount:
        typeof parsed.backupCount === 'number' ? parsed.backupCount : lastBackupAt ? 1 : 0,
    };
  } catch {
    return EMPTY_STATE;
  }
}

let driveState: DriveState = readState();
const listeners = new Set<() => void>();

function setDriveState(patch: Partial<DriveState>) {
  driveState = { ...driveState, ...patch };
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(driveState));
  } catch {
    // Private mode: the state simply won't survive a reload.
  }
  listeners.forEach((listener) => listener());
}

export function getDriveState(): DriveState {
  return driveState;
}

export function subscribeDriveState(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isDriveConfigured(): boolean {
  return Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);
}

export function isDriveConnected(): boolean {
  return driveState.connected;
}

/** True when the given ISO timestamp falls on the doctor's current day. */
export function isSameDay(iso: string | null | undefined, reference = new Date()): boolean {
  if (!iso) return false;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return false;
  return (
    date.getFullYear() === reference.getFullYear() &&
    date.getMonth() === reference.getMonth() &&
    date.getDate() === reference.getDate()
  );
}

/** Uploads already stored today, clamped to the daily automation cap. */
export function getBackupsToday(state: DriveState = driveState, now = new Date()): number {
  if (state.backupDay !== localDayKey(now)) return 0;
  return Math.max(0, Math.min(state.backupCount, DAILY_BACKUP_LIMIT));
}

/**
 * How many backups the automation owes right now: one for every full 6-hour
 * slot since the last upload, never above the 3-per-day cap. Opening the app
 * after a long absence catches up as far as the quota allows.
 */
export function getDueBackups(state: DriveState = driveState, now = new Date()): number {
  if (!state.connected) return 0;
  const remaining = DAILY_BACKUP_LIMIT - getBackupsToday(state, now);
  if (remaining <= 0) return 0;
  if (!state.lastBackupAt) return 1;
  const last = new Date(state.lastBackupAt);
  if (Number.isNaN(last.getTime())) return 1;
  const elapsed = now.getTime() - last.getTime();
  if (elapsed < INTERVAL_MS) return 0;
  return Math.min(Math.floor(elapsed / INTERVAL_MS), remaining);
}

/* -------------------------------- GIS loader ------------------------------- */

let gisPromise: Promise<void> | null = null;

/**
 * Warms up the Google script on app boot. Doing it here (not inside the click
 * handler) keeps the user gesture alive when the doctor presses
 * “Guardar en Google Drive”, which is what allows the consent popup.
 */
export function preloadDriveAuth(): void {
  if (!isDriveConfigured()) return;
  void loadGis().catch(() => {
    // Offline: the next click retries the load.
  });
}

function loadGis(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (gisPromise) return gisPromise;
  gisPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SRC}"]`);
    const script = existing ?? document.createElement('script');
    if (!existing) {
      script.src = GIS_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', () => resolve(), { once: true });
    script.addEventListener('error', () => reject(new DriveError('failed')), { once: true });
  }).catch((error) => {
    gisPromise = null;
    throw error;
  });
  return gisPromise;
}

/* ------------------------------ access tokens ------------------------------ */

let memoryToken: { value: string; expiresAt: number } | null = null;

function readCachedToken(): string | null {
  const now = Date.now();
  if (memoryToken && memoryToken.expiresAt > now) return memoryToken.value;
  try {
    const raw = sessionStorage.getItem(TOKEN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { value?: string; expiresAt?: number };
    if (!parsed.value || !parsed.expiresAt || parsed.expiresAt <= now) return null;
    memoryToken = { value: parsed.value, expiresAt: parsed.expiresAt };
    return parsed.value;
  } catch {
    return null;
  }
}

function cacheToken(value: string, expiresIn: number) {
  // Refresh a minute early so a slow upload never dies mid-flight.
  const expiresAt = Date.now() + Math.max(0, expiresIn - 60) * 1000;
  memoryToken = { value, expiresAt };
  try {
    sessionStorage.setItem(TOKEN_KEY, JSON.stringify(memoryToken));
  } catch {
    // Ignore: memory cache still works for this tab.
  }
}

export type TokenMode = 'interactive' | 'silent';

async function getAccessToken(mode: TokenMode): Promise<string> {
  const cached = readCachedToken();
  if (cached) return cached;

  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  if (!clientId) throw new DriveError('not_configured');
  await loadGis();

  const google = window.google;
  if (!google?.accounts?.oauth2) throw new DriveError('failed');

  return new Promise<string>((resolve, reject) => {
    const client = google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(new DriveError('denied'));
          return;
        }
        cacheToken(response.access_token, Number(response.expires_in) || 3600);
        resolve(response.access_token);
      },
      error_callback: (error) => {
        reject(new DriveError(error.type === 'popup_closed' ? 'cancelled' : 'failed'));
      },
    });
    client.requestAccessToken({ prompt: mode === 'silent' ? 'none' : '' });
  });
}

/* --------------------------------- Drive API -------------------------------- */

const DRIVE_API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';

interface DriveFile {
  id: string;
  name?: string;
  createdTime?: string;
}

async function driveRequest<T>(url: string, token: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
  });
  if (response.status === 401) throw new DriveError('denied');
  if (!response.ok) throw new DriveError('failed');
  return (await response.json()) as T;
}

async function findFolderId(token: string, name: string, parentId: string): Promise<string | null> {
  const query = [
    `name='${name}'`,
    `mimeType='${FOLDER_MIME}'`,
    `'${parentId}' in parents`,
    'trashed=false',
  ].join(' and ');
  const params = new URLSearchParams({
    q: query,
    spaces: 'drive',
    fields: 'files(id,name)',
    pageSize: '10',
  });
  const result = await driveRequest<{ files?: DriveFile[] }>(`${DRIVE_API}?${params}`, token);
  return result.files?.[0]?.id ?? null;
}

async function ensureFolder(token: string, name: string, parentId: string): Promise<string> {
  const existing = await findFolderId(token, name, parentId);
  if (existing) return existing;
  const created = await driveRequest<DriveFile>(DRIVE_API, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME, parents: [parentId] }),
  });
  return created.id;
}

async function prepareFolders(token: string): Promise<{ keyFolderId: string; backupsFolderId: string }> {
  const rootFolderId = await ensureFolder(token, ROOT_FOLDER, 'root');
  const [keyFolderId, backupsFolderId] = await Promise.all([
    ensureFolder(token, KEY_FOLDER, rootFolderId),
    ensureFolder(token, BACKUPS_FOLDER, rootFolderId),
  ]);
  return { keyFolderId, backupsFolderId };
}

async function uploadFile(
  token: string,
  input: { name: string; mimeType: string; body: BlobPart; parentId: string }
): Promise<DriveFile> {
  const boundary = `mp_${Math.random().toString(36).slice(2)}`;
  const metadata = {
    name: input.name,
    mimeType: input.mimeType,
    parents: [input.parentId],
  };
  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
    JSON.stringify(metadata),
    `\r\n--${boundary}\r\nContent-Type: ${input.mimeType}\r\n\r\n`,
    input.body,
    `\r\n--${boundary}--`,
  ]);
  return driveRequest<DriveFile>(`${UPLOAD_API}?uploadType=multipart&fields=id,name`, token, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  });
}

/* ------------------------------- public flows ------------------------------- */

/**
 * Puts the recovery key inside `medica_permanente/llave`. The doctor sees a
 * consent screen the first time; afterwards the wizard resumes automatically.
 */
export async function saveRecoveryKeyToDrive(
  recoveryKey: string,
  mode: TokenMode = 'interactive'
): Promise<void> {
  const token = await getAccessToken(mode);
  const { keyFolderId } = await prepareFolders(token);
  await uploadFile(token, {
    name: recoveryKeyFileName(),
    mimeType: 'text/plain;charset=utf-8',
    body: buildRecoveryFileText(recoveryKey),
    parentId: keyFolderId,
  });
  setDriveState({ connected: true });
}

/**
 * Uploads an encrypted backup inside `medica_permanente/respaldos` and records
 * the exact moment so Settings can say “Respaldado hoy a las HH:mm”.
 */
export async function saveBackupToDrive(mode: TokenMode = 'interactive'): Promise<Date> {
  const token = await getAccessToken(mode);
  const { backupsFolderId } = await prepareFolders(token);
  const backup = await exportEncryptedBackup();

  const now = new Date();
  const day = localDayKey(now);
  const sequence = driveState.backupDay === day ? driveState.backupCount + 1 : 1;
  const meta = await getVaultMeta();
  await uploadFile(token, {
    name: driveBackupFileName(meta, now, sequence),
    mimeType: 'application/json',
    body: backup,
    parentId: backupsFolderId,
  });

  setDriveState({
    connected: true,
    lastBackupAt: now.toISOString(),
    backupDay: day,
    backupCount: sequence,
  });
  return now;
}

/* --------------------------- restore from Drive ---------------------------- */

export interface DriveBackupSummary {
  fileId: string;
  fileName: string;
  createdAt: string;
  exportedAt: string | null;
  vaultId: string | null;
  patients: number;
  consultations: number;
}

export interface DriveBackupFound {
  summary: DriveBackupSummary;
  raw: string;
}

/** Read-only folder lookup: detection must not create anything in Drive. */
async function resolveBackupsFolder(token: string): Promise<string | null> {
  const rootFolderId = await findFolderId(token, ROOT_FOLDER, 'root');
  if (!rootFolderId) return null;
  return findFolderId(token, BACKUPS_FOLDER, rootFolderId);
}

async function listBackupFiles(token: string, folderId: string): Promise<DriveFile[]> {
  const params = new URLSearchParams({
    q: `'${folderId}' in parents and trashed=false and name contains '.mpenc'`,
    orderBy: 'createdTime desc',
    fields: 'files(id,name,createdTime)',
    pageSize: '10',
  });
  const result = await driveRequest<{ files?: DriveFile[] }>(`${DRIVE_API}?${params}`, token);
  return result.files ?? [];
}

async function downloadFileText(token: string, fileId: string): Promise<string> {
  const response = await fetch(`${DRIVE_API}/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.status === 401) throw new DriveError('denied');
  if (!response.ok) throw new DriveError('failed');
  return response.text();
}

function summarizeBackup(raw: string, file: DriveFile): DriveBackupSummary {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('INVALID_BACKUP_JSON');
  }
  const bundle = parsed as Partial<PortableBackupBundle>;
  if (
    !bundle ||
    bundle.format !== 'medica-permanente-backup' ||
    bundle.version !== 1 ||
    !Array.isArray(bundle.patients) ||
    !Array.isArray(bundle.consultations)
  ) {
    throw new Error('INVALID_BACKUP_SCHEMA');
  }
  return {
    fileId: file.id,
    fileName: file.name ?? '',
    createdAt: file.createdTime ?? bundle.exportedAt ?? new Date().toISOString(),
    exportedAt: typeof bundle.exportedAt === 'string' ? bundle.exportedAt : null,
    vaultId: bundle.vaultMeta?.vaultId ?? null,
    patients: bundle.patients.length,
    consultations: bundle.consultations.length,
  };
}

/**
 * Newest readable backup in the doctor's own Drive. The first rows are tried
 * in `createdTime desc` order so one damaged file cannot hide an older copy.
 * Returns `null` when the folder does not exist yet.
 */
export async function findLatestBackup(mode: TokenMode = 'interactive'): Promise<DriveBackupFound | null> {
  const token = await getAccessToken(mode);
  const folderId = await resolveBackupsFolder(token);
  if (!folderId) return null;
  const files = await listBackupFiles(token, folderId);
  for (const file of files) {
    try {
      const raw = await downloadFileText(token, file.id);
      const summary = summarizeBackup(raw, file);
      setDriveState({ connected: true });
      return { summary, raw };
    } catch (error) {
      if (error instanceof DriveError && error.code === 'denied') throw error;
      // Skip a damaged file and keep looking for a readable copy.
    }
  }
  return null;
}

