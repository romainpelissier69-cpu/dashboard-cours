// @vitest-environment node
// Automatic synchronisation between two browsers of the same account (P2-M15 acceptance criteria),
// on the real server rules (PGlite) for the scenarios, on an in-memory server for the timings.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import frozen from '../../test/fixtures/v1-backup.json';
import { makeCard, makeData, makeFiche, makeSession, makeSubject } from '../../test/fixtures';
import { addUser, createPgliteBackend, createSupabaseLikeDb } from '../../test/pgliteSupabase';
import { createEmptyData, type AppData } from '../../store/data';
import { migrate, SCHEMA_VERSION, STORAGE_KEY } from '../../store/migrations';
import * as ops from '../../store/operations';
import type { Fiche } from '../../lib/schemas';
import { cloudError, type CloudBackend, type CloudUser } from './cloudBackend';
import { dataFingerprint, readSyncBackup, readSyncLink, toCloudData, writeSyncLink, type RemoteDocument } from './cloudSync';
import { createSyncEngine, DELETION_CONFIRM_THRESHOLD, HOLD_MAX_MS, LATE_SEND_DELAY_MS, POLL_INTERVAL_MS, SEND_DELAY_MS, type SyncEngine } from './syncEngine';
import { createMemorySyncStore, type SyncStore } from './syncStore';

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

const USER: CloudUser = { id: '00000000-0000-4000-8000-00000000000a', email: 'romain@example.test' };

const histoire = makeSubject();
const start = makeData({
  subjects: [histoire],
  fiches: [
    makeFiche({ id: 'f1', title: 'Asie', contentMd: 'Asie v1' }),
    makeFiche({ id: 'f2', title: 'Chine', contentMd: 'Chine v1' }),
    makeFiche({ id: 'f3', title: 'Japon', contentMd: 'Japon v1' }),
  ],
});

/** One browser: its own storage (data key, link, copies), its own store, its own engine. */
type Browser = {
  storage: MemoryStorage;
  store: SyncStore;
  engine: SyncEngine;
  online: boolean;
  data: () => AppData;
  set: (data: AppData, late?: boolean) => void;
  edit: (ficheId: string, patch: Partial<Fiche>) => void;
};

function makeBrowser(backend: CloudBackend | (() => CloudBackend), initial: AppData = createEmptyData()): Browser {
  const storage = new MemoryStorage();
  const store = createMemorySyncStore();
  let data = initial;
  // Like Zustand persist: the data key always holds the current data.
  const persist = () => storage.setItem(STORAGE_KEY, JSON.stringify({ state: { ...data, planMeta: null }, version: SCHEMA_VERSION }));
  persist();
  const browser: Browser = {
    storage,
    store,
    online: true,
    engine: undefined as unknown as SyncEngine,
    data: () => data,
    set(next, late) {
      data = next;
      persist();
      browser.engine.notifyLocalChange(late);
    },
    edit(ficheId, patch) {
      const fiche = data.fiches.find((f) => f.id === ficheId)!;
      browser.set(ops.upsertFiche(data, { ...fiche, ...patch }));
    },
  };
  let counter = 0;
  browser.engine = createSyncEngine({
    loadBackend: async () => (typeof backend === 'function' ? backend() : backend),
    store,
    storage: storage as unknown as Storage,
    getLocal: () => data,
    applyLocal: (next) => {
      data = next;
      persist();
    },
    now: () => '2026-11-29 18:00',
    today: () => '2026-11-29',
    isOnline: () => browser.online,
    newId: (label) => `${label.toLowerCase().replace(/[^a-z]+/g, '-')}-${++counter}`,
  });
  return browser;
}

/** The browser receives the account's document, as « Récupérer depuis mon compte » does (P2-M14). */
async function linkByReceiving(browser: Browser, backend: CloudBackend) {
  const fetched = await backend.fetchDocument();
  if (!fetched.ok || !fetched.value) throw new Error('no document');
  const { planMeta: _p, ...data } = migrate(fetched.value.data, fetched.value.schemaVersion);
  void _p;
  browser.set(data);
  writeSyncLink(browser.storage as unknown as Storage, {
    userId: USER.id,
    email: USER.email,
    revision: fetched.value.revision,
    fingerprint: dataFingerprint(data),
    syncedAt: '2026-11-29 17:00',
  });
}

