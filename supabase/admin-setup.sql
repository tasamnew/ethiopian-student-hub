-- ============================================================================
-- Ethiopian Student Hub - Admin roles + Row Level Security
-- Run this ONCE in Supabase Studio -> SQL Editor (as postgres).
-- Every statement is idempotent, so it is safe to re-run.
--
-- IMPORTANT (bootstrap): after running this script, promote YOUR OWN account:
--   update public.profiles set role = 'super_admin' where email = 'you@example.com';
-- (Replace the email with the one you log in with. This manual step is required
--  because RLS correctly prevents anyone from self-promoting through the API.)
--
-- Roles:
--   user        - default role, no admin access
--   admin       - can see all users and manage content
--   super_admin - everything an admin can do, plus can grant/revoke the
--                 super_admin role itself. Only super admins may create or
--                 remove other super admins.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Table: public.profiles (one row per auth.users account)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  role text not null default 'user' check (role in ('user', 'admin', 'super_admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Upgrade the role CHECK constraint for installs created before super_admin
-- existed (the inline constraint is auto-named profiles_role_check).
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('user', 'admin', 'super_admin'));

alter table public.profiles enable row level security;

create index if not exists profiles_email_idx on public.profiles (email);
create index if not exists profiles_role_idx on public.profiles (role);
create index if not exists profiles_created_at_idx on public.profiles (created_at desc);

-- ----------------------------------------------------------------------------
-- 2) Helpers: is_admin() / is_super_admin() - SECURITY DEFINER so RLS policies
--    can read roles without recursion on public.profiles. Hardened search_path.
--    A super_admin passes every admin check, plus extra super-admin-only ones.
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
      and role in ('admin', 'super_admin')
  );
$$;

create or replace function public.is_super_admin()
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
      and role = 'super_admin'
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

-- 4c) Never allow removing/demoting the LAST remaining admin (super admins
--     count as admins here, so the platform always keeps at least one).
create or replace function public.protect_last_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  admin_count integer;
begin
  if (tg_op = 'UPDATE'
        and old.role in ('admin', 'super_admin')
        and new.role not in ('admin', 'super_admin'))
     or tg_op = 'DELETE' then
    select count(*) into admin_count
      from public.profiles
      where role in ('admin', 'super_admin');
    if admin_count <= 1 then
      raise exception 'Cannot remove the last remaining admin.';
    end if;
  end if;
  return coalesce(new, old);
end;
$$;

-- 4c-extra) Only super admins may grant/revoke the super_admin role, and no one
--           may change their own role through the API.
create or replace function public.guard_role_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_is_super boolean;
begin
  if new.role is distinct from old.role then
    -- Dashboard / SQL Editor sessions connect as postgres and are trusted;
    -- the guard only applies to website traffic through the API.
    if current_user in ('postgres', 'supabase_admin') then
      return new;
    end if;
    if new.id = auth.uid() then
      raise exception 'You cannot change your own role.';
    end if;
    select exists (
      select 1 from public.profiles where id = auth.uid() and role = 'super_admin'
    ) into actor_is_super;
    if not actor_is_super
       and (old.role = 'super_admin' or new.role = 'super_admin') then
      raise exception 'Only a super admin can grant or revoke the super admin role.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_last_admin on public.profiles;
create trigger protect_last_admin
  before update of role or delete on public.profiles
  for each row
  execute function public.protect_last_admin();

drop trigger if exists guard_role_changes on public.profiles;
create trigger guard_role_changes
  before update of role on public.profiles
  for each row
  execute function public.guard_role_changes();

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
-- 6) BOOTSTRAP THE FIRST SUPER ADMIN (required, run manually):
--
--    update public.profiles set role = 'super_admin' where email = 'tasamnew1@gmail.com';
--
--    Then log out and back in on the site; the Admin link appears in the navbar.
--    As a super admin you can then promote other users from the Users tab.
-- ----------------------------------------------------------------------------
