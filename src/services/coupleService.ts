import type { SupabaseClient } from '@supabase/supabase-js';

export interface PairingProfile {
  pairing_code: string | null;
  role: 'primary' | 'partner' | null;
  name: string | null;
}

export async function getPairingProfile(supabase: SupabaseClient, userId: string): Promise<PairingProfile | null> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('pairing_code, role, name')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  
  if (data && data.role === 'primary' && !data.pairing_code) {
    try {
      const newCode = await regeneratePairingCode(supabase);
      return { ...data, pairing_code: newCode };
    } catch {
      // Fallback: direct update if RPC fails
      const fallbackCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      await supabase
        .from('user_profiles')
        .update({ pairing_code: fallbackCode, role: 'primary' })
        .eq('user_id', userId);
      return { ...data, pairing_code: fallbackCode };
    }
  }

  return data as PairingProfile | null;
}

export async function pairWithCode(supabase: SupabaseClient, code: string) {
  const { data, error } = await supabase.rpc('pair_with_code', { input_code: code.trim().toUpperCase() });
  if (error) return { success: false, message: error.message };
  return { success: true, message: `Connected with ${data.paired_with_name}.`, partnerName: data.paired_with_name as string };
}

export async function regeneratePairingCode(supabase: SupabaseClient): Promise<string> {
  const { data, error } = await supabase.rpc('regenerate_pairing_code');
  if (error) throw error;
  return data as string;
}
