// Sending to and getting from the account (P2-M14): explicit actions chosen by the user, never automatic.
// Every overwrite is protected: the server keeps the previous version (history) and refuses a stale
// save; this browser keeps a raw copy before the account's data replaces its own.
import { todayLocal } from '../../lib/dates';
import { SCHEMA_VERSION } from '../../store/migrations';
import { pickData, useAppStore } from '../../store/useAppStore';
import { cloudError, type CloudBackend, type CloudError, type CloudUser } from './cloudBackend';
import {
  backupBeforeSync,
  dataFingerprint,
  decideSync,
  parisDateTime,
  readCloudData,
  readSyncLink,
  writeSyncLink,
  type RemoteDocument,
  type SyncStatus,
} from './cloudSync';
import type { AppData } from '../../store/data';

/** What the account holds, as last read. */
export type AccountSnapshot = {
  remote: RemoteDocument | null;
  /** The account's content once checked; null when there is none or it could not be read. */
  remoteData: AppData | null;
  /** Why the account's content cannot be used (newer app version, damaged content). */
  readError: string | null;
};

export type ActionResult = { ok: true; message: string } | { ok: false; error: CloudError | { kind: 'local'; message: string } };

function nowLocal(): string {
  return parisDateTime(new Date().toISOString());
}

export async function inspectAccount(backend: CloudBackend): Promise<{ ok: true; snapshot: AccountSnapshot } | { ok: false; error: CloudError }> {
  const fetched = await backend.fetchDocument();
  if (!fetched.ok) return fetched;
  const remote = fetched.value;
  if (!remote) return { ok: true, snapshot: { remote: null, remoteData: null, readError: null } };
  const read = readCloudData(remote);
  return { ok: true, snapshot: { remote, remoteData: read.ok ? read.data : null, readError: read.ok ? null : read.error } };
}

/** Situation between this browser's current data and the account, for `user`. */
export function currentStatus(user: CloudUser, snapshot: AccountSnapshot, storage: Storage = localStorage): SyncStatus {
  return decideSync({
    userId: user.id,
    local: pickData(useAppStore.getState()),
    remote: snapshot.remote,
    remoteData: snapshot.remoteData,
    link: readSyncLink(storage),
  });
}

/**
 * Sends this browser's data. The server replaces the document only if it still holds the revision
 * seen in `snapshot`; the result is read back and compared before saying it is done.
 */
export async function sendLocal(backend: CloudBackend, user: CloudUser, snapshot: AccountSnapshot, storage: Storage = localStorage): Promise<ActionResult> {
  const local = pickData(useAppStore.getState());
  const saved = await backend.saveDocument({ expectedRevision: snapshot.remote?.revision ?? null, schemaVersion: SCHEMA_VERSION, data: local });
  if (!saved.ok) return saved;

  const check = await inspectAccount(backend);
  const fingerprint = dataFingerprint(local);
  if (!check.ok || !check.snapshot.remoteData || dataFingerprint(check.snapshot.remoteData) !== fingerprint) {
    return { ok: false, error: { kind: 'local', message: 'Envoi fait, mais la relecture du compte ne correspond pas. Garde ta sauvegarde et réessaie.' } };
  }
  writeSyncLink(storage, { userId: user.id, email: user.email, revision: saved.value.revision, fingerprint, syncedAt: nowLocal() });
  return { ok: true, message: 'Données envoyées et vérifiées : ton compte contient maintenant les données de ce navigateur.' };
}

/**
 * Replaces this browser's data by the account's. The raw stored data is copied first; if the copy
 * fails, nothing is replaced. If the account changed since `snapshot`, nothing is replaced either.
 */
export async function receiveRemote(backend: CloudBackend, user: CloudUser, snapshot: AccountSnapshot, storage: Storage = localStorage): Promise<ActionResult> {
  const latest = await inspectAccount(backend);
  if (!latest.ok) return latest;
  const { remote, remoteData, readError } = latest.snapshot;
  if (readError) return { ok: false, error: { kind: 'local', message: readError } };
  if (!remote || !remoteData) return { ok: false, error: { kind: 'local', message: 'Ton compte ne contient pas encore de données.' } };
  if (remote.revision !== snapshot.remote?.revision) return { ok: false, error: cloudError('conflict') };

  if (!backupBeforeSync(storage, `Avant de récupérer les données du compte ${user.email}`, todayLocal())) {
    return {
      ok: false,
      error: { kind: 'local', message: 'Impossible de faire la copie de sécurité (stockage plein ?). Rien n’a été remplacé : exporte une sauvegarde, puis réessaie.' },
    };
  }
  useAppStore.getState().replaceData(remoteData);
  writeSyncLink(storage, { userId: user.id, email: user.email, revision: remote.revision, fingerprint: dataFingerprint(remoteData), syncedAt: nowLocal() });
  return { ok: true, message: 'Données du compte récupérées dans ce navigateur. L’ancienne version est gardée dans Paramètres → Stockage.' };
}

/** Both sides already hold the same data: remember it, so the next change here is known as "local only". */
export function rememberInSync(user: CloudUser, snapshot: AccountSnapshot, storage: Storage = localStorage): void {
  const { remote, remoteData } = snapshot;
  if (!remote || !remoteData) return;
  // Only when the data of this browser is, right now, the same as the account's.
  if (dataFingerprint(pickData(useAppStore.getState())) !== dataFingerprint(remoteData)) return;
  const link = readSyncLink(storage);
  if (link?.userId === user.id && link.revision === remote.revision) return;
  writeSyncLink(storage, { userId: user.id, email: user.email, revision: remote.revision, fingerprint: dataFingerprint(remoteData), syncedAt: nowLocal() });
}
