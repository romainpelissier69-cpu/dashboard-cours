// What the automatic synchronisation keeps in this browser besides the link (P2-M15, conception §5.6):
// the merge base (last version both sides agreed on) and the last raw copies taken before a
// synchronisation changed this browser's data. In IndexedDB, not in localStorage: localStorage is
// limited to about 5 MB and already holds the data and its copies.
import type { AppData } from '../../store/data';

export type SyncBase = {
  userId: string;
  /** Revision of the account document this base was taken from. */
  revision: number;
  /** Version of the data format of `data`. */
  schemaVersion: number;
  data: AppData;
  /** Local time, "YYYY-MM-DD HH:mm". */
  savedAt: string;
};

export type SyncSnapshot = {
  /** Local time of the copy, "YYYY-MM-DD HH:mm". */
  savedAt: string;
  reason: string;
  /** Exact content of the data key just before the change. */
  raw: string;
};

export interface SyncStore {
  getBase(userId: string): Promise<SyncBase | null>;
  putBase(base: SyncBase): Promise<void>;
  /** Keeps the copy, with at most {@link SNAPSHOT_LIMIT} copies (the oldest go first). */
  addSnapshot(snapshot: SyncSnapshot): Promise<void>;
  /** Newest first. */
  listSnapshots(): Promise<SyncSnapshot[]>;
}

export const SNAPSHOT_LIMIT = 10;

export const SYNC_DB_NAME = 'dashboard-cours-sync';

function keepLatest(list: SyncSnapshot[], snapshot: SyncSnapshot): SyncSnapshot[] {
  // The same content twice in a row is kept once.
  if (list[0]?.raw === snapshot.raw) return list;
  return [snapshot, ...list].slice(0, SNAPSHOT_LIMIT);
}

/** In memory only: for tests, and as a fallback when IndexedDB cannot be used (lost on reload). */
export function createMemorySyncStore(): SyncStore {
  const bases = new Map<string, SyncBase>();
  let snapshots: SyncSnapshot[] = [];
  const clone = <T>(value: T): T => structuredClone(value);
  return {
    getBase: async (userId) => (bases.has(userId) ? clone(bases.get(userId)!) : null),
    putBase: async (base) => {
      bases.set(base.userId, clone(base));
    },
    addSnapshot: async (snapshot) => {
      snapshots = keepLatest(snapshots, snapshot);
    },
    listSnapshots: async () => clone(snapshots),
  };
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

const BASES = 'bases';
const SNAPSHOTS = 'snapshots';
const SNAPSHOT_LIST = 'list';

/** The store in IndexedDB, or null when this browser does not allow it (some private windows). */
export async function openIndexedDbSyncStore(factory: IDBFactory | undefined = globalThis.indexedDB): Promise<SyncStore | null> {
  if (!factory) return null;
  let db: IDBDatabase;
  try {
    const open = factory.open(SYNC_DB_NAME, 1);
    open.onupgradeneeded = () => {
      const created = open.result;
      if (!created.objectStoreNames.contains(BASES)) created.createObjectStore(BASES, { keyPath: 'userId' });
      if (!created.objectStoreNames.contains(SNAPSHOTS)) created.createObjectStore(SNAPSHOTS);
    };
    db = await request(open);
  } catch {
    return null;
  }
  return {
    async getBase(userId) {
      const tx = db.transaction(BASES, 'readonly');
      const value = (await request(tx.objectStore(BASES).get(userId))) as SyncBase | undefined;
      return value ?? null;
    },
    async putBase(base) {
      const tx = db.transaction(BASES, 'readwrite');
      tx.objectStore(BASES).put(base);
      await done(tx);
    },
    async addSnapshot(snapshot) {
      const tx = db.transaction(SNAPSHOTS, 'readwrite');
      const store = tx.objectStore(SNAPSHOTS);
      const list = ((await request(store.get(SNAPSHOT_LIST))) as SyncSnapshot[] | undefined) ?? [];
      store.put(keepLatest(list, snapshot), SNAPSHOT_LIST);
      await done(tx);
    },
    async listSnapshots() {
      const tx = db.transaction(SNAPSHOTS, 'readonly');
      return ((await request(tx.objectStore(SNAPSHOTS).get(SNAPSHOT_LIST))) as SyncSnapshot[] | undefined) ?? [];
    },
  };
}
