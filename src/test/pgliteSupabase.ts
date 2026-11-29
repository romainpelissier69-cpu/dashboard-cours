// A real Postgres (PGlite, in memory) dressed like a Supabase project, to test the server rules of
// docs/supabase/001-app-documents.sql without any account, network or Docker. Test code only.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PGlite, type Transaction } from '@electric-sql/pglite';
import { classifyError, cloudError, type CloudBackend, type CloudUser } from '../features/account/cloudBackend';
import { parisDateTime, toCloudData, type RemoteDocument } from '../features/account/cloudSync';

// Tests run from the repository root (import.meta.url is not a file address under jsdom).
export const SCHEMA_SQL_PATH = resolve(process.cwd(), 'docs/supabase/001-app-documents.sql');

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
  grant usage on schema auth to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  -- Supabase grants every new table and function of "public" to anon and authenticated by default:
  -- the script must take these rights back itself.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`;

export async function createSupabaseLikeDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SUPABASE_BASE);
  await db.exec(readFileSync(SCHEMA_SQL_PATH, 'utf8'));
  return db;
}

export async function addUser(db: PGlite, id: string, email: string): Promise<CloudUser> {
  await db.query('insert into auth.users (id, email) values ($1, $2)', [id, email]);
  return { id, email };
}

/** Runs `work` as PostgREST would for a request: role `authenticated` (or `anon`) and the user's claims. */
export async function asUser<T>(db: PGlite, userId: string | null, work: (tx: Transaction) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${userId ? 'authenticated' : 'anon'}`);
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [userId ? JSON.stringify({ sub: userId, role: 'authenticated' }) : '']);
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

/** The online service of the app, backed by this database for `user` (sign-in is not simulated). */
export function createPgliteBackend(db: PGlite, user: CloudUser | null): CloudBackend {
  return {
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
