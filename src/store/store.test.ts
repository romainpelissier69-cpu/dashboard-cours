import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../lib/schemas';
import { makeData, makeDeadline, makeFiche, makeSubject, makeTeacher } from '../test/fixtures';
import { createEmptyData } from './data';
import { migrate, SCHEMA_VERSION, STORAGE_KEY } from './migrations';
import * as ops from './operations';
import { HISTORY_LIMIT, pickData, useAppStore } from './useAppStore';

describe('migrate', () => {
  it('returns empty data for garbage input', () => {
    expect(migrate(null, 0)).toEqual({ ...createEmptyData(), planMeta: null });
    expect(migrate('oops', 0)).toEqual({ ...createEmptyData(), planMeta: null });
  });

  it('keeps valid plan metadata and drops invalid one', () => {
    const planMeta = { generatedAt: '2026-11-18T10:00:00.000Z', alerts: [], fingerprint: 'abc' };
    expect(migrate({ planMeta }, 1).planMeta).toEqual(planMeta);
    expect(migrate({ planMeta: { generatedAt: 3 } }, 1).planMeta).toBeNull();
  });

  it('fills missing collections and settings with defaults', () => {
    const result = migrate({ subjects: [makeSubject()], settings: { dayStart: '08:00' } }, 0);
    expect(result.subjects).toHaveLength(1);
    expect(result.fiches).toEqual([]);
    expect(result.settings).toEqual({ ...DEFAULT_SETTINGS, dayStart: '08:00' });
  });

  it('drops unknown keys', () => {
    expect(migrate({ foo: 1 }, 0)).not.toHaveProperty('foo');
  });
});