function fiche(browser: Browser, id: string): Fiche | undefined {
  return browser.data().fiches.find((f) => f.id === id);
}

describe('automatic synchronisation on the real server rules', () => {
  let db: PGlite;
  let backend: CloudBackend;
  let pc: Browser;
  let phone: Browser;

  beforeAll(async () => {
    db = await createSupabaseLikeDb();
  }, 30_000);

  beforeEach(async () => {
    await db.exec('truncate public.app_document_history, public.app_documents; delete from auth.users;');
    await addUser(db, USER.id, USER.email);
    backend = createPgliteBackend(db, USER);
    await backend.saveDocument({ expectedRevision: null, schemaVersion: SCHEMA_VERSION, data: start });
    pc = makeBrowser(backend);
    phone = makeBrowser(backend);
    await linkByReceiving(pc, backend);
    await linkByReceiving(phone, backend);
  });

  async function serverData(): Promise<AppData> {
    const fetched = await backend.fetchDocument();
    if (!fetched.ok || !fetched.value) throw new Error('no document');
    return fetched.value.data as AppData;
  }

  it('is up to date when nothing changed, with a cheap check only once the base is taken', async () => {
    const spy = vi.spyOn(backend, 'fetchDocument');
    await pc.engine.syncNow('open');
    expect(pc.engine.getView().phase).toBe('idle');
    expect(spy).toHaveBeenCalledTimes(1); // first opening: takes the base
    await pc.engine.syncNow('visible');
    await pc.engine.syncNow('poll');
    expect(spy).toHaveBeenCalledTimes(1);
    expect(pc.engine.getView().phase).toBe('idle');
  });

  it('keeps two different fiches changed in two browsers, without a question (criterion 1)', async () => {
    pc.edit('f1', { contentMd: 'Asie (PC)' });
    phone.edit('f2', { contentMd: 'Chine (téléphone)' });
    await pc.engine.syncNow('change');
    await phone.engine.syncNow('change');
    await pc.engine.syncNow('visible');
    for (const browser of [pc, phone]) {
      expect(fiche(browser, 'f1')!.contentMd).toBe('Asie (PC)');
      expect(fiche(browser, 'f2')!.contentMd).toBe('Chine (téléphone)');
      expect(browser.engine.getView()).toMatchObject({ phase: 'idle', conflicts: [] });
    }
    expect(dataFingerprint(await serverData())).toBe(dataFingerprint(pc.data()));
  });

  it('presents the same fiche changed in two browsers, and nothing is lost (criterion 2)', async () => {
    pc.edit('f1', { contentMd: 'Asie (PC)' });
    await pc.engine.syncNow('change');
    phone.edit('f1', { contentMd: 'Asie (téléphone)' });
    await phone.engine.syncNow('change');

    const view = phone.engine.getView();
    expect(view.phase).toBe('conflicts');
    expect(view.conflicts).toHaveLength(1);
    expect(view.conflicts[0]).toMatchObject({ key: 'fiches/f1', fields: ['contentMd'] });
    expect(view.conflicts[0]!.local!.contentMd).toBe('Asie (téléphone)');
    expect(view.conflicts[0]!.remote!.contentMd).toBe('Asie (PC)');
    // Each side keeps its version until the choice.
    expect(fiche(phone, 'f1')!.contentMd).toBe('Asie (téléphone)');
    expect((await serverData()).fiches[0]!.contentMd).toBe('Asie (PC)');
    // Still presented after a reload of the phone (a new engine on the same storage).
    expect(readSyncLink(phone.storage as unknown as Storage)?.conflicts).toBe(1);

    await phone.engine.resolve('fiches/f1', 'local');
    expect(phone.engine.getView()).toMatchObject({ phase: 'idle', conflicts: [] });
    expect((await serverData()).fiches[0]!.contentMd).toBe('Asie (téléphone)');
    await pc.engine.syncNow('visible');
    expect(fiche(pc, 'f1')!.contentMd).toBe('Asie (téléphone)');
    // The PC's version is not lost: copy of the PC before the change, and the server's history.
    expect(readSyncBackup(pc.storage as unknown as Storage)?.raw).toContain('Asie (PC)');
    const previous = await backend.fetchVersion(2);
    expect(previous.ok && JSON.stringify(previous.value?.data)).toContain('Asie (PC)');
  });

  it('keeps both versions when asked', async () => {
    pc.edit('f1', { contentMd: 'Asie (PC)' });
    await pc.engine.syncNow('change');
    phone.edit('f1', { contentMd: 'Asie (téléphone)' });
    await phone.engine.syncNow('change');
    await phone.engine.resolve('fiches/f1', 'both');
    await pc.engine.syncNow('visible');
    for (const browser of [pc, phone]) {
      const contents = browser.data().fiches.map((f) => f.contentMd);
      expect(contents).toContain('Asie (PC)');
      expect(contents).toContain('Asie (téléphone)');
    }
  });

  it('sends the changes made offline when the network is back (criterion 3)', async () => {
    // Opened once since the update: it took its base.
    await phone.engine.syncNow('open');
    phone.online = false;
    phone.edit('f2', { contentMd: 'Chine (dans le métro)' });
    await phone.engine.syncNow('change');
    expect(phone.engine.getView().phase).toBe('offline');
    expect((await serverData()).fiches[1]!.contentMd).toBe('Chine v1');
    // Meanwhile the PC works and syncs several times.
    for (let step = 1; step <= 7; step += 1) {
      pc.edit('f1', { contentMd: `Asie v${step + 1}` });
      await pc.engine.syncNow('change');
    }
    phone.online = true;
    phone.engine.notifyOnline();
    await phone.engine.syncNow('online');
    expect(phone.engine.getView().phase).toBe('idle');
    const server = await serverData();
    expect(server.fiches.map((f) => f.contentMd)).toEqual(['Asie v8', 'Chine (dans le métro)', 'Japon v1']);
    expect(fiche(phone, 'f1')!.contentMd).toBe('Asie v8');
  });

  it('also waits when the server cannot be reached although the device says it is online', async () => {
    let reachable = true;
    const flaky: CloudBackend = {
      ...backend,
      fetchRevision: async () => (reachable ? backend.fetchRevision() : { ok: false, error: cloudError('offline') }),
      fetchDocument: async () => (reachable ? backend.fetchDocument() : { ok: false, error: cloudError('offline') }),
    };
    const laptop = makeBrowser(flaky);
    await linkByReceiving(laptop, backend);
    reachable = false;
    laptop.edit('f3', { status: 'maitrise' });
    await laptop.engine.syncNow('change');
    expect(laptop.engine.getView()).toMatchObject({ phase: 'offline', message: expect.stringMatching(/partiront au retour du réseau/) });
    laptop.engine.stop();
    reachable = true;
    await laptop.engine.syncNow('retry');
    expect((await serverData()).fiches[2]!.status).toBe('maitrise');
  });

  it('never brings back a deleted fiche (criterion 4)', async () => {
    pc.set(ops.deleteFiche(pc.data(), 'f2'));
    await pc.engine.syncNow('change');
    phone.edit('f1', { title: 'Asie-Pacifique' });
    await phone.engine.syncNow('change');
    await pc.engine.syncNow('visible');
    for (const browser of [pc, phone]) {
      expect(browser.data().fiches.map((f) => f.id)).toEqual(['f1', 'f3']);
      expect(fiche(browser, 'f1')!.title).toBe('Asie-Pacifique');
    }
    expect((await serverData()).fiches.map((f) => f.id)).toEqual(['f1', 'f3']);
  });

  it('presents a deletion against a change (criterion 4)', async () => {
    pc.set(ops.deleteFiche(pc.data(), 'f3'));
    await pc.engine.syncNow('change');
    phone.edit('f3', { contentMd: 'Japon (téléphone)' });
    await phone.engine.syncNow('change');
    expect(phone.engine.getView().conflicts).toMatchObject([{ key: 'fiches/f3', reason: 'deleted-there' }]);
    expect(fiche(phone, 'f3')!.contentMd).toBe('Japon (téléphone)');
    await phone.engine.resolve('fiches/f3', 'local');
    await pc.engine.syncNow('visible');
    expect(fiche(pc, 'f3')!.contentMd).toBe('Japon (téléphone)');
  });

  it('keeps one answer when the same card is reviewed offline on two devices, without a question (P2-M28)', async () => {
    pc.set({ ...pc.data(), cards: [makeCard({ id: 'c1', ficheId: 'f1' }), makeCard({ id: 'c2', ficheId: 'f2' }), makeCard({ id: 'c3', ficheId: 'f3' })] });
    await pc.engine.syncNow('change');
    await phone.engine.syncNow('open');
    pc.online = phone.online = false;
    const review = (browser: Browser, id: string, step: number, lastOn: string) => {
      const card = browser.data().cards.find((c) => c.id === id)!;
      browser.set(ops.upsertCard(browser.data(), { ...card, review: { step, lastOn, dueOn: '2027-01-15', count: 1, lapses: 0 } }));
    };
    review(pc, 'c1', 1, '2026-11-28');
    review(pc, 'c2', 1, '2026-11-28');
    review(phone, 'c1', 0, '2026-11-29');
    review(phone, 'c3', 1, '2026-11-29');
    pc.online = phone.online = true;
    await pc.engine.syncNow('online');
    await phone.engine.syncNow('online');
    await pc.engine.syncNow('poll');
    for (const browser of [pc, phone]) {
      expect(browser.engine.getView()).toMatchObject({ phase: 'idle', conflicts: [] });
      expect(browser.data().cards.map((c) => [c.id, c.review?.step, c.review?.lastOn]).sort()).toEqual([
        ['c1', 0, '2026-11-29'],
        ['c2', 1, '2026-11-28'],
        ['c3', 1, '2026-11-29'],
      ]);
    }
  });

  it('does not send the same content back and forth when both devices added something (P2-M28)', async () => {
    pc.set(ops.upsertFiche(pc.data(), makeFiche({ id: 'pc-1', title: 'Ajout du PC' })));
    phone.set(ops.upsertFiche(phone.data(), makeFiche({ id: 'tel-1', title: 'Ajout du téléphone' })));
    await pc.engine.syncNow('change');
    await phone.engine.syncNow('change');
    await pc.engine.syncNow('poll');
    const settled = (await backend.fetchRevision()) as { ok: true; value: number | null };
    for (let round = 0; round < 3; round += 1) {
      await phone.engine.syncNow('poll');
      await pc.engine.syncNow('poll');
    }
    expect(await backend.fetchRevision()).toEqual(settled);
    expect(pc.data().fiches.map((f) => f.id).sort()).toEqual(phone.data().fiches.map((f) => f.id).sort());
  });

  it('merges again when another browser saved during the sending', async () => {
    let raced = false;
    const racing: CloudBackend = {
      ...backend,
      async saveDocument(input) {
        if (!raced) {
          raced = true;
          pc.edit('f1', { contentMd: 'Asie (PC, au même moment)' });
          await pc.engine.syncNow('change');
        }
        return backend.saveDocument(input);
      },
    };
    const tablet = makeBrowser(racing);
    await linkByReceiving(tablet, backend);
    tablet.edit('f2', { contentMd: 'Chine (tablette)' });
    await tablet.engine.syncNow('change');
    expect(tablet.engine.getView().phase).toBe('idle');
    const server = await serverData();
    expect(server.fiches.map((f) => f.contentMd)).toEqual(['Asie (PC, au même moment)', 'Chine (tablette)', 'Japon v1']);
    expect(fiche(tablet, 'f1')!.contentMd).toBe('Asie (PC, au même moment)');
  });

  it('copies this browser’s data before changing it, and keeps the last copies', async () => {
    pc.edit('f1', { contentMd: 'Asie (PC)' });
    await pc.engine.syncNow('change');
    const before = phone.storage.getItem(STORAGE_KEY);
    await phone.engine.syncNow('visible');
    expect(readSyncBackup(phone.storage as unknown as Storage)).toMatchObject({ raw: before, savedOn: '2026-11-29' });
    await vi.waitFor(async () => expect((await phone.store.listSnapshots()).map((s) => s.raw)).toEqual([before]));
  });

  it('uses the version kept by the server as base when this browser has none (link of P2-M14)', async () => {
    // The phone was linked before P2-M15: no base stored. The PC saved twice since.
    pc.edit('f1', { contentMd: 'Asie v2' });
    await pc.engine.syncNow('change');
    pc.edit('f3', { contentMd: 'Japon v2' });
    await pc.engine.syncNow('change');
    phone.set(ops.deleteFiche(phone.data(), 'f2'));
    await phone.engine.syncNow('change');
    // Without a base the deletion would look like an addition on the account; with it, it is a deletion.
    expect(phone.engine.getView().conflicts).toEqual([]);
    expect((await serverData()).fiches.map((f) => f.contentMd)).toEqual(['Asie v2', 'Japon v2']);
  });

  it('takes a base at opening when linked before P2-M15, so it survives many saves elsewhere', async () => {
    await phone.engine.syncNow('open');
    expect(await phone.store.getBase(USER.id)).toMatchObject({ revision: 1 });
    for (let step = 1; step <= 7; step += 1) {
      pc.edit('f1', { contentMd: `Asie v${step + 1}` });
      await pc.engine.syncNow('change');
    }
    phone.set(ops.deleteFiche(phone.data(), 'f2'));
    await phone.engine.syncNow('change');
    expect(phone.engine.getView().conflicts).toEqual([]);
    expect((await serverData()).fiches.map((f) => f.contentMd)).toEqual(['Asie v8', 'Japon v1']);
  });

  it('keeps everything when no base can be found at all (more than 5 versions since)', async () => {
    for (let step = 1; step <= 7; step += 1) {
      pc.edit('f1', { contentMd: `Asie v${step + 1}` });
      await pc.engine.syncNow('change');
    }
    // Base lost (storage cleared): only possible when this browser never synchronised since P2-M14.
    phone.set(ops.deleteFiche(phone.data(), 'f2'));
    await phone.engine.syncNow('change');
    // The deletion cannot be told from an addition: the fiche comes back rather than being lost, and
    // the fiche changed on both sides is presented.
    expect(fiche(phone, 'f2')).toBeDefined();
    expect(phone.engine.getView()).toMatchObject({ phase: 'conflicts', conflicts: [{ key: 'fiches/f1' }] });
    expect(fiche(phone, 'f1')!.contentMd).toBe('Asie v1');
  });

  it('never sends from an empty browser', async () => {
    phone.set(createEmptyData());
    await phone.engine.syncNow('change');
    expect(phone.engine.getView()).toMatchObject({ phase: 'error', message: expect.stringMatching(/vide/) });
    expect((await serverData()).fiches).toHaveLength(3);
  });

  it('asks before deleting many items of the account', async () => {
    const many = makeData({
      subjects: [histoire, makeSubject({ id: 'maths', name: 'Maths' })],
      fiches: Array.from({ length: DELETION_CONFIRM_THRESHOLD + 2 }, (_, i) => makeFiche({ id: `m${i}`, title: `Fiche ${i}` })),
    });
    pc.set(many);
    await pc.engine.syncNow('change');
    // The first sending deletes the 3 fiches of the start only: no question.
    expect(pc.engine.getView().phase).toBe('idle');
    await phone.engine.syncNow('visible');
    phone.set(ops.deleteSubject(phone.data(), 'histoire'));
    await phone.engine.syncNow('change');
    expect(phone.engine.getView()).toMatchObject({ phase: 'confirm', pendingDeletions: DELETION_CONFIRM_THRESHOLD + 3 });
    expect((await serverData()).fiches).toHaveLength(DELETION_CONFIRM_THRESHOLD + 2);
    await phone.engine.confirmDeletions();
    expect(phone.engine.getView().phase).toBe('idle');
    expect((await serverData()).fiches).toHaveLength(0);
  });

  it('pauses when turned off, and takes up again when turned on', async () => {
    await phone.engine.setAuto(false);
    expect(phone.engine.getView().phase).toBe('paused');
    phone.edit('f1', { title: 'Asie (en pause)' });
    await phone.engine.syncNow('change');
    expect((await serverData()).fiches[0]!.title).toBe('Asie');
    expect(readSyncLink(phone.storage as unknown as Storage)?.auto).toBe(false);
    await phone.engine.setAuto(true);
    expect((await serverData()).fiches[0]!.title).toBe('Asie (en pause)');
    expect(readSyncLink(phone.storage as unknown as Storage)?.auto).toBeUndefined();
  });

  it('waits for a reload when the account was saved by a newer version of the app', async () => {
    const current = await backend.fetchDocument();
    if (!current.ok || !current.value) throw new Error('no document');
    await backend.saveDocument({ expectedRevision: current.value.revision, schemaVersion: SCHEMA_VERSION + 1, data: start });
    phone.edit('f1', { title: 'x' });
    await phone.engine.syncNow('change');
    expect(phone.engine.getView().phase).toBe('app-outdated');
  });

  it('is off for a browser that is not linked, or linked to another account', async () => {
    const fresh = makeBrowser(backend, start);
    await fresh.engine.syncNow('open');
    expect(fresh.engine.getView().phase).toBe('off');
    writeSyncLink(fresh.storage as unknown as Storage, { userId: 'someone-else', email: 'x@example.test', revision: 1, fingerprint: 'x', syncedAt: '' });
    await fresh.engine.syncNow('open');
    expect(fresh.engine.getView().phase).toBe('off');
  });

  it('synchronises the frozen V1 backup without losing anything', async () => {
    const { planMeta: _p, ...v1 } = migrate(frozen.state, frozen.version);
    void _p;
    const laptop = makeBrowser(backend, v1);
    const current = await backend.fetchDocument();
    if (!current.ok || !current.value) throw new Error('no document');
    // « Garder les données de ce navigateur » (P2-M14), then linked.
    const saved = await backend.saveDocument({ expectedRevision: current.value.revision, schemaVersion: SCHEMA_VERSION, data: v1 });
    if (!saved.ok) throw new Error('not saved');
    writeSyncLink(laptop.storage as unknown as Storage, { userId: USER.id, email: USER.email, revision: saved.value.revision, fingerprint: dataFingerprint(v1), syncedAt: '' });
    await phone.engine.syncNow('visible');
    expect(dataFingerprint(phone.data())).toBe(dataFingerprint(v1));
    const first = v1.fiches[0]!;
    phone.edit(first.id, { contentMd: `${first.contentMd}\n\nAjout` });
    await phone.engine.syncNow('change');
    await laptop.engine.syncNow('visible');
    expect(laptop.data().fiches.find((f) => f.id === first.id)!.contentMd).toMatch(/Ajout$/);
    expect(dataFingerprint(laptop.data())).toBe(dataFingerprint(phone.data()));
    expect(toCloudData(laptop.data()).journal).toEqual(v1.journal);
  });
});

