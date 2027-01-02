// Daily life (P2-M30), the data side: schemas, migration to version 16, operations, backup, merge of two devices.
// Fictitious data only.
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, habitDaySchema, habitSchema, moodLogSchema, settingsSchema, trainingLogSchema, type Habit } from '../../lib/schemas';
import { makeData, makeHabitDay, makeMood, makeScreenTime, makeSleepLog, makeSubject, makeTraining } from '../../test/fixtures';
import { COLLECTION_KEYS, createEmptyData, hasUserData, type AppData } from '../../store/data';
import { migrate, SCHEMA_VERSION } from '../../store/migrations';
import * as life from '../../store/lifeOperations';
import * as ops from '../../store/operations';
import { mergeData, nextBase } from '../account/merge';
import { buildChatContext } from '../importer/chatContext';
import { buildActivityReport, buildCoachRequest, COACH_QUESTIONS, type CoachQuestion } from '../importer/coach';
import { applyImport, buildExport, checkReferences, parseImport } from '../importer/importFormat';
import { starterHabits } from './starter';

const DAY = '2027-01-14';
const NEXT = '2027-01-15';
const habit = (patch: Partial<Habit> = {}): Habit => ({ id: 'h', name: 'Lire', icon: 'book', moment: 'soir', order: 0, from: DAY, ...patch });
const withHabits = (from = '2027-01-10'): AppData => life.addHabits(makeData(), starterHabits(from));
const ok = (schema: { safeParse: (value: unknown) => { success: boolean } }, value: unknown) => schema.safeParse(value).success;

describe('schemas', () => {
  it('accepts the ten habits and a goal only where it means something', () => {
    for (const h of starterHabits(DAY)) expect(ok(habitSchema, h), h.id).toBe(true);
    expect(ok(habitSchema, habit({ target: 30 }))).toBe(false);
    expect(ok(habitSchema, habit({ auto: 'ecran', target: '23:30' }))).toBe(false);
    expect(ok(habitSchema, habit({ auto: 'ecran' }))).toBe(false);
    expect(ok(habitSchema, habit({ auto: 'coucher', target: 180 }))).toBe(false);
    expect(ok(habitSchema, habit({ weekdays: [1, 1] }))).toBe(false);
    expect(ok(habitSchema, habit({ weekdays: [] }))).toBe(false);
    expect(ok(habitSchema, habit({ name: ' ' }))).toBe(false);
  });

  it('turns an unknown icon into the default one, without an error', () => {
    expect(habitSchema.parse({ ...habit(), icon: 'rocket' }).icon).toBe('sparkles');
  });

  it('checks days, training and mood', () => {
    expect(ok(habitDaySchema, makeHabitDay(DAY, ['a'], ['b']))).toBe(true);
    expect(ok(habitDaySchema, makeHabitDay(DAY, ['a'], ['a']))).toBe(false);
    expect(ok(trainingLogSchema, makeTraining({ durationMin: 90, intensity: 4 }))).toBe(true);
    expect(ok(trainingLogSchema, makeTraining({ kind: 'gym', label: 'Course' }))).toBe(false);
    expect(ok(trainingLogSchema, makeTraining({ kind: 'autre', label: 'Course' }))).toBe(true);
    expect(ok(trainingLogSchema, makeTraining({ durationMin: 601 }))).toBe(false);
    expect(ok(moodLogSchema, makeMood({ mind: undefined }))).toBe(true);
    expect(ok(moodLogSchema, { id: 'x', date: DAY })).toBe(false);
    const settings = (patch: object) => ok(settingsSchema, { ...DEFAULT_SETTINGS, ...patch });
    expect(settings({ nightStartedAt: '2027-01-14T23:10', firstName: 'Camille' })).toBe(true);
    for (const value of ['2027-01-14', '2027-02-30T23:10', '2027-01-14T23:10:00Z']) expect(settings({ nightStartedAt: value })).toBe(false);
    expect(settings({ firstName: 'x'.repeat(31) })).toBe(false);
  });
});

describe('migration to version 16', () => {
  it('only adds four empty collections to version 15 data', () => {
    expect(SCHEMA_VERSION).toBe(16);
    const v15 = { subjects: [makeSubject()], sleepLogs: [makeSleepLog()], settings: { ...DEFAULT_SETTINGS, cycleTracking: true } };
    const { planMeta: _planMeta, ...result } = migrate(v15, 15);
    void _planMeta;
    expect(result).toEqual({ ...createEmptyData(), ...v15, habits: [], habitDays: [], trainingLogs: [], moodLogs: [] });
  });

  it('leaves version 16 data as it is', () => {
    const v16 = { ...withHabits(), habitDays: [makeHabitDay(DAY, ['habitude-lit'])], trainingLogs: [makeTraining()], moodLogs: [makeMood()] };
    expect(migrate(v16, 16)).toMatchObject(v16);
  });
});

