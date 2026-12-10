import React from 'react';

// ── Stale-chunk / new-deployment guard ─────────────────────────────────────
// Vite fires 'vite:preloadError' when a lazily-imported chunk can't be
// fetched (e.g. after Vercel redeploys and old hashed filenames are gone).
// We do ONE silent hard-reload so the browser picks up fresh assets.
window.addEventListener('vite:preloadError', () => {
  const reloaded = sessionStorage.getItem('chunk-reload');
  if (!reloaded) {
    sessionStorage.setItem('chunk-reload', '1');
    window.location.reload();
  }
});
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import './index.css';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      staleTime: 60_000,       // 1 min default stale time
      gcTime: 5 * 60_000,      // 5 min garbage collection (formerly cacheTime)
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AuthProvider queryClient={queryClient}>
            <ThemeProvider>
              <App />
              <Toaster
                position="top-right"
                toastOptions={{
                  className: 'shadow-lg font-medium text-sm',
                  // react-hot-toast sets background/color inline, so dark: classes never
                  // applied and toasts stayed white in dark mode. Use theme tokens instead.
                  style: {
                    background: 'rgb(var(--surface))',
                    color: 'rgb(var(--fg))',
                    border: '1px solid rgb(var(--line))',
                    borderRadius: '12px',
                  },
                }}
              />
            </ThemeProvider>
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
