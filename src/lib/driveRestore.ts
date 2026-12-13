import type { TokenMode } from './googleDrive';

/**
 * A tiny request bus, matching the `googleDrive` store style. Any screen can
 * ask the single `DriveRestorePrompt` mounted by `App` to look for a newer
 * copy without duplicating the dialog or the Drive calls.
 */
let pending: TokenMode | null = null;
const listeners = new Set<() => void>();

export function requestDriveRestoreCheck(mode: TokenMode = 'interactive'): void {
  pending = mode;
  listeners.forEach((listener) => listener());
}

export function takeDriveRestoreCheck(): TokenMode | null {
  const mode = pending;
  pending = null;
  return mode;
}

export function subscribeDriveRestore(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
