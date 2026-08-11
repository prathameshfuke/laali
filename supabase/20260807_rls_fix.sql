-- =============================================
-- Laali RLS Fix Migration
-- Fixes permission denied for user_profiles and related tables
-- Run this in Supabase SQL Editor
-- =============================================

-- Drop all old conflicting policies on user_profiles to start clean
DROP POLICY IF EXISTS "Users can view own or partner profile" ON public.user_profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.user_profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.user_profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.user_profiles;
DROP POLICY IF EXISTS "Users can delete own profile" ON public.user_profiles;

-- Make sure RLS is enabled
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

-- Re-create clean RLS policies for user_profiles
-- SELECT: own row OR a row from someone they are paired with
CREATE POLICY "user_profiles_select"
  ON public.user_profiles FOR SELECT
  USING (
    user_id = (auth.jwt() ->> 'sub')
    OR EXISTS (
      SELECT 1 FROM public.couple_pairings cp
      WHERE cp.status = 'paired'
        AND (
          (cp.user_id = user_profiles.user_id AND cp.partner_id = (auth.jwt() ->> 'sub'))
          OR (cp.partner_id = user_profiles.user_id AND cp.user_id = (auth.jwt() ->> 'sub'))
        )
    )
  );

-- INSERT: only own row
CREATE POLICY "user_profiles_insert"
  ON public.user_profiles FOR INSERT
  WITH CHECK (user_id = (auth.jwt() ->> 'sub'));

-- UPDATE: only own row
CREATE POLICY "user_profiles_update"
  ON public.user_profiles FOR UPDATE
  USING (user_id = (auth.jwt() ->> 'sub'))
  WITH CHECK (user_id = (auth.jwt() ->> 'sub'));

-- DELETE: only own row
CREATE POLICY "user_profiles_delete"
  ON public.user_profiles FOR DELETE
  USING (user_id = (auth.jwt() ->> 'sub'));

-- =============================================
-- Fix cycle_logs table policies
-- =============================================

DROP POLICY IF EXISTS "Users can view own cycle logs" ON public.cycle_logs;
DROP POLICY IF EXISTS "Users can insert own cycle logs" ON public.cycle_logs;
DROP POLICY IF EXISTS "Users can update own cycle logs" ON public.cycle_logs;
DROP POLICY IF EXISTS "Users can delete own cycle logs" ON public.cycle_logs;
DROP POLICY IF EXISTS "Users can manage their own cycle logs" ON public.cycle_logs;

ALTER TABLE public.cycle_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "cycle_logs_select"
  ON public.cycle_logs FOR SELECT
  USING (user_id = (auth.jwt() ->> 'sub'));

CREATE POLICY "cycle_logs_insert"
  ON public.cycle_logs FOR INSERT
  WITH CHECK (user_id = (auth.jwt() ->> 'sub'));

CREATE POLICY "cycle_logs_update"
  ON public.cycle_logs FOR UPDATE
  USING (user_id = (auth.jwt() ->> 'sub'))
  WITH CHECK (user_id = (auth.jwt() ->> 'sub'));

CREATE POLICY "cycle_logs_delete"
  ON public.cycle_logs FOR DELETE
  USING (user_id = (auth.jwt() ->> 'sub'));

-- =============================================
-- Fix imported_cycles table policies
-- =============================================

DROP POLICY IF EXISTS "Users can view own imported cycles" ON public.imported_cycles;
DROP POLICY IF EXISTS "Users can insert own imported cycles" ON public.imported_cycles;
DROP POLICY IF EXISTS "Users can update own imported cycles" ON public.imported_cycles;
DROP POLICY IF EXISTS "Users can delete own imported cycles" ON public.imported_cycles;
DROP POLICY IF EXISTS "Users can manage their own imported cycles" ON public.imported_cycles;

ALTER TABLE public.imported_cycles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "imported_cycles_select"
  ON public.imported_cycles FOR SELECT
  USING (user_id = (auth.jwt() ->> 'sub'));

CREATE POLICY "imported_cycles_insert"
  ON public.imported_cycles FOR INSERT
  WITH CHECK (user_id = (auth.jwt() ->> 'sub'));

CREATE POLICY "imported_cycles_update"
  ON public.imported_cycles FOR UPDATE
  USING (user_id = (auth.jwt() ->> 'sub'))
  WITH CHECK (user_id = (auth.jwt() ->> 'sub'));

CREATE POLICY "imported_cycles_delete"
  ON public.imported_cycles FOR DELETE
  USING (user_id = (auth.jwt() ->> 'sub'));

-- =============================================
-- Fix couple_pairings table policies
-- =============================================

DROP POLICY IF EXISTS "Users can view own or partner pairings" ON public.couple_pairings;
DROP POLICY IF EXISTS "Users can insert own pairing" ON public.couple_pairings;
DROP POLICY IF EXISTS "Users can update own or partner pairings" ON public.couple_pairings;
DROP POLICY IF EXISTS "Users can delete own pairing" ON public.couple_pairings;
DROP POLICY IF EXISTS "Users can view their own pairing" ON public.couple_pairings;

ALTER TABLE public.couple_pairings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "couple_pairings_select"
  ON public.couple_pairings FOR SELECT
  USING (
    user_id = (auth.jwt() ->> 'sub')
    OR partner_id = (auth.jwt() ->> 'sub')
  );

-- Insert and Update/Delete are handled exclusively by the pair_with_code RPC (security definer)
-- so we do NOT need public insert/update policies here.

-- =============================================
-- Ensure pair_with_code grants are correct
-- =============================================

GRANT EXECUTE ON FUNCTION public.pair_with_code(text, text) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.regenerate_pairing_code() TO authenticated;
