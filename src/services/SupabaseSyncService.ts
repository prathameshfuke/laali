/* ===========================
   Laali Supabase Sync Service
   Direct cloud database persistence & sync with Supabase RLS
   =========================== */

import { SupabaseClient } from '@supabase/supabase-js';
import type { DayLog } from '@/services/CycleEngine';
import type { UserSettings } from '@/stores/cycleStore';

export interface UserProfileRow {
  user_id: string;
  name?: string;
  mascot_name?: string;
  role?: string | null;
  period_length?: number;
  cycle_length?: number;
  temp_unit?: string;
  advanced_tracking?: boolean;
  reduce_motion?: boolean;
  onboarding_complete?: boolean;
  updated_at?: string;
}

export interface CycleLogRow {
  id?: string;
  user_id: string;
  log_date: string;
  flow?: string | null;
  symptoms?: string[];
  moods?: string[];
  notes?: string | null;
  bbt?: number | null;
  cervical_mucus?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ImportedCycleRow {
  id?: string;
  user_id: string;
  start_date: string;
  period_length: number;
  cycle_length: number;
}

export const SupabaseSyncService = {
  /**
   * Sync/Upsert User Profile Settings to Supabase
   */
  async syncUserProfile(
    supabase: SupabaseClient,
    userId: string,
    settings: UserSettings
  ): Promise<boolean> {
    try {
      const payload: UserProfileRow = {
        user_id: userId,
        name: settings.name,
        mascot_name: settings.mascotName,
        role: settings.role,
        period_length: settings.periodLength,
        cycle_length: settings.cycleLength,
        temp_unit: settings.tempUnit,
        advanced_tracking: settings.advancedTracking,
        reduce_motion: settings.reduceMotion,
        onboarding_complete: settings.onboardingComplete,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from('user_profiles')
        .upsert(payload, { onConflict: 'user_id' });

      if (error) {
        console.warn('Supabase profile sync notice:', error.message);
        return false;
      }
      return true;
    } catch (err) {
      console.error('Error syncing profile to Supabase:', err);
      return false;
    }
  },

  /**
   * Fetch User Profile Settings from Supabase
   */
  async fetchUserProfile(
    supabase: SupabaseClient,
    userId: string
  ): Promise<Partial<UserSettings> | null> {
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (error || !data) return null;

      return {
        name: data.name ?? '',
        mascotName: data.mascot_name ?? 'Laali',
        role: (data.role as 'primary' | 'partner' | null) ?? null,
        periodLength: data.period_length ?? undefined,
        cycleLength: data.cycle_length ?? undefined,
        tempUnit: data.temp_unit === 'F' ? 'F' as const : 'C' as const,
        advancedTracking: Boolean(data.advanced_tracking),
        reduceMotion: Boolean(data.reduce_motion),
        onboardingComplete: Boolean(data.onboarding_complete),
        isAuthenticated: true,
      };
    } catch (err) {
      console.error('Error fetching profile from Supabase:', err);
      return null;
    }
  },

  /**
   * Sync single day log (Upsert or Delete) to Supabase
   */
  async syncCycleLog(
    supabase: SupabaseClient,
    userId: string,
    logDate: string,
    log: DayLog | null
  ): Promise<boolean> {
    try {
      if (!log) {
        // Delete log
        const { error } = await supabase
          .from('cycle_logs')
          .delete()
          .eq('user_id', userId)
          .eq('log_date', logDate);

        if (error) console.warn('Supabase delete log notice:', error.message);
        return !error;
      }

      const payload: CycleLogRow = {
        user_id: userId,
        log_date: logDate,
        flow: log.flow || null,
        symptoms: log.symptoms || [],
        moods: log.moods || [],
        notes: log.notes || null,
        bbt: log.bbt || null,
        cervical_mucus: log.cervicalMucus || null,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from('cycle_logs')
        .upsert(payload, { onConflict: 'user_id,log_date' });

      if (error) {
        console.warn('Supabase cycle log upsert notice:', error.message);
        return false;
      }
      return true;
    } catch (err) {
      console.error('Error syncing log to Supabase:', err);
      return false;
    }
  },

  /**
   * Fetch all cycle logs for a user from Supabase
   */
  async fetchCycleLogs(
    supabase: SupabaseClient,
    userId: string
  ): Promise<Record<string, DayLog>> {
    try {
      const { data, error } = await supabase
        .from('cycle_logs')
        .select('*')
        .eq('user_id', userId);

      if (error || !data) return {};

      const logs: Record<string, DayLog> = {};
      data.forEach((row: CycleLogRow) => {
        logs[row.log_date] = {
          date: row.log_date,
          flow: (row.flow as any) || undefined,
          symptoms: row.symptoms || [],
          moods: row.moods || [],
          notes: row.notes || undefined,
          bbt: row.bbt || undefined,
          cervicalMucus: (row.cervical_mucus as any) || undefined,
        };
      });

      return logs;
    } catch (err) {
      console.error('Error fetching cycle logs from Supabase:', err);
      return {};
    }
  },

  /**
   * Sync imported cycle history to Supabase
   */
  async syncImportedCycles(
    supabase: SupabaseClient,
    userId: string,
    importedCycles: any[]
  ): Promise<boolean> {
    try {
      if (!importedCycles || importedCycles.length === 0) return true;
      const rows = importedCycles.map((c) => ({
        user_id: userId,
        start_date: c.startDate,
        period_length: c.periodLength,
        cycle_length: c.cycleLength || 28,
      }));

      const { error } = await supabase
        .from('imported_cycles')
        .upsert(rows, { onConflict: 'user_id,start_date' });

      if (error) console.warn('Supabase imported cycles notice:', error.message);
      return !error;
    } catch (err) {
      console.error('Error syncing imported cycles to Supabase:', err);
      return false;
    }
  },

  /**
   * Fetch imported cycle history from Supabase
   */
  async fetchImportedCycles(
    supabase: SupabaseClient,
    userId: string
  ): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from('imported_cycles')
        .select('*')
        .eq('user_id', userId);

      if (error || !data) return [];
      return data.map((row) => ({
        startDate: row.start_date,
        endDate: row.start_date,
        periodLength: row.period_length,
        cycleLength: row.cycle_length,
      }));
    } catch (err) {
      console.error('Error fetching imported cycles:', err);
      return [];
    }
  },

  /**
   * Delete all user data in Supabase (nuclear reset)
   */
  async deleteAllUserData(
    supabase: SupabaseClient,
    userId: string
  ): Promise<boolean> {
    try {
      await Promise.all([
        supabase.from('cycle_logs').delete().eq('user_id', userId),
        supabase.from('imported_cycles').delete().eq('user_id', userId),
        supabase.from('user_profiles').delete().eq('user_id', userId),
        supabase.from('couple_pairings').delete().or(`user_id.eq.${userId},partner_id.eq.${userId}`),
      ]);
      return true;
    } catch (err) {
      console.error('Error deleting user data from Supabase:', err);
      return false;
    }
  },
};
