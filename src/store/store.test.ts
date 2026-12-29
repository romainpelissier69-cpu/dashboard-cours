import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../lib/schemas';
import { makeChapter, makeCopy, makeData, makeDeadline, makeFiche, makeSession, makeStudentProfile, makeSubject, makeTeacher } from '../test/fixtures';
import { createEmptyData } from './data';
import { reviewCount } from '../features/revisions/revisions';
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

  it('migrates version 1 data to the current version without losing anything', () => {
    expect(SCHEMA_VERSION).toBe(15);
    const v1 = {
      subjects: [makeSubject()],
      fiches: [makeFiche()],
      deadlines: [makeDeadline()],
      busySlots: [{ id: 'gym', weekday: 2, start: '18:00', end: '20:00', kind: 'sport', label: 'Gym' }],
      revisionTasks: [
        { id: 't', deadlineId: 'ds-1', ficheId: 'fiche-1', date: '2026-11-20', start: '18:00', end: '18:45', pass: 1, done: true },
      ],
      settings: { ...DEFAULT_SETTINGS, dayStart: '08:00' },
      planMeta: null,
    };
    const result = migrate(v1, 1);
    for (const key of ['subjects', 'fiches', 'deadlines', 'busySlots', 'revisionTasks', 'settings'] as const) {
      expect(result[key]).toEqual(v1[key]);
    }
    expect(result.slotExceptions).toEqual([]);
    expect(result.holidays).toEqual([]);
    expect(result.events).toEqual([]);
    expect(result.journal).toEqual([]);
    expect(result.chapters).toEqual([]);
    expect(result.studySessions).toEqual([]);
    expect(result.studentProfiles).toEqual([]);
    expect(result.copies).toEqual([]);
  });

  it('migrates version 7 data to version 8: chapters start empty, fiches and sessions are untouched', () => {
    const v7 = {
      subjects: [makeSubject()],
      fiches: [makeFiche()],
      deadlines: [makeDeadline()],
      revisionTasks: [
        { id: 't', deadlineId: 'ds-1', ficheId: 'fiche-1', date: '2026-11-20', start: '18:00', end: '18:45', pass: 1, done: false },
      ],
    };
    const result = migrate(v7, 7);
    expect(result.chapters).toEqual([]);
    expect(result.fiches).toEqual(v7.fiches);
    expect(result.deadlines).toEqual(v7.deadlines);
    expect(result.revisionTasks).toEqual(v7.revisionTasks);
  });

  it('migrates version 8 data to version 9: nothing changes, a date alone still counts as one review', () => {
    const v8 = {
      subjects: [makeSubject()],
      fiches: [makeFiche({ lastReviewedAt: '2026-11-20' }), makeFiche({ id: 'fiche-2' })],
      chapters: [{ id: 'ch-1', subjectId: 'histoire', title: 'Asie', contentMd: '', status: 'moyen', lastReviewedAt: '2026-11-25' }],
      revisionTasks: [
        { id: 't', deadlineId: 'ds-1', ficheId: 'fiche-1', date: '2026-11-20', start: '18:00', end: '18:45', pass: 2, done: true },
      ],
      planMeta: null,
    };
    const result = migrate(v8, 8);
    expect(result.fiches).toEqual(v8.fiches);
    expect(result.chapters).toEqual(v8.chapters);
    expect(result.revisionTasks).toEqual(v8.revisionTasks);
    expect(reviewCount(result.fiches[0]!)).toBe(1);
    expect(reviewCount(result.fiches[1]!)).toBe(0);
    expect(reviewCount(result.chapters[0]!)).toBe(1);
  });

  it('keeps the days of review of version 9 data', () => {
    const v9 = { fiches: [makeFiche({ lastReviewedAt: '2026-11-30', reviewedOn: ['2026-11-20', '2026-11-30'] })] };
    expect(migrate(v9, 9).fiches).toEqual(v9.fiches);
    expect(migrate(v9, 8).fiches).toEqual(v9.fiches);
  });

  it('migrates version 9 data to version 10: study sessions start empty, nothing else changes', () => {
    const v9 = {
      subjects: [makeSubject()],
      fiches: [makeFiche({ lastReviewedAt: '2026-11-30', reviewedOn: ['2026-11-30'] })],
      revisionTasks: [
        { id: 't', deadlineId: 'ds-1', ficheId: 'fiche-1', date: '2026-11-20', start: '18:00', end: '18:45', pass: 2, done: true },
      ],
      settings: { ...DEFAULT_SETTINGS, breakMin: 10 },
      planMeta: null,
    };
    const result = migrate(v9, 9);
    expect(result.studySessions).toEqual([]);
    expect(result.subjects).toEqual(v9.subjects);
    expect(result.fiches).toEqual(v9.fiches);
    expect(result.revisionTasks).toEqual(v9.revisionTasks);
    expect(result.settings).toEqual(v9.settings);
  });

  it('keeps the study sessions of version 10 data', () => {
    const studySessions = [
      { id: 's1', date: '2026-11-30', start: '18:00', durationMin: 25, subjectId: 'histoire', ficheId: 'fiche-1', type: 'fiche' },
    ];
    expect(migrate({ studySessions }, 10).studySessions).toEqual(studySessions);
  });

  it('migrates version 10 data to version 11: nothing is added or invented (no subject kind, no level)', () => {
    const v10 = {
      subjects: [makeSubject({ id: 'maths', name: 'Mathématiques' }), makeSubject()],
      chapters: [{ id: 'ch-1', subjectId: 'maths', title: 'Suites', contentMd: '', status: 'maitrise' }],
      fiches: [makeFiche({ chapterId: 'ch-1', status: 'maitrise' })],
      studySessions: [
        { id: 's1', date: '2026-11-30', start: '18:00', durationMin: 60, subjectId: 'histoire', type: 'entrainement' },
      ],
      settings: { ...DEFAULT_SETTINGS },
      planMeta: null,
    };
    const result = migrate(v10, 10);
    expect(result.subjects).toEqual(v10.subjects);
    expect(result.subjects.every((s) => !('kind' in s))).toBe(true);
    expect(result.chapters).toEqual(v10.chapters);
    expect(result.chapters[0]).not.toHaveProperty('level');
    expect(result.fiches).toEqual(v10.fiches);
    expect(result.studySessions).toEqual(v10.studySessions);
    expect(result.studySessions[0]).not.toHaveProperty('level');
    expect(SCHEMA_VERSION).toBe(15);
  });

  it('keeps the kind, the level and the practice rating of version 11 data', () => {
    const v11 = {
      subjects: [makeSubject({ kind: 'litteraire' })],
      chapters: [{ id: 'ch-1', subjectId: 'histoire', title: 'Asie', contentMd: '', status: 'moyen', level: 3 }],
      studySessions: [
        { id: 's1', date: '2026-11-30', start: '18:00', durationMin: 60, subjectId: 'histoire', type: 'entrainement', level: 2, note: 'Forme à revoir' },
      ],
    };
    const result = migrate(v11, 11);
    expect(result.subjects).toEqual(v11.subjects);
    expect(result.chapters).toEqual(v11.chapters);
    expect(result.studySessions).toEqual(v11.studySessions);
  });

  it('migrates version 11 data to version 12: deadlines keep their type (an « autre » QCM is not converted)', () => {
    const deadlines = [
      { id: 'qcm', subjectId: 'histoire', title: 'QCM Chimie', type: 'autre', date: '2026-12-08', weight: 1, ficheIds: [] },
      { id: 'ds-1', subjectId: 'histoire', title: 'DS n°3', type: 'DS', date: '2026-12-14', weight: 3, ficheIds: [], chapterIds: ['ch-1'] },
    ];
    const result = migrate({ deadlines, settings: { ...DEFAULT_SETTINGS } }, 11);
    expect(result.deadlines).toEqual(deadlines);
    expect(SCHEMA_VERSION).toBe(15);
  });

  it('migrates version 12 data to version 13: profiles and copies start empty, nothing else changes', () => {
    const v12 = {
      subjects: [makeSubject({ kind: 'litteraire' })],
      teachers: [makeTeacher()],
      deadlines: [makeDeadline({ type: 'evaluation' })],
      studySessions: [makeSession()],
      settings: { ...DEFAULT_SETTINGS },
    };
    const result = migrate(v12, 12);
    expect(result.subjects).toEqual(v12.subjects);
    expect(result.teachers).toEqual(v12.teachers);
    expect(result.deadlines).toEqual(v12.deadlines);
    expect(result.studySessions).toEqual(v12.studySessions);
    expect(result.studentProfiles).toEqual([]);
    expect(result.copies).toEqual([]);
  });

  it('keeps the profiles and copies of version 13 data', () => {
    const studentProfiles = [makeStudentProfile()];
    const copies = [
      makeCopy({ grade: { value: 14.5, outOf: 20 }, coef: 2, files: [{ path: 'c-1/p1.jpg', name: 'IMG_0001.jpg', type: 'image/jpeg', size: 480000, thumb: true }] }),
    ];
    const result = migrate({ studentProfiles, copies }, 13);
    expect(result.studentProfiles).toEqual(studentProfiles);
    expect(result.copies).toEqual(copies);
  });

  it('keeps an evaluation of version 12 data', () => {
    const deadlines = [{ id: 'eval-1', subjectId: 'histoire', title: 'Contrôle sur 10', type: 'evaluation', date: '2026-12-09', weight: 1, ficheIds: ['fiche-1'] }];
    expect(migrate({ deadlines }, 12).deadlines).toEqual(deadlines);
  });

  it('migrates version 5 settings to version 6 without adding or losing anything', () => {
    const settings = { ...DEFAULT_SETTINGS, dayStart: '08:00', referenceEvenWeek: '2026-11-09', lastExportAt: '2026-11-20' };
    expect(migrate({ settings }, 5).settings).toEqual(settings);
    const preferences = { ...settings, dayStartWeekend: '09:30', breakMin: 10, afterSportMin: 30, replanMissed: true };
    expect(migrate({ settings: { ...preferences, preferredWindow: { start: '17:30', end: '20:00' } } }, 6).settings).toEqual({
      ...preferences,
      preferredWindow: { start: '17:30', end: '20:00' },
    });
  });

  it('migrates version 6 settings to version 7 without adding or losing anything', () => {
    const settings = { ...DEFAULT_SETTINGS, referenceEvenWeek: '2026-11-30', breakMin: 10 };
    expect(migrate({ settings }, 6).settings).toEqual(settings);
    expect(migrate({ settings }, 6).settings).not.toHaveProperty('parityByWeekNumber');
    expect(migrate({ settings: { ...settings, parityByWeekNumber: true } }, 7).settings).toEqual({ ...settings, parityByWeekNumber: true });
  });
});

