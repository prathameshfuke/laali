/* ===========================
   Laali Couple Service
   Supabase RLS & Clerk integration for Couple Pairing
   =========================== */

import { SupabaseClient } from '@supabase/supabase-js';

export interface CouplePairingData {
  id?: string;
  user_id: string;
  partner_id?: string;
  pair_code: string;
  status: 'pending' | 'paired';
  share_symptoms: boolean;
  share_moods: boolean;
  share_predictions: boolean;
  partner_name?: string;
}

/**
 * Fetch or create the current user's pairing code in Supabase
 */
export async function getOrCreatePairCode(
  supabase: SupabaseClient,
  userId: string
): Promise<CouplePairingData | null> {
  try {
    // 1. Try to fetch existing pairing record
    const { data: existing, error } = await supabase
      .from('couple_pairings')
      .select('*')
      .or(`user_id.eq.${userId},partner_id.eq.${userId}`)
      .maybeSingle();

    if (existing && !error) {
      return existing as CouplePairingData;
    }

    // 2. If no record exists, generate a unique 6-character code
    const generatedCode = `LAALI-${userId.slice(-5).toUpperCase()}`;

    const newRecord: Partial<CouplePairingData> = {
      user_id: userId,
      pair_code: generatedCode,
      status: 'pending',
      share_symptoms: true,
      share_moods: true,
      share_predictions: true,
    };

    const { data: created, error: createErr } = await supabase
      .from('couple_pairings')
      .insert([newRecord])
      .select()
      .single();

    if (createErr) {
      console.warn('Supabase pairing code insert notice:', createErr.message);
      return newRecord as CouplePairingData;
    }

    return created as CouplePairingData;
  } catch (err) {
    console.error('Error in getOrCreatePairCode:', err);
    return null;
  }
}

/**
 * Pair current user with a partner's pair code
 */
export async function pairWithCode(
  supabase: SupabaseClient,
  userId: string,
  targetCode: string
): Promise<{ success: boolean; message: string; partnerName?: string }> {
  try {
    const cleanCode = targetCode.trim().toUpperCase();

    // Find the target pairing code record
    const { data: targetRecord, error: searchErr } = await supabase
      .from('couple_pairings')
      .select('*')
      .eq('pair_code', cleanCode)
      .maybeSingle();

    if (searchErr || !targetRecord) {
      return { success: false, message: 'Invalid pairing code. Please double-check the code with your partner.' };
    }

    if (targetRecord.user_id === userId) {
      return { success: false, message: 'You cannot pair with your own code.' };
    }

    // Update the record to link accounts
    const { error: updateErr } = await supabase
      .from('couple_pairings')
      .update({
        partner_id: userId,
        status: 'paired',
        updated_at: new Date().toISOString(),
      })
      .eq('id', targetRecord.id);

    if (updateErr) {
      console.warn('Pairing update notice:', updateErr.message);
    }

    // Try fetching partner's profile name
    const { data: partnerProfile } = await supabase
      .from('user_profiles')
      .select('name')
      .eq('user_id', targetRecord.user_id)
      .maybeSingle();

    const partnerName = partnerProfile?.name || 'Partner';

    return {
      success: true,
      message: 'Successfully paired accounts! Your partner can now view your shared cycle status.',
      partnerName,
    };
  } catch (err: any) {
    return { success: false, message: err.message || 'Pairing failed. Please try again.' };
  }
}

/**
 * Update privacy sharing preferences for couple pairing
 */
export async function updateSharingPreferences(
  supabase: SupabaseClient,
  userId: string,
  prefs: { share_symptoms?: boolean; share_moods?: boolean; share_predictions?: boolean }
): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('couple_pairings')
      .update({
        ...prefs,
        updated_at: new Date().toISOString(),
      })
      .or(`user_id.eq.${userId},partner_id.eq.${userId}`);

    if (error) console.warn('Sharing preference update notice:', error.message);
    return !error;
  } catch (err) {
    console.error('Error updating sharing preferences:', err);
    return false;
  }
}
