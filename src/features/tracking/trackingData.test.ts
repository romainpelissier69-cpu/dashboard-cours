// « Cycle et suivi » (P2-M10), the data side: schemas, migration to version 14, one entry per day corrected
// without a duplicate, links kept consistent, backup and restore without loss. Fictitious data only.
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, gradeEntrySchema, screenTimeLogSchema, sleepLogSchema, sleepMinutes } from '../../lib/schemas';
import { makeCopy, makeData, makeDeadline, makeGrade, makeScreenTime, makeSleepLog, makeSubject } from '../../test/fixtures';
import { createEmptyData, TRACKING_KEYS } from '../../store/data';
import { migrate, SCHEMA_VERSION } from '../../store/migrations';
import * as ops from '../../store/operations';
import { applyImport, buildExport, checkReferences, parseImport, previewImport } from '../importer/importFormat';
import { mergeData } from '../account/merge';

describe('schemas of « Cycle et suivi »', () => {
  it('computes a night that crosses midnight, or not', () => {
    expect(sleepMinutes('23:30', '07:00')).toBe(450);
    expect(sleepMinutes('00:45', '08:15')).toBe(450);
    expect(sleepMinutes('21:00', '06:30')).toBe(570);
  });

  it('accepts a normal night, refuses the same time twice and a night over 16 hours', () => {
    expect(sleepLogSchema.safeParse(makeSleepLog({ bedtime: '23:30', wakeTime: '07:00', quality: 4 })).success).toBe(true);
    expect(sleepLogSchema.safeParse(makeSleepLog({ bedtime: '07:00', wakeTime: '07:00' })).success).toBe(false);
    // 08:00 → 07:00 would be 23 hours: a mistyped time.
    expect(sleepLogSchema.safeParse(makeSleepLog({ bedtime: '08:00', wakeTime: '07:00' })).success).toBe(false);
    expect(sleepLogSchema.safeParse({ ...makeSleepLog(), quality: 6 }).success).toBe(false);
  });

  it('checks a grade on its own scale and a screen time in whole minutes of one day', () => {
    expect(gradeEntrySchema.safeParse(makeGrade({ grade: { value: 7.5, outOf: 10 }, coef: 0.5 })).success).toBe(true);
    expect(gradeEntrySchema.safeParse(makeGrade({ grade: { value: 21, outOf: 20 } })).success).toBe(false);
    expect(gradeEntrySchema.safeParse(makeGrade({ coef: 0 })).success).toBe(false);
    expect(screenTimeLogSchema.safeParse(makeScreenTime({ minutes: 155, topApp: 'Appli de vidéos' })).success).toBe(true);
    expect(screenTimeLogSchema.safeParse(makeScreenTime({ minutes: 12.5 })).success).toBe(false);
    expect(screenTimeLogSchema.safeParse(makeScreenTime({ minutes: 1441 })).success).toBe(false);
  });
});

describe('migration to version 14', () => {
  it('starts the three collections empty, keeps everything else and the grades of the copies, module hidden', () => {
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(14);
    const v13 = {
      subjects: [makeSubject()],
      deadlines: [makeDeadline()],
      copies: [makeCopy({ grade: { value: 14.5, outOf: 20 }, coef: 2 })],
      settings: { ...DEFAULT_SETTINGS },
    };
    const result = migrate(v13, 13);
    expect(result.subjects).toEqual(v13.subjects);
    expect(result.deadlines).toEqual(v13.deadlines);
    expect(result.copies).toEqual(v13.copies);
    for (const key of TRACKING_KEYS) expect(result[key]).toEqual([]);
    expect(result.settings.cycleTracking).toBeUndefined();
  });

  it('keeps the entries of version 14 data', () => {
    const v14 = { grades: [makeGrade()], sleepLogs: [makeSleepLog()], screenTimeLogs: [makeScreenTime()], settings: { ...DEFAULT_SETTINGS, cycleTracking: true } };
    const result = migrate(v14, 14);
    expect(result.grades).toEqual(v14.grades);
    expect(result.sleepLogs).toEqual(v14.sleepLogs);
    expect(result.screenTimeLogs).toEqual(v14.screenTimeLogs);
    expect(result.settings.cycleTracking).toBe(true);
  });
});

