/* ===========================
   useSupabaseClient Hook
   Hooks into Clerk's useAuth() to provide an authenticated Supabase client
   =========================== */

import { useMemo, useCallback, useRef } from 'react';
import { useAuth } from '@clerk/react';
import { createClerkSupabaseClient } from '@/services/supabaseClient';
import type { SupabaseClient } from '@supabase/supabase-js';

export function useSupabaseClient(): {
  supabase: SupabaseClient;
  getToken: () => Promise<string | null>;
  isSignedIn: boolean | undefined;
} {
  const { getToken: clerkGetToken, isSignedIn } = useAuth();
  
  // Plain session token: Supabase's native Clerk integration verifies it
  // directly. The old `template: 'supabase'` call cost an extra Clerk round
  // trip on every request and fails outright once that template is gone.
  // The ref keeps one stable client so effects keyed on `supabase` don't
  // refire (and refetch the profile) whenever Clerk hands back a new getToken.
  const tokenRef = useRef(clerkGetToken);
  tokenRef.current = clerkGetToken;
  const getToken = useCallback(async () => (tokenRef.current ? tokenRef.current() : null), []);
  const supabase = useMemo(() => createClerkSupabaseClient(getToken), [getToken]);

  return { supabase, getToken, isSignedIn };
}
