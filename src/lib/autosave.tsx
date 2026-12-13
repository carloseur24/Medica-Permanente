import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

/**
 * Autosave feedback belongs to the top bar, not to a toast: it is permanent
 * while the page autosaves and impossible to miss. Pages report their state
 * here; `AppShell` renders it in the right corner of the header.
 */
export interface AutosaveState {
  status: 'saving' | 'saved';
  savedAt?: number;
}

interface AutosaveContextValue {
  state: AutosaveState | null;
  report: (state: AutosaveState | null) => void;
}

const AutosaveContext = createContext<AutosaveContextValue | null>(null);

export const AutosaveProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AutosaveState | null>(null);

  const value = useMemo<AutosaveContextValue>(
    () => ({
      state,
      report: setState,
    }),
    [state]
  );

  return <AutosaveContext.Provider value={value}>{children}</AutosaveContext.Provider>;
};

export function useAutosave(): AutosaveContextValue {
  const ctx = useContext(AutosaveContext);
  if (!ctx) throw new Error('useAutosave must be used inside <AutosaveProvider>');
  return ctx;
}

/**
 * Publishes the autosave status of the current page and clears it on unmount,
 * so the header indicator only exists where there is something to autosave.
 */
export function useAutosaveReporter(state: AutosaveState | null): void {
  const { report } = useAutosave();
  const status = state?.status ?? null;
  const savedAt = state?.savedAt;

  useEffect(() => {
    report(status ? { status, savedAt } : null);
  }, [report, status, savedAt]);

  useEffect(() => () => report(null), [report]);
}
