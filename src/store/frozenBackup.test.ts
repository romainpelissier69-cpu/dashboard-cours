// Data saved by V1 must load unchanged in every later version (conception §5.5).
// This test must stay green at every milestone: never edit the fixture, fix the code instead.
import { beforeEach, describe, expect, it } from 'vitest';
import frozen from '../test/fixtures/v1-backup.json';
import { applyImport, buildExport, parseImport, previewImport } from '../features/importer/importFormat';
import { COLLECTION_KEYS, createEmptyData, type AppData } from './data';
import {
  MIGRATION_BACKUP_KEY,
  migrate,
  readMigrationBackup,
  SCHEMA_VERSION,
  STORAGE_KEY,
  type PersistedState,
} from './migrations';
import { pickData, useAppStore } from './useAppStore';
import { resetStore } from '../test/store';

const frozenState = frozen.state as unknown as PersistedState;
const { planMeta: frozenPlanMeta, ...frozenData } = frozenState;

/**
 * Collections added after V1 (conception §5.5: a new collection starts empty). They are not in the
 * frozen fixture: once loaded, the V1 data must be unchanged and these collections empty.
 */
const ADDED_AFTER_V1 = ['chapters', 'cards', 'studySessions', 'studentProfiles', 'copies', 'grades', 'sleepLogs', 'screenTimeLogs', 'habits', 'habitDays', 'trainingLogs', 'moodLogs'] as const;
const frozenDataNow = { ...frozenData, ...Object.fromEntries(ADDED_AFTER_V1.map((key) => [key, []])) } as AppData;
const frozenRaw = JSON.stringify({ state: frozen.state, version: frozen.version });

async function loadFromStorage(raw: string): Promise<void> {
  resetStore();
  localStorage.setItem(STORAGE_KEY, raw);
  await useAppStore.persist.rehydrate();
}

describe('frozen V1 backup', () => {
  beforeEach(() => resetStore());

  it('covers every collection of V1, and every later one is listed as added after V1', () => {
    for (const key of COLLECTION_KEYS) {
      if ((ADDED_AFTER_V1 as readonly string[]).includes(key)) expect(frozenData, key).not.toHaveProperty(key);
      else expect(frozenData[key].length, key).toBeGreaterThan(0);
    }
  });

  it('starts the collections added after V1 empty', () => {
    const migrated = migrate(frozen.state, frozen.version);
    for (const key of ADDED_AFTER_V1) expect(migrated[key]).toEqual([]);
  });

  it('goes through migrate without losing anything', () => {
    expect(migrate(frozen.state, frozen.version)).toMatchObject(frozenState);
  });

  it('loads from localStorage, as written by Zustand, without losing anything', async () => {
    await loadFromStorage(frozenRaw);
    const state = useAppStore.getState();
    expect(pickData(state)).toMatchObject(frozenData);
    expect(state.planMeta).toEqual(frozenPlanMeta);
  });

  it('survives an export followed by an import into an empty app', () => {
    const exported = JSON.stringify(buildExport(frozenDataNow, '2026-11-23T20:00:00.000Z'));
    const parsed = parseImport(exported);
    if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
    const restored = applyImport(createEmptyData(), parsed.payload);
    expect(restored).toEqual(frozenDataNow);
    expect(previewImport(restored, parsed.payload).nothingToDo).toBe(true);
  });

  it('can be restored from a raw copy of the storage, through the import screen', () => {
    const parsed = parseImport(frozenRaw);
    if (!parsed.ok) throw new Error(parsed.errors.join(' / '));
    expect(applyImport(createEmptyData(), parsed.payload)).toEqual(frozenDataNow);
  });
});

describe('copy before migration', () => {
  beforeEach(() => resetStore());

  it('keeps no copy when the version is the current one', async () => {
    await loadFromStorage(JSON.stringify({ state: frozen.state, version: SCHEMA_VERSION }));
    expect(localStorage.getItem(MIGRATION_BACKUP_KEY)).toBeNull();
  });

  it('copies older data before migrating it', async () => {
    const raw = JSON.stringify({ state: { subjects: frozen.state.subjects }, version: 1 });
    await loadFromStorage(raw);
    expect(readMigrationBackup(localStorage)).toMatchObject({ fromVersion: 1, toVersion: SCHEMA_VERSION, raw });
    expect(useAppStore.getState().subjects).toEqual(frozen.state.subjects);
  });

  it('copies data from a newer version, unknown keys included, before reading it', async () => {
    const raw = JSON.stringify({ state: { ...frozen.state, grades: [{ id: 'note-1', value: 15 }] }, version: 99 });
    await loadFromStorage(raw);
    const backup = readMigrationBackup(localStorage);
    expect(backup).toMatchObject({ fromVersion: 99, toVersion: SCHEMA_VERSION, raw });
    expect(JSON.parse(backup!.raw).state.grades).toEqual([{ id: 'note-1', value: 15 }]);
    expect(pickData(useAppStore.getState())).toMatchObject(frozenData);
  });

  it('replaces the previous copy with the next one', async () => {
    await loadFromStorage(JSON.stringify({ state: {}, version: 2 }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: {}, version: 3 }));
    await useAppStore.persist.rehydrate();
    expect(readMigrationBackup(localStorage)?.fromVersion).toBe(3);
  });
});
