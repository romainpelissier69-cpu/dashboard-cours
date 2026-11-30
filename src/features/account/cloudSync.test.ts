import { beforeEach, describe, expect, it } from 'vitest';
import frozen from '../../test/fixtures/v1-backup.json';
import { makeData, makeFiche, makeSubject } from '../../test/fixtures';
import { createEmptyData, type AppData } from '../../store/data';
import { SCHEMA_VERSION, STORAGE_KEY } from '../../store/migrations';
import {
  backupBeforeSync,
  canReceive,
  canSend,
  dataFingerprint,
  decideSync,
  formatDateTime,
  formatDifference,
  parisDateTime,
  readCloudData,
  readSyncBackup,
  readSyncLink,
  settingsDiffer,
  summarizeDifferences,
  SYNC_BACKUP_KEY,
  SYNC_LINK_KEY,
  toCloudData,
  writeSyncLink,
  type RemoteDocument,
  type SyncInput,
  type SyncLink,
} from './cloudSync';

const subject = makeSubject();
const local = makeData({ subjects: [subject], fiches: [makeFiche()] });
const other = makeData({ subjects: [subject], fiches: [makeFiche(), makeFiche({ id: 'fiche-2', title: 'Chine' })] });

function remoteOf(data: AppData, revision = 3, schemaVersion = SCHEMA_VERSION): RemoteDocument {
  return { schemaVersion, revision, updatedAt: '2026-11-29 14:05', data: toCloudData(data) };
}

function linkOf(data: AppData, revision = 3, userId = 'user-a'): SyncLink {
  return { userId, email: 'a@example.test', revision, fingerprint: dataFingerprint(data), syncedAt: '2026-11-29 14:00' };
}

function decide(overrides: Partial<SyncInput>): ReturnType<typeof decideSync> {
  return decideSync({ userId: 'user-a', local, remote: null, remoteData: null, link: null, ...overrides });
}

describe('dataFingerprint', () => {
  it('ignores key order and the date of the last export', () => {
    const reordered = JSON.parse(JSON.stringify({ ...local, settings: { ...local.settings, lastExportAt: '2026-11-29' } })) as AppData;
    expect(dataFingerprint(reordered)).toBe(dataFingerprint(local));
  });

  it('changes when a fiche changes', () => {
    expect(dataFingerprint(other)).not.toBe(dataFingerprint(local));
    expect(dataFingerprint(makeData({ ...local, fiches: [makeFiche({ status: 'maitrise' })] }))).not.toBe(dataFingerprint(local));
  });
});

describe('toCloudData and readCloudData', () => {
  it('round-trips the data without anything else', () => {
    const withExtra = { ...local, planMeta: { generatedAt: 'x', alerts: [], fingerprint: 'y' }, past: [] } as unknown as AppData;
    const sent = toCloudData(withExtra);
    expect(Object.keys(sent)).not.toContain('planMeta');
    expect(Object.keys(sent)).not.toContain('past');
    expect(readCloudData({ data: JSON.parse(JSON.stringify(sent)), schemaVersion: SCHEMA_VERSION })).toEqual({ ok: true, data: local });
  });

  it('reads a document saved in version 8: reviewed fiches keep their date and count once (P2-M17)', () => {
    const v8 = { ...toCloudData(local), fiches: [{ ...local.fiches[0], lastReviewedAt: '2026-11-20' }] };
    const result = readCloudData({ data: JSON.parse(JSON.stringify(v8)), schemaVersion: 8 });
    expect(result).toEqual({ ok: true, data: { ...local, fiches: [{ ...local.fiches[0], lastReviewedAt: '2026-11-20' }] } });
  });

  it('migrates a document saved by an older version (frozen V1 backup)', () => {
    const result = readCloudData({ data: frozen.state, schemaVersion: frozen.version });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.fiches).toEqual(frozen.state.fiches);
  });

  it('refuses a document saved by a newer version of the app', () => {
    const result = readCloudData({ data: toCloudData(local), schemaVersion: SCHEMA_VERSION + 1 });
    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/version plus récente/) });
  });

  it('refuses content that is not an object, or breaks the schema', () => {
    expect(readCloudData({ data: [], schemaVersion: SCHEMA_VERSION }).ok).toBe(false);
    expect(readCloudData({ data: null, schemaVersion: SCHEMA_VERSION }).ok).toBe(false);
    const broken = { ...toCloudData(local), fiches: [{ ...makeFiche(), courseDate: '2026-02-30' }] };
    expect(readCloudData({ data: broken, schemaVersion: SCHEMA_VERSION })).toMatchObject({ ok: false });
  });
});