describe('one night and one screen time per day', () => {
  it('corrects the night of a day in place: same id, never a second entry', () => {
    let data = ops.setSleepLog(createEmptyData(), { date: '2026-12-01', bedtime: '23:00', wakeTime: '07:00' });
    data = ops.setSleepLog(data, { date: '2026-12-01', bedtime: '23:45', wakeTime: '06:50', quality: 2 });
    expect(data.sleepLogs).toEqual([{ id: 'sommeil-2026-12-01', date: '2026-12-01', bedtime: '23:45', wakeTime: '06:50', quality: 2 }]);
  });

  it('moves a corrected night to another day without leaving the old day, and replaces what that day had', () => {
    let data = ops.setSleepLog(createEmptyData(), { date: '2026-12-01', bedtime: '23:00', wakeTime: '07:00' });
    data = ops.setSleepLog(data, { date: '2026-12-02', bedtime: '22:30', wakeTime: '06:30' });
    data = ops.setSleepLog(data, { date: '2026-12-02', bedtime: '23:10', wakeTime: '07:10' }, '2026-12-01');
    expect(data.sleepLogs.map((l) => [l.date, l.bedtime])).toEqual([['2026-12-02', '23:10']]);
  });

  it('corrects the screen time of a day in place, and deletes it by day', () => {
    let data = ops.setScreenTime(createEmptyData(), { date: '2026-12-01', minutes: 200 });
    data = ops.setScreenTime(data, { date: '2026-12-01', minutes: 185, topApp: 'Messagerie' });
    expect(data.screenTimeLogs).toEqual([{ id: 'ecran-2026-12-01', date: '2026-12-01', minutes: 185, topApp: 'Messagerie' }]);
    expect(ops.deleteScreenTime(data, '2026-12-01').screenTimeLogs).toEqual([]);
  });

  it('keeps one entry per day through an import, whatever the id it brings', () => {
    const data = makeData({ sleepLogs: [makeSleepLog({ date: '2026-12-01' })] });
    const next = applyImport(data, { format: 'dashboard-import', version: 1, sleepLogs: [{ ...makeSleepLog({ date: '2026-12-01', bedtime: '22:00' }), id: 'autre-id' }] });
    expect(next.sleepLogs).toEqual([{ id: 'autre-id', date: '2026-12-01', bedtime: '22:00', wakeTime: '07:00' }]);
    const doubled = parseImport(JSON.stringify({ format: 'dashboard-import', version: 1, screenTimeLogs: [makeScreenTime(), { ...makeScreenTime(), id: 'x' }] }));
    expect(doubled.ok).toBe(false);
    if (!doubled.ok) expect(doubled.errors.join(' ')).toContain('Un seul relevé par jour');
  });

  it('keeps one night per day when two devices merge an entry saved under another id', () => {
    const base = makeData();
    const local = makeData({ sleepLogs: [makeSleepLog({ date: '2026-12-01' })] });
    const remote = makeData({ sleepLogs: [{ ...makeSleepLog({ date: '2026-12-01', bedtime: '22:00' }), id: 'importe' }] });
    const { merged } = mergeData(base, local, remote);
    expect(merged.sleepLogs.map((l) => l.date)).toEqual(['2026-12-01']);
  });
});

describe('links of the grades', () => {
  it('deletes the grades of a deleted subject, keeps a grade without its deleted deadline', () => {
    const data = makeData({
      subjects: [makeSubject(), makeSubject({ id: 'maths', name: 'Maths' })],
      deadlines: [makeDeadline({ id: 'ds-1' })],
      grades: [makeGrade({ id: 'n1', deadlineId: 'ds-1' }), makeGrade({ id: 'n2', subjectId: 'maths' })],
    });
    expect(ops.deleteSubject(data, 'maths').grades.map((g) => g.id)).toEqual(['n1']);
    expect(ops.deleteDeadline(data, 'ds-1').grades[0]).toEqual(makeGrade({ id: 'n1' }));
    expect(checkReferences(makeData({ grades: [makeGrade({ deadlineId: 'inconnue' })] }))).toEqual([
      'Note « note-1 » : matière « histoire » introuvable',
      'Note « note-1 » : échéance « inconnue » introuvable',
    ]);
  });
});

describe('backup and restore', () => {
  it('keeps the three collections and the module setting through an export and an import into an empty app', () => {
    const data = makeData({
      subjects: [makeSubject()],
      deadlines: [makeDeadline({ id: 'ds-1' })],
      grades: [makeGrade({ deadlineId: 'ds-1', title: 'DS n°1' }), makeGrade({ id: 'n2', grade: { value: 7, outOf: 10 }, coef: 0.5 })],
      sleepLogs: [makeSleepLog({ date: '2026-11-30', quality: 3 }), makeSleepLog({ date: '2026-12-01', bedtime: '00:30', wakeTime: '07:30' })],
      screenTimeLogs: [makeScreenTime({ date: '2026-11-30', topApp: 'Appli de vidéos' })],
      settings: { ...DEFAULT_SETTINGS, cycleTracking: true },
    });
    const parsed = parseImport(JSON.stringify(buildExport(data, '2026-12-02T20:00:00.000Z')));
    if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
    const restored = applyImport(createEmptyData(), parsed.payload);
    expect(restored).toEqual(data);
    expect(previewImport(restored, parsed.payload).nothingToDo).toBe(true);
  });

  it('keeps the module on when imported settings do not mention it (a block from the chat)', () => {
    const data = makeData({ settings: { ...DEFAULT_SETTINGS, cycleTracking: true } });
    const next = applyImport(data, { format: 'dashboard-import', version: 1, settings: { ...DEFAULT_SETTINGS, dayStart: '08:00' } });
    expect(next.settings).toEqual({ ...DEFAULT_SETTINGS, dayStart: '08:00', cycleTracking: true });
  });
});
