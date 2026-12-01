// Wires the cleanup of the online files (P2-M23, fileCleanup.ts) to the app: the files a change of the data no
// longer uses are queued, and deleted once it is safe. The online client stays loaded on demand: a browser
// without any file never downloads it for this.
import type { Copy } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { loadCloudBackend } from '../account/cloudBackend';
import { readSyncLink, type SyncLink } from '../account/cloudSync';
import { getSyncEngine } from '../account/autoSync';
import type { SyncPhase } from '../account/syncEngine';
import { droppedObjects, enqueue, FILES_SWEEP_KEY, readQueue, runFileCleanup, SWEEP_EVERY_MS, UNDO_GRACE_MS, writeQueue } from './fileCleanup';

/**
 * Whether files may be deleted now. Linked to an account: only once this browser is up to date with it (its
 * deletions have reached the account, no conflict waiting), and the sweep of orphans only then. Not linked: only
 * the files this browser queued itself (the account may hold copies this browser does not know).
 */
export function cleanupAllowed(link: SyncLink | null, phase: SyncPhase, userId: string): { queue: boolean; sweep: boolean } {
  if (!link) return { queue: true, sweep: false };
  if (link.userId !== userId) return { queue: false, sweep: false };
  const upToDate = phase === 'idle';
  return { queue: upToDate, sweep: upToDate };
}

function hasFiles(copies: readonly Copy[]): boolean {
  return copies.some((c) => (c.files?.length ?? 0) > 0);
}

function sweepDue(now: number): boolean {
  const last = Number(localStorage.getItem(FILES_SWEEP_KEY));
  return !Number.isFinite(last) || now - last >= SWEEP_EVERY_MS;
}

let timer: ReturnType<typeof setTimeout> | null = null;
let running = false;

async function attempt(): Promise<void> {
  if (running || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
  const now = Date.now();
  const copies = useAppStore.getState().copies;
  const queued = readQueue(localStorage).length > 0;
  if (!queued && !(hasFiles(copies) && sweepDue(now))) return;
  running = true;
  try {
    const backend = await loadCloudBackend().catch(() => null);
    const user = backend?.files ? await backend.getUser() : null;
    if (!backend?.files || !user) return;
    const allowed = cleanupAllowed(readSyncLink(localStorage), getSyncEngine().getView().phase, user.id);
    if (!allowed.queue) return;
    await runFileCleanup({
      files: backend.files,
      storage: localStorage,
      getCopies: () => useAppStore.getState().copies,
      now,
      sweep: allowed.sweep,
    });
  } finally {
    running = false;
    if (readQueue(localStorage).length > 0) schedule(UNDO_GRACE_MS);
  }
}

function schedule(delay: number): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void attempt();
  }, delay);
}

/** Starts the cleanup of the files of this browser; returns what stops it. */
export function startFileCleanup(): () => void {
  const unsubscribe = useAppStore.subscribe((state, previous) => {
    const dropped = droppedObjects(previous.copies, state.copies);
    if (dropped.length === 0) return;
    writeQueue(localStorage, enqueue(readQueue(localStorage), dropped, Date.now()));
    schedule(UNDO_GRACE_MS + 1000);
  });
  const engine = getSyncEngine();
  let phase = engine.getView().phase;
  const unsubscribeSync = engine.subscribe(() => {
    const next = engine.getView().phase;
    if (next === 'idle' && phase !== 'idle') schedule(1000);
    phase = next;
  });
  const onOnline = () => schedule(2000);
  window.addEventListener('online', onOnline);
  schedule(20_000);
  return () => {
    unsubscribe();
    unsubscribeSync();
    window.removeEventListener('online', onOnline);
    if (timer) clearTimeout(timer);
    timer = null;
  };
}
