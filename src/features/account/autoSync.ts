// The automatic synchronisation of this browser (P2-M15): one engine for the app, wired to the store,
// the network and the visibility of the page. The online client stays loaded on demand: a browser that
// is not linked to an account never downloads it.
import { useSyncExternalStore } from 'react';
import { todayLocal } from '../../lib/dates';
import { newId } from '../../lib/ids';
import { STORAGE_KEY } from '../../store/migrations';
import { pickData, useAppStore, type AppState } from '../../store/useAppStore';
import { COLLECTION_KEYS } from '../../store/data';
import { loadCloudBackend } from './cloudBackend';
import { parisDateTime } from './cloudSync';
import { createSyncEngine, type SyncEngine, type SyncView } from './syncEngine';
import { openIndexedDbSyncStore, type SyncSnapshot, type SyncStore } from './syncStore';

const LOCK_NAME = 'dashboard-cours:sync';

let engine: SyncEngine | null = null;
let storePromise: Promise<SyncStore | null> | null = null;

function syncStore(): Promise<SyncStore | null> {
  storePromise ??= openIndexedDbSyncStore().catch(() => null);
  return storePromise;
}

/** Only one tab of this browser synchronises at a time (Web Locks, when the browser has them). */
function withLock<T>(work: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  if (!locks?.request) return work();
  return locks.request(LOCK_NAME, () => work()) as Promise<T>;
}

export function getSyncEngine(): SyncEngine {
  engine ??= createSyncEngine({
    loadBackend: loadCloudBackend,
    store: syncStore(),
    storage: localStorage,
    getLocal: () => pickData(useAppStore.getState()),
    applyLocal: (data) => useAppStore.getState().applySynced(data),
    now: () => parisDateTime(new Date().toISOString()),
    today: todayLocal,
    isOnline: () => typeof navigator === 'undefined' || navigator.onLine !== false,
    isVisible: () => typeof document === 'undefined' || document.visibilityState !== 'hidden',
    newId,
    withLock,
  });
  return engine;
}

function dataChanged(state: AppState, previous: AppState): boolean {
  return state.settings !== previous.settings || COLLECTION_KEYS.some((key) => state[key] !== previous[key]);
}

/** Starts the synchronisation of this browser; returns what stops it. */
export function startAutoSync(): () => void {
  const sync = getSyncEngine();
  const unsubscribe = useAppStore.subscribe((state, previous) => {
    if (dataChanged(state, previous)) sync.notifyLocalChange();
  });
  const onOnline = () => sync.notifyOnline();
  const onVisible = () => sync.notifyVisible();
  // Another tab wrote the data (its synchronisation, or a change there): read it again, so this tab
  // never sends an old copy that would look like deletions.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    void Promise.resolve(useAppStore.persist.rehydrate()).then(() => useAppStore.setState({ past: [] }));
  };
  window.addEventListener('online', onOnline);
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('storage', onStorage);
  sync.start();
  return () => {
    unsubscribe();
    window.removeEventListener('online', onOnline);
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('storage', onStorage);
    sync.stop();
  };
}

/** The state of the synchronisation, for the indicator and the screens. */
export function useSyncView(): SyncView {
  const sync = getSyncEngine();
  return useSyncExternalStore(sync.subscribe, sync.getView, sync.getView);
}

/** The dated copies taken before a synchronisation changed this browser's data (newest first). */
export async function listSyncSnapshots(): Promise<SyncSnapshot[]> {
  const store = await syncStore();
  return store ? store.listSnapshots() : [];
}

/** For tests: forgets the engine (a new one is made at the next use). */
export function resetSyncEngineForTests(): void {
  engine?.stop();
  engine = null;
}
