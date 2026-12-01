// @vitest-environment node
// Deleting a copy deletes its online files (P2-M23, acceptance criterion 2), on the simulated storage of
// src/test/pgliteSupabase.ts (the rules of docs/supabase/002-copies-storage.sql apply).
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import type { Copy, FileRef } from '../../lib/schemas';
import { makeCopy, makeData } from '../../test/fixtures';
import { addUser, createPgliteFiles, createSupabaseLikeDb } from '../../test/pgliteSupabase';
import * as ops from '../../store/operations';
import {
  droppedObjects,
  dueDeletions,
  enqueue,
  FILES_SWEEP_KEY,
  FILES_TO_DELETE_KEY,
  ORPHAN_MIN_AGE_MS,
  orphanObjects,
  readQueue,
  referencedObjects,
  runFileCleanup,
  UNDO_GRACE_MS,
  writeQueue,
} from './fileCleanup';
import { cleanupAllowed } from './fileCleanupRuntime';

class MemoryStorage {
  private items = new Map<string, string>();
  get length() {
    return this.items.size;
  }
  key(index: number) {
    return [...this.items.keys()][index] ?? null;
  }
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.items.set(key, value);
  }
  removeItem(key: string) {
    this.items.delete(key);
  }
  clear() {
    this.items.clear();
  }
}

const A = '00000000-0000-4000-8000-00000000000a';
const userA = { id: A, email: 'a@example.test' };
const photo = (path: string): FileRef => ({ path, name: 'IMG.jpg', type: 'image/jpeg', size: 1000, thumb: true });
const pdf = (path: string): FileRef => ({ path, name: 'sujet.pdf', type: 'application/pdf', size: 2000 });

describe('files to delete (pure)', () => {
  const copies: Copy[] = [makeCopy({ files: [photo('c-1/p1.jpg'), pdf('c-1/s.pdf')] }), makeCopy({ id: 'c2', files: [photo('c-2/p1.jpg')] })];

  it('lists every object a copy uses, previews included', () => {
    expect([...referencedObjects(copies)]).toEqual(['c-1/p1.jpg', 'c-1/p1.thumb.jpg', 'c-1/s.pdf', 'c-2/p1.jpg', 'c-2/p1.thumb.jpg']);
  });

  it('finds the files a deletion or a removed file leaves unused', () => {
    expect(droppedObjects(copies, copies.slice(1))).toEqual(['c-1/p1.jpg', 'c-1/p1.thumb.jpg', 'c-1/s.pdf']);
    expect(droppedObjects(copies, [makeCopy({ files: [pdf('c-1/s.pdf')] }), copies[1]])).toEqual(['c-1/p1.jpg', 'c-1/p1.thumb.jpg']);
    expect(droppedObjects(copies, copies)).toEqual([]);
  });

  it('waits for the time to undo, and forgets a file used again', () => {
    const queue = enqueue(enqueue([], ['a/1.jpg', 'b/1.jpg'], 1000), ['a/1.jpg'], 5000);
    expect(queue).toEqual([{ path: 'a/1.jpg', since: 1000 }, { path: 'b/1.jpg', since: 1000 }]);
    expect(dueDeletions(queue, new Set(), 1000 + UNDO_GRACE_MS - 1)).toEqual({ due: [], waiting: queue });
    expect(dueDeletions(queue, new Set(['b/1.jpg']), 1000 + UNDO_GRACE_MS)).toEqual({ due: ['a/1.jpg'], waiting: [] });
  });

  it('sweeps only the unused files older than a day', () => {
    const now = Date.parse('2026-12-02T12:00:00Z');
    const old = new Date(now - ORPHAN_MIN_AGE_MS).toISOString();
    const recent = new Date(now - ORPHAN_MIN_AGE_MS + 60_000).toISOString();
    const objects = [
      { path: 'c-1/p1.jpg', createdAt: old },
      { path: 'gone/p1.jpg', createdAt: old },
      { path: 'sending/p1.jpg', createdAt: recent },
      { path: 'weird/p1.jpg', createdAt: 'pas une date' },
    ];
    expect(orphanObjects(objects, referencedObjects(copies), now)).toEqual(['gone/p1.jpg']);
  });

  it('reads a damaged queue as empty and removes the key once empty', () => {
    const storage = new MemoryStorage() as unknown as Storage;
    storage.setItem(FILES_TO_DELETE_KEY, '{oops');
    expect(readQueue(storage)).toEqual([]);
    writeQueue(storage, [{ path: 'a/1.jpg', since: 1 }]);
    expect(readQueue(storage)).toEqual([{ path: 'a/1.jpg', since: 1 }]);
    writeQueue(storage, []);
    expect(storage.getItem(FILES_TO_DELETE_KEY)).toBeNull();
  });

  it('deletes only when this browser’s deletions have reached its own account', () => {
    const link = { userId: A, email: 'a@example.test', revision: 3, fingerprint: 'x', syncedAt: '2026-12-01 20:00' };
    expect(cleanupAllowed(link, 'idle', A)).toEqual({ queue: true, sweep: true });
    for (const phase of ['pending', 'syncing', 'offline', 'conflicts', 'confirm', 'paused', 'error'] as const) {
      expect(cleanupAllowed(link, phase, A), phase).toEqual({ queue: false, sweep: false });
    }
    expect(cleanupAllowed(link, 'idle', 'another-account')).toEqual({ queue: false, sweep: false });
    // Not linked: only what this browser queued itself, never a sweep of the account.
    expect(cleanupAllowed(null, 'off', A)).toEqual({ queue: true, sweep: false });
  });
});

