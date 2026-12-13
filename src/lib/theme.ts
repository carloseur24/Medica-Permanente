import { useSyncExternalStore } from 'react';

/**
 * Light / dark / follow-the-device, chosen from the side panel and remembered
 * on this device.
 *
 * The choice is a viewing preference: it names nobody, so it lives in
 * `localStorage` (not the encrypted vault) and is applied before React paints.
 * `system` is the default: the doctor's own phone or laptop already knows
 * whether it is light or dark, and the app simply agrees.
 *
 * The resolved value lands on `<html data-theme="light|dark">`, which is what
 * the token overrides in `styles/index.css` hang from. Nothing else reads it.
 */

export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_MODES: readonly ThemeMode[] = ['system', 'light', 'dark'] as const;

const THEME_KEY = 'mp.theme.v1';
const DARK_QUERY = '(prefers-color-scheme: dark)';

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

/** Stored choice, or `system` when the doctor never picked one. */
export function readThemeMode(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return isThemeMode(stored) ? stored : 'system';
  } catch {
    return 'system';
  }
}

function persistThemeMode(mode: ThemeMode): void {
  try {
    localStorage.setItem(THEME_KEY, mode);
  } catch {
    // Storage unavailable: the theme still holds for this session
  }
}

function systemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia(DARK_QUERY).matches;
}

export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  if (mode === 'system') return systemPrefersDark() ? 'dark' : 'light';
  return mode;
}

/** Writes the resolved theme to `<html>`; the only DOM side effect. */
export function applyTheme(mode: ThemeMode): ResolvedTheme {
  const resolved = resolveTheme(mode);
  currentResolved = resolved;
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = resolved;
  }
  return resolved;
}

/* ---------------------------------------------------------------------------
 * Shared store: the side panel and the phone bar both render the switch, and
 * the device setting can change while the app is open. One module-level value
 * keeps every instance in step.
 * ------------------------------------------------------------------------- */

let currentMode: ThemeMode = readThemeMode();
let currentResolved: ResolvedTheme = resolveTheme(currentMode);
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

if (typeof window !== 'undefined' && window.matchMedia) {
  window.matchMedia(DARK_QUERY).addEventListener('change', () => {
    // Only `system` follows the device; an explicit choice is never overridden.
    if (currentMode === 'system') {
      applyTheme(currentMode);
      notify();
    }
  });
}

export function getThemeMode(): ThemeMode {
  return currentMode;
}

/** The theme actually on screen — what the artwork and contrast decisions read. */
export function getResolvedTheme(): ResolvedTheme {
  return currentResolved;
}

export function setThemeMode(next: ThemeMode): void {
  currentMode = next;
  persistThemeMode(next);
  applyTheme(next);
  notify();
}

function subscribeThemeMode(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Applies the remembered theme once, before the first render. */
export function initTheme(): void {
  applyTheme(currentMode);
}

export function useThemeMode(): readonly [ThemeMode, (mode: ThemeMode) => void] {
  const mode = useSyncExternalStore(subscribeThemeMode, getThemeMode, getThemeMode);
  return [mode, setThemeMode] as const;
}

/** The theme on screen, ready for decisions that depend on it (e.g. artwork). */
export function useResolvedTheme(): ResolvedTheme {
  return useSyncExternalStore(subscribeThemeMode, getResolvedTheme, getResolvedTheme);
}
