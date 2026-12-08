import type { SupabaseClient } from '@supabase/supabase-js';
import { useCycleStore } from '@/stores/cycleStore';

export interface PairingProfile {
  pairing_code: string | null;
  role: 'primary' | 'partner' | null;
  name: string | null;
}

/**
 * Fetches the authenticated user's pairing profile from Supabase.
 *
 * All pairing codes are generated exclusively by the Supabase database
 * (via the `set_pairing_code` trigger or `regenerate_pairing_code` RPC).
 * No client-side code generation is performed — ever.
 */
export async function getPairingProfile(
  supabase: SupabaseClient,
  userId: string,
  defaultRole: 'primary' | 'partner' = 'primary'
): Promise<PairingProfile | null> {
  // 1. Fetch existing profile from Supabase
  const { data, error } = await supabase
    .from('user_profiles')
    .select('pairing_code, role, name')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load pairing profile: ${error.message}`);
  }

  let profile = data as PairingProfile | null;

  // 2. Profile row exists but its role is blank/stale relative to what this
  // device already knows locally (e.g. a prior onboarding write silently
  // failed — see Onboarding.tsx's syncProfileWithRetry). Repair the remote
  // row rather than showing the wrong pairing UI forever.
  if (profile && !profile.role && defaultRole) {
    const { data: repaired, error: repairErr } = await supabase
      .from('user_profiles')
      .update({ role: defaultRole, updated_at: new Date().toISOString() })
      .eq('user_id', userId)
      .select('pairing_code, role, name')
      .maybeSingle();

    if (!repairErr && repaired) {
      profile = repaired as PairingProfile;
    }
  }

  // 3. Profile exists but primary user has no code yet — ask DB to generate one
  if (profile && profile.role === 'primary' && !profile.pairing_code) {
    const newCode = await regeneratePairingCode(supabase);
    profile = { ...profile, pairing_code: newCode };
  }

  // 4. No profile row at all — upsert one and let the DB trigger assign the code
  if (!profile) {
    const { data: upserted, error: upsertErr } = await supabase
      .from('user_profiles')
      .upsert(
        { user_id: userId, role: defaultRole, updated_at: new Date().toISOString() },
        { onConflict: 'user_id' }
      )
      .select('pairing_code, role, name')
      .maybeSingle();

    if (upsertErr) {
      throw new Error(`Failed to create pairing profile: ${upsertErr.message}`);
    }

    profile = upserted as PairingProfile | null;
  }

  return profile;
}

export async function pairWithCode(supabase: SupabaseClient, code: string) {
  const normalizedCode = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(normalizedCode)) {
    return { success: false, message: 'Pairing codes are 6 letters and numbers.' };
  }
  // The caller is identified server-side from the verified Clerk token only.
  const { data, error } = await supabase.rpc('pair_with_code', { input_code: normalizedCode });
  if (error) return { success: false, message: friendlyPairingError(error.message) };

  useCycleStore.getState().updateSettings({ role: 'partner' });
  return {
    success: true,
    message: `Connected with ${data.paired_with_name}.`,
    partnerName: data.paired_with_name as string,
  };
}

export async function regeneratePairingCode(supabase: SupabaseClient): Promise<string> {
  const { data, error } = await supabase.rpc('regenerate_pairing_code');
  if (error) throw new Error(`Failed to regenerate pairing code: ${error.message}`);
  return data as string;
}

function friendlyPairingError(message: string): string {
  if (/duplicate key|unique constraint/i.test(message)) {
    return 'This code was already used. Ask your partner for a fresh code (New code) and try again.';
  }
  if (/JWT|sign in|Authentication/i.test(message)) {
    return 'Your session expired. Please sign out and back in, then try again.';
  }
  if (/Failed to fetch|NetworkError|timed out/i.test(message)) {
    return "Couldn't reach Laali. Check your connection and try again.";
  }
  return message;
}
