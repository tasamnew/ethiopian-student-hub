-- ============================================================================
-- Ethiopian Student Hub - Admin content: posts, announcements, reports
-- Run ONCE in Supabase Studio -> SQL Editor (as postgres).
-- REQUIRES supabase/admin-setup.sql to have been run first
-- (public.profiles + public.is_admin()).
--
-- Idempotent: safe to re-run.
--
-- Security model after this migration:
--   posts / announcements (admin content)
--     - EVERYONE may read rows with status = 'published'  (public site data)
--     - Only admins can SELECT drafts, INSERT, UPDATE, DELETE
--       (enforced by RLS - the API key alone can never touch admin content)
--     - status is limited to 'draft' | 'published' by a CHECK constraint
--   reports (user-submitted moderation reports)
--     - Any authenticated user can INSERT a report for themselves
--     - Users can only ever see their own reports
--     - Admins can see/update/delete all reports
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Tables
-- ----------------------------------------------------------------------------

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  excerpt text check (excerpt is null or char_length(excerpt) <= 320),
  content text not null check (char_length(content) between 1 and 50000),
  category text not null default 'general'
    check (category in ('general', 'scholarships', 'exams', 'events', 'careers')),
  image_url text check (
    image_url is null
    or char_length(image_url) <= 2048
  ),
  status text not null default 'draft' check (status in ('draft', 'published')),
  author_id uuid references public.profiles (id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists posts_status_idx on public.posts (status);
create index if not exists posts_created_at_idx on public.posts (created_at desc);
create index if not exists posts_published_at_idx on public.posts (published_at desc);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  body text not null check (char_length(body) between 1 and 10000),
  priority text not null default 'normal'
    check (priority in ('normal', 'important', 'critical')),
  image_url text check (
    image_url is null
    or char_length(image_url) <= 2048
  ),
  status text not null default 'draft' check (status in ('draft', 'published')),
  author_id uuid references public.profiles (id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists announcements_status_idx on public.announcements (status);
create index if not exists announcements_created_at_idx on public.announcements (created_at desc);
create index if not exists announcements_published_at_idx on public.announcements (published_at desc);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid references public.posts (id) on delete cascade,
  announcement_id uuid references public.announcements (id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 2000),
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now()
);

create index if not exists reports_reporter_idx on public.reports (reporter_id);
create index if not exists reports_status_idx on public.reports (status);
create index if not exists reports_post_idx on public.reports (post_id);
create index if not exists reports_announcement_idx on public.reports (announcement_id);

alter table public.posts enable row level security;
alter table public.announcements enable row level security;
alter table public.reports enable row level security;

alter table public.posts replica identity full;
alter table public.announcements replica identity full;

-- ----------------------------------------------------------------------------
-- 2) Keep updated_at fresh on every update (shared by both content tables).
-- ----------------------------------------------------------------------------
create or replace function public.touch_content_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists posts_touch_updated_at on public.posts;
create trigger posts_touch_updated_at
  before update on public.posts
  for each row
  execute function public.touch_content_updated_at();

drop trigger if exists announcements_touch_updated_at on public.announcements;
create trigger announcements_touch_updated_at
  before update on public.announcements
  for each row
  execute function public.touch_content_updated_at();

-- ----------------------------------------------------------------------------
-- 3) RLS policies: POSTS
--    Published rows are world-readable; everything else is admin-only.
-- ----------------------------------------------------------------------------
drop policy if exists "posts_select_published_public" on public.posts;
create policy "posts_select_published_public"
  on public.posts
  for select
  to anon, authenticated
  using (status = 'published');

drop policy if exists "posts_select_all_for_admins" on public.posts;
create policy "posts_select_all_for_admins"
  on public.posts
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "posts_insert_for_admins" on public.posts;
create policy "posts_insert_for_admins"
  on public.posts
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "posts_update_for_admins" on public.posts;
create policy "posts_update_for_admins"
  on public.posts
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "posts_delete_for_admins" on public.posts;
create policy "posts_delete_for_admins"
  on public.posts
  for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- 4) RLS policies: ANNOUNCEMENTS (same model as posts)
-- ----------------------------------------------------------------------------
drop policy if exists "announcements_select_published_public" on public.announcements;
create policy "announcements_select_published_public"
  on public.announcements
  for select
  to anon, authenticated
  using (status = 'published');

drop policy if exists "announcements_select_all_for_admins" on public.announcements;
create policy "announcements_select_all_for_admins"
  on public.announcements
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "announcements_insert_for_admins" on public.announcements;
create policy "announcements_insert_for_admins"
  on public.announcements
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "announcements_update_for_admins" on public.announcements;
create policy "announcements_update_for_admins"
  on public.announcements
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "announcements_delete_for_admins" on public.announcements;
create policy "announcements_delete_for_admins"
  on public.announcements
  for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- 5) RLS policies: REPORTS
-- ----------------------------------------------------------------------------
drop policy if exists "reports_insert_own" on public.reports;
create policy "reports_insert_own"
  on public.reports
  for insert
  to authenticated
  with check (
    reporter_id = auth.uid()
    and (post_id is not null or announcement_id is not null)
  );

drop policy if exists "reports_select_own" on public.reports;
create policy "reports_select_own"
  on public.reports
  for select
  to authenticated
  using (reporter_id = auth.uid());

drop policy if exists "reports_select_all_for_admins" on public.reports;
create policy "reports_select_all_for_admins"
  on public.reports
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "reports_update_for_admins" on public.reports;
create policy "reports_update_for_admins"
  on public.reports
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "reports_delete_for_admins" on public.reports;
create policy "reports_delete_for_admins"
  on public.reports
  for delete
  to authenticated
  using (public.is_admin());

-- ----------------------------------------------------------------------------
-- 6) Storage: public "content-images" bucket for optional post/announcement
--    images. Only admins may upload/change/remove files; everyone can view.
--    Path convention: admin/<uuid>.<ext>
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
    values ('content-images', 'content-images', true)
    on conflict (id) do nothing;

    execute '
      drop policy if exists "content_images_public_read" on storage.objects;
      create policy "content_images_public_read"
        on storage.objects for select
        to anon, authenticated
        using (bucket_id = ''content-images'');';

    execute '
      drop policy if exists "content_images_admin_insert" on storage.objects;
      create policy "content_images_admin_insert"
        on storage.objects for insert
        to authenticated
        with check (
          bucket_id = ''content-images''
          and public.is_admin()
        );';

    execute '
      drop policy if exists "content_images_admin_update" on storage.objects;
      create policy "content_images_admin_update"
        on storage.objects for update
        to authenticated
        using (
          bucket_id = ''content-images''
          and public.is_admin()
        )
        with check (
          bucket_id = ''content-images''
          and public.is_admin()
        );';

    execute '
      drop policy if exists "content_images_admin_delete" on storage.objects;
      create policy "content_images_admin_delete"
        on storage.objects for delete
        to authenticated
        using (
          bucket_id = ''content-images''
          and public.is_admin()
        );';
  else
    raise notice 'storage schema not found - skipped content-images bucket setup';
  end if;
end $$;
