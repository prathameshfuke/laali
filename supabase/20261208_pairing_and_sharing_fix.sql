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
