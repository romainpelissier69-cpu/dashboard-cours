-- Dashboard Cours — online storage (P2-M14, conception §5.6).
-- One versioned document per account, readable and writable by its owner only.
-- Run once in the Supabase SQL editor of each project (dashboard-cours, dashboard-cours-dev).
-- Safe to run again: it only creates what is missing and resets the rights and rules below.
-- Tested automatically by src/features/account/rls.test.ts (two accounts, nothing shared).

-- 1. The document: the user's data (AppData), its format version and its revision.
create table if not exists public.app_documents (
  user_id uuid primary key references auth.users (id) on delete cascade,
  schema_version integer not null check (schema_version > 0),
  revision bigint not null default 1 check (revision > 0),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);

-- 2. Previous versions, kept by the server before each replacement (the last 5 per account).
create table if not exists public.app_document_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  schema_version integer not null,
  revision bigint not null,
  data jsonb not null,
  updated_at timestamptz not null,
  archived_at timestamptz not null default now()
);
create index if not exists app_document_history_user_idx on public.app_document_history (user_id, revision desc);

-- 3. Rights: nobody but signed-in users, and no deletion (an account's data goes with the account).
revoke all on public.app_documents from public, anon, authenticated;
revoke all on public.app_document_history from public, anon, authenticated;
grant select, insert, update on public.app_documents to authenticated;
grant select on public.app_document_history to authenticated;

-- 4. Row-level security: each account sees and writes its own row only.
alter table public.app_documents enable row level security;
alter table public.app_document_history enable row level security;

drop policy if exists "own document: read" on public.app_documents;
drop policy if exists "own document: create" on public.app_documents;
drop policy if exists "own document: update" on public.app_documents;
drop policy if exists "own history: read" on public.app_document_history;

create policy "own document: read" on public.app_documents
  for select to authenticated using (user_id = (select auth.uid()));
create policy "own document: create" on public.app_documents
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own document: update" on public.app_documents
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own history: read" on public.app_document_history
  for select to authenticated using (user_id = (select auth.uid()));

-- 5. Before a document is replaced, its previous version goes to the history (server side, so it
-- cannot be skipped). Runs with the owner's rights to write the history, which users cannot do.
create or replace function public.archive_previous_document()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.app_document_history (user_id, schema_version, revision, data, updated_at)
  values (old.user_id, old.schema_version, old.revision, old.data, old.updated_at);
  delete from public.app_document_history
  where user_id = old.user_id
    and id not in (
      select id from public.app_document_history where user_id = old.user_id order by revision desc, id desc limit 5
    );
  return new;
end;
$$;
revoke all on function public.archive_previous_document() from public, anon, authenticated;

drop trigger if exists app_documents_archive on public.app_documents;
create trigger app_documents_archive
  before update on public.app_documents
  for each row execute function public.archive_previous_document();

-- 6. Saving: replaces the document only if the account still holds the revision the browser saw
-- (otherwise "revision_conflict": nothing is overwritten). Runs with the caller's rights, so the
-- rules of step 4 apply to it too.
create or replace function public.save_document(expected_revision bigint, new_schema_version integer, new_data jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  saved public.app_documents%rowtype;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if new_data is null or jsonb_typeof(new_data) <> 'object' then
    raise exception 'invalid_document' using errcode = '22023';
  end if;
  if octet_length(new_data::text) > 10485760 then
    raise exception 'document_too_large' using errcode = '54000';
  end if;

  if expected_revision is null then
    insert into public.app_documents (user_id, schema_version, data)
    values (uid, new_schema_version, new_data)
    on conflict (user_id) do nothing
    returning * into saved;
  else
    update public.app_documents d
    set data = new_data, schema_version = new_schema_version, revision = d.revision + 1, updated_at = now()
    where d.user_id = uid and d.revision = expected_revision
    returning * into saved;
  end if;

  if saved.user_id is null then
    raise exception 'revision_conflict' using errcode = 'P0001';
  end if;
  return jsonb_build_object('revision', saved.revision, 'updated_at', saved.updated_at);
end;
$$;
revoke all on function public.save_document(bigint, integer, jsonb) from public, anon;
grant execute on function public.save_document(bigint, integer, jsonb) to authenticated;
