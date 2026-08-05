import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ClerkProvider } from '@clerk/react';
import App from './App.tsx';
import './styles/global.css';

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

if (!PUBLISHABLE_KEY) {
  throw new Error(
    'Missing VITE_CLERK_PUBLISHABLE_KEY — add it to your .env file. ' +
    'Get your key from the Clerk Dashboard → API Keys.'
  );
}

console.log(
  '[Clerk Env Check]',
  'Mode:', import.meta.env.MODE,
  '| Type:', PUBLISHABLE_KEY.startsWith('pk_live_') ? 'PROD (pk_live_)' : PUBLISHABLE_KEY.startsWith('pk_test_') ? 'DEV (pk_test_)' : 'CUSTOM',
  '| Key:', PUBLISHABLE_KEY
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ClerkProvider publishableKey={PUBLISHABLE_KEY}>
      <App />
    </ClerkProvider>
  </StrictMode>
);
