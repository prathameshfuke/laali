import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ClerkProvider } from '@clerk/react';
import App from './App.tsx';
import './styles/global.css';
import { keepClerkSession } from './keepClerkSession';

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

if (!PUBLISHABLE_KEY) {
  throw new Error(
    'Missing VITE_CLERK_PUBLISHABLE_KEY. Add it to your .env file. ' +
    'Get your key from the Clerk Dashboard → API Keys.'
  );
}

if (import.meta.env.PROD && PUBLISHABLE_KEY.startsWith('pk_test_')) {
  // Clerk development instances are not meant for production: sessions are
  // short-lived and get dropped (users must sign in again), especially in an
  // installed iOS PWA. Use the production instance's pk_live_ key.
  console.warn('[Laali] Production build is using a Clerk development key (pk_test_).');
}

if (PUBLISHABLE_KEY.startsWith('pk_test_')) keepClerkSession();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ClerkProvider publishableKey={PUBLISHABLE_KEY}>
      <App />
    </ClerkProvider>
  </StrictMode>
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
