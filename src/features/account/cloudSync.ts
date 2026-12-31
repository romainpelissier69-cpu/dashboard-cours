// Online storage (P2-M14): pure helpers around the per-user cloud document (conception §5.6).
// The browser stays the source of use; the account holds one versioned `AppData` document per user.
// Nothing here talks to the network: see `cloudBackend.ts` for that.
import { COLLECTION_KEYS, hasUserData, type AppData, type CollectionKey } from '../../store/data';
import { migrate, SCHEMA_VERSION, STORAGE_KEY } from '../../store/migrations';
import { buildExport, COLLECTION_LABELS, importPayloadSchema, stableStringify } from '../importer/importFormat';

/** Link between the data of this browser and an account (kept outside the store and the exports). */
export const SYNC_LINK_KEY = 'dashboard-cours:sync';

/** Raw copy of the stored data, taken just before the account's data replaces it (one copy). */
export const SYNC_BACKUP_KEY = 'dashboard-cours:backup-before-sync';

/** The cloud document as read from the account. */
export type RemoteDocument = {
  schemaVersion: number;
  /** Goes up by one at every save; a save must name the revision it replaces. */
  revision: number;
  /** Server time of the last save, as "YYYY-MM-DD HH:mm" in Paris time. */
  updatedAt: string;
  /** Content as stored (validated by {@link readCloudData} before use). */
  data: unknown;
};

/** What this browser last exchanged with an account. */
export type SyncLink = {
  userId: string;
  email: string;
  /** Revision of the account document when this browser last sent or received it. */
  revision: number;
  /** {@link dataFingerprint} of the local data at that moment. */
  fingerprint: string;
  /** Local time of the exchange, "YYYY-MM-DD HH:mm". */
  syncedAt: string;
  /** Automatic synchronisation (P2-M15): false when the user turned it off. Absent = on. */
  auto?: boolean;
  /** Conflicts waiting for the user's choice at the last synchronisation (P2-M15). */
  conflicts?: number;
};

/** Written in the link when this browser holds changes the account does not have yet (forces a full check). */
export const UNSENT_FINGERPRINT = 'unsent';

export type SyncBackup = { savedOn: string; reason: string; raw: string };

/**
 * The data without what must not make two copies look different: the fields that only describe this browser, and
 * the order of the items. Each device keeps its own order (nothing is shown in it), so two devices that each
 * added an item would otherwise send the whole document back and forth for ever, only to reorder it (P2-M28).
 */
function comparable(data: AppData): AppData {
  const { lastExportAt: _ignored, ...settings } = data.settings;
  void _ignored;
  const copy = { ...data, settings } as Record<string, unknown>;
  for (const key of COLLECTION_KEYS) {
    const items: { id: string }[] = data[key];
    copy[key] = [...items].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }
  return copy as AppData;
}