describe('deleting a copy deletes its files (simulated storage)', () => {
  let db: PGlite;
  const names = async () => (await db.query<{ name: string }>('select name from storage.objects order by name')).rows.map((r) => r.name.slice(A.length + 1));

  beforeAll(async () => {
    db = await createSupabaseLikeDb();
  }, 30_000);

  beforeEach(async () => {
    await db.exec('delete from storage.objects; delete from auth.users;');
    await addUser(db, A, userA.email);
    const files = createPgliteFiles(db, userA);
    for (const path of ['c-1/p1.jpg', 'c-1/p1.thumb.jpg', 'c-1/s.pdf', 'c-2/p1.jpg', 'c-2/p1.thumb.jpg']) {
      await files.upload(path, new Blob([new Uint8Array(10)]), path.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
    }
  });

  const start = makeData({ copies: [makeCopy({ files: [photo('c-1/p1.jpg'), pdf('c-1/s.pdf')] }), makeCopy({ id: 'c2', files: [photo('c-2/p1.jpg')] })] });

  it('deletes the files of a deleted copy once the time to undo has passed', async () => {
    const storage = new MemoryStorage() as unknown as Storage;
    storage.setItem(FILES_SWEEP_KEY, String(Date.now()));
    const after = ops.deleteCopy(start, 'copie-1');
    const now = Date.now();
    writeQueue(storage, enqueue(readQueue(storage), droppedObjects(start.copies, after.copies), now));
    const files = createPgliteFiles(db, userA);

    const early = await runFileCleanup({ files, storage, getCopies: () => after.copies, now: now + 1000 });
    expect(early.deleted).toBe(0);
    expect(await names()).toHaveLength(5);

    const report = await runFileCleanup({ files, storage, getCopies: () => after.copies, now: now + UNDO_GRACE_MS });
    expect(report.deleted).toBe(3);
    expect(await names()).toEqual(['c-2/p1.jpg', 'c-2/p1.thumb.jpg']);
    expect(readQueue(storage)).toEqual([]);
  });

  it('keeps the files of a copy brought back by « Annuler »', async () => {
    const storage = new MemoryStorage() as unknown as Storage;
    storage.setItem(FILES_SWEEP_KEY, String(Date.now()));
    const now = Date.now();
    writeQueue(storage, enqueue([], droppedObjects(start.copies, ops.deleteCopy(start, 'copie-1').copies), now));
    const report = await runFileCleanup({ files: createPgliteFiles(db, userA), storage, getCopies: () => start.copies, now: now + UNDO_GRACE_MS });
    expect(report.deleted).toBe(0);
    expect(await names()).toHaveLength(5);
    expect(readQueue(storage)).toEqual([]);
  });

  it('sweeps, once a day, the old files a copy deleted on another device left behind', async () => {
    const storage = new MemoryStorage() as unknown as Storage;
    const onlyC2 = ops.deleteCopy(start, 'copie-1').copies;
    const files = createPgliteFiles(db, userA);
    // Sent less than a day ago: maybe still being attached on another device.
    expect((await runFileCleanup({ files, storage, getCopies: () => onlyC2, now: Date.now() })).deleted).toBe(0);
    expect(await names()).toHaveLength(5);
    // A day later (the sweep ran today: nothing before tomorrow, then the old orphans go).
    expect((await runFileCleanup({ files, storage, getCopies: () => onlyC2, now: Date.now() + 1000 })).swept).toBe(false);
    const later = await runFileCleanup({ files, storage, getCopies: () => onlyC2, now: Date.now() + ORPHAN_MIN_AGE_MS + 60_000 });
    expect(later).toEqual({ deleted: 3, swept: true });
    expect(await names()).toEqual(['c-2/p1.jpg', 'c-2/p1.thumb.jpg']);
  });

  it('never sweeps when asked not to (browser not linked to the account)', async () => {
    const storage = new MemoryStorage() as unknown as Storage;
    const report = await runFileCleanup({ files: createPgliteFiles(db, userA), storage, getCopies: () => [], now: Date.now() + 2 * ORPHAN_MIN_AGE_MS, sweep: false });
    expect(report).toEqual({ deleted: 0, swept: false });
    expect(await names()).toHaveLength(5);
  });
});
