/* ===========================
   useSupabaseClient Hook
   Hooks into Clerk's useAuth() to provide an authenticated Supabase client
   =========================== */

import { useMemo } from 'react';
import { useAuth } from '@clerk/react';
import { createClerkSupabaseClient } from '@/services/supabaseClient';
import type { SupabaseClient } from '@supabase/supabase-js';

export function useSupabaseClient(): {
  supabase: SupabaseClient;
  getToken: () => Promise<string | null>;
  isSignedIn: boolean | undefined;
} {
  const auth = useAuth();
  const getToken = auth?.getToken ? auth.getToken : async () => null;
  const isSignedIn = auth?.isSignedIn;

  const supabase = useMemo(() => {
    return createClerkSupabaseClient(getToken);
  }, [getToken]);

  return { supabase, getToken, isSignedIn };
}