describe('decideSync', () => {
  it('has nothing to do when both sides are empty', () => {
    const empty = createEmptyData();
    expect(decide({ local: empty })).toBe('empty');
    expect(decide({ local: empty, remote: remoteOf(empty), remoteData: empty })).toBe('empty');
  });

  it('offers the first upload when the account is empty (no document, or an empty one)', () => {
    expect(decide({})).toBe('first-upload');
    const empty = createEmptyData();
    expect(decide({ remote: remoteOf(empty, 1), remoteData: empty })).toBe('first-upload');
  });

  it('offers to get the account on a new browser', () => {
    expect(decide({ local: createEmptyData(), remote: remoteOf(other), remoteData: other })).toBe('first-download');
  });

  it('is in sync when both sides hold the same data, even never linked', () => {
    expect(decide({ remote: remoteOf(local), remoteData: local })).toBe('in-sync');
    expect(decide({ remote: remoteOf(local), remoteData: local, link: linkOf(local, 1) })).toBe('in-sync');
  });

  it('knows which side changed since the last exchange', () => {
    // Changed here only: the account still has the revision this browser sent.
    expect(decide({ local: other, remote: remoteOf(local, 3), remoteData: local, link: linkOf(local, 3) })).toBe('local-ahead');
    // Changed on the account only (another browser sent revision 4).
    expect(decide({ remote: remoteOf(other, 4), remoteData: other, link: linkOf(local, 3) })).toBe('remote-ahead');
    // Both changed.
    const third = makeData({ subjects: [subject] });
    expect(decide({ local: third, remote: remoteOf(other, 4), remoteData: other, link: linkOf(local, 3) })).toBe('diverged');
  });

  it('never offers to send an empty browser over an account that has data', () => {
    const empty = createEmptyData();
    // Even with a link saying the account did not change since this browser's last exchange.
    expect(decide({ local: empty, remote: remoteOf(other, 3), remoteData: other, link: linkOf(other, 3) })).toBe('first-download');
    expect(canSend('first-download')).toBe(false);
  });

  it('never silently picks a side when both have different data and were never linked', () => {
    expect(decide({ remote: remoteOf(other), remoteData: other })).toBe('diverged');
  });

  it('treats an inconsistent link as diverged', () => {
    expect(decide({ remote: remoteOf(other, 3), remoteData: other, link: linkOf(local, 3) })).toBe('diverged');
  });

  it('blocks sending data linked to another account', () => {
    const status = decide({ remote: null, link: linkOf(local, 3, 'user-b') });
    expect(status).toBe('other-account');
    expect(canSend(status)).toBe(false);
    expect(canReceive(status)).toBe(true);
    // An empty browser is not anyone's: the old link no longer matters.
    expect(decide({ local: createEmptyData(), remote: remoteOf(other), remoteData: other, link: linkOf(local, 3, 'user-b') })).toBe(
      'first-download',
    );
  });

  // A device left on version 8 meets a version 9 account through this same rule (`remote.schemaVersion > SCHEMA_VERSION`):
  // it is tested with « one more than this code », which is what the next mission (10) will be for this one.
  it('exchanges nothing with a document saved by a newer version', () => {
    const status = decide({ remote: remoteOf(other, 3, SCHEMA_VERSION + 1), remoteData: null });
    expect(status).toBe('app-outdated');
    expect(canSend(status)).toBe(false);
    expect(canReceive(status)).toBe(false);
  });

  it('allows sending and receiving only where it is safe or chosen', () => {
    expect(canSend('in-sync')).toBe(false);
    expect(canSend('remote-ahead')).toBe(false);
    expect(canReceive('local-ahead')).toBe(false);
    expect(canReceive('first-upload')).toBe(false);
  });
});

