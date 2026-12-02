// A real Postgres (PGlite, in memory) dressed like a Supabase project, to test the server rules of
// docs/supabase/001-app-documents.sql and 002-copies-storage.sql without any account, network or Docker.
// Test code only. Files: the `storage` schema is reproduced (tables, `storage.foldername`, row-level security
// on) and the Storage API is simulated (it checks the bucket's size and types, then writes the row with the
// user's rights, as the real API does); the bytes of the files are not kept.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PGlite, type Transaction } from '@electric-sql/pglite';
import { classifyError, cloudError, type CloudBackend, type CloudUser, type FileStore } from '../features/account/cloudBackend';
import { parisDateTime, toCloudData, type RemoteDocument } from '../features/account/cloudSync';
import { StoreError, type ConnectorStore } from '../features/connector/connectorTools';

// Tests run from the repository root (import.meta.url is not a file address under jsdom).
export const SCHEMA_SQL_PATH = resolve(process.cwd(), 'docs/supabase/001-app-documents.sql');
export const STORAGE_SQL_PATH = resolve(process.cwd(), 'docs/supabase/002-copies-storage.sql');
export const CLAUDE_SQL_PATH = resolve(process.cwd(), 'docs/supabase/003-claude-changes.sql');

/** What a Supabase project already has before our script runs: roles, `auth.users`, `auth.uid()`. */
const SUPABASE_BASE = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  -- Same definition as Supabase: the user id comes from the JWT claims of the request.
  create function auth.uid() returns uuid language sql stable as $$
    select coalesce(
      nullif(current_setting('request.jwt.claim.sub', true), ''),
      (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
    )::uuid
  $$;
  -- Same definition as Supabase: every claim of the request's JWT (P2-M24 reads client_id there).
  create function auth.jwt() returns jsonb language sql stable as $$
    select coalesce(nullif(current_setting('request.jwt.claim', true), ''), nullif(current_setting('request.jwt.claims', true), ''))::jsonb
  $$;
  grant usage on schema auth to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant execute on function auth.jwt() to anon, authenticated;
  -- Supabase grants every new table and function of "public" to anon and authenticated by default:
  -- the script must take these rights back itself.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;

  -- Storage, as in a Supabase project: the tables of the Storage API, row-level security on, and the full
  -- table rights given to anon and authenticated (only the rules of the script decide what they may do).
  create schema storage;
  create table storage.buckets (
    id text primary key,
    name text not null unique,
    owner uuid,
    public boolean default false,
    file_size_limit bigint,
    allowed_mime_types text[],
    created_at timestamptz default now(),
    updated_at timestamptz default now()
  );
  create table storage.objects (
    id uuid primary key default gen_random_uuid(),
    bucket_id text references storage.buckets (id),
    name text,
    owner uuid,
    owner_id text,
    created_at timestamptz default now(),
    updated_at timestamptz default now(),
    last_accessed_at timestamptz default now(),
    metadata jsonb,
    path_tokens text[] generated always as (string_to_array(name, '/')) stored,
    version text,
    user_metadata jsonb,
    unique (bucket_id, name)
  );
  alter table storage.buckets enable row level security;
  alter table storage.objects enable row level security;
  -- Same definition as Supabase: the folders of a path, without the file name.
  create function storage.foldername(name text) returns text[] language plpgsql as $$
  declare _parts text[];
  begin
    select string_to_array(name, '/') into _parts;
    return _parts[1 : array_length(_parts, 1) - 1];
  end
  $$;
  grant usage on schema storage to anon, authenticated;
  grant all on storage.buckets, storage.objects to anon, authenticated;
  grant execute on function storage.foldername(text) to anon, authenticated;
`;

export async function createSupabaseLikeDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SUPABASE_BASE);
  await db.exec(readFileSync(SCHEMA_SQL_PATH, 'utf8'));
  await db.exec(readFileSync(STORAGE_SQL_PATH, 'utf8'));
  await db.exec(readFileSync(CLAUDE_SQL_PATH, 'utf8'));
  return db;
}

export async function addUser(db: PGlite, id: string, email: string): Promise<CloudUser> {
  await db.query('insert into auth.users (id, email) values ($1, $2)', [id, email]);
  return { id, email };
}

/**
 * Runs `work` as PostgREST would for a request: role `authenticated` (or `anon`) and the user's claims
 * (`claims` adds some, e.g. the `client_id` of a token issued to an OAuth client, P2-M24).
 */
export async function asUser<T>(db: PGlite, userId: string | null, work: (tx: Transaction) => Promise<T>, claims: Record<string, unknown> = {}): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${userId ? 'authenticated' : 'anon'}`);
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [userId ? JSON.stringify({ sub: userId, role: 'authenticated', ...claims }) : '']);
    return work(tx);
  });
}

