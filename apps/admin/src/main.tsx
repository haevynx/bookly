import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { I18nProvider } from 'react-aria-components';
import { Toaster } from 'sonner';
import { App } from './App';
import './styles.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: 1,
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider locale="vi-VN">
      <MotionConfig reducedMotion="user">
        <QueryClientProvider client={queryClient}>
          <App />
          <Toaster richColors position="bottom-right" closeButton />
        </QueryClientProvider>
      </MotionConfig>
    </I18nProvider>
  </StrictMode>,
);