describe('operations', () => {
  it('checks, sets aside and clears; a day without a check has no entry', () => {
    let data = life.markHabits(withHabits(), DAY, ['habitude-lit'], 'done');
    expect(data.habitDays).toEqual([makeHabitDay(DAY, ['habitude-lit'])]);
    data = life.markHabits(data, DAY, ['habitude-lit'], 'skipped');
    expect(data.habitDays).toEqual([makeHabitDay(DAY, [], ['habitude-lit'])]);
    expect(life.markHabits(data, DAY, ['habitude-lit'], null).habitDays).toEqual([]);
    expect(life.markHabits(data, DAY, ['habitude-lit', 'habitude-dents-matin'], 'done').habitDays[0]!.done).toHaveLength(2);
  });

  it('changes a goal from today only, in place when it started today', () => {
    const data = life.changeHabitTarget(withHabits(), 'habitude-ecran', 150, DAY);
    const versions = data.habits.filter((h) => h.auto === 'ecran');
    expect(versions).toMatchObject([
      { id: 'habitude-ecran', target: 180, until: '2027-01-13' },
      { id: `habitude-ecran-${DAY}`, target: 150, from: DAY },
    ]);
    const again = life.changeHabitTarget(data, `habitude-ecran-${DAY}`, 120, DAY);
    expect(again.habits).toHaveLength(data.habits.length);
    expect(again.habits.at(-1)).toMatchObject({ id: `habitude-ecran-${DAY}`, target: 120 });
    // Later, the suffix is replaced, not added.
    expect(life.changeHabitTarget(data, `habitude-ecran-${DAY}`, 90, NEXT).habits.at(-1)!.id).toBe(`habitude-ecran-${NEXT}`);
  });

  it('edits a name everywhere, the days from today only, and carries the check of today', () => {
    const data = life.markHabits(life.markHabits(withHabits(), DAY, ['habitude-lit'], 'done'), '2027-01-13', ['habitude-lit'], 'done');
    const renamed = life.editHabit(data, 'habitude-lit', { name: 'Mon lit', icon: 'bed', moment: 'reveil' }, DAY);
    expect(renamed.habits).toHaveLength(10);
    expect(renamed.habits[0]!.name).toBe('Mon lit');
    const weekly = life.editHabit(data, 'habitude-lit', { name: 'Mon lit', icon: 'bed', moment: 'reveil', weekdays: [6, 7] }, DAY);
    expect(weekly.habits.filter((h) => life.habitRoot(h.id) === 'habitude-lit')).toMatchObject([{ until: '2027-01-13' }, { weekdays: [6, 7], from: DAY }]);
    expect(weekly.habitDays.map((d) => d.done)).toEqual([['habitude-lit'], [`habitude-lit-${DAY}`]]);
    expect(checkReferences(weekly)).toEqual([]);
  });

  it('stops, resumes without counting the gap, and deletes with the checks', () => {
    const data = life.markHabits(withHabits(), '2027-01-12', ['habitude-lit', 'habitude-gouter'], 'done');
    const stopped = life.stopHabit(data, 'habitude-lit', DAY);
    expect(stopped.habits[0]!.until).toBe('2027-01-13');
    expect(life.resumeHabit(stopped, 'habitude-lit', DAY).habits[0]).not.toHaveProperty('until');
    const later = life.resumeHabit(stopped, 'habitude-lit', '2027-02-01');
    expect(later.habits.filter((h) => life.habitRoot(h.id) === 'habitude-lit')).toMatchObject([{ until: '2027-01-13' }, { id: 'habitude-lit-2027-02-01', from: '2027-02-01' }]);
    expect(later.habits.at(-1)).not.toHaveProperty('until');
    const gone = life.deleteHabit(later, 'habitude-lit-2027-02-01');
    expect(gone.habits).toHaveLength(9);
    expect(gone.habitDays).toEqual([makeHabitDay('2027-01-12', ['habitude-gouter'])]);
    // Checked today then stopped: today still counts.
    expect(life.stopHabit(life.markHabits(data, DAY, ['habitude-lit'], 'done'), 'habitude-lit', DAY).habits[0]!.until).toBe(DAY);
  });

  it('numbers a second training of the same kind and keeps one mood per day', () => {
    const logs = [makeTraining({ date: DAY })];
    expect(life.trainingLogId(logs, DAY, 'gym')).toBe(`sport-${DAY}-gym-2`);
    expect(life.trainingLogId(logs, DAY, 'salle')).toBe(`sport-${DAY}-salle`);
    let data = life.setMood(makeData(), DAY, { body: 4 });
    data = life.setMood(data, DAY, { mind: 2 });
    expect(data.moodLogs).toEqual([{ id: `ressenti-${DAY}`, date: DAY, body: 4, mind: 2 }]);
    expect(life.setMood(data, DAY, { body: undefined, mind: undefined }).moodLogs).toEqual([]);
  });

  it('closes the open night when it is saved, not an older night corrected by hand', () => {
    const open = life.startNight(makeData(), `${DAY}T23:10`);
    expect(life.saveNight(open, { date: NEXT, bedtime: '23:10', wakeTime: '07:00' }).settings).not.toHaveProperty('nightStartedAt');
    expect(life.saveNight(open, { date: '2027-01-12', bedtime: '23:10', wakeTime: '07:00' }).settings.nightStartedAt).toBe(`${DAY}T23:10`);
  });
});

