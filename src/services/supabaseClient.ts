/* ===========================
   Laali Supabase Service
   Native Third-Party Clerk Integration with RLS
   =========================== */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

// A silent placeholder fallback here previously let every cloud write fail
// invisibly (caught deep in SupabaseSyncService's try/catch) whenever these
// env vars were missing on a deploy — onboarding looked successful locally
// (localStorage) while nothing ever reached the database. Fail loud instead,
// matching how main.tsx already treats a missing Clerk key.
if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error(
    'Missing VITE_SUPABASE_URL and/or VITE_SUPABASE_ANON_KEY — add them to your .env file ' +
    '(or your Vercel project\'s Environment Variables). Get them from the Supabase Dashboard → Project Settings → API.'
  );
}

/**
 * Creates a Supabase client configured to include Clerk's JWT in the Authorization header.
 * Compatible with Supabase's native Clerk Third Party Auth & RLS policies:
 * using (user_id = (auth.jwt() ->> 'sub'))
 */
export function createClerkSupabaseClient(getToken: () => Promise<string | null>): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: {
      fetch: async (url: string | URL | Request, options: RequestInit = {}) => {
        try {
          const token = await getToken();
          const headers = new Headers(options.headers);
          if (token) {
            headers.set('Authorization', `Bearer ${token}`);
          }
          return fetch(url, { ...options, headers });
        } catch (error) {
          console.warn('Failed to retrieve Clerk auth token for Supabase request:', error);
          return fetch(url, options);
        }
      },
    },
  });
}

export interface UserProfile {
  id: string; // Clerk user ID (sub claim)
  email?: string;
  display_name?: string;
  partner_id?: string;
  sharing_code?: string;
  onboarding_complete?: boolean;
  created_at?: string;
}

export interface CycleEntryRow {
  id?: string;
  user_id: string;
  log_date: string;
  flow?: string;
  symptoms?: string[];
  moods?: string[];
  notes?: string;
  bbt?: number;
  cervical_mucus?: string;
  created_at?: string;
}

export interface SharingPreference {
  id?: string;
  user_id: string;
  partner_user_id?: string;
  share_symptoms: boolean;
  share_moods: boolean;
  share_predictions: boolean;
  invite_code?: string;
}