type Row = { schema_version: number; revision: number | string; updated_at: Date | string; data: unknown };

function iso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

function toDocument(row: Row): RemoteDocument {
  return { schemaVersion: Number(row.schema_version), revision: Number(row.revision), updatedAt: parisDateTime(iso(row.updated_at)), data: row.data };
}

type Bucket = { file_size_limit: number | string | null; allowed_mime_types: string[] | null };

/** What the Storage API answers when the bucket refuses a file. */
function storageRefusal(status: string, error: string, message: string) {
  return Object.assign(new Error(message), { statusCode: status, error });
}

/**
 * The Storage API for `user`, on this database: the bucket's limits are checked as the API does (with its own
 * rights), then every read, write and deletion runs with the user's rights, so the rules of 002 apply.
 */
export function createPgliteFiles(db: PGlite, user: CloudUser | null, bucketId = 'copies'): FileStore {
  const fail = (error: unknown) => ({ ok: false as const, error: classifyError(error) });
  const signedOut = { ok: false as const, error: cloudError('signed-out') };
  return {
    async upload(path, body, contentType) {
      if (!user) return signedOut;
      try {
        const bucket = (await db.query<Bucket>('select file_size_limit, allowed_mime_types from storage.buckets where id = $1', [bucketId])).rows[0];
        if (!bucket) throw storageRefusal('404', 'Bucket not found', 'Bucket not found');
        if (bucket.file_size_limit !== null && body.size > Number(bucket.file_size_limit))
          throw storageRefusal('413', 'Payload too large', 'The object exceeded the maximum allowed size');
        if (bucket.allowed_mime_types && !bucket.allowed_mime_types.includes(contentType))
          throw storageRefusal('415', 'invalid_mime_type', `mime type ${contentType} is not supported`);
        await asUser(db, user.id, (tx) =>
          tx.query('insert into storage.objects (bucket_id, name, owner_id, metadata) values ($1, $2, $3, $4)', [
            bucketId,
            `${user.id}/${path}`,
            user.id,
            JSON.stringify({ size: body.size, mimetype: contentType }),
          ]),
        );
        return { ok: true, value: undefined };
      } catch (error) {
        return fail(error);
      }
    },
    async signedUrls(paths, expiresInSeconds) {
      if (!user) return signedOut;
      try {
        const names = paths.map((p) => `${user.id}/${p}`);
        const { rows } = await asUser(db, user.id, (tx) =>
          tx.query<{ name: string }>('select name from storage.objects where bucket_id = $1 and name = any($2)', [bucketId, names]),
        );
        const urls: Record<string, string> = {};
        for (const row of rows) urls[row.name.slice(user.id.length + 1)] = `https://storage.test/sign/${bucketId}/${row.name}?expires=${expiresInSeconds}`;
        return { ok: true, value: urls };
      } catch (error) {
        return fail(error);
      }
    },
    async remove(paths) {
      if (!user) return signedOut;
      try {
        await asUser(db, user.id, (tx) =>
          tx.query('delete from storage.objects where bucket_id = $1 and name = any($2)', [bucketId, paths.map((p) => `${user.id}/${p}`)]),
        );
        return { ok: true, value: undefined };
      } catch (error) {
        return fail(error);
      }
    },
    async list() {
      if (!user) return signedOut;
      try {
        const { rows } = await asUser(db, user.id, (tx) =>
          tx.query<{ name: string; created_at: Date | string }>('select name, created_at from storage.objects where bucket_id = $1 order by name', [bucketId]),
        );
        return { ok: true, value: rows.map((row) => ({ path: row.name.slice(user.id.length + 1), createdAt: iso(row.created_at) })) };
      } catch (error) {
        return fail(error);
      }
    },
  };
}