describe('backup and private data', () => {
  const full: AppData = {
    ...life.markHabits(withHabits(), DAY, ['habitude-lit'], 'done'),
    trainingLogs: [makeTraining({ kind: 'autre', label: 'Zebre', intensity: 5 })],
    moodLogs: [makeMood()],
    sleepLogs: [makeSleepLog({ bedtime: '01:23', estimated: true })],
    screenTimeLogs: [makeScreenTime({ topApp: 'Zebre', estimated: true })],
  };
  full.settings = { ...full.settings, firstName: 'Zebre', nightStartedAt: '2027-01-14T01:57' };

  it('comes back from a backup without loss', () => {
    const parsed = parseImport(JSON.stringify(buildExport(full, DAY)));
    if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
    const back = applyImport(createEmptyData(), parsed.payload);
    expect({ ...back, settings: { ...back.settings, lastExportAt: undefined } }).toEqual(full);
  });

  it('a backup holds every collection, none forgotten', () => {
    for (const key of COLLECTION_KEYS) expect(buildExport(full, DAY)[key], key).toBe(full[key]);
  });

  it('keeps the first name and the open night when a backup does not mention them', () => {
    const payload = { format: 'dashboard-import' as const, version: 1 as const, settings: DEFAULT_SETTINGS };
    expect(applyImport(full, payload).settings).toMatchObject({ firstName: 'Zebre', nightStartedAt: '2027-01-14T01:57' });
  });

  it('names a broken link, a doubled day and the items in French', () => {
    expect(checkReferences({ ...makeData(), habitDays: [makeHabitDay(DAY, ['x'])] })).toEqual([`Journée d’habitudes du ${DAY} : habitude « x » introuvable`]);
    const parsed = parseImport(JSON.stringify({ format: 'dashboard-import', version: 1, moodLogs: [makeMood({ date: DAY }), makeMood({ id: 'autre', date: DAY })], trainingLogs: [makeTraining({ intensity: 9 as 5 })] }));
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.errors.join('\n')).toMatch(/Ressenti n°2.*Un seul relevé par jour|Entraînement n°1/s);
  });

  it('leaves nothing private in the copied context, the report and « Demander conseil »', () => {
    const out = [buildChatContext(full, DAY), ...buildActivityReport(full, DAY), ...(Object.keys(COACH_QUESTIONS) as CoachQuestion[]).map((kind) => buildCoachRequest(kind, full, DAY))].join('\n');
    for (const secret of ['Zebre', '01:23', '01:57', 'sommeil', 'ressenti-', 'sport-20', 'ecran-20']) expect(out).not.toContain(secret);
  });

  it('a browser that only holds daily life is not an empty one', () => {
    expect(hasUserData(createEmptyData())).toBe(false);
    expect(hasUserData({ ...createEmptyData(), moodLogs: [makeMood()] })).toBe(true);
    expect(hasUserData({ ...createEmptyData(), habits: starterHabits(DAY) })).toBe(true);
  });
});

