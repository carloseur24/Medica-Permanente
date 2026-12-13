/**
 * Session handling — the clinic stays open until *you* lock it or 30 minutes
 * pass without activity. A page reload must never close the session.
 *
 * The unlocked master key lives only in `sessionStorage` (one tab, one
 * browsing session) so reloading keeps working while closing the tab or the
 * 30-minute inactivity window ends the session for good.
 */

export const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;
const SESSION_KEY = 'mp.session.v1';
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'focus'] as const;

interface StoredSession {
  dekB64: string;
  lastActivity: number;
}

function readRaw(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (typeof parsed.dekB64 !== 'string' || typeof parsed.lastActivity !== 'number') return null;
    return { dekB64: parsed.dekB64, lastActivity: parsed.lastActivity };
  } catch {
    return null;
  }
}

export function isSessionFresh(session: StoredSession | null, now = Date.now()): boolean {
  if (!session) return false;
  return now - session.lastActivity < INACTIVITY_TIMEOUT_MS;
}

export async function persistSession(dek: CryptoKey): Promise<void> {
  try {
    const raw = await crypto.subtle.exportKey('raw', dek);
    const bytes = new Uint8Array(raw);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
    const payload: StoredSession = { dekB64: btoa(binary), lastActivity: Date.now() };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(payload));
  } catch {
    // Non-blocking: the session still works in memory for this page view
  }
}

export async function restoreSession(): Promise<CryptoKey | null> {
  const session = readRaw();
  if (!isSessionFresh(session) || !session) {
    clearSession();
    return null;
  }
  try {
    const binary = atob(session.dekB64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return await crypto.subtle.importKey('raw', bytes, { name: 'AES-GCM', length: 256 }, true, [
      'encrypt',
      'decrypt',
    ]);
  } catch {
    clearSession();
    return null;
  }
}

export function touchSession(): void {
  const session = readRaw();
  if (!session) return;
  sessionStorage.setItem(
    SESSION_KEY,
    JSON.stringify({ ...session, lastActivity: Date.now() })
  );
}

export function clearSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function getLastActivity(): number | null {
  return readRaw()?.lastActivity ?? null;
}

export function minutesUntilLock(now = Date.now()): number {
  const last = getLastActivity();
  if (!last) return 0;
  const remaining = INACTIVITY_TIMEOUT_MS - (now - last);
  return Math.max(0, Math.ceil(remaining / 60000));
}

/**
 * Watches user activity and calls `onLock` once the inactivity window is over.
 * Works even when the browser refuses to keep the session stored.
 * Returns a cleanup function.
 */
export function startInactivityWatch(onLock: () => void): () => void {
  let lastActivity = getLastActivity() ?? Date.now();

  const check = () => {
    if (Date.now() - lastActivity >= INACTIVITY_TIMEOUT_MS) {
      onLock();
      return;
    }
    if (document.visibilityState === 'visible') touchSession();
  };

  const onActivity = () => {
    lastActivity = Date.now();
    touchSession();
  };

  for (const event of ACTIVITY_EVENTS) {
    window.addEventListener(event, onActivity, { passive: true });
  }
  document.addEventListener('visibilitychange', check);
  const timer = window.setInterval(check, 15_000);

  return () => {
    for (const event of ACTIVITY_EVENTS) {
      window.removeEventListener(event, onActivity);
    }
    document.removeEventListener('visibilitychange', check);
    window.clearInterval(timer);
  };
}
