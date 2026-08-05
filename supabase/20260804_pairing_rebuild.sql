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

-- Pair only through this function. It validates the code and ensures the caller's role is 'partner' before
-- linking the authenticated partner to the matching primary profile.
create or replace function public.pair_with_code(input_code text, caller_user_id text default null)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  primary_profile public.user_profiles;
  my_profile public.user_profiles;
  normalized_code text := upper(trim(input_code));
  caller_id text := coalesce(nullif(auth.jwt() ->> 'sub', ''), nullif(caller_user_id, ''));
begin
  if caller_id is null then
    raise exception 'Authentication required. Please sign in to pair.';
  end if;

  -- 1. Ensure caller profile exists and role is set to 'partner'
  select * into my_profile from public.user_profiles where user_id = caller_id;

  if my_profile.user_id is null then
    insert into public.user_profiles (user_id, role, onboarding_complete)
    values (caller_id, 'partner', true)
    returning * into my_profile;
  elsif my_profile.role is distinct from 'partner' then
    update public.user_profiles
    set role = 'partner', updated_at = now()
    where user_id = caller_id
    returning * into my_profile;
  end if;

  -- 2. Find primary user matching the pairing code
  select * into primary_profile from public.user_profiles
    where pairing_code = normalized_code and role = 'primary';

  if primary_profile.user_id is null then
    raise exception 'Invalid pairing code. Please check the 6-character code and try again.';
  end if;

  if primary_profile.user_id = caller_id then
    raise exception 'You cannot pair with your own pairing code.';
  end if;

  -- 3. Link partner to primary user
  insert into public.couple_pairings (user_id, partner_id, pair_code, status)
  values (primary_profile.user_id, caller_id, normalized_code, 'paired')
  on conflict (partner_id) where partner_id is not null do update
    set user_id = excluded.user_id, pair_code = excluded.pair_code, status = 'paired', updated_at = now();

  return json_build_object('success', true, 'paired_with_name', coalesce(primary_profile.name, 'your partner'));
end;
$$;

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

revoke all on function public.pair_with_code(text) from public;
revoke all on function public.regenerate_pairing_code() from public;
grant execute on function public.pair_with_code(text, text) to public, anon, authenticated;
grant execute on function public.regenerate_pairing_code() to public, anon, authenticated;

-- Do not let clients manufacture pairing links directly after this migration.
drop policy if exists "Users can insert own pairing" on public.couple_pairings;
drop policy if exists "Users can manage their couple pairings" on public.couple_pairings;

create policy "Users can view their own pairing"
  on public.couple_pairings for select
  using (user_id = (auth.jwt() ->> 'sub') or partner_id = (auth.jwt() ->> 'sub'));

revoke insert, update, delete on public.couple_pairings from authenticated, anon, public;
