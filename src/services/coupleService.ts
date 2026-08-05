import type { SupabaseClient } from '@supabase/supabase-js';
import { useCycleStore } from '@/stores/cycleStore';

export interface PairingProfile {
  pairing_code: string | null;
  role: 'primary' | 'partner' | null;
  name: string | null;
}

function generate6CharacterCode(): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export async function getPairingProfile(
  supabase: SupabaseClient,
  userId: string,
  defaultRole: 'primary' | 'partner' = 'primary'
): Promise<PairingProfile | null> {
  // 1. Fetch profile row from Supabase
  const { data, error } = await supabase
    .from('user_profiles')
    .select('pairing_code, role, name')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    console.warn('Supabase getPairingProfile notice:', error.message);
  }

  let profile = data as PairingProfile | null;

  // 2. If profile exists and is primary but lacks pairing_code, generate & persist it
  if (profile && profile.role === 'primary' && !profile.pairing_code) {
    try {
      const newCode = await regeneratePairingCode(supabase);
      profile.pairing_code = newCode;
    } catch {
      const fallbackCode = generate6CharacterCode();
      await supabase
        .from('user_profiles')
        .upsert({ user_id: userId, pairing_code: fallbackCode, role: 'primary' }, { onConflict: 'user_id' });
      profile.pairing_code = fallbackCode;
    }
  }

  // 3. If profile does NOT exist in Supabase yet, upsert a real row right now!
  if (!profile) {
    const code = defaultRole === 'primary' ? generate6CharacterCode() : null;
    const payload = {
      user_id: userId,
      role: defaultRole,
      pairing_code: code,
      updated_at: new Date().toISOString(),
    };

    const { error: upsertErr } = await supabase
      .from('user_profiles')
      .upsert(payload, { onConflict: 'user_id' });

    if (upsertErr) {
      console.warn('Error upserting missing user profile:', upsertErr.message);
    }

    profile = {
      pairing_code: code,
      role: defaultRole,
      name: null,
    };
  }

  return profile;
}

export async function pairWithCode(supabase: SupabaseClient, code: string, userId?: string) {
  const normalizedCode = code.trim().toUpperCase();
  const { data, error } = await supabase.rpc('pair_with_code', {
    input_code: normalizedCode,
    caller_user_id: userId || null,
  });
  if (error) return { success: false, message: error.message };
  
  useCycleStore.getState().updateSettings({ role: 'partner' });
  return { success: true, message: `Connected with ${data.paired_with_name}.`, partnerName: data.paired_with_name as string };
}

export async function regeneratePairingCode(supabase: SupabaseClient): Promise<string> {
  const { data, error } = await supabase.rpc('regenerate_pairing_code');
  if (error) throw error;
  return data as string;
}
