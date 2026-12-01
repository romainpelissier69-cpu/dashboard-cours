// Deletion of the online files of the copies (P2-M23). A file goes once nothing in the data uses it any more:
// - a copy (or one of its files) deleted here: its files wait {@link UNDO_GRACE_MS} (« Annuler » brings the
//   copy back with its files), then are deleted, once this browser's deletion has reached the account;
// - deleted on another device, or a queue lost here: the daily sweep deletes the files nobody uses, if they
//   are older than {@link ORPHAN_MIN_AGE_MS} (a file being sent from another device is never touched).
// The list of files to delete lives in its own key, outside the store and the exports. Pure, except `runFileCleanup`.
import type { Copy } from '../../lib/schemas';
import type { FileStore, StoredObject } from '../account/cloudBackend';
import { objectsOf } from './copies';

/** Files waiting to be deleted (this browser only). */
export const FILES_TO_DELETE_KEY = 'dashboard-cours:files-to-delete';
/** Time of the last sweep of the orphan files (this browser only). */
export const FILES_SWEEP_KEY = 'dashboard-cours:files-sweep';
/** Time left to undo a deletion before its files go. */
export const UNDO_GRACE_MS = 60_000;
/** A file nobody uses is deleted by the sweep only once it is this old. */
export const ORPHAN_MIN_AGE_MS = 24 * 60 * 60 * 1000;
export const SWEEP_EVERY_MS = 24 * 60 * 60 * 1000;

export type PendingDeletion = { path: string; since: number };

/** Every online object (file or preview) the copies use. */
export function referencedObjects(copies: readonly Copy[]): Set<string> {
  const paths = new Set<string>();
  for (const copy of copies) for (const file of copy.files ?? []) for (const path of objectsOf(file)) paths.add(path);
  return paths;
}

/** The objects used before a change and no longer after it. */
export function droppedObjects(before: readonly Copy[], after: readonly Copy[]): string[] {
  if (before === after) return [];
  const kept = referencedObjects(after);
  return [...referencedObjects(before)].filter((path) => !kept.has(path));
}

export function enqueue(queue: readonly PendingDeletion[], paths: readonly string[], now: number): PendingDeletion[] {
  const known = new Set(queue.map((entry) => entry.path));
  return [...queue, ...paths.filter((path) => !known.has(path)).map((path) => ({ path, since: now }))];
}

/**
 * What can be deleted now: queued for long enough and still unused. A path used again (« Annuler », or the copy
 * came back) leaves the queue without being deleted.
 */
export function dueDeletions(queue: readonly PendingDeletion[], referenced: ReadonlySet<string>, now: number): { due: string[]; waiting: PendingDeletion[] } {
  const due: string[] = [];
  const waiting: PendingDeletion[] = [];
  for (const entry of queue) {
    if (referenced.has(entry.path)) continue;
    if (now - entry.since >= UNDO_GRACE_MS) due.push(entry.path);
    else waiting.push(entry);
  }
  return { due, waiting };
}

/** Files of the account that no copy uses and that are old enough to be sure they are not being sent. */
export function orphanObjects(objects: readonly StoredObject[], referenced: ReadonlySet<string>, now: number): string[] {
  return objects
    .filter((object) => !referenced.has(object.path))
    .filter((object) => {
      const sent = Date.parse(object.createdAt);
      return Number.isFinite(sent) && now - sent >= ORPHAN_MIN_AGE_MS;
    })
    .map((object) => object.path);
}

function isPending(value: unknown): value is PendingDeletion {
  return typeof value === 'object' && value !== null && typeof (value as PendingDeletion).path === 'string' && typeof (value as PendingDeletion).since === 'number';
}

export function readQueue(storage: Storage): PendingDeletion[] {
  try {
    const value: unknown = JSON.parse(storage.getItem(FILES_TO_DELETE_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter(isPending) : [];
  } catch {
    return [];
  }
}

export function writeQueue(storage: Storage, queue: readonly PendingDeletion[]): void {
  try {
    if (queue.length === 0) storage.removeItem(FILES_TO_DELETE_KEY);
    else storage.setItem(FILES_TO_DELETE_KEY, JSON.stringify(queue));
  } catch {
    // Storage full: the sweep will find these files later.
  }
}

function lastSweep(storage: Storage): number {
  const value = Number(storage.getItem(FILES_SWEEP_KEY));
  return Number.isFinite(value) ? value : 0;
}

export type CleanupInput = {
  files: FileStore;
  storage: Storage;
  /** The copies of this browser, read when the cleanup runs. */
  getCopies: () => readonly Copy[];
  now: number;
  /** False: only the queue is handled (this browser may not know every copy of the account). Default true. */
  sweep?: boolean;
};

export type CleanupReport = { deleted: number; swept: boolean };

/**
 * Deletes the queued files that are due, then, once a day, the orphan files of the account. The caller makes
 * sure this browser's deletions have reached the account (synchronised, no conflict waiting).
 */
export async function runFileCleanup({ files, storage, getCopies, now, sweep = true }: CleanupInput): Promise<CleanupReport> {
  let deleted = 0;
  const { due } = dueDeletions(readQueue(storage), referencedObjects(getCopies()), now);
  let gone = new Set<string>();
  if (due.length) {
    const removed = await files.remove(due);
    // What failed stays queued for the next time.
    if (removed.ok) {
      gone = new Set(due);
      deleted += due.length;
    }
  }
  // Read again: a deletion may have been queued meanwhile, or a copy brought back (« Annuler »).
  const used = referencedObjects(getCopies());
  writeQueue(storage, readQueue(storage).filter((entry) => !gone.has(entry.path) && !used.has(entry.path)));

  if (!sweep || now - lastSweep(storage) < SWEEP_EVERY_MS) return { deleted, swept: false };
  const listed = await files.list();
  if (!listed.ok) return { deleted, swept: false };
  // The copies are read after the listing: a copy saved meanwhile keeps its files.
  const orphans = orphanObjects(listed.value, referencedObjects(getCopies()), now);
  if (orphans.length) {
    const removed = await files.remove(orphans);
    if (!removed.ok) return { deleted, swept: false };
    deleted += orphans.length;
  }
  try {
    storage.setItem(FILES_SWEEP_KEY, String(now));
  } catch {
    // Not saved: the sweep runs again next time, which does no harm.
  }
  return { deleted, swept: true };
}
