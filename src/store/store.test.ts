import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../lib/schemas';
import { makeData, makeDeadline, makeFiche, makeSubject, makeTeacher } from '../test/fixtures';
import { createEmptyData } from './data';
import { migrate, SCHEMA_VERSION, STORAGE_KEY } from './migrations';
import * as ops from './operations';
import { pickData, useAppStore } from './useAppStore';

describe('migrate', () => {
  it('returns empty data for garbage input', () => {
    expect(migrate(null, 0)).toEqual(createEmptyData());
    expect(migrate('oops', 0)).toEqual(createEmptyData());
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
});

describe('useAppStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useAppStore.setState(createEmptyData());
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

  it('exposes plain data through pickData', () => {
    useAppStore.getState().upsertFiche(makeFiche());
    expect(pickData(useAppStore.getState()).fiches).toHaveLength(1);
  });
});
