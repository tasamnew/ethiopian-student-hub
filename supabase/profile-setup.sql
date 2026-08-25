-- ============================================================================
-- Ethiopian Student Hub - User Profile system migration
-- Run ONCE in Supabase Studio -> SQL Editor (as postgres).
-- REQUIRES supabase/admin-setup.sql to have been run first (public.profiles).
--
-- Idempotent: safe to re-run. Adds profile columns without touching existing
-- data, preserves every existing RLS policy, and only ADDS policies/triggers.
--
-- Security model after this migration:
--   - Users can SELECT their own row            (existing profiles_select_own)
--   - Users can UPDATE their own row            (new profiles_update_own)
--   - Non-admins can NEVER change id, role, email, created_at on any row
--     (enforced server-side by the guard trigger below - not just the UI)
--   - Non-admins still cannot touch other users' rows (USING clause)
--   - Admins keep full management via existing admin policies (untouched)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Add missing profile columns (no-ops if they already exist).
--    full_name already exists from admin-setup.sql and is kept as-is.
-- ----------------------------------------------------------------------------
alter table public.profiles
  add column if not exists avatar_url text,
  add column if not exists institution text,
  add column if not exists department text,
  add column if not exists study_level text,
  add column if not exists city text,
  add column if not exists bio text check (bio is null or char_length(bio) <= 1000),
  add column if not exists skills text[] not null default '{}'::text[],
  add column if not exists interests text[] not null default '{}'::text[],
  add column if not exists phone text check (
    phone is null or phone ~ '^\+?[0-9\s\-()]{7,20}$'
  );

-- ----------------------------------------------------------------------------
-- 2) Guard trigger: strip protected columns from updates made by NON-admins.
--    Runs BEFORE the row is written, so even a hand-crafted API call cannot
--    promote a user to admin, spoof an email, or rewrite history.
--    SECURITY DEFINER + bypasses RLS for its own lookup (no recursion);
--    regular users keep their normal privileges outside this check.
-- ----------------------------------------------------------------------------
create or replace function public.guard_profile_protected_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  updater_is_admin boolean;
begin
  if tg_op <> 'UPDATE' then
    return coalesce(new, old);
  end if;

  -- Dashboard / SQL Editor sessions connect as postgres and are trusted;
  -- this guard only applies to website traffic through the API.
  if current_user in ('postgres', 'supabase_admin') then
    return new;
  end if;

  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role in ('admin', 'super_admin')
  )
  into updater_is_admin;

  if not coalesce(updater_is_admin, false) then
    new.role := old.role;
    new.email := old.email;
    new.created_at := old.created_at;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_guard_protected_columns on public.profiles;
create trigger profiles_guard_protected_columns
  before update on public.profiles
  for each row
  execute function public.guard_profile_protected_columns();

-- ----------------------------------------------------------------------------
-- 3) Self-update policy. The existing admin policies are NOT modified.
--    Permissive UPDATE policies are OR-ed; combined with the guard trigger:
--      * owner edits own editable fields        -> allowed
--      * owner tries to change role/email/...   -> written, but guard restores
--                                                  original values -> no-op
--      * user edits someone else's row          -> blocked by USING clause
--      * admin edits anyone                     -> allowed (admin policy)
-- ----------------------------------------------------------------------------
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ----------------------------------------------------------------------------
-- 4) Storage: public "avatars" bucket + per-user folder write access.
--    Path convention required by these policies: <user-uuid>/<filename>
--    e.g. "avatars/0e2.../avatar-169.png"
-- ----------------------------------------------------------------------------
do $$
declare
  storage_exists boolean;
begin
  select exists (
    select 1 from information_schema.schemata where schema_name = 'storage'
  ) into storage_exists;

  if storage_exists then
    insert into storage.buckets (id, name, public)
    values ('avatars', 'avatars', true)
    on conflict (id) do nothing;

    execute '
      drop policy if exists "avatars_owner_insert" on storage.objects;
      create policy "avatars_owner_insert"
        on storage.objects for insert
        to authenticated
        with check (
          bucket_id = ''avatars''
          and (storage.foldername(name))[1] = auth.uid()::text
        );';

    execute '
      drop policy if exists "avatars_owner_update" on storage.objects;
      create policy "avatars_owner_update"
        on storage.objects for update
        to authenticated
        using (
          bucket_id = ''avatars''
          and (storage.foldername(name))[1] = auth.uid()::text
        )
        with check (
          bucket_id = ''avatars''
          and (storage.foldername(name))[1] = auth.uid()::text
        );';

    execute '
      drop policy if exists "avatars_owner_delete" on storage.objects;
      create policy "avatars_owner_delete"
        on storage.objects for delete
        to authenticated
        using (
          bucket_id = ''avatars''
          and (storage.foldername(name))[1] = auth.uid()::text
        );';
  else
    raise notice 'storage schema not found - skipped avatars bucket setup';
  end if;
end $$;
