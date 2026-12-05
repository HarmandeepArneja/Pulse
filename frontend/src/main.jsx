import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import App from './App';
import ClerkWithRouter from './components/auth/ClerkWithRouter';
import '@fontsource-variable/inter';
import './index.css';

// Fail fast with a clear message instead of a blank page.
const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
if (!publishableKey) {
  throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY. Copy frontend/.env.example to frontend/.env.');
}

const queryClient = new QueryClient({
  defaultOptions: {
    // Retry network blips, but not requests the server deliberately refused (4xx).
    queries: { retry: (count, error) => !(error.status >= 400 && error.status < 500) && count < 2 },
  },
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* Opt in to React Router v7 behaviour now, so upgrading later is a no-op. */}
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ClerkWithRouter publishableKey={publishableKey}>
        <QueryClientProvider client={queryClient}>
          <Toaster position="top-right" />
          <App />
        </QueryClientProvider>
      </ClerkWithRouter>
    </BrowserRouter>
  </StrictMode>,
);