describe('summarizeDifferences', () => {
  it('lists only the collections that differ', () => {
    const here = makeData({ subjects: [subject], fiches: [makeFiche(), makeFiche({ id: 'fiche-3' })] });
    const there = makeData({ subjects: [subject], fiches: [makeFiche({ status: 'moyen' }), makeFiche({ id: 'fiche-2' })] });
    const diffs = summarizeDifferences(here, there);
    expect(diffs).toEqual([{ key: 'fiches', label: 'Fiches', local: 2, remote: 2, onlyLocal: 1, onlyRemote: 1, changed: 1 }]);
    expect(formatDifference(diffs[0]!)).toBe('Fiches : 2 ici, 2 sur le compte (1 seulement ici, 1 seulement sur le compte, 1 différente)');
  });

  it('says when only the settings differ', () => {
    const changed = makeData({ ...local, settings: { ...local.settings, dayEnd: '22:00' } });
    expect(summarizeDifferences(local, changed)).toEqual([]);
    expect(settingsDiffer(local, changed)).toBe(true);
    expect(settingsDiffer(local, makeData({ ...local, settings: { ...local.settings, lastExportAt: '2026-11-01' } }))).toBe(false);
  });
});

describe('sync link and copy before sync', () => {
  beforeEach(() => localStorage.clear());

  it('stores the link outside the data, and ignores a damaged one', () => {
    expect(readSyncLink(localStorage)).toBeNull();
    const link = linkOf(local);
    expect(writeSyncLink(localStorage, link)).toBe(true);
    expect(readSyncLink(localStorage)).toEqual(link);
    localStorage.setItem(SYNC_LINK_KEY, '{"userId":3}');
    expect(readSyncLink(localStorage)).toBeNull();
    localStorage.setItem(SYNC_LINK_KEY, 'not json');
    expect(readSyncLink(localStorage)).toBeNull();
  });

  it('copies the raw stored data before it is replaced', () => {
    const raw = JSON.stringify({ state: frozen.state, version: frozen.version });
    localStorage.setItem(STORAGE_KEY, raw);
    expect(backupBeforeSync(localStorage, 'Récupération depuis le compte', '2026-11-29')).toBe(true);
    expect(readSyncBackup(localStorage)).toEqual({ savedOn: '2026-11-29', reason: 'Récupération depuis le compte', raw });
    expect(localStorage.getItem(STORAGE_KEY)).toBe(raw);
  });

  it('has nothing to copy on an empty browser', () => {
    expect(backupBeforeSync(localStorage, 'x', '2026-11-29')).toBe(true);
    expect(localStorage.getItem(SYNC_BACKUP_KEY)).toBeNull();
  });

  it('reports a failed copy, so nothing gets overwritten', () => {
    localStorage.setItem(STORAGE_KEY, '{"state":{},"version":8}');
    const full = {
      getItem: (key: string) => localStorage.getItem(key),
      setItem: () => {
        throw new DOMException('full', 'QuotaExceededError');
      },
      removeItem: () => undefined,
    } as unknown as Storage;
    expect(backupBeforeSync(full, 'x', '2026-11-29')).toBe(false);
  });
});

describe('dates of the account', () => {
  it('shows server times in Paris time', () => {
    expect(parisDateTime('2026-11-29T13:05:00.000Z')).toBe('2026-11-29 14:05');
    expect(parisDateTime('2026-07-01T10:00:00+00:00')).toBe('2026-07-01 12:00');
    expect(parisDateTime('n/a')).toBe('n/a');
    expect(formatDateTime('2026-11-29 14:05')).toBe('le 29/11/2026 à 14:05');
  });
});