/** The online service of the app, backed by this database for `user` (sign-in is not simulated). */
export function createPgliteBackend(db: PGlite, user: CloudUser | null): CloudBackend {
  return {
    files: createPgliteFiles(db, user),
    getUser: async () => user,
    onUserChange: () => () => undefined,
    sendCode: async () => ({ ok: true, value: undefined }),
    verifyCode: async () => (user ? { ok: true, value: user } : { ok: false, error: cloudError('bad-code') }),
    signOut: async () => undefined,
    async fetchDocument() {
      if (!user) return { ok: false, error: cloudError('signed-out') };
      try {
        const { rows } = await asUser(db, user.id, (tx) =>
          tx.query<Row>('select schema_version, revision, updated_at, data from public.app_documents where user_id = $1', [user.id]),
        );
        const row = rows[0];
        return { ok: true, value: row ? toDocument(row) : null };
      } catch (error) {
        return { ok: false, error: classifyError(error) };
      }
    },
    async fetchRevision() {
      if (!user) return { ok: false, error: cloudError('signed-out') };
      try {
        const { rows } = await asUser(db, user.id, (tx) => tx.query<{ revision: number | string }>('select revision from public.app_documents where user_id = $1', [user.id]));
        return { ok: true, value: rows[0] ? Number(rows[0].revision) : null };
      } catch (error) {
        return { ok: false, error: classifyError(error) };
      }
    },
    async fetchVersion(revision) {
      if (!user) return { ok: false, error: cloudError('signed-out') };
      try {
        // The same two reads as the real client: the current document, then the history (rules of the server apply).
        const { rows } = await asUser(db, user.id, async (tx) => {
          const current = await tx.query<Row>('select schema_version, revision, updated_at, data from public.app_documents where user_id = $1 and revision = $2', [user.id, revision]);
          if (current.rows.length) return current;
          return tx.query<Row>(
            'select schema_version, revision, updated_at, data from public.app_document_history where user_id = $1 and revision = $2 order by id desc limit 1',
            [user.id, revision],
          );
        });
        const row = rows[0];
        return { ok: true, value: row ? toDocument(row) : null };
      } catch (error) {
        return { ok: false, error: classifyError(error) };
      }
    },
    async saveDocument({ expectedRevision, schemaVersion, data }) {
      if (!user) return { ok: false, error: cloudError('signed-out') };
      try {
        const { rows } = await asUser(db, user.id, (tx) =>
          tx.query<{ saved: { revision: number; updated_at: string } }>('select public.save_document($1, $2, $3) as saved', [
            expectedRevision,
            schemaVersion,
            JSON.stringify(toCloudData(data)),
          ]),
        );
        const saved = rows[0]!.saved;
        return { ok: true, value: { revision: Number(saved.revision), updatedAt: parisDateTime(saved.updated_at) } };
      } catch (error) {
        return { ok: false, error: classifyError(error) };
      }
    },
  };
}

/**
 * The connector's view of `userId`'s account on this database (P2-M24), as the Edge Function has it with the
 * user's token: every read and write runs with the user's rights and the `client_id` claim of an OAuth token
 * (`null`: a token without it, like a session of the app). File bytes are not kept: a readable file
 * gives a few placeholder bytes, with its type.
 */
export function createPgliteConnectorStore(db: PGlite, userId: string, clientId: string | null = 'claude-test'): ConnectorStore {
  const claims = clientId ? { client_id: clientId } : {};
  const as = <T>(work: (tx: Transaction) => Promise<T>) => asUser(db, userId, work, claims);
  return {
    async readDocument() {
      const { rows } = await as((tx) => tx.query<Row>('select schema_version, revision, updated_at, data from public.app_documents where user_id = $1', [userId]));
      return rows[0] ? toDocument(rows[0]) : null;
    },
    async saveDocument(expectedRevision, schemaVersion, data) {
      try {
        const { rows } = await as((tx) =>
          tx.query<{ saved: { revision: number } }>('select public.save_document($1, $2, $3) as saved', [expectedRevision, schemaVersion, JSON.stringify(toCloudData(data))]),
        );
        return { revision: Number(rows[0]!.saved.revision) };
      } catch (error) {
        if (String(error).includes('revision_conflict')) throw new StoreError('conflict', 'Le compte a changé entre-temps.');
        throw new StoreError('unavailable', String(error));
      }
    },
    async logChange(entry) {
      await as((tx) =>
        tx.query('insert into public.claude_changes (summary, note, revision_before, revision_after) values ($1, $2, $3, $4)', [
          entry.summary,
          entry.note ?? null,
          entry.revisionBefore,
          entry.revisionAfter,
        ]),
      );
    },
    async readFile(path) {
      const { rows } = await as((tx) =>
        tx.query<{ metadata: { size?: number; mimetype?: string } | null }>('select metadata from storage.objects where bucket_id = $1 and name = $2', ['copies', `${userId}/${path}`]),
      );
      const row = rows[0];
      return row ? { bytes: new Uint8Array(Math.min(row.metadata?.size ?? 3, 64)).fill(7), type: row.metadata?.mimetype ?? '' } : null;
    },
  };
}