describe('slot and task moves', () => {
  const gym = { id: 'gym', weekday: 2 as const, start: '18:00', end: '20:00', kind: 'sport' as const, label: 'Gym' };
  const TUESDAY = '2026-11-17';
  const ids = { exception: 'e1', block: 'b1' };

  it('moves an occurrence on the same day with an override', () => {
    const next = ops.moveSlotOnce(makeData({ busySlots: [gym] }), 'gym', TUESDAY, { date: TUESDAY, start: '19:00', end: '21:00' }, ids);
    expect(next.busySlots).toEqual([gym]);
    expect(next.slotExceptions).toEqual([{ id: 'e1', slotId: 'gym', date: TUESDAY, action: 'override', start: '19:00', end: '21:00' }]);
    // Moving it back to its usual hours removes the exception.
    expect(ops.moveSlotOnce(next, 'gym', TUESDAY, { date: TUESDAY, start: '18:00', end: '20:00' }, ids).slotExceptions).toEqual([]);
  });

  it('moves an occurrence to another day as a skip plus a one-off block', () => {
    const next = ops.moveSlotOnce(makeData({ busySlots: [gym] }), 'gym', TUESDAY, { date: '2026-11-19', start: '17:00', end: '19:00' }, ids);
    expect(next.slotExceptions).toEqual([{ id: 'e1', slotId: 'gym', date: TUESDAY, action: 'skip' }]);
    expect(next.manualBlocks).toEqual([{ id: 'b1', date: '2026-11-19', start: '17:00', end: '19:00', label: 'Gym' }]);
  });

  it('keeps one exception per slot and date, and drops them with the slot', () => {
    let data = ops.skipSlotOnce(makeData({ busySlots: [gym] }), 'gym', TUESDAY, 'e1');
    data = ops.skipSlotOnce(data, 'gym', TUESDAY, 'e2');
    expect(data.slotExceptions.map((e) => e.id)).toEqual(['e2']);
    expect(ops.deleteBusySlot(data, 'gym').slotExceptions).toEqual([]);
  });

  it('pins a task moved by hand, and can unpin it', () => {
    const task = { id: 't', deadlineId: 'ds-1', ficheId: 'fiche-1', date: TUESDAY, start: '17:00', end: '17:30', pass: 1 as const, done: false };
    const moved = ops.moveRevisionTask(makeData({ revisionTasks: [task] }), 't', '2026-11-18', '14:00', '14:30');
    expect(moved.revisionTasks[0]).toEqual({ ...task, date: '2026-11-18', start: '14:00', end: '14:30', pinned: true });
    expect(ops.unpinRevisionTask(moved, 't').revisionTasks[0]).not.toHaveProperty('pinned');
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

  it('deletes the study sessions of a deleted subject (P2-M18)', () => {
    const data = makeData({
      subjects: [makeSubject(), makeSubject({ id: 'maths', name: 'Maths' })],
      studySessions: [makeSession(), makeSession({ id: 's-maths', subjectId: 'maths' })],
    });
    expect(ops.deleteSubject(data, 'histoire').studySessions.map((s) => s.id)).toEqual(['s-maths']);
  });

  it('keeps the time of a session whose fiche or chapter is deleted, without the link (P2-M18)', () => {
    const data = makeData({
      subjects: [makeSubject()],
      fiches: [makeFiche()],
      chapters: [makeChapter()],
      studySessions: [makeSession({ id: 'a', ficheId: 'fiche-1' }), makeSession({ id: 'b', chapterId: 'ch-1' }), makeSession({ id: 'c' })],
    });
    const noFiche = ops.deleteFiche(data, 'fiche-1');
    expect(noFiche.studySessions).toEqual([makeSession({ id: 'a' }), makeSession({ id: 'b', chapterId: 'ch-1' }), makeSession({ id: 'c' })]);
    expect(ops.deleteChapter(noFiche, 'ch-1').studySessions).toEqual([makeSession({ id: 'a' }), makeSession({ id: 'b' }), makeSession({ id: 'c' })]);
  });

  it('adds, corrects and deletes a study session', () => {
    let data = ops.upsertStudySession(makeData(), makeSession());
    data = ops.upsertStudySession(data, makeSession({ durationMin: 45 }));
    expect(data.studySessions).toEqual([makeSession({ durationMin: 45 })]);
    expect(ops.deleteStudySession(data, 'session-1').studySessions).toEqual([]);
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

describe('student profiles and copies (P2-M23)', () => {
  const data = makeData({
    subjects: [makeSubject(), makeSubject({ id: 'maths', name: 'Maths' })],
    chapters: [makeChapter({ id: 'ch-1' }), makeChapter({ id: 'ch-2' })],
    deadlines: [makeDeadline()],
    studentProfiles: [makeStudentProfile(), makeStudentProfile({ id: 'profil-maths', subjectId: 'maths' })],
    copies: [
      makeCopy({ deadlineId: 'ds-1', chapterIds: ['ch-1', 'ch-2'] }),
      makeCopy({ id: 'copie-maths', subjectId: 'maths', kind: 'entrainement' }),
    ],
  });

  it('deletes the profile and the copies of a deleted subject', () => {
    const next = ops.deleteSubject(data, 'histoire');
    expect(next.studentProfiles.map((p) => p.id)).toEqual(['profil-maths']);
    expect(next.copies.map((c) => c.id)).toEqual(['copie-maths']);
  });

  it('keeps a copy whose deadline or chapter is deleted, without the link', () => {
    const withoutDs = ops.deleteDeadline(data, 'ds-1');
    expect(withoutDs.copies[0]).not.toHaveProperty('deadlineId');
    expect(withoutDs.copies[0].chapterIds).toEqual(['ch-1', 'ch-2']);
    expect(ops.deleteChapter(data, 'ch-1').copies[0].chapterIds).toEqual(['ch-2']);
  });

  it('adds, corrects and deletes copies and profiles', () => {
    const corrected = ops.upsertCopy(data, makeCopy({ grade: { value: 12, outOf: 20 } }));
    expect(corrected.copies).toHaveLength(2);
    expect(corrected.copies[0].grade).toEqual({ value: 12, outOf: 20 });
    expect(ops.deleteCopy(data, 'copie-1').copies.map((c) => c.id)).toEqual(['copie-maths']);
    expect(ops.upsertStudentProfile(data, makeStudentProfile({ strengths: [] })).studentProfiles[0].strengths).toEqual([]);
    expect(ops.deleteStudentProfile(data, 'profil-histoire').studentProfiles).toHaveLength(1);
  });
});

describe('setReviewed', () => {
  const fiche = makeFiche({ lastReviewedAt: '2026-11-10', reviewedOn: ['2026-11-10'] });
  const chapter = { id: 'ch-1', subjectId: 'histoire', title: 'Asie', contentMd: '', status: 'a_revoir' as const };
  const data = { ...createEmptyData(), subjects: [makeSubject()], fiches: [fiche], chapters: [chapter] };

  it('checks a fiche for today: date and count, once per day', () => {
    const checked = ops.setReviewed(data, { kind: 'fiche', id: 'fiche-1' }, true, '2026-11-30');
    expect(checked.fiches[0]).toMatchObject({ lastReviewedAt: '2026-11-30', reviewedOn: ['2026-11-10', '2026-11-30'] });
    expect(ops.setReviewed(checked, { kind: 'fiche', id: 'fiche-1' }, true, '2026-11-30')).toBe(checked);
  });

  it('unchecks the same day cleanly: the previous date and count come back', () => {
    const checked = ops.setReviewed(data, { kind: 'fiche', id: 'fiche-1' }, true, '2026-11-30');
    expect(ops.setReviewed(checked, { kind: 'fiche', id: 'fiche-1' }, false, '2026-11-30')).toEqual(data);
  });

  it('works for a chapter and removes the fields when nothing is left', () => {
    const checked = ops.setReviewed(data, { kind: 'chapter', id: 'ch-1' }, true, '2026-11-30');
    expect(checked.chapters[0]).toMatchObject({ lastReviewedAt: '2026-11-30', reviewedOn: ['2026-11-30'] });
    const unchecked = ops.setReviewed(checked, { kind: 'chapter', id: 'ch-1' }, false, '2026-11-30');
    expect(unchecked.chapters[0]).toEqual(chapter);
  });

  it('ignores an unknown item and unchecking something not checked today', () => {
    expect(ops.setReviewed(data, { kind: 'fiche', id: 'nope' }, true, '2026-11-30')).toBe(data);
    expect(ops.setReviewed(data, { kind: 'chapter', id: 'ch-1' }, false, '2026-11-30')).toBe(data);
    expect(ops.setReviewed(data, { kind: 'fiche', id: 'fiche-1' }, false, '2026-11-30')).toBe(data);
  });

  it('counts a date of before P2-M17 (lastReviewedAt alone) as one review', () => {
    const legacy = { ...data, fiches: [makeFiche({ lastReviewedAt: '2026-11-10' })] };
    const checked = ops.setReviewed(legacy, { kind: 'fiche', id: 'fiche-1' }, true, '2026-11-30');
    expect(checked.fiches[0]!.reviewedOn).toEqual(['2026-11-10', '2026-11-30']);
  });

  it('is available as a store action, with undo', () => {
    useAppStore.setState({ ...data, past: [] });
    useAppStore.getState().setReviewed('fiche', 'fiche-1', true);
    expect(useAppStore.getState().fiches[0]!.reviewedOn).toHaveLength(2);
    useAppStore.getState().undo();
    expect(useAppStore.getState().fiches[0]).toEqual(fiche);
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