/** cyrb53: fast 53-bit string hash, enough to tell whether two copies of the data differ. */
function hash53(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** Short summary of the data, whatever the order of the keys and of the items (the date of the last export is ignored). */
export function dataFingerprint(data: AppData): string {
  return hash53(stableStringify(comparable(data)));
}

/** The content sent to the account: the user's data in its current shape, without derived planner data. */
export function toCloudData(data: AppData): AppData {
  const copy = {} as Record<string, unknown>;
  for (const key of COLLECTION_KEYS) copy[key] = data[key];
  copy.settings = data.settings;
  return copy as AppData;
}

export type ReadResult = { ok: true; data: AppData } | { ok: false; error: string };

/**
 * Turns the account's document into local data: brought to the current shape by `migrate` (like the
 * browser storage), then checked against the strict import schema. Never trusts the server blindly.
 */
export function readCloudData(remote: Pick<RemoteDocument, 'data' | 'schemaVersion'>): ReadResult {
  if (remote.schemaVersion > SCHEMA_VERSION) {
    return { ok: false, error: 'Ton compte a été enregistré par une version plus récente de l’application. Recharge la page pour la mettre à jour.' };
  }
  if (typeof remote.data !== 'object' || remote.data === null || Array.isArray(remote.data)) {
    return { ok: false, error: 'Le contenu du compte est illisible.' };
  }
  const { planMeta: _planMeta, ...migrated } = migrate(remote.data, remote.schemaVersion);
  void _planMeta;
  const checked = importPayloadSchema.safeParse(buildExport(migrated, ''));
  if (!checked.success) return { ok: false, error: 'Le contenu du compte ne respecte pas le format attendu : rien n’a été modifié ici.' };
  return { ok: true, data: migrated };
}

export type SyncStatus =
  /** Nothing on either side. */
  | 'empty'
  /** Same content here and on the account. */
  | 'in-sync'
  /** The account is empty, this browser has data: send it (first time). */
  | 'first-upload'
  /** This browser is empty, the account has data: get it. */
  | 'first-download'
  /** Only this browser changed since the last exchange: sending is safe. */
  | 'local-ahead'
  /** Only the account changed since the last exchange: getting it is safe. */
  | 'remote-ahead'
  /** Both sides changed, or were never linked: the user chooses, nothing is overwritten silently. */
  | 'diverged'
  /** The local data belongs to another account: sending is blocked. */
  | 'other-account'
  /** The account was saved by a newer version of the app: nothing can be exchanged before reloading. */
  | 'app-outdated';

export type SyncInput = {
  userId: string;
  local: AppData;
  remote: RemoteDocument | null;
  /** The account's content once read (null when there is no document or it could not be read). */
  remoteData: AppData | null;
  link: SyncLink | null;
};

/** What can be done between this browser and the account, from what each side holds. */
export function decideSync({ userId, local, remote, remoteData, link }: SyncInput): SyncStatus {
  const localHas = hasUserData(local);
  if (link && link.userId !== userId && localHas) return 'other-account';
  if (remote && remote.schemaVersion > SCHEMA_VERSION) return 'app-outdated';
  const remoteHas = remoteData !== null && hasUserData(remoteData);
  if (!localHas && !remoteHas) return 'empty';
  const localPrint = dataFingerprint(local);
  if (remoteData && dataFingerprint(remoteData) === localPrint) return 'in-sync';
  // An empty browser never sends over an account that has data, whatever the link says.
  if (!localHas) return 'first-download';

  if (link && link.userId === userId && remote) {
    const localChanged = localPrint !== link.fingerprint;
    const remoteChanged = remote.revision !== link.revision;
    if (localChanged && !remoteChanged) return 'local-ahead';
    if (!localChanged && remoteChanged) return 'remote-ahead';
    // Neither changed but the contents differ (inconsistent link), or both changed: let the user choose.
    return 'diverged';
  }
  if (!remoteHas) return 'first-upload';
  return 'diverged';
}

/** Statuses in which sending this browser's data is allowed (after a confirmation when `diverged`). */
export function canSend(status: SyncStatus): boolean {
  return status === 'first-upload' || status === 'local-ahead' || status === 'diverged';
}

/** Statuses in which getting the account's data is allowed (after a confirmation when local data would be lost). */
export function canReceive(status: SyncStatus): boolean {
  return status === 'first-download' || status === 'remote-ahead' || status === 'diverged' || status === 'other-account';
}

export type CollectionDifference = {
  key: CollectionKey;
  label: string;
  local: number;
  remote: number;
  onlyLocal: number;
  onlyRemote: number;
  changed: number;
};

/** Per collection, how this browser and the account differ (only collections that differ are listed). */
export function summarizeDifferences(local: AppData, remote: AppData): CollectionDifference[] {
  const result: CollectionDifference[] = [];
  for (const key of COLLECTION_KEYS) {
    const here = new Map<string, string>(local[key].map((item) => [item.id, stableStringify(item)]));
    const there = new Map<string, string>(remote[key].map((item) => [item.id, stableStringify(item)]));
    let onlyLocal = 0;
    let changed = 0;
    for (const [id, value] of here) {
      const other = there.get(id);
      if (other === undefined) onlyLocal += 1;
      else if (other !== value) changed += 1;
    }
    const onlyRemote = [...there.keys()].filter((id) => !here.has(id)).length;
    if (onlyLocal + onlyRemote + changed > 0) {
      result.push({ key, label: COLLECTION_LABELS[key], local: here.size, remote: there.size, onlyLocal, onlyRemote, changed });
    }
  }
  return result;
}

/** e.g. « Fiches : 12 ici, 14 sur le compte (2 seulement sur le compte, 1 modifiée) ». */
export function formatDifference(diff: CollectionDifference): string {
  const parts: string[] = [];
  if (diff.onlyLocal) parts.push(`${diff.onlyLocal} seulement ici`);
  if (diff.onlyRemote) parts.push(`${diff.onlyRemote} seulement sur le compte`);
  if (diff.changed) parts.push(`${diff.changed} ${diff.changed > 1 ? 'différentes' : 'différente'}`);
  return `${diff.label} : ${diff.local} ici, ${diff.remote} sur le compte (${parts.join(', ')})`;
}

/** Settings differ while every collection is the same (said apart, since they have no count). */
export function settingsDiffer(local: AppData, remote: AppData): boolean {
  return stableStringify(comparable(local).settings) !== stableStringify(comparable(remote).settings);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function readSyncLink(storage: Storage): SyncLink | null {
  try {
    const value: unknown = JSON.parse(storage.getItem(SYNC_LINK_KEY) ?? 'null');
    if (!isRecord(value)) return null;
    const { userId, email, revision, fingerprint, syncedAt, auto, conflicts } = value;
    if (typeof userId !== 'string' || typeof email !== 'string' || typeof revision !== 'number') return null;
    if (typeof fingerprint !== 'string' || typeof syncedAt !== 'string') return null;
    const link: SyncLink = { userId, email, revision, fingerprint, syncedAt };
    if (auto === false) link.auto = false;
    if (typeof conflicts === 'number' && conflicts > 0) link.conflicts = conflicts;
    return link;
  } catch {
    return null;
  }
}

/** Saves the link; the user's choice about automatic synchronisation is kept unless `link` sets it. */
export function writeSyncLink(storage: Storage, link: SyncLink): boolean {
  try {
    const previous = readSyncLink(storage);
    const next: SyncLink = { ...link };
    if (next.auto === undefined && previous?.auto === false) next.auto = false;
    if (next.auto === true) delete next.auto;
    storage.setItem(SYNC_LINK_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

/**
 * Copies the raw stored data to {@link SYNC_BACKUP_KEY} before the account's data replaces it.
 * Returns false when the copy could not be made: the caller must then not overwrite anything.
 */
export function backupBeforeSync(storage: Storage, reason: string, savedOn: string): boolean {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) return true; // Nothing stored yet: nothing to lose.
    const value = JSON.stringify({ savedOn, reason, raw } satisfies SyncBackup);
    try {
      storage.setItem(SYNC_BACKUP_KEY, value);
    } catch {
      storage.removeItem(SYNC_BACKUP_KEY);
      storage.setItem(SYNC_BACKUP_KEY, value);
    }
    return storage.getItem(SYNC_BACKUP_KEY) === value;
  } catch {
    return false;
  }
}

export function readSyncBackup(storage: Storage): SyncBackup | null {
  try {
    const value: unknown = JSON.parse(storage.getItem(SYNC_BACKUP_KEY) ?? 'null');
    if (!isRecord(value)) return null;
    const { savedOn, reason, raw } = value;
    if (typeof savedOn !== 'string' || typeof reason !== 'string' || typeof raw !== 'string') return null;
    return { savedOn, reason, raw };
  } catch {
    return null;
  }
}

/** "YYYY-MM-DD HH:mm" in Paris time for a server timestamp (ISO 8601), or the text as is if unreadable. */
export function parisDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const parts = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}`;
}

/** « le 29/11/2026 à 14:05 » from "YYYY-MM-DD HH:mm". */
export function formatDateTime(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}:\d{2})$/.exec(value);
  if (!match) return value;
  return `le ${match[3]}/${match[2]}/${match[1]} à ${match[4]}`;
}