describe('operations', () => {
  const base = makeData({
    subjects: [makeSubject(), makeSubject({ id: 'maths', name: 'Maths' })],
    teachers: [makeTeacher()],
    fiches: [makeFiche(), makeFiche({ id: 'fiche-2' }), makeFiche({ id: 'fiche-maths', subjectId: 'maths' })],
    deadlines: [makeDeadline({ ficheIds: ['fiche-1', 'fiche-2'] }), makeDeadline({ id: 'ds-maths', subjectId: 'maths' })],
    revisionTasks: [
      { id: 't1', deadlineId: 'ds-1', ficheId: 'fiche-1', date: '2026-12-01', start: '18:00', end: '18:30', pass: 1, done: false },
      { id: 't2', deadlineId: 'ds-maths', ficheId: 'fiche-maths', date: '2026-12-01', start: '19:00', end: '19:30', pass: 1, done: false },
    ],
  });

  it('upserts by id without duplicating', () => {
    const next = ops.upsertSubject(base, makeSubject({ name: 'Histoire-Géo' }));
    expect(next.subjects).toHaveLength(2);
    expect(next.subjects[0].name).toBe('Histoire-Géo');
    expect(ops.upsertSubject(base, makeSubject({ id: 'svt' })).subjects).toHaveLength(3);
  });

  it('cascades subject deletion', () => {
    const next = ops.deleteSubject(base, 'histoire');
    expect(next.subjects.map((s) => s.id)).toEqual(['maths']);
    expect(next.teachers).toEqual([]);
    expect(next.fiches.map((f) => f.id)).toEqual(['fiche-maths']);
    expect(next.deadlines.map((d) => d.id)).toEqual(['ds-maths']);
    expect(next.revisionTasks.map((t) => t.id)).toEqual(['t2']);
  });

  it('removes a deleted fiche from deadline scopes and tasks', () => {
    const next = ops.deleteFiche(base, 'fiche-1');
    expect(next.deadlines[0].ficheIds).toEqual(['fiche-2']);
    expect(next.revisionTasks.map((t) => t.id)).toEqual(['t2']);
  });

  it('links and unlinks teacher profiles', () => {
    const linked = ops.upsertTeacher(base, makeTeacher({ id: 'prof-maths', subjectId: 'maths' }));
    expect(linked.subjects.find((s) => s.id === 'maths')?.teacherId).toBe('prof-maths');
    const unlinked = ops.deleteTeacher(linked, 'prof-maths');
    expect(unlinked.subjects.find((s) => s.id === 'maths')?.teacherId).toBeUndefined();
  });

  it('drops revision tasks of a deleted deadline', () => {
    expect(ops.deleteDeadline(base, 'ds-1').revisionTasks.map((t) => t.id)).toEqual(['t2']);
  });

  it('upserts several busy slots and deletes one', () => {
    const slot = { id: 'gym-lun', weekday: 1 as const, start: '18:15', end: '20:45', kind: 'sport' as const, label: 'Gym' };
    const withSlots = ops.upsertBusySlots(base, [slot, { ...slot, id: 'gym-mer', weekday: 3 }]);
    expect(withSlots.busySlots.map((s) => s.id)).toEqual(['gym-lun', 'gym-mer']);
    const updated = ops.upsertBusySlots(withSlots, [{ ...slot, end: '20:30' }]);
    expect(updated.busySlots.map((s) => s.end)).toEqual(['20:30', '20:45']);
    expect(ops.deleteBusySlot(updated, 'gym-lun').busySlots.map((s) => s.id)).toEqual(['gym-mer']);
  });

  it('upserts and deletes manual blocks', () => {
    const block = { id: 'dentiste', date: '2026-11-20', start: '17:00', end: '18:00', label: 'Dentiste' };
    const withBlock = ops.upsertManualBlock(base, block);
    expect(withBlock.manualBlocks).toEqual([block]);
    expect(ops.deleteManualBlock(withBlock, 'dentiste').manualBlocks).toEqual([]);
  });

  it('checks a task and records the fiche as reviewed', () => {
    const next = ops.setTaskDone(base, 't1', true, '2026-11-18');
    expect(next.revisionTasks.find((t) => t.id === 't1')?.done).toBe(true);
    expect(next.fiches.find((f) => f.id === 'fiche-1')?.lastReviewedAt).toBe('2026-11-18');
    const unchecked = ops.setTaskDone(next, 't1', false, '2026-11-18');
    expect(unchecked.revisionTasks.find((t) => t.id === 't1')?.done).toBe(false);
    expect(unchecked.fiches.find((f) => f.id === 'fiche-1')?.lastReviewedAt).toBe('2026-11-18');
    expect(ops.setTaskDone(base, 'unknown', true, '2026-11-18')).toBe(base);
  });
});

describe('useAppStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useAppStore.setState({ ...createEmptyData(), past: [] });
  });

  it('persists data under the versioned key', () => {
    useAppStore.getState().upsertSubject(makeSubject());
    useAppStore.getState().markExported('2026-11-18');
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    expect(stored.version).toBe(SCHEMA_VERSION);
    expect(stored.state.subjects).toHaveLength(1);
    expect(stored.state.settings.lastExportAt).toBe('2026-11-18');
    expect(stored.state).not.toHaveProperty('upsertSubject');
  });

  it('undoes the last changes, within a limited history', () => {
    const store = useAppStore.getState();
    store.upsertSubject(makeSubject());
    store.upsertSubject(makeSubject({ id: 'maths', name: 'Maths' }));
    expect(useAppStore.getState().subjects).toHaveLength(2);
    expect(useAppStore.getState().undo()).toBe(true);
    expect(useAppStore.getState().subjects.map((s) => s.id)).toEqual(['histoire']);
    expect(useAppStore.getState().undo()).toBe(true);
    expect(useAppStore.getState().subjects).toEqual([]);
    expect(useAppStore.getState().undo()).toBe(false);

    for (let i = 0; i < HISTORY_LIMIT + 5; i++) useAppStore.getState().upsertSubject(makeSubject({ id: `s${i}` }));
    expect(useAppStore.getState().past).toHaveLength(HISTORY_LIMIT);
  });

  it('exposes plain data through pickData', () => {
    useAppStore.getState().upsertFiche(makeFiche());
    expect(pickData(useAppStore.getState()).fiches).toHaveLength(1);
  });
});
