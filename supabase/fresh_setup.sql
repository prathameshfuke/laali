-- Laali: complete setup for a database that has no Laali tables yet.
-- Run once. Safe to share a database with another app (only Laali objects).
begin;

-- ============================================================
-- Laali Cycle Tracker — Supabase SQL Schema (with Clerk Auth RLS)
-- Run this in your Supabase SQL Editor (https://app.supabase.com)
-- ============================================================

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. User Profiles Table
CREATE TABLE IF NOT EXISTS public.user_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id TEXT UNIQUE NOT NULL, -- Clerk User ID (sub claim)
    name TEXT,
    mascot_name TEXT DEFAULT 'Laali',
    role TEXT DEFAULT 'primary', -- 'primary' or 'partner'
    period_length INT DEFAULT 5,
    cycle_length INT DEFAULT 28,
    temp_unit TEXT DEFAULT 'C',
    advanced_tracking BOOLEAN DEFAULT FALSE,
    reduce_motion BOOLEAN DEFAULT FALSE,
    onboarding_complete BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for User Profiles
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own profile"
ON public.user_profiles
FOR ALL
USING (user_id = (auth.jwt() ->> 'sub'))
WITH CHECK (user_id = (auth.jwt() ->> 'sub'));


-- 3. Cycle Logs Table
CREATE TABLE IF NOT EXISTS public.cycle_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id TEXT NOT NULL, -- Clerk User ID
    log_date DATE NOT NULL,
    flow TEXT, -- 'spotting', 'light', 'medium', 'heavy'
    symptoms TEXT[] DEFAULT '{}',
    moods TEXT[] DEFAULT '{}',
    notes TEXT,
    bbt NUMERIC(4,2),
    cervical_mucus TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT unique_user_date UNIQUE (user_id, log_date)
);

-- Enable RLS for Cycle Logs
ALTER TABLE public.cycle_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own cycle logs"
ON public.cycle_logs
FOR ALL
USING (user_id = (auth.jwt() ->> 'sub'))
WITH CHECK (user_id = (auth.jwt() ->> 'sub'));


-- 4. Imported Cycles History Table
CREATE TABLE IF NOT EXISTS public.imported_cycles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id TEXT NOT NULL,
    start_date DATE NOT NULL,
    period_length INT NOT NULL,
    cycle_length INT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for Imported Cycles
ALTER TABLE public.imported_cycles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their imported cycles"
ON public.imported_cycles
FOR ALL
USING (user_id = (auth.jwt() ->> 'sub'))
WITH CHECK (user_id = (auth.jwt() ->> 'sub'));


-- 5. Couple Pairings Table (For Partner Syncing)
CREATE TABLE IF NOT EXISTS public.couple_pairings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id TEXT NOT NULL,
    partner_id TEXT,
    pair_code TEXT UNIQUE NOT NULL,
    status TEXT DEFAULT 'pending', -- 'pending' or 'paired'
    share_symptoms BOOLEAN DEFAULT TRUE,
    share_moods BOOLEAN DEFAULT TRUE,
    share_predictions BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for Couple Pairings (Read-only for clients, writes handled by SECURITY DEFINER RPCs)
ALTER TABLE public.couple_pairings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own pairing"
ON public.couple_pairings
FOR SELECT
USING (user_id = (auth.jwt() ->> 'sub') OR partner_id = (auth.jwt() ->> 'sub'));

-- Pairing rebuild. This migration uses the app's existing table names
-- (user_profiles and couple_pairings) while moving the invite code onto the
-- primary user's profile.

-- Some installations were created from the first schema, which omitted role.
-- Add it before any trigger or backfill references it.
alter table public.user_profiles add column if not exists role text default 'primary';
update public.user_profiles set role = 'primary' where role is null;
alter table public.user_profiles add column if not exists pairing_code text;
create unique index if not exists user_profiles_pairing_code_key
  on public.user_profiles (pairing_code) where pairing_code is not null;

create or replace function public.generate_pairing_code() returns text
language plpgsql
volatile
as $$
declare
  chars constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text := '';
  i integer;
begin
  for i in 1..6 loop
    code := code || substr(chars, floor(random() * length(chars) + 1)::integer, 1);
  end loop;
  return code;
end;
$$;

create or replace function public.set_pairing_code() returns trigger
language plpgsql
as $$
begin
  if new.role = 'primary' and new.pairing_code is null then
    loop
      new.pairing_code := public.generate_pairing_code();
      exit when not exists (
        select 1 from public.user_profiles where pairing_code = new.pairing_code
      );
    end loop;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_set_pairing_code on public.user_profiles;
