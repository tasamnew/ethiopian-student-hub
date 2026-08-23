-- ============================================================================
-- Ethiopian Student Hub - AI assistant chat history
-- Run ONCE in Supabase Studio -> SQL Editor (as postgres).
--
-- Idempotent: safe to re-run. Only ADDS new tables/policies; it does not touch
-- any existing table or weaken any existing RLS policy.
--
-- Security model after this migration:
--   * ai_conversations / ai_messages rows belong to exactly one auth user.
--   * Users can only ever SELECT / INSERT / UPDATE / DELETE their own rows
--     (auth.uid() = user_id). Anonymous visitors have NO policies at all, so
--     they cannot read or write anything.
--   * The browser talks to these tables with the normal anon key + the signed-
--     in user's JWT. No service-role key is used by the frontend.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Tables
-- ----------------------------------------------------------------------------
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text check (title is null or char_length(title) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) <= 4000),
  created_at timestamptz not null default now()
);

alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;

create index if not exists ai_conversations_user_updated_idx
  on public.ai_conversations (user_id, updated_at desc);
create index if not exists ai_messages_conversation_idx
  on public.ai_messages (conversation_id, created_at);

-- ----------------------------------------------------------------------------
-- 2) Row Level Security policies (strictly owner-only)
-- ----------------------------------------------------------------------------

-- Conversations ------------------------------------------------------------
drop policy if exists "ai_conversations_select_own" on public.ai_conversations;
create policy "ai_conversations_select_own"
  on public.ai_conversations
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "ai_conversations_insert_own" on public.ai_conversations;
create policy "ai_conversations_insert_own"
  on public.ai_conversations
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "ai_conversations_update_own" on public.ai_conversations;
create policy "ai_conversations_update_own"
  on public.ai_conversations
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "ai_conversations_delete_own" on public.ai_conversations;
create policy "ai_conversations_delete_own"
  on public.ai_conversations
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- Messages -------------------------------------------------------------------
drop policy if exists "ai_messages_select_own" on public.ai_messages;
create policy "ai_messages_select_own"
  on public.ai_messages
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "ai_messages_insert_own" on public.ai_messages;
create policy "ai_messages_insert_own"
  on public.ai_messages
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.ai_conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "ai_messages_delete_own" on public.ai_messages;
create policy "ai_messages_delete_own"
  on public.ai_messages
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 3) Keep conversations.updated_at fresh whenever a message is added.
-- ----------------------------------------------------------------------------
create or replace function public.touch_ai_conversation_updated_at()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.ai_conversations
     set updated_at = new.created_at
   where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists ai_messages_touch_conversation on public.ai_messages;
drop trigger if exists ai_messages_touch_conversation_updated_at on public.ai_messages;
create trigger ai_messages_touch_conversation_updated_at
  after insert on public.ai_messages
  for each row
  execute function public.touch_ai_conversation_updated_at();
