// Automatic synchronisation (P2-M15, conception §5.6). This browser stays the source of use (offline
// included); once it is linked to the account, its changes are sent a few seconds after being made,
// and the account's changes are merged in at opening, on return to the app, on return of the network
// and every minute while the app is visible. Nothing is overwritten silently: what changed on both
// sides is a conflict that the user settles; a raw copy is taken before this browser's data changes.
import { hasUserData, type AppData } from '../../store/data';
import { migrate, SCHEMA_VERSION, STORAGE_KEY } from '../../store/migrations';
import type { CloudBackend, CloudError } from './cloudBackend';
import {
  backupBeforeSync,
  dataFingerprint,
  readCloudData,
  readSyncLink,
  UNSENT_FINGERPRINT,
  writeSyncLink,
  type RemoteDocument,
  type SyncLink,
} from './cloudSync';
import { countDeletions, mergeData, nextBase, resolveConflict, type Conflict, type ConflictChoice } from './merge';
import { createMemorySyncStore, type SyncStore } from './syncStore';

export type SyncPhase =
  /** Not linked to an account (or no service in this build): sign-in and first exchange in Paramètres. */
  | 'off'
  /** Linked, automatic synchronisation turned off by the user. */
  | 'paused'
  /** Up to date. */
  | 'idle'
  /** Changes made here, sent in a few seconds. */
  | 'pending'
  | 'syncing'
  /** No network: the changes stay here and leave when the network is back. */
  | 'offline'
  /** Up to date except the items waiting for the user's choice. */
  | 'conflicts'
  /** The synchronisation would delete many items of the account: it waits for a confirmation. */
  | 'confirm'
  /** The session of the account expired. */
  | 'signed-out'
  /** The account was saved by a newer version of the app. */
  | 'app-outdated'
  /** Refused or impossible (the message says why); tried again later. */
  | 'error';

export type SyncView = {
  phase: SyncPhase;
  /** For `pending`: the changes wait on purpose, up to {@link LATE_SEND_DELAY_MS}. */
  late?: boolean;
  conflicts: Conflict[];
  /** Items kept automatically to keep the data consistent, at the last synchronisation. */
  notices: string[];
  message: string | null;
  /** Local time of the last exchange, "YYYY-MM-DD HH:mm". */
  lastSyncedAt: string | null;
  /** For `confirm`: how many items of the account would be deleted. */
  pendingDeletions: number;
  email: string | null;
};

export type SyncTrigger = 'open' | 'change' | 'visible' | 'online' | 'poll' | 'manual' | 'resolve' | 'retry';

export type EngineDeps = {
  loadBackend: () => Promise<CloudBackend | null>;
  store?: SyncStore | Promise<SyncStore | null>;
  storage: Storage;
  getLocal: () => AppData;
  applyLocal: (data: AppData) => void;
  /** Local time, "YYYY-MM-DD HH:mm". */
  now: () => string;
  /** Local day, "YYYY-MM-DD". */
  today: () => string;
  isOnline?: () => boolean;
  isVisible?: () => boolean;
  newId: (label: string) => string;
  /** Serialises the synchronisations of the tabs of this browser (Web Locks), when available. */
  withLock?: <T>(work: () => Promise<T>) => Promise<T>;
};

/** Delay between the last change and its sending. */
export const SEND_DELAY_MS = 3000;
/**
 * The same delay for what must not leave change by change: the answers of a card session, and the time counted by
 * itself (P2-M28). The server only keeps 5 previous versions. It is also the least time between two such sendings.
 */
export const LATE_SEND_DELAY_MS = 120_000;
/** A card session without any answer for this long no longer holds anything back. */
export const HOLD_MAX_MS = 300_000;
/** Check of the account while the app is visible. */
export const POLL_INTERVAL_MS = 60_000;
/** Waits before trying again after a failure (then the last one, repeated). */
export const RETRY_DELAYS_MS = [5000, 15_000, 60_000, 300_000] as const;
/** Above this number of account items deleted at once, the user confirms. */
export const DELETION_CONFIRM_THRESHOLD = 10;
/** Tries when the account changes during the sending (another device saved meanwhile). */
const MAX_ATTEMPTS = 3;

