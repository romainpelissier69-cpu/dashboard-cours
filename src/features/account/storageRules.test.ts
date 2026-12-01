// @vitest-environment node
// Rules of the files (docs/supabase/002-copies-storage.sql) on a real Postgres: a file sent by one account is
// visible to that account only; nobody can add, move or delete a file in another account's folder (P2-M23,
// acceptance criterion 1). What the Storage API itself enforces (size, types) is checked against the bucket.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { FILE_TYPES, MAX_FILE_BYTES } from '../../lib/schemas';
import { addUser, asUser, createPgliteFiles, createSupabaseLikeDb } from '../../test/pgliteSupabase';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const userA = { id: A, email: 'a@example.test' };
const userB = { id: B, email: 'b@example.test' };

let db: PGlite;

const photo = (bytes = 1000) => new Blob([new Uint8Array(bytes)], { type: 'image/jpeg' });

async function rowsAs(userId: string | null, sql: string, params: unknown[] = []) {
  return asUser(db, userId, (tx) => tx.query<Record<string, unknown>>(sql, params)).then((result) => result.rows);
}

async function insertAs(userId: string | null, name: string, bucket = 'copies') {
  return asUser(db, userId, (tx) => tx.query('insert into storage.objects (bucket_id, name, owner_id) values ($1, $2, $3)', [bucket, name, userId]));
}

async function allNames() {
  return (await db.query<{ name: string }>('select name from storage.objects order by name')).rows.map((r) => r.name);
}

describe('rules of the files of the copies (storage)', () => {
  beforeAll(async () => {
    db = await createSupabaseLikeDb();
  }, 30_000);

  beforeEach(async () => {
    await db.exec(`delete from storage.objects; delete from auth.users;`);
    await addUser(db, A, userA.email);
    await addUser(db, B, userB.email);
    const sent = await createPgliteFiles(db, userA).upload('c-1/p1.jpg', photo(), 'image/jpeg');
    expect(sent).toEqual({ ok: true, value: undefined });
  });

  it('creates a private bucket with the same limits as the app', async () => {
    const [bucket] = (await db.query<{ public: boolean; file_size_limit: string | number; allowed_mime_types: string[] }>(
      `select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'copies'`,
    )).rows;
    expect(bucket.public).toBe(false);
    expect(Number(bucket.file_size_limit)).toBe(MAX_FILE_BYTES);
    expect([...bucket.allowed_mime_types].sort()).toEqual([...FILE_TYPES].sort());
  });

  it('lets an account read, list and delete its own files', async () => {
    const files = createPgliteFiles(db, userA);
    expect(await rowsAs(A, 'select name from storage.objects')).toEqual([{ name: `${A}/c-1/p1.jpg` }]);
    expect(await files.list()).toMatchObject({ ok: true, value: [{ path: 'c-1/p1.jpg' }] });
    const urls = await files.signedUrls(['c-1/p1.jpg'], 600);
    expect(urls.ok && Object.keys(urls.value)).toEqual(['c-1/p1.jpg']);
    expect(await files.remove(['c-1/p1.jpg'])).toEqual({ ok: true, value: undefined });
    expect(await allNames()).toEqual([]);
  });

  it('shows a second account nothing of the first one’s files', async () => {
    expect(await rowsAs(B, 'select * from storage.objects')).toEqual([]);
    expect(await rowsAs(B, 'select * from storage.objects where name = $1', [`${A}/c-1/p1.jpg`])).toEqual([]);
    expect(await createPgliteFiles(db, userB).list()).toEqual({ ok: true, value: [] });
    // Even naming the first account's file exactly gives no address.
    const urls = await createPgliteFiles(db, userB).signedUrls([`../${A}/c-1/p1.jpg`], 600);
    expect(urls).toEqual({ ok: true, value: {} });
  });

  it('never lets a second account delete, move or overwrite the first one’s files', async () => {
    const deleted = await asUser(db, B, (tx) => tx.query(`delete from storage.objects where name like $1`, [`${A}/%`]));
    expect(deleted.affectedRows ?? 0).toBe(0);
    const moved = await asUser(db, B, (tx) => tx.query(`update storage.objects set name = $1`, [`${B}/c-1/p1.jpg`]));
    expect(moved.affectedRows ?? 0).toBe(0);
    await expect(insertAs(B, `${A}/c-1/p2.jpg`)).rejects.toThrow(/row-level security/);
    expect(await allNames()).toEqual([`${A}/c-1/p1.jpg`]);
  });

  it('lets nobody change a file in place, not even its owner (a file is sent once, then deleted)', async () => {
    const moved = await asUser(db, A, (tx) => tx.query(`update storage.objects set name = $1`, [`${A}/c-2/p1.jpg`]));
    expect(moved.affectedRows ?? 0).toBe(0);
    expect(await allNames()).toEqual([`${A}/c-1/p1.jpg`]);
  });

  it('refuses a file outside <own id>/<folder>/<file>, in another bucket, or without an account', async () => {
    for (const name of [`${A}/p.jpg`, `${A}/a/b/p.jpg`, `${B}/c-1/p.jpg`, `c-1/p.jpg`, `public/p.jpg`]) {
      await expect(insertAs(A, name), name).rejects.toThrow(/row-level security/);
    }
    await db.query(`insert into storage.buckets (id, name) values ('other', 'other') on conflict do nothing`);
    await expect(insertAs(A, `${A}/c-1/p.jpg`, 'other')).rejects.toThrow(/row-level security/);
    await expect(insertAs(null, `${A}/c-1/p.jpg`)).rejects.toThrow(/row-level security/);
    expect(await rowsAs(null, 'select * from storage.objects')).toEqual([]);
  });

  it('turns the bucket’s refusals into clear messages (too big, wrong type)', async () => {
    const files = createPgliteFiles(db, userA);
    const big = await files.upload('c-1/big.pdf', new Blob([new Uint8Array(MAX_FILE_BYTES + 1)]), 'application/pdf');
    expect(big.ok ? null : big.error.kind).toBe('file-too-large');
    const heic = await files.upload('c-1/p.heic', photo(), 'image/heic');
    expect(heic.ok ? null : heic.error.kind).toBe('file-type');
    expect(await allNames()).toEqual([`${A}/c-1/p1.jpg`]);
  });
});
