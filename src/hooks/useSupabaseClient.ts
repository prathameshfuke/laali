/* ===========================
   useSupabaseClient Hook
   Hooks into Clerk's useAuth() to provide an authenticated Supabase client
   =========================== */

import { useMemo, useCallback } from 'react';
import { useAuth } from '@clerk/react';
import { createClerkSupabaseClient } from '@/services/supabaseClient';
import type { SupabaseClient } from '@supabase/supabase-js';

export function useSupabaseClient(): {
  supabase: SupabaseClient;
  getToken: () => Promise<string | null>;
  isSignedIn: boolean | undefined;
} {
  const { getToken: clerkGetToken, isSignedIn } = useAuth();
  
  const getToken = useCallback(
    async () => {
      if (!clerkGetToken) return null;
      try {
        const token = await clerkGetToken({ template: 'supabase' });
        if (token) return token;
      } catch {
        // Fallback if no template is defined
      }
      return clerkGetToken();
    },
    [clerkGetToken]
  );

  const supabase = useMemo(() => {
    return createClerkSupabaseClient(getToken);
  }, [getToken]);

  return { supabase, getToken, isSignedIn };
}