export type SyncEngine = {
  /** Synchronises now (or right after the current synchronisation). */
  syncNow: (trigger?: SyncTrigger) => Promise<void>;
  /** To call after each change of the data: sends it after {@link SEND_DELAY_MS}, or {@link LATE_SEND_DELAY_MS} when `late`. */
  notifyLocalChange: (late?: boolean) => void;
  notifyOnline: () => void;
  notifyVisible: () => void;
  /** The page is hidden: what waits leaves now, the phone may close the app. */
  notifyHidden: () => void;
  /**
   * A card session begins: its changes wait for its end (P2-M28). Returns what ends it. Nothing is ever blocked: they
   * leave {@link LATE_SEND_DELAY_MS} after the last one anyway, and the hold ends by itself ({@link HOLD_MAX_MS}).
   */
  hold: () => () => void;
  /** Starts the regular check and the first synchronisation. */
  start: () => void;
  stop: () => void;
  getView: () => SyncView;
  subscribe: (listener: () => void) => () => void;
  resolve: (conflictKey: string, choice: ConflictChoice) => Promise<void>;
  confirmDeletions: () => Promise<void>;
  setAuto: (enabled: boolean) => Promise<void>;
};

const EMPTY_VIEW: SyncView = { phase: 'off', conflicts: [], notices: [], message: null, lastSyncedAt: null, pendingDeletions: 0, email: null };

const MESSAGES = {
  offline: 'Hors-ligne : tes changements restent ici et partiront au retour du réseau.',
  signedOut: 'Ta connexion au compte a expiré : reconnecte-toi dans Paramètres → Compte en ligne. Tes changements restent ici.',
  outdated: 'Ton compte a été enregistré par une version plus récente de l’application. Recharge la page pour continuer la synchronisation.',
  emptyHere: 'Ce navigateur est vide : rien n’est envoyé vers ton compte. Récupère ses données dans Paramètres → Compte en ligne.',
  noDocument: 'Ton compte ne contient plus de données : envoie celles de ce navigateur depuis Paramètres → Compte en ligne.',
  backup: 'Impossible de faire la copie de sécurité (stockage plein ?) : rien n’a été remplacé. Exporte une sauvegarde, puis réessaie.',
  busy: 'Ton compte a beaucoup changé pendant l’envoi : nouvel essai dans quelques secondes.',
} as const;

function deletionMessage(count: number): string {
  return `La synchronisation supprimerait ${count} éléments de ton compte. Confirme si c’est bien voulu.`;
}

/** The base kept in this browser, brought to the current data format. */
function readBase(data: AppData, schemaVersion: number): AppData | null {
  if (schemaVersion === SCHEMA_VERSION) return data;
  if (schemaVersion > SCHEMA_VERSION) return null;
  const { planMeta: _planMeta, ...migrated } = migrate(data, schemaVersion);
  void _planMeta;
  return migrated;
}

