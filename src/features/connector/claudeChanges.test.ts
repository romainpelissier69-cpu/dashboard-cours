// @vitest-environment node
// Rules of the journal of Claude's changes (docs/supabase/003-claude-changes.sql) on a real Postgres: an account
// reads its own lines only; only a token of an OAuth client adds a line, for its own account and client; nobody
// changes or deletes a line; the last 200 lines are kept (P2-M24).
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { addUser, asUser, createSupabaseLikeDb } from '../../test/pgliteSupabase';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const CLAUDE = { client_id: 'claude-client' };

let db: PGlite;

const add = (userId: string | null, claims: Record<string, unknown>, values: { user?: string; client?: string; summary?: string } = {}) =>
  asUser(
    db,
    userId,
    (tx) =>
      tx.query(
        `insert into public.claude_changes (user_id, client_id, summary, revision_before, revision_after)
         values (coalesce($1::uuid, auth.uid()), coalesce($2, auth.jwt() ->> 'client_id'), $3, 1, 2)`,
        [values.user ?? null, values.client ?? null, values.summary ?? '1 fiche mise à jour'],
      ),
    claims,
  );

const rowsAs = (userId: string | null, sql: string) => asUser(db, userId, (tx) => tx.query<Record<string, unknown>>(sql)).then((r) => r.rows);

describe('journal of Claude’s changes (script 003)', () => {
  beforeAll(async () => {
    db = await createSupabaseLikeDb();
  }, 30_000);

  beforeEach(async () => {
    await db.exec('delete from public.claude_changes; delete from auth.users;');
    await addUser(db, A, 'a@example.test');
    await addUser(db, B, 'b@example.test');
  });

  it('lets Claude add a line for the signed-in account, with the client of its token', async () => {
    await add(A, CLAUDE);
    expect(await rowsAs(A, 'select user_id, client_id, summary, revision_before, revision_after from public.claude_changes')).toEqual([
      { user_id: A, client_id: 'claude-client', summary: '1 fiche mise à jour', revision_before: 1, revision_after: 2 },
    ]);
  });

  it('refuses a line from a session of the app (no client_id), for another account, or under another client', async () => {
    await expect(add(A, {})).rejects.toThrow(/row-level security/);
    await expect(add(A, CLAUDE, { user: B })).rejects.toThrow(/row-level security/);
    await expect(add(A, CLAUDE, { client: 'other-client' })).rejects.toThrow(/row-level security/);
    await expect(add(null, CLAUDE)).rejects.toThrow(/permission denied/);
    await expect(add(A, CLAUDE, { summary: '' })).rejects.toThrow(/check constraint/);
    expect((await db.query('select * from public.claude_changes')).rows).toEqual([]);
  });

  it('shows each account its own lines only, and nothing without a connection', async () => {
    await add(A, CLAUDE, { summary: 'ligne de A' });
    await add(B, CLAUDE, { summary: 'ligne de B' });
    expect(await rowsAs(A, 'select summary from public.claude_changes')).toEqual([{ summary: 'ligne de A' }]);
    expect(await rowsAs(B, 'select summary from public.claude_changes')).toEqual([{ summary: 'ligne de B' }]);
    await expect(rowsAs(null, 'select summary from public.claude_changes')).rejects.toThrow(/permission denied/);
  });

  it('lets nobody change or delete a line', async () => {
    await add(A, CLAUDE);
    await expect(asUser(db, A, (tx) => tx.query(`update public.claude_changes set summary = 'x'`), CLAUDE)).rejects.toThrow(/permission denied/);
    await expect(asUser(db, A, (tx) => tx.query('delete from public.claude_changes'), CLAUDE)).rejects.toThrow(/permission denied/);
    expect((await db.query('select summary from public.claude_changes')).rows).toEqual([{ summary: '1 fiche mise à jour' }]);
  });

  it('keeps the last 200 lines of an account', async () => {
    await add(B, CLAUDE, { summary: 'ligne de B' });
    for (let index = 0; index < 205; index += 1) await add(A, CLAUDE, { summary: `ligne ${index}` });
    const rows = await rowsAs(A, 'select summary from public.claude_changes order by id');
    expect(rows).toHaveLength(200);
    expect(rows[0]).toEqual({ summary: 'ligne 5' });
    expect(await rowsAs(B, 'select summary from public.claude_changes')).toEqual([{ summary: 'ligne de B' }]);
  });
});