describe('merge of two devices', () => {
  const base = life.markHabits(withHabits(), DAY, ['habitude-lit'], 'done');
  const both = (local: AppData, remote: AppData, from: AppData | null = base) => {
    const result = mergeData(from, local, remote);
    expect(result.upload).toEqual(result.merged);
    return result;
  };

  it('a whole day offline on two devices: nothing lost, no question', () => {
    let phone = life.markHabits(base, DAY, ['habitude-petit-dejeuner', 'habitude-gouter'], 'done');
    phone = life.markHabits(phone, DAY, ['habitude-lit'], null);
    phone = life.upsertTraining(phone, makeTraining({ date: DAY }));
    phone = life.setMood(phone, DAY, { body: 4 });
    phone = life.startNight(phone, `${DAY}T23:10`);
    let pc = life.markHabits(base, DAY, ['habitude-devoirs', 'habitude-gouter'], 'done');
    pc = life.markHabits(pc, DAY, ['habitude-dents-soir'], 'skipped');
    pc = life.upsertTraining(pc, makeTraining({ date: DAY, durationMin: 60 }));
    pc = life.setMood(pc, DAY, { mind: 2 });
    pc = life.startNight(pc, `${DAY}T22:40`);
    const { merged, conflicts } = both(phone, pc);
    expect(conflicts).toEqual([]);
    expect([...merged.habitDays[0]!.done].sort()).toEqual(['habitude-devoirs', 'habitude-gouter', 'habitude-petit-dejeuner']);
    expect(merged.habitDays[0]!.skipped).toEqual(['habitude-dents-soir']);
    expect(merged.trainingLogs).toEqual([makeTraining({ date: DAY, durationMin: 60 })]);
    expect(merged.moodLogs).toEqual([{ id: `ressenti-${DAY}`, date: DAY, body: 4, mind: 2 }]);
    expect(merged.settings.nightStartedAt).toBe(`${DAY}T23:10`);
  });

  it('the last check removed here while another is added there', () => {
    const local = life.markHabits(base, DAY, ['habitude-lit'], null);
    expect(local.habitDays).toEqual([]);
    const { merged, conflicts } = both(local, life.markHabits(base, DAY, ['habitude-devoirs'], 'done'));
    expect(conflicts).toEqual([]);
    expect(merged.habitDays).toEqual([makeHabitDay(DAY, ['habitude-devoirs'])]);
    expect(both(local, base).merged.habitDays).toEqual([]);
  });

  it('done wins over « pas aujourd’hui »', () => {
    const local = life.markHabits(base, DAY, ['habitude-gouter'], 'skipped');
    const { merged } = both(local, life.markHabits(base, DAY, ['habitude-gouter'], 'done'));
    expect(merged.habitDays[0]).toEqual(makeHabitDay(DAY, ['habitude-lit', 'habitude-gouter']));
  });

  it('« Commencer » pressed on two devices counts from the first day, without a question', () => {
    const { merged, conflicts } = both(withHabits('2027-01-12'), withHabits('2027-01-11'), makeData());
    expect(conflicts).toEqual([]);
    expect(new Set(merged.habits.map((h) => h.from))).toEqual(new Set(['2027-01-11']));
  });

  it('puts two entries of one day together and drops checks of unknown habits', () => {
    const local = { ...base, habitDays: [...base.habitDays, { ...makeHabitDay(DAY, ['habitude-gouter', 'inconnue']), id: 'autre' }] };
    expect(both(local, base).merged.habitDays).toEqual([makeHabitDay(DAY, ['habitude-lit', 'habitude-gouter'])]);
  });

  it('a real value wins over an estimated one; two real ones are a question', () => {
    const real = ops.setScreenTime(ops.setSleepLog(base, { date: NEXT, bedtime: '23:00', wakeTime: '07:00' }), { date: DAY, minutes: 90 });
    const guess = ops.setScreenTime(ops.setSleepLog(base, { date: NEXT, bedtime: '22:30', wakeTime: '07:15', estimated: true }), { date: DAY, minutes: 150, estimated: true });
    for (const [local, remote] of [[real, guess], [guess, real]] as const) {
      const { merged, conflicts } = both(local, remote);
      expect(conflicts).toEqual([]);
      expect(merged.sleepLogs).toEqual(real.sleepLogs);
      expect(merged.screenTimeLogs).toEqual(real.screenTimeLogs);
    }
    const other = ops.setScreenTime(base, { date: DAY, minutes: 100 });
    expect(mergeData(base, ops.setScreenTime(base, { date: DAY, minutes: 90 }), other).conflicts.map((c) => c.key)).toEqual([`screenTimeLogs/ecran-${DAY}`]);
  });

  it('pressed on the phone, woken up on the PC: the night is closed everywhere, even if pressed again meanwhile', () => {
    const open = life.startNight(base, `${DAY}T23:10`);
    const pc = life.saveNight(open, { date: NEXT, bedtime: '23:10', wakeTime: '07:00' });
    expect(both(open, pc, open).merged.settings).not.toHaveProperty('nightStartedAt');
    expect(both(life.startNight(open, `${DAY}T23:25`), pc, open).merged.settings).not.toHaveProperty('nightStartedAt');
    // The next evening is another night.
    expect(both(life.startNight(open, `${NEXT}T22:50`), pc, open).merged.settings.nightStartedAt).toBe(`${NEXT}T22:50`);
  });

  it('settles after one exchange: merging again changes nothing', () => {
    const local = life.markHabits(base, DAY, ['habitude-devoirs'], 'done');
    const first = both(local, life.markHabits(base, DAY, ['habitude-gouter'], 'done'));
    const again = mergeData(nextBase(base, first.upload, first.held), first.merged, first.upload);
    expect(again).toMatchObject({ pulled: 0, pushed: 0, conflicts: [] });
  });
});
