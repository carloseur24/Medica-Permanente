import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './i18n';
import './styles/index.css';
import App from './App';
import { AppLayout } from './components/layout/AppLayout';
import { AutosaveProvider } from './lib/autosave';
import { AppToaster } from './components/ui/AppToaster';
import { initTheme } from './lib/theme';
import { initInstallPrompt } from './lib/installPrompt';

// Resolve the remembered theme (default: light) before the first paint
initTheme();
initInstallPrompt();

// Request persistent storage so Android/Chrome avoids auto-evicting the encrypted clinical vault
if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
  navigator.storage.persist().catch(() => {
    // Non-blocking: browser decides based on engagement / PWA install status
  });
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Offline SW registration failed gracefully
    });
  });
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      staleTime: Infinity,
      refetchOnWindowFocus: false,
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <AutosaveProvider>
        <AppLayout>
          <App />
        </AppLayout>
        <AppToaster />
      </AutosaveProvider>
    </QueryClientProvider>
  </React.StrictMode>
);
