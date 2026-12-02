// @vitest-environment node
// Server rules (docs/supabase/001-app-documents.sql) on a real Postgres: a second account can neither
// read nor write anything of the first one (P2-M14, acceptance criterion 2).
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { addUser, asUser, createPgliteBackend, createSupabaseLikeDb } from '../../test/pgliteSupabase';
import { makeData, makeGrade, makeScreenTime, makeSleepLog, makeSubject } from '../../test/fixtures';
import { SCHEMA_VERSION } from '../../store/migrations';
import { toCloudData } from './cloudSync';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';

let db: PGlite;

async function save(userId: string | null, expected: number | null, data: object, version = 8) {
  return asUser(db, userId, (tx) =>
    tx.query<{ saved: { revision: number } }>('select public.save_document($1, $2, $3) as saved', [expected, version, JSON.stringify(data)]),
  ).then((result) => result.rows[0]!.saved.revision);
}

async function rowsOf(userId: string | null, sql: string, params: unknown[] = []) {
  return asUser(db, userId, (tx) => tx.query<Record<string, unknown>>(sql, params)).then((result) => result.rows);
}

async function asOwner<T extends Record<string, unknown>>(sql: string, params: unknown[] = []) {
  return (await db.query<T>(sql, params)).rows;
}

describe('row-level security of the account documents', () => {
  beforeAll(async () => {
    db = await createSupabaseLikeDb();
  }, 30_000);

  beforeEach(async () => {
    // One database for the file (starting Postgres takes a second); emptied before each test.
    await db.exec('truncate public.app_document_history, public.app_documents; delete from auth.users;');
    await addUser(db, A, 'a@example.test');
    await addUser(db, B, 'b@example.test');
    await save(A, null, { fiches: [{ id: 'secret-a' }] });
  });

  it('lets an account create and read its own document', async () => {
    const rows = await rowsOf(A, 'select user_id, revision, data from public.app_documents');
    expect(rows).toEqual([{ user_id: A, revision: 1, data: { fiches: [{ id: 'secret-a' }] } }]);
  });

  it('shows a second account nothing of the first one', async () => {
    expect(await rowsOf(B, 'select * from public.app_documents')).toEqual([]);
    expect(await rowsOf(B, 'select * from public.app_documents where user_id = $1', [A])).toEqual([]);
    await save(A, 1, { fiches: [] }); // Creates a history entry for A.
    expect(await rowsOf(B, 'select * from public.app_document_history')).toEqual([]);
    expect(await rowsOf(A, 'select revision from public.app_document_history')).toEqual([{ revision: 1 }]);
  });

  it('never lets a second account change the first one’s document', async () => {
    // Direct update: matches no visible row.
    const updated = await asUser(db, B, (tx) => tx.query(`update public.app_documents set data = '{"x":1}' where user_id = $1`, [A]));
    expect(updated.affectedRows ?? 0).toBe(0);
    // Insert in A's name: refused by the rules.
    await expect(
      asUser(db, B, (tx) => tx.query(`insert into public.app_documents (user_id, schema_version, data) values ($1, 8, '{}')`, [A])),
    ).rejects.toThrow(/row-level security/);
    // The save function only ever writes the caller's own document.
    expect(await save(B, null, { fiches: [{ id: 'b' }] })).toBe(1);
    await expect(save(B, 1, { x: 1 }).then(() => save(B, 1, { x: 2 }))).rejects.toThrow(/revision_conflict/);
    const [docA] = await asOwner<{ data: unknown; revision: number }>('select data, revision from public.app_documents where user_id = $1', [A]);
    expect(docA).toEqual({ data: { fiches: [{ id: 'secret-a' }] }, revision: 1 });
  });

  it('does not let an account give its document to another one', async () => {
    const moved = asUser(db, A, (tx) => tx.query('update public.app_documents set user_id = $1 where user_id = $2', [B, A]));
    await expect(moved).rejects.toThrow(/row-level security/);
  });

  it('lets no one delete a document or write the history directly', async () => {
    await expect(asUser(db, A, (tx) => tx.query('delete from public.app_documents'))).rejects.toThrow(/permission denied/);
    await expect(
      asUser(db, A, (tx) =>
        tx.query(`insert into public.app_document_history (user_id, schema_version, revision, data, updated_at) values ($1, 8, 9, '{}', now())`, [A]),
      ),
    ).rejects.toThrow(/permission denied/);
    await expect(asUser(db, A, (tx) => tx.query('select public.archive_previous_document()'))).rejects.toThrow(/permission denied/);
  });

  it('gives nothing to a visitor who is not signed in', async () => {
    await expect(rowsOf(null, 'select * from public.app_documents')).rejects.toThrow(/permission denied/);
    await expect(rowsOf(null, 'select * from public.app_document_history')).rejects.toThrow(/permission denied/);
    await expect(save(null, null, {})).rejects.toThrow(/permission denied/);
  });

  it('refuses a save that does not name the current revision (no silent overwrite)', async () => {
    await expect(save(A, null, { other: true })).rejects.toThrow(/revision_conflict/);
    await expect(save(A, 7, { other: true })).rejects.toThrow(/revision_conflict/);
    expect(await save(A, 1, { fiches: [] })).toBe(2);
    await expect(save(A, 1, { stale: true })).rejects.toThrow(/revision_conflict/);
    const [doc] = await asOwner<{ data: unknown }>('select data from public.app_documents where user_id = $1', [A]);
    expect(doc!.data).toEqual({ fiches: [] });
  });

  it('keeps the previous versions on the server, the last 5', async () => {
    for (let revision = 1; revision <= 7; revision += 1) await save(A, revision, { step: revision + 1 });
    const history = await rowsOf(A, 'select revision, data from public.app_document_history order by revision');
    expect(history.map((row) => row.revision)).toEqual([3, 4, 5, 6, 7]);
    expect(history[0]!.data).toEqual({ step: 3 });
  });

  it('gives the previous versions (merge base of P2-M15) to their owner only', async () => {
    await save(A, 1, { step: 2 });
    await save(A, 2, { step: 3 });
    const owner = createPgliteBackend(db, { id: A, email: 'a@example.test' });
    const other = createPgliteBackend(db, { id: B, email: 'b@example.test' });
    expect(await owner.fetchVersion(1)).toMatchObject({ ok: true, value: { revision: 1, data: { fiches: [{ id: 'secret-a' }] } } });
    expect(await owner.fetchVersion(3)).toMatchObject({ ok: true, value: { revision: 3, data: { step: 3 } } });
    expect(await owner.fetchRevision()).toEqual({ ok: true, value: 3 });
    expect(await other.fetchVersion(1)).toEqual({ ok: true, value: null });
    expect(await other.fetchRevision()).toEqual({ ok: true, value: null });
    expect(await createPgliteBackend(db, null).fetchVersion(1)).toMatchObject({ ok: false, error: { kind: 'signed-out' } });
  });

  it('keeps the private « Cycle et suivi » data of an account out of another account’s reach (P2-M10)', async () => {
    // A's real app document, module on, with fictitious grades, nights and screen times.
    const tracked = toCloudData(
      makeData({
        subjects: [makeSubject()],
        grades: [makeGrade({ title: 'Note privée de A' })],
        sleepLogs: [makeSleepLog()],
        screenTimeLogs: [makeScreenTime()],
        settings: { ...makeData().settings, cycleTracking: true },
      }),
    );
    const owner = createPgliteBackend(db, { id: A, email: 'a@example.test' });
    const other = createPgliteBackend(db, { id: B, email: 'b@example.test' });
    expect(await owner.saveDocument({ expectedRevision: 1, schemaVersion: SCHEMA_VERSION, data: tracked })).toMatchObject({ ok: true });
    expect(await owner.fetchDocument()).toMatchObject({ ok: true, value: { data: { grades: tracked.grades, sleepLogs: tracked.sleepLogs } } });
    // B reads nothing of A (its own document does not exist yet), even by naming A.
    expect(await other.fetchDocument()).toEqual({ ok: true, value: null });
    expect(await rowsOf(B, `select data->'sleepLogs' as nights from public.app_documents where user_id = $1`, [A])).toEqual([]);
    expect(await rowsOf(B, `select data from public.app_document_history where user_id = $1`, [A])).toEqual([]);
    // B cannot write into A's collections either: B's save only ever creates B's own document.
    const updated = await asUser(db, B, (tx) =>
      tx.query(`update public.app_documents set data = jsonb_set(data, '{grades}', '[]') where user_id = $1`, [A]),
    );
    expect(updated.affectedRows ?? 0).toBe(0);
    expect(await other.saveDocument({ expectedRevision: null, schemaVersion: SCHEMA_VERSION, data: toCloudData(makeData()) })).toMatchObject({ ok: true });
    const [docA] = await asOwner<{ data: { grades: unknown; settings: { cycleTracking?: boolean } } }>('select data from public.app_documents where user_id = $1', [A]);
    expect(docA!.data.grades).toEqual(tracked.grades);
    expect(docA!.data.settings.cycleTracking).toBe(true);
    // B's own document has the module off and empty collections: the setting belongs to each account.
    const own = await other.fetchDocument();
    expect(own).toMatchObject({ ok: true, value: { data: { grades: [], sleepLogs: [], screenTimeLogs: [] } } });
    expect(own.ok && own.value ? (own.value.data as { settings: { cycleTracking?: boolean } }).settings.cycleTracking : 'none').toBeUndefined();
  });

  it('refuses content that is not an object', async () => {
    await expect(save(B, null, [] as unknown as object)).rejects.toThrow(/invalid_document/);
  });

  it('deletes the document and its history with the account', async () => {
    await save(A, 1, { fiches: [] });
    await db.query('delete from auth.users where id = $1', [A]);
    expect(await asOwner('select * from public.app_documents')).toEqual([]);
    expect(await asOwner('select * from public.app_document_history')).toEqual([]);
  });

  it('can be run a second time on the same project', async () => {
    const { readFileSync } = await import('node:fs');
    const { SCHEMA_SQL_PATH } = await import('../../test/pgliteSupabase');
    await db.exec(readFileSync(SCHEMA_SQL_PATH, 'utf8'));
    expect(await rowsOf(B, 'select * from public.app_documents')).toEqual([]);
    expect(await rowsOf(A, 'select revision from public.app_documents')).toEqual([{ revision: 1 }]);
  });
});