/** In-memory account: same rules as the server for revisions (and a switch to go offline). */
function memoryAccount(initial: AppData) {
  let doc: RemoteDocument = { schemaVersion: SCHEMA_VERSION, revision: 1, updatedAt: '', data: toCloudData(initial) };
  const calls = { revision: 0, fetch: 0, save: 0 };
  let offline = false;
  const backend: CloudBackend = {
    getUser: async () => USER,
    onUserChange: () => () => undefined,
    sendCode: async () => ({ ok: true, value: undefined }),
    verifyCode: async () => ({ ok: true, value: USER }),
    signOut: async () => undefined,
    fetchRevision: async () => (calls.revision++, offline ? { ok: false, error: cloudError('offline') } : { ok: true, value: doc.revision }),
    fetchDocument: async () => (calls.fetch++, offline ? { ok: false, error: cloudError('offline') } : { ok: true, value: structuredClone(doc) }),
    fetchVersion: async (revision) => ({ ok: true, value: revision === doc.revision ? structuredClone(doc) : null }),
    saveDocument: async ({ expectedRevision, data }) => {
      calls.save++;
      if (offline) return { ok: false, error: cloudError('offline') };
      if (expectedRevision !== doc.revision) return { ok: false, error: cloudError('conflict') };
      doc = { schemaVersion: SCHEMA_VERSION, revision: doc.revision + 1, updatedAt: '', data: structuredClone(toCloudData(data)) };
      return { ok: true, value: { revision: doc.revision, updatedAt: '' } };
    },
  };
  return { backend, calls, setOffline: (value: boolean) => (offline = value), doc: () => doc };
}

