-- Dashboard Cours — private files of the copies (P2-M23, conception §5.6).
-- Photos and PDF of the scanned copies, practice exams and reference copies: one private bucket, one folder
-- per account (<account id>/<copy folder>/<file>), readable, addable and deletable by its owner only.
-- Run once in the Supabase SQL editor of each project (dashboard-cours-dev first, then dashboard-cours),
-- after 001-app-documents.sql. Safe to run again: it only creates what is missing and resets the rules below.
-- Tested automatically by src/features/account/storageRules.test.ts (two accounts, nothing shared).

-- 1. The bucket: private (no public link ever), 10 MB per file at most, photos and PDF only.
-- Same values as MAX_FILE_BYTES and FILE_TYPES in src/lib/schemas.ts (checked by the test).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('copies', 'copies', false, 10485760, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2. Rules on the files (storage.objects already has row-level security in every Supabase project).
-- An account only sees, adds and deletes files whose first folder is its own id. No rule allows a change
-- in place (rename, move, overwrite): a file is sent once and deleted when its copy goes.
drop policy if exists "copies: read own files" on storage.objects;
drop policy if exists "copies: add own files" on storage.objects;
drop policy if exists "copies: delete own files" on storage.objects;

create policy "copies: read own files" on storage.objects
  for select to authenticated
  using (bucket_id = 'copies' and (storage.foldername(name))[1] = (select auth.uid()::text));

-- Exactly <account id>/<copy folder>/<file>: nothing at the root of the account's folder, nothing deeper.
create policy "copies: add own files" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'copies'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
    and array_length(storage.foldername(name), 1) = 2
  );

create policy "copies: delete own files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'copies' and (storage.foldername(name))[1] = (select auth.uid()::text));
