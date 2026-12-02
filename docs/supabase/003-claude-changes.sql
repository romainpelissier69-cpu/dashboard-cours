-- Dashboard Cours — journal of the changes made by Claude through the connector (P2-M24, conception §5.6).
-- One line per write of the connector (supabase/functions/claude-connector): when, what changed, and the
-- revisions of the document before and after. Each account reads its own lines only; a line can only be
-- written with a token issued to an OAuth client (Claude), in the name of the signed-in account; nobody can
-- change or delete a line (it goes with the account).
-- Run once in each project (dashboard-cours-dev first, then dashboard-cours), after 001-app-documents.sql.
-- Safe to run again: it only creates what is missing and resets the rights and rules below.
-- Tested automatically by src/features/connector/claudeChanges.test.ts (two accounts, nothing shared).

-- 1. The journal.
create table if not exists public.claude_changes (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- The OAuth client that wrote (taken from the token, never from the request).
  client_id text default (auth.jwt() ->> 'client_id') check (char_length(client_id) <= 200),
  -- What changed, written by the connector (e.g. « 1 fiche mise à jour (« Japon ») »).
  summary text not null check (char_length(summary) between 1 and 2000),
  -- Why, in Claude's words (optional).
  note text check (char_length(note) <= 1000),
  revision_before bigint not null check (revision_before > 0),
  revision_after bigint not null check (revision_after > revision_before)
);
create index if not exists claude_changes_user_idx on public.claude_changes (user_id, created_at desc);

-- 2. Rights: signed-in users read and add, nothing else.
revoke all on public.claude_changes from public, anon, authenticated;
grant select, insert on public.claude_changes to authenticated;

-- 3. Row-level security: an account reads its own lines; only a token of an OAuth client (claim client_id)
-- adds one, for its own account and under its own client id.
alter table public.claude_changes enable row level security;

drop policy if exists "own claude changes: read" on public.claude_changes;
drop policy if exists "own claude changes: add by a connected client" on public.claude_changes;

create policy "own claude changes: read" on public.claude_changes
  for select to authenticated using (user_id = (select auth.uid()));
create policy "own claude changes: add by a connected client" on public.claude_changes
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select auth.jwt() ->> 'client_id') is not null
    and client_id = (select auth.jwt() ->> 'client_id')
  );

-- 4. Only the last 200 lines of an account are kept (server side, with the owner's rights).
create or replace function public.trim_claude_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.claude_changes
  where user_id = new.user_id
    and id not in (select id from public.claude_changes where user_id = new.user_id order by id desc limit 200);
  return null;
end;
$$;
revoke all on function public.trim_claude_changes() from public, anon, authenticated;

drop trigger if exists claude_changes_trim on public.claude_changes;
create trigger claude_changes_trim
  after insert on public.claude_changes
  for each row execute function public.trim_claude_changes();