create trigger trg_set_pairing_code
before insert or update on public.user_profiles
for each row execute function public.set_pairing_code();

-- Backfill accounts created before the trigger existed.
do $$
declare profile_row record;
begin
  for profile_row in select user_id from public.user_profiles where role = 'primary' and pairing_code is null loop
    loop
      update public.user_profiles
      set pairing_code = public.generate_pairing_code()
      where user_id = profile_row.user_id and pairing_code is null;
      exit when found;
    end loop;
  end loop;
end $$;

create unique index if not exists couple_pairings_partner_id_unique
  on public.couple_pairings (partner_id) where partner_id is not null;

create unique index if not exists couple_pairings_user_id_unique
  on public.couple_pairings (user_id) where user_id is not null;

create or replace function public.regenerate_pairing_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare new_code text;
begin
  if not exists (select 1 from public.user_profiles where user_id = (auth.jwt() ->> 'sub') and role = 'primary') then
    raise exception 'Only a primary account can generate a pairing code';
  end if;
  loop
    new_code := public.generate_pairing_code();
    exit when not exists (select 1 from public.user_profiles where pairing_code = new_code);
  end loop;
  update public.user_profiles set pairing_code = new_code, updated_at = now()
    where user_id = (auth.jwt() ->> 'sub');
  return new_code;
end;
$$;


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
-- Laali: pairing + partner sharing fix
-- Run once in the Supabase SQL Editor, after 20260807_rls_fix.sql.
-- Safe to re-run.
-- =============================================

-- 1. Partner sharing: the primary's app writes a small snapshot (phase, day in
--    cycle, days until next period) here. The paired partner can already read
--    this row through the existing user_profiles_select policy; they never get
--    access to raw cycle_logs.
alter table public.user_profiles add column if not exists shared_snapshot jsonb;

-- 2. pair_with_code
--    * Identity comes ONLY from the verified JWT. The old caller_user_id
--      fallback let an anonymous caller pair as any user id.
--    * Clears any earlier pairing for either person first. Before, a re-pair
--      (new partner account, partner re-entering the code, primary with an old
--      row) hit the unique indexes on couple_pairings.user_id / pair_code and
--      failed with a raw "duplicate key" error.
drop function if exists public.pair_with_code(text, text);

create or replace function public.pair_with_code(input_code text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  primary_profile public.user_profiles;
  normalized_code text := upper(trim(input_code));
  caller_id text := nullif(auth.jwt() ->> 'sub', '');
begin
  if caller_id is null then
    raise exception 'Please sign in again to pair.';
  end if;

  select * into primary_profile from public.user_profiles
    where pairing_code = normalized_code and role = 'primary';

  if primary_profile.user_id is null then
    raise exception 'Invalid pairing code. Please check the 6-character code and try again.';
  end if;

  if primary_profile.user_id = caller_id then
    raise exception 'You cannot pair with your own pairing code.';
  end if;

  insert into public.user_profiles (user_id, role, onboarding_complete)
  values (caller_id, 'partner', true)
  on conflict (user_id) do update set role = 'partner', updated_at = now();

  delete from public.couple_pairings
    where partner_id = caller_id
       or user_id in (caller_id, primary_profile.user_id)
       or pair_code = normalized_code;

  insert into public.couple_pairings (user_id, partner_id, pair_code, status)
  values (primary_profile.user_id, caller_id, normalized_code, 'paired');

  return json_build_object('success', true, 'paired_with_name', coalesce(primary_profile.name, 'your partner'));
end;
$$;

-- anon is granted too because a Clerk token without the `role: authenticated`
-- claim is executed as anon; the function itself now refuses any call that
-- has no verified user id, so the anon key alone can't do anything.
revoke all on function public.pair_with_code(text) from public;
grant execute on function public.pair_with_code(text) to anon, authenticated;

-- 3. Let either person end the pairing from the app.
create or replace function public.unpair()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.couple_pairings
  where user_id = (auth.jwt() ->> 'sub') or partner_id = (auth.jwt() ->> 'sub');
$$;

revoke all on function public.unpair() from public;
grant execute on function public.unpair() to anon, authenticated;

-- imported_cycles upserts on (user_id, start_date), which needs this index.
create unique index if not exists imported_cycles_user_start_key
  on public.imported_cycles (user_id, start_date);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.user_profiles, public.cycle_logs, public.imported_cycles to authenticated;
grant select on public.couple_pairings to authenticated;
grant execute on function public.regenerate_pairing_code() to authenticated;

commit;