export function createSyncEngine(deps: EngineDeps): SyncEngine {
  const isOnline = deps.isOnline ?? (() => true);
  const isVisible = deps.isVisible ?? (() => true);
  const withLock = deps.withLock ?? (<T,>(work: () => Promise<T>) => work());
  let storePromise: Promise<SyncStore> | null = null;
  const getStore = (): Promise<SyncStore> => {
    storePromise ??= Promise.resolve(deps.store ?? null)
      .catch(() => null)
      .then((store) => store ?? createMemorySyncStore());
    return storePromise;
  };

  let view: SyncView = EMPTY_VIEW;
  const listeners = new Set<() => void>();
  const setView = (patch: Partial<SyncView>) => {
    view = { ...view, ...patch };
    for (const listener of listeners) listener();
  };

  let running: Promise<void> | null = null;
  let again: SyncTrigger | null = null;
  let sendTimer: ReturnType<typeof setTimeout> | null = null;
  /** The sending that waits does so on purpose ({@link LATE_SEND_DELAY_MS}). */
  let sendLate = false;
  let lastSentAt = -Infinity;
  const holds = new Set<object>();
  let holdTimer: ReturnType<typeof setTimeout> | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let failures = 0;
  /** `revision:fingerprint` of the large deletion the user confirmed. */
  let confirmedDeletion: string | null = null;
  /** The base as last written (the store may lose it: memory fallback). */
  let cachedBase: { userId: string; revision: number; data: AppData } | null = null;

  const linkFor = (userId: string): SyncLink | null => {
    const link = readSyncLink(deps.storage);
    return link?.userId === userId ? link : null;
  };

  function scheduleRetry() {
    if (retryTimer) clearTimeout(retryTimer);
    const delay = RETRY_DELAYS_MS[Math.min(failures, RETRY_DELAYS_MS.length - 1)]!;
    failures += 1;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      void syncNow('retry');
    }, delay);
  }

  function fail(error: CloudError): void {
    if (error.kind === 'offline') setView({ phase: 'offline', message: MESSAGES.offline });
    else if (error.kind === 'signed-out') return setView({ phase: 'signed-out', message: MESSAGES.signedOut });
    else setView({ phase: 'error', message: error.message });
    scheduleRetry();
  }

  async function saveBase(userId: string, revision: number, data: AppData): Promise<void> {
    cachedBase = { userId, revision, data };
    try {
      const store = await getStore();
      await store.putBase({ userId, revision, schemaVersion: SCHEMA_VERSION, data, savedAt: deps.now() });
    } catch {
      // Kept in memory for this visit; at the next one, the server's previous versions are tried.
    }
  }

  async function loadBase(backend: CloudBackend, link: SyncLink, remote: RemoteDocument): Promise<AppData | null> {
    let base: { revision: number; data: AppData } | null = null;
    if (cachedBase?.userId === link.userId) base = cachedBase;
    else {
      try {
        const stored = await (await getStore()).getBase(link.userId);
        const data = stored ? readBase(stored.data, stored.schemaVersion) : null;
        if (stored && data) base = { revision: stored.revision, data };
      } catch {
        base = null;
      }
    }
    if (base && base.revision <= remote.revision) return base.data;
    // No base here (first synchronisation after P2-M14, storage cleared): the version of the last
    // exchange, kept by the server, if it is exactly what this browser had then.
    if (link.fingerprint === UNSENT_FINGERPRINT) return null;
    const version = link.revision === remote.revision ? { ok: true as const, value: remote } : await backend.fetchVersion(link.revision);
    if (!version.ok || !version.value) return null;
    const read = readCloudData(version.value);
    if (!read.ok || dataFingerprint(read.data) !== link.fingerprint) return null;
    return read.data;
  }

  async function hasBase(userId: string): Promise<boolean> {
    if (cachedBase?.userId === userId) return true;
    try {
      return (await (await getStore()).getBase(userId)) !== null;
    } catch {
      return false;
    }
  }

  async function copyBeforeChange(reason: string): Promise<boolean> {
    const raw = deps.storage.getItem(STORAGE_KEY);
    if (!backupBeforeSync(deps.storage, reason, deps.today())) return false;
    if (raw !== null) {
      // The dated copies (the last 10) complete the single copy of localStorage; best effort.
      void getStore()
        .then((store) => store.addSnapshot({ savedAt: deps.now(), reason, raw }))
        .catch(() => undefined);
    }
    return true;
  }

  /** One synchronisation; returns true when it must be done again right away (account changed meanwhile). */
  async function syncOnce(trigger: SyncTrigger): Promise<boolean> {
    const stored = readSyncLink(deps.storage);
    if (!stored) {
      setView({ ...EMPTY_VIEW });
      return false;
    }
    if (stored.auto === false && trigger !== 'manual' && trigger !== 'resolve') {
      setView({ phase: 'paused', message: null, lastSyncedAt: stored.syncedAt, email: stored.email, conflicts: [], pendingDeletions: 0 });
      return false;
    }
    if (!isOnline()) {
      setView({ phase: 'offline', message: MESSAGES.offline, email: stored.email, lastSyncedAt: stored.syncedAt });
      return false;
    }
    let backend: CloudBackend | null;
    try {
      backend = await deps.loadBackend();
    } catch {
      fail({ kind: 'offline', message: MESSAGES.offline });
      return false;
    }
    if (!backend) {
      setView({ ...EMPTY_VIEW });
      return false;
    }
    const user = await backend.getUser();
    if (!user) {
      setView({ phase: 'signed-out', message: MESSAGES.signedOut, email: stored.email });
      return false;
    }
    const link = linkFor(user.id);
    if (!link) {
      // Data of this browser linked to another account: only the explicit actions of Paramètres apply.
      setView({ ...EMPTY_VIEW });
      return false;
    }
    setView({ email: user.email, lastSyncedAt: link.syncedAt });

    const localAtStart = deps.getLocal();
    const localChanged = dataFingerprint(localAtStart) !== link.fingerprint;
    if (!localChanged && !link.conflicts && trigger !== 'resolve' && trigger !== 'manual') {
      const revision = await backend.fetchRevision();
      if (!revision.ok) return (fail(revision.error), false);
      // Up to date, unless this browser has no base yet (linked before P2-M15): it takes one now, so that
      // later changes of the other devices can still be merged after the server's 5 versions are gone.
      if (revision.value === link.revision && (await hasBase(user.id))) {
        failures = 0;
        setView({ phase: 'idle', message: null, conflicts: [], pendingDeletions: 0 });
        return false;
      }
    }

    setView({ phase: 'syncing', message: null });
    const fetched = await backend.fetchDocument();
    if (!fetched.ok) return (fail(fetched.error), false);
    const remote = fetched.value;
    if (!remote) {
      setView({ phase: 'error', message: MESSAGES.noDocument });
      return false;
    }
    if (remote.schemaVersion > SCHEMA_VERSION) {
      setView({ phase: 'app-outdated', message: MESSAGES.outdated });
      return false;
    }
    const read = readCloudData(remote);
    if (!read.ok) {
      setView({ phase: 'error', message: read.error });
      return false;
    }
    const remoteData = read.data;
    const base = await loadBase(backend, link, remote);

    // From here on, no waiting until this browser's data is replaced: a change made meanwhile is not lost.
    const local = deps.getLocal();
    const localPrint = dataFingerprint(local);
    if (!hasUserData(local) && hasUserData(remoteData)) {
      setView({ phase: 'error', message: MESSAGES.emptyHere });
      return false;
    }
    const result = mergeData(base, local, remoteData);
    const remotePrint = dataFingerprint(remoteData);
    const mustSend = dataFingerprint(result.upload) !== remotePrint;
    if (mustSend && !hasUserData(result.upload) && hasUserData(remoteData)) {
      setView({ phase: 'error', message: MESSAGES.emptyHere });
      return false;
    }
    const deletions = mustSend ? countDeletions(remoteData, result.upload) : 0;
    const deletionToken = `${remote.revision}:${localPrint}`;
    if (deletions > DELETION_CONFIRM_THRESHOLD && confirmedDeletion !== deletionToken) {
      setView({ phase: 'confirm', pendingDeletions: deletions, message: deletionMessage(deletions), conflicts: result.conflicts });
      return false;
    }

    const mergedPrint = dataFingerprint(result.merged);
    if (mergedPrint !== localPrint) {
      if (!(await copyBeforeChange(`Avant une synchronisation avec le compte ${user.email}`))) {
        setView({ phase: 'error', message: MESSAGES.backup });
        return false;
      }
      // Copy made synchronously: the data may not have changed since `local` was read.
      if (dataFingerprint(deps.getLocal()) !== localPrint) return true;
      deps.applyLocal(result.merged);
    }
    const conflicts = result.conflicts.length;
    // This browser now holds the account's changes: the account's content is a common version.
    await saveBase(user.id, remote.revision, nextBase(base, remoteData, result.held, result.conflicts));
    const linkBase = { userId: user.id, email: user.email, syncedAt: deps.now(), ...(conflicts ? { conflicts } : {}) };
    writeSyncLink(deps.storage, { ...linkBase, revision: remote.revision, fingerprint: mustSend ? UNSENT_FINGERPRINT : mergedPrint });

    if (mustSend) {
      const saved = await backend.saveDocument({ expectedRevision: remote.revision, schemaVersion: SCHEMA_VERSION, data: result.upload });
      if (!saved.ok) {
        if (saved.error.kind === 'conflict') return true;
        fail(saved.error);
        return false;
      }
      lastSentAt = Date.now();
      const afterReceive = cachedBase?.data ?? remoteData;
      await saveBase(user.id, saved.value.revision, nextBase(afterReceive, result.upload, result.held, result.conflicts));
      writeSyncLink(deps.storage, { ...linkBase, revision: saved.value.revision, fingerprint: mergedPrint });
    }
    failures = 0;
    confirmedDeletion = null;
    setView({
      phase: conflicts ? 'conflicts' : 'idle',
      conflicts: result.conflicts,
      notices: result.notices.length ? result.notices : view.notices,
      message: null,
      pendingDeletions: 0,
      lastSyncedAt: linkBase.syncedAt,
    });
    return false;
  }

  async function runLoop(trigger: SyncTrigger): Promise<void> {
    let current: SyncTrigger | null = trigger;
    while (current) {
      const first = current;
      again = null;
      let attempts = 0;
      let repeat = true;
      while (repeat) {
        attempts += 1;
        try {
          repeat = await withLock(() => syncOnce(attempts === 1 ? first : 'retry'));
        } catch (error) {
          fail({ kind: 'unknown', message: `La synchronisation a échoué (${error instanceof Error ? error.message : 'erreur inconnue'}). Nouvel essai bientôt.` });
          repeat = false;
        }
        if (repeat && attempts >= MAX_ATTEMPTS) {
          setView({ phase: 'error', message: MESSAGES.busy });
          scheduleRetry();
          repeat = false;
        }
      }
      current = again;
    }
  }

  function syncNow(trigger: SyncTrigger = 'manual'): Promise<void> {
    if (sendTimer) {
      clearTimeout(sendTimer);
      sendTimer = null;
    }
    if (running) {
      // Done once more right after, with the latest data.
      again = again === 'manual' || again === 'resolve' ? again : trigger;
      return running;
    }
    running = runLoop(trigger).finally(() => {
      running = null;
    });
    return running;
  }

  function scheduleSend(late: boolean) {
    if (sendTimer) clearTimeout(sendTimer);
    sendLate = late;
    if (view.phase === 'idle' || view.phase === 'syncing' || view.phase === 'off' || view.phase === 'pending') setView({ phase: 'pending', late, message: null });
    sendTimer = setTimeout(
      () => {
        sendTimer = null;
        void syncNow('change');
      },
      late ? LATE_SEND_DELAY_MS : SEND_DELAY_MS,
    );
  }

  /** True when what waits on purpose would leave too soon after the last sending. */
  const tooSoon = () => sendTimer !== null && sendLate && Date.now() - lastSentAt < LATE_SEND_DELAY_MS;

  function renewHold() {
    if (holdTimer) clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      holds.clear();
      endHold();
    }, HOLD_MAX_MS);
  }

  function endHold() {
    if (holdTimer) clearTimeout(holdTimer);
    holdTimer = null;
    if (sendTimer && sendLate) scheduleSend(false);
  }

  function notifyLocalChange(late = false) {
    const link = readSyncLink(deps.storage);
    if (!link || link.auto === false) return;
    // The data a synchronisation just wrote is not a change to send.
    if (dataFingerprint(deps.getLocal()) === link.fingerprint) return;
    const held = holds.size > 0;
    if (held) renewHold();
    // A sending due in a few seconds takes it along.
    if ((late || held) && sendTimer && !sendLate) return;
    scheduleSend(late || held);
  }

  return {
    syncNow,
    notifyLocalChange,
    notifyOnline: () => {
      failures = 0;
      if (!tooSoon()) void syncNow('online');
    },
    notifyVisible: () => {
      if (isVisible() && !tooSoon()) void syncNow('visible');
    },
    notifyHidden: () => {
      if (sendTimer && !tooSoon()) void syncNow('change');
    },
    hold() {
      const token = {};
      holds.add(token);
      renewHold();
      return () => {
        if (holds.delete(token) && holds.size === 0) endHold();
      };
    },
    start() {
      if (!pollTimer) {
        pollTimer = setInterval(() => {
          // The check would send what waits on purpose.
          if (isVisible() && !running && !(sendTimer && sendLate)) void syncNow('poll');
        }, POLL_INTERVAL_MS);
      }
      void syncNow('open');
    },
    stop() {
      for (const timer of [sendTimer, retryTimer, holdTimer]) if (timer) clearTimeout(timer);
      if (pollTimer) clearInterval(pollTimer);
      sendTimer = retryTimer = holdTimer = pollTimer = null;
      holds.clear();
    },
    getView: () => view,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async resolve(conflictKey, choice) {
      const conflict = view.conflicts.find((c) => c.key === conflictKey);
      const link = readSyncLink(deps.storage);
      if (!conflict || !link) return;
      let base = cachedBase?.userId === link.userId ? cachedBase : null;
      if (!base) {
        const stored = await (await getStore()).getBase(link.userId).catch(() => null);
        const data = stored ? readBase(stored.data, stored.schemaVersion) : null;
        base = stored && data ? { userId: stored.userId, revision: stored.revision, data } : null;
      }
      if (!base) return void syncNow('resolve');
      const settled = resolveConflict(deps.getLocal(), base.data, conflict, choice, deps.newId);
      if (dataFingerprint(settled.local) !== dataFingerprint(deps.getLocal())) {
        if (!(await copyBeforeChange('Avant de régler un conflit de synchronisation'))) {
          setView({ message: MESSAGES.backup });
          return;
        }
        deps.applyLocal(settled.local);
      }
      await saveBase(link.userId, base.revision, settled.base);
      setView({ conflicts: view.conflicts.filter((c) => c.key !== conflictKey) });
      await syncNow('resolve');
    },
    async confirmDeletions() {
      const link = readSyncLink(deps.storage);
      if (!link) return;
      // Confirms the deletion as computed now; any later change asks again.
      const backend = await deps.loadBackend().catch(() => null);
      const revision = backend ? await backend.fetchRevision() : null;
      if (!revision?.ok || revision.value === null) return void syncNow('manual');
      confirmedDeletion = `${revision.value}:${dataFingerprint(deps.getLocal())}`;
      await syncNow('manual');
    },
    async setAuto(enabled) {
      const link = readSyncLink(deps.storage);
      if (!link) return;
      writeSyncLink(deps.storage, { ...link, auto: enabled });
      await syncNow(enabled ? 'manual' : 'open');
    },
  };
}
