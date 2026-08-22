-- ============================================================================
-- Ethiopian Student Hub - Admin roles + Row Level Security
-- Run this ONCE in Supabase Studio -> SQL Editor (as postgres).
-- Every statement is idempotent, so it is safe to re-run.
--
-- IMPORTANT (bootstrap): after running this script, promote YOUR OWN account:
--   update public.profiles set role = 'admin' where email = 'you@example.com';
-- (Replace the email with the one you log in with. This manual step is required
--  because RLS correctly prevents anyone from self-promoting through the API.)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Table: public.profiles (one row per auth.users account)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create index if not exists profiles_email_idx on public.profiles (email);
create index if not exists profiles_role_idx on public.profiles (role);
create index if not exists profiles_created_at_idx on public.profiles (created_at desc);

-- ----------------------------------------------------------------------------
-- 2) Helper: is_admin() - SECURITY DEFINER so RLS policies can read the role
--    without recursion on public.profiles. Hardened search_path.
-- ----------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- ----------------------------------------------------------------------------
-- 3) Row Level Security policies (the real security boundary)
--    - No INSERT / DELETE policies at all -> nobody can create or remove
--      profile rows through the API (only triggers / postgres can).
--    - Normal users can only ever see their own row.
--    - Only admins can see all rows and change roles.
-- ----------------------------------------------------------------------------
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "profiles_select_all_for_admins" on public.profiles;
create policy "profiles_select_all_for_admins"
  on public.profiles
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "profiles_update_for_admins" on public.profiles;
create policy "profiles_update_for_admins"
  on public.profiles
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- 4) Triggers
-- ----------------------------------------------------------------------------

-- 4a) Auto-create a profile row for every new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- 4b) Keep profiles.email in sync when an auth user changes their email.
create or replace function public.handle_user_updated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles
       set email = new.email,
           updated_at = now()
     where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_email_sync on auth.users;
create trigger on_auth_user_email_sync
  after update on auth.users
  for each row
  execute function public.handle_user_updated();

-- 4c) Never allow removing/demoting the LAST remaining admin.
create or replace function public.protect_last_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  admin_count integer;
begin
  if (tg_op = 'UPDATE' and old.role = 'admin' and new.role <> 'admin')
     or tg_op = 'DELETE' then
    select count(*) into admin_count from public.profiles where role = 'admin';
    if admin_count <= 1 then
      raise exception 'Cannot remove the last remaining admin.';
    end if;
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists protect_last_admin on public.profiles;
create trigger protect_last_admin
  before update of role or delete on public.profiles
  for each row
  execute function public.protect_last_admin();

-- 4d) Keep updated_at fresh.
create or replace function public.touch_profiles_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row
  execute function public.touch_profiles_updated_at();

-- ----------------------------------------------------------------------------
-- 5) Backfill: create profile rows for users that signed up BEFORE this script.
-- ----------------------------------------------------------------------------
insert into public.profiles (id, email, full_name)
select
  u.id,
  u.email,
  coalesce(u.raw_user_meta_data ->> 'full_name', split_part(u.email, '@', 1))
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 6) BOOTSTRAP THE FIRST ADMIN (required, run manually):
--
--    update public.profiles set role = 'admin' where email = 'you@example.com';
--
--    Then log out and back in on the site; the Admin link appears in the navbar.
-- ----------------------------------------------------------------------------
