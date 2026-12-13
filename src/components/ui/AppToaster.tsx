import React from 'react';
import { Toaster } from 'sonner';

/**
 * Single notification surface for the whole app (sonner).
 * Autosave is *not* a toast: it lives in the top bar (see `AutosaveProvider`).
 */
export const AppToaster: React.FC = () => (
  <Toaster
    position="bottom-left"
    closeButton
    theme="light"
    gap={8}
    offset={16}
    visibleToasts={3}
    toastOptions={{
      classNames: {
        toast: 'mp-toast',
        title: 'mp-toast-title',
        description: 'mp-toast-desc',
        closeButton: 'mp-toast-close',
        success: 'mp-toast-success',
        error: 'mp-toast-error',
        warning: 'mp-toast-warning',
        info: 'mp-toast-info',
      },
    }}
  />
);

export default AppToaster;