describe('timing of the automatic synchronisation', () => {
  afterEach(() => vi.useRealTimers());

  async function linked() {
    const account = memoryAccount(start);
    const browser = makeBrowser(account.backend);
    await linkByReceiving(browser, account.backend);
    return { account, browser };
  }

  it('sends a change after a few seconds, once for several quick changes', async () => {
    vi.useFakeTimers();
    const { account, browser } = await linked();
    browser.edit('f1', { title: 'A' });
    expect(browser.engine.getView().phase).toBe('pending');
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS - 500);
    browser.edit('f1', { title: 'AB' });
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS - 1);
    expect(account.calls.save).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    await vi.waitFor(() => expect(account.calls.save).toBe(1));
    expect((account.doc().data as AppData).fiches[0]!.title).toBe('AB');
    // The synchronisation's own writing does not count as a change.
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS * 3);
    expect(account.calls.save).toBe(1);
  });

  it('checks the account every minute while visible, with the revision only', async () => {
    vi.useFakeTimers();
    const { account, browser } = await linked();
    browser.engine.start();
    await vi.advanceTimersByTimeAsync(0);
    const afterOpen = account.calls.revision;
    expect(afterOpen).toBe(1);
    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 3);
    expect(account.calls.revision).toBe(afterOpen + 3);
    expect(account.calls.fetch).toBe(2); // the linking read, and the base taken at opening
    browser.engine.stop();
  });

  describe('during a card session (P2-M28)', () => {
    /** Forty cards of the account, and one answer every 12 seconds. */
    async function withCards() {
      const account = memoryAccount(ops.upsertCard(start, makeCard({ id: 'c0', subjectId: histoire.id, ficheId: 'f1' })));
      const browser = makeBrowser(account.backend);
      await linkByReceiving(browser, account.backend);
      browser.engine.start();
      await vi.advanceTimersByTimeAsync(SEND_DELAY_MS);
      const answer = async (count: number) => {
        for (let i = 0; i < count; i++) {
          await vi.advanceTimersByTimeAsync(12_000);
          const card = browser.data().cards[0]!;
          browser.set(ops.upsertCard(browser.data(), { ...card, review: { step: 1, dueOn: '2026-12-02', lastOn: '2026-11-29', count: (card.review?.count ?? 0) + 1, lapses: 0 } }));
        }
      };
      const sent = () => (account.doc().data as AppData).cards[0]!.review?.count;
      return { account, browser, answer, sent };
    }

    it('sends 40 answers once, at the end (criterion 9)', async () => {
      vi.useFakeTimers();
      const { account, browser, answer, sent } = await withCards();
      const release = browser.engine.hold();
      await answer(40);
      expect(account.calls.save).toBe(0);
      expect(browser.engine.getView()).toMatchObject({ phase: 'pending', late: true });
      // Closed at this very moment, nothing would be missing on the device.
      expect(browser.storage.getItem(STORAGE_KEY)).toContain('"count":40');
      release();
      await vi.advanceTimersByTimeAsync(SEND_DELAY_MS);
      await vi.waitFor(() => expect(account.calls.save).toBe(1));
      expect(sent()).toBe(40);
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 5);
      expect(account.calls.save).toBe(1);
      expect(browser.engine.getView().phase).toBe('idle');
      browser.engine.stop();
    });

    it('sends when the page is hidden, but not twice in two minutes', async () => {
      vi.useFakeTimers();
      const { account, browser, answer, sent } = await withCards();
      const release = browser.engine.hold();
      const switchApp = async () => {
        browser.engine.notifyHidden();
        await vi.advanceTimersByTimeAsync(1000);
        browser.engine.notifyVisible();
        await vi.advanceTimersByTimeAsync(1000);
      };
      await answer(5);
      await switchApp();
      expect([account.calls.save, sent()]).toEqual([1, 5]);
      for (let i = 0; i < 3; i++) {
        await answer(2);
        await switchApp();
      }
      expect(account.calls.save).toBe(1);
      await answer(5);
      await switchApp();
      expect([account.calls.save, sent()]).toEqual([2, 16]);
      // The end is always sent, however soon.
      await answer(1);
      release();
      browser.engine.notifyHidden();
      await vi.waitFor(() => expect(account.calls.save).toBe(3));
      expect(sent()).toBe(17);
      browser.engine.stop();
    });

    it('never stays blocked by a session that did not say it was over (error, page left open)', async () => {
      vi.useFakeTimers();
      const { account, browser, answer, sent } = await withCards();
      browser.engine.hold();
      await answer(3);
      await vi.advanceTimersByTimeAsync(LATE_SEND_DELAY_MS);
      await vi.waitFor(() => expect(account.calls.save).toBe(1));
      expect(sent()).toBe(3);
      await vi.advanceTimersByTimeAsync(HOLD_MAX_MS);
      browser.edit('f1', { title: 'A' });
      await vi.advanceTimersByTimeAsync(SEND_DELAY_MS);
      await vi.waitFor(() => expect(account.calls.save).toBe(2));
      browser.engine.stop();
    });

    it('sends the rest at the next opening when the app was closed in the middle', async () => {
      vi.useFakeTimers();
      const { account, browser, answer, sent } = await withCards();
      browser.engine.hold();
      await answer(7);
      browser.engine.stop();
      expect(account.calls.save).toBe(0);
      // Next launch: a new engine on the same device, which holds nothing back.
      const next = createSyncEngine({
        loadBackend: async () => account.backend,
        store: browser.store,
        storage: browser.storage as unknown as Storage,
        getLocal: browser.data,
        applyLocal: () => undefined,
        now: () => '2026-11-29 19:00',
        today: () => '2026-11-29',
        newId: (label) => label,
      });
      next.start();
      await vi.waitFor(() => expect(account.calls.save).toBe(1));
      expect(sent()).toBe(7);
      next.stop();
    });
  });

  it('lets the time counted by itself wait for two minutes, or leave with another change', async () => {
    vi.useFakeTimers();
    const { account, browser } = await linked();
    browser.engine.start();
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS);
    const addMinutes = (durationMin: number) => {
      browser.set(ops.upsertStudySession(browser.data(), makeSession({ id: 'auto-1', auto: true, durationMin })), true);
    };
    addMinutes(3);
    await vi.advanceTimersByTimeAsync(LATE_SEND_DELAY_MS - 1);
    expect(account.calls.save).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    await vi.waitFor(() => expect(account.calls.save).toBe(1));
    addMinutes(4);
    browser.edit('f1', { title: 'A' });
    addMinutes(5);
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS);
    await vi.waitFor(() => expect(account.calls.save).toBe(2));
    expect((account.doc().data as AppData).studySessions[0]!.durationMin).toBe(5);
    browser.engine.stop();
  });

  it('tries again later when the server cannot be reached, then sends', async () => {
    vi.useFakeTimers();
    const { account, browser } = await linked();
    account.setOffline(true);
    browser.edit('f2', { title: 'Chine (hors-ligne)' });
    await vi.advanceTimersByTimeAsync(SEND_DELAY_MS);
    await vi.waitFor(() => expect(browser.engine.getView().phase).toBe('offline'));
    account.setOffline(false);
    await vi.advanceTimersByTimeAsync(5000);
    await vi.waitFor(() => expect(browser.engine.getView().phase).toBe('idle'));
    expect((account.doc().data as AppData).fiches[1]!.title).toBe('Chine (hors-ligne)');
  });
});
