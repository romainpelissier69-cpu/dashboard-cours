import { describe, expect, it, vi } from 'vitest';
import { makeChapter, makeData, makeFiche, makeHabitDay, makeMood, makeScreenTime, makeSleepLog, makeSubject, makeTraining } from '../../test/fixtures';
import { addDays, parseLocalDate } from '../../lib/dates';
import { lifeDay, lifeMinutes, localDateTime, wakeDayOf } from '../../lib/lifeDay';
import type { BusySlot, CalendarEvent, Habit, ScreenTimeLog, SleepLog } from '../../lib/schemas';
import type { AppData } from '../../store/data';
import * as life from '../../store/lifeOperations';
import { crossings, screenStats, sleepDuration, sleepStats } from '../tracking/tracking';
import { missingQuantities, todayList } from '../today/today';
import { bedtimeProposals, estimateNight, estimateScreen, screenShortcuts } from './estimates';
import { canGoToBed, checkedDays, dayScore, habitHistory, habitsByRoot, indexLife, openNight, rhythm, type DayScore } from './habits';
import { starterHabits } from './starter';

// Thursday 14 January 2027, a school day with homework for Friday.
const DAY = '2027-01-14';
const NEXT = '2027-01-15';
const at = (hour: number, minute = 0, date = DAY) => {
  const day = parseLocalDate(date);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute);
};
const lessons: BusySlot[] = ([1, 2, 3, 4, 5] as const).map((weekday) => ({ id: `c${weekday}`, weekday, start: '08:00', end: '15:30', kind: 'cours', label: 'Maths' }));
const homework = (date: string): CalendarEvent => ({ id: `d-${date}`, title: 'Exercices', date, category: 'devoir', done: false }) as CalendarEvent;
const ALL_BY_HAND = ['habitude-lit', 'habitude-petit-dejeuner', 'habitude-dents-matin', 'habitude-gouter', 'habitude-devoirs', 'habitude-dents-soir'];

const base = (patch: Partial<AppData> = {}): AppData =>
  makeData({ subjects: [makeSubject()], habits: starterHabits('2026-12-01'), busySlots: lessons, events: [homework(NEXT)], ...patch });
const score = (data: AppData, date = DAY, now = at(22)): DayScore => dayScore(indexLife(data), date, now);
const item = (data: AppData, id: string, date = DAY, now = at(22)) => score(data, date, now).items.find((i) => i.habit.id === id)!;

describe('day of life', () => {
  it('ends at 4 in the morning', () => {
    expect(lifeDay(at(0, 30, NEXT))).toBe(DAY);
    expect(lifeDay(at(3, 59, NEXT))).toBe(DAY);
    expect(lifeDay(at(4, 0, NEXT))).toBe(NEXT);
    expect(lifeMinutes(at(0, 30, NEXT))).toBe(1470);
    expect(localDateTime(at(23, 5))).toBe(`${DAY}T23:05`);
    expect(wakeDayOf(`${DAY}T23:05`)).toBe(NEXT);
    expect(wakeDayOf(`${NEXT}T00:30`)).toBe(NEXT);
  });
});

describe('when a habit is done', () => {
  it('by hand: checked, set aside, another day, before and after its dates', () => {
    const data = base({ habitDays: [makeHabitDay(DAY, ['habitude-lit'], ['habitude-gouter'])] });
    expect(item(data, 'habitude-lit')).toMatchObject({ done: true, counted: true });
    expect(item(data, 'habitude-gouter')).toMatchObject({ done: false, counted: false, skipped: true });
    expect(item(data, 'habitude-dents-soir')).toMatchObject({ done: false, counted: true });
    const only = (patch: Partial<Habit>) => base({ habits: [{ ...starterHabits('2026-12-01')[0]!, ...patch }] });
    expect(item(only({ weekdays: [1, 2] }), 'habitude-lit')).toBeUndefined();
    expect(item(only({ weekdays: [4] }), 'habitude-lit')).toMatchObject({ counted: true });
    expect(item(only({ from: NEXT }), 'habitude-lit')).toBeUndefined();
    expect(item(only({ until: '2027-01-13' }), 'habitude-lit')).toBeUndefined();
    expect(item(only({ until: DAY }), 'habitude-lit')).toBeDefined();
  });

  it.each([
    [179, { done: true, counted: true }],
    [180, { done: false, counted: true }],
    [0, { done: true, counted: true }],
  ])('screen time of %i min for a goal of 180', (minutes, expected) => {
    expect(item(base({ screenTimeLogs: [makeScreenTime({ date: DAY, minutes })] }), 'habitude-ecran')).toMatchObject(expected);
  });

  it('screen time: estimated or never entered leaves the total, after two days of grace', () => {
    expect(item(base({ screenTimeLogs: [makeScreenTime({ date: DAY, minutes: 60, estimated: true })] }), 'habitude-ecran')).toMatchObject({ done: false, counted: false });
    expect(item(base(), 'habitude-ecran', '2027-01-12')).toMatchObject({ done: false, counted: true });
    expect(item(base(), 'habitude-ecran', '2027-01-11')).toMatchObject({ done: false, counted: false });
  });

  it.each([
    ['23:30', true],
    ['23:31', false],
    ['18:00', true],
    ['17:59', false],
    ['00:05', false],
    ['22:10', true],
  ])('bedtime at %s for a goal of 23:30', (bedtime, done) => {
    const slept = base({ sleepLogs: [makeSleepLog({ date: NEXT, bedtime, wakeTime: '08:00' })] });
    expect(item(slept, 'habitude-coucher', DAY, at(9, 0, NEXT))).toMatchObject({ done, counted: true });
    // « Je vais dormir » counts at once, before the night is over.
    const pressed = base();
    pressed.settings = { ...pressed.settings, nightStartedAt: `${bedtime < '12:00' ? NEXT : DAY}T${bedtime}` };
    expect(item(pressed, 'habitude-coucher', DAY, at(23, 59))).toMatchObject({ done, counted: true });
  });

  it('bedtime: an estimated or missing night is not counted, but tonight is still to come', () => {
    expect(item(base(), 'habitude-coucher')).toMatchObject({ done: false, counted: true });
    expect(item(base(), 'habitude-coucher', '2027-01-13')).toMatchObject({ counted: false });
    const guess = base({ sleepLogs: [makeSleepLog({ date: DAY, bedtime: '22:00', estimated: true })] });
    expect(item(guess, 'habitude-coucher', '2027-01-13')).toMatchObject({ done: false, counted: false });
  });

  it('training: a bonus when it is there, never missed', () => {
    expect(item(base(), 'habitude-entrainement')).toMatchObject({ done: false, counted: false });
    expect(item(base({ trainingLogs: [makeTraining({ date: DAY })] }), 'habitude-entrainement')).toMatchObject({ done: true, counted: false });
  });

  it('lessons of the day: the evening review, a fiche or a chapter of that day, or a check by hand', () => {
    expect(item(base(), 'habitude-cours-du-jour')).toMatchObject({ done: false, counted: true });
    for (const patch of [
      { journal: [{ id: 'j', date: DAY, text: 'Bien.' }] },
      { fiches: [makeFiche({ courseDate: DAY })] },
      { chapters: [makeChapter({ startDate: DAY })] },
      { habitDays: [makeHabitDay(DAY, ['habitude-cours-du-jour'])] },
    ])
      expect(item(base(patch), 'habitude-cours-du-jour')).toMatchObject({ done: true, counted: true });
    expect(item(base({ journal: [{ id: 'j', date: DAY, text: '  ' }] }), 'habitude-cours-du-jour').done).toBe(false);
    // Saturday, then a holiday.
    expect(item(base(), 'habitude-cours-du-jour', '2027-01-16', at(22, 0, '2027-01-16')).counted).toBe(false);
    expect(item(base({ holidays: [{ id: 'v', label: 'Vacances', start: DAY, end: NEXT }] }), 'habitude-cours-du-jour').counted).toBe(false);
  });

  it('homework: out of the total without any due by the next school day, and a bonus when checked all the same', () => {
    expect(item(base(), 'habitude-devoirs')).toMatchObject({ done: false, counted: true });
    const none = base({ events: [] });
    expect(item(none, 'habitude-devoirs')).toMatchObject({ counted: false });
    expect(score(life.markHabits(none, DAY, ['habitude-devoirs'], 'done'))).toMatchObject({ done: 1, total: 8, bonusDone: 1 });
    // Friday looks at Monday.
    expect(item(base({ events: [homework('2027-01-18')] }), 'habitude-devoirs', NEXT, at(20, 0, NEXT)).counted).toBe(true);
  });
});

describe('score of a day', () => {
  const full = base({
    habitDays: [makeHabitDay(DAY, ALL_BY_HAND)],
    journal: [{ id: 'j', date: DAY, text: 'Bien.' }],
    screenTimeLogs: [makeScreenTime({ date: DAY, minutes: 100 })],
  });
  full.settings = { ...full.settings, nightStartedAt: `${DAY}T22:50` };

  it('is out of nine, whatever the hour', () => {
    for (const hour of [7, 12, 17, 22]) expect(score(base(), DAY, at(hour))).toMatchObject({ done: 0, total: 9, state: 'vide' });
    expect(score(base()).items).toHaveLength(10);
  });

  it('is complete with the nine, and « 10 sur 9 » with the training', () => {
    expect(score(full)).toMatchObject({ done: 9, total: 9, bonusDone: 0, state: 'complet' });
    expect(score({ ...full, trainingLogs: [makeTraining({ date: DAY })] })).toMatchObject({ done: 10, total: 9, bonusDone: 1, state: 'complet' });
  });

  it('a bonus does not replace a missing habit', () => {
    const data = life.markHabits({ ...full, trainingLogs: [makeTraining({ date: DAY })] }, DAY, ['habitude-lit'], null);
    expect(score(data)).toMatchObject({ done: 9, total: 9, state: 'en-cours' });
  });

  it('marks as « à venir » what its moment has not reached, today only', () => {
    const upcoming = (now: Date, date = DAY) => score(base(), date, now).items.filter((i) => i.upcoming).map((i) => i.habit.id);
    expect(upcoming(at(7))).toHaveLength(7);
    expect(upcoming(at(15))).not.toContain('habitude-gouter');
    expect(upcoming(at(16, 59))).toContain('habitude-devoirs');
    expect(upcoming(at(17))).toEqual(['habitude-ecran', 'habitude-coucher']);
    expect(upcoming(at(0, 30, NEXT))).toEqual([]);
    expect(upcoming(at(7), '2027-01-13')).toEqual([]);
  });

  it('without any habit, is empty', () => {
    expect(score(base({ habits: [] }))).toMatchObject({ done: 0, total: 0, state: 'vide', items: [] });
  });
});

describe('a changed goal', () => {
  it('changes no past day', () => {
    const data = base({ screenTimeLogs: ['2027-01-12', '2027-01-13', DAY].map((date) => makeScreenTime({ date, minutes: 160 })) });
    const before = rhythm(indexLife(data), at(22), 12);
    const changed = life.changeHabitTarget(data, 'habitude-ecran', 150, DAY);
    const after = rhythm(indexLife(changed), at(22), 12);
    expect(after.days.slice(0, -1)).toEqual(before.days.slice(0, -1));
    expect(score(data).done - score(changed).done).toBe(1);
    expect(score(changed).total).toBe(9);
    expect(habitsByRoot(changed.habits)).toHaveLength(10);
    expect(habitHistory(indexLife(changed), 'habitude-ecran', at(22)).days.slice(-3).map((d) => d.state)).toEqual(['fait', 'fait', 'hors']);
  });
});

describe('rhythm', () => {
  it('gives a level by share of the day, and three totals', () => {
    const days = [1, 2, 3, 5].map((count, i) => makeHabitDay(`2027-01-0${i + 4}`, ALL_BY_HAND.slice(0, count)));
    // Without lessons, homework nor entries, four habits by hand are counted beyond two days.
    const data = base({ habits: starterHabits('2027-01-04'), busySlots: [], events: [], habitDays: days });
    const result = rhythm(indexLife(data), at(22), 12);
    const level = (date: string) => result.days.find((d) => d.date === date)!.level;
    expect(['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08'].map(level)).toEqual([1, 2, 3, 3, 0]);
    expect(result).toMatchObject({ activeDays: 4, completeDays: 0, habitsDone: 11 });
    expect(result.days.find((d) => d.date === '2027-01-07')!.label).toBe('jeudi 7 janvier, 5 sur 5');
    expect(result.days[0]).toMatchObject({ level: 0, label: 'lundi 26 octobre, pas encore d’habitudes' });
    expect(result.days).toHaveLength(12 * 7 - 3);
  });

  it('is complete at four', () => {
    const data = base({ habits: starterHabits(DAY).filter((h) => !h.auto), habitDays: [makeHabitDay(DAY, ALL_BY_HAND)] });
    expect(rhythm(indexLife(data), at(22), 12).days.at(-1)).toMatchObject({ level: 4 });
  });

  it('reads a year of data in less than 20 ms', () => {
    const dates = Array.from({ length: 365 }, (_, i) => addDays(DAY, -i));
    const data = base({
      habits: starterHabits('2026-01-01'),
      habitDays: dates.map((date) => makeHabitDay(date, ALL_BY_HAND)),
      screenTimeLogs: dates.map((date) => makeScreenTime({ date })),
      sleepLogs: dates.map((date) => makeSleepLog({ date })),
      trainingLogs: dates.map((date) => makeTraining({ date })),
      events: dates.map(homework),
      fiches: dates.map((date, i) => makeFiche({ id: `f${i}`, courseDate: date })),
    });
    const run = () => {
      const start = performance.now();
      rhythm(indexLife(data), at(22), 53);
      return performance.now() - start;
    };
    for (let i = 0; i < 5; i += 1) run();
    expect(Math.min(...Array.from({ length: 20 }, run))).toBeLessThan(20);
  });

  it('keeps 60 days with gaps honest: nothing counted twice, nothing lost', () => {
    let data = base({ habits: starterHabits('2026-11-16') });
    let checks = 0;
    for (let i = 0; i < 60; i += 1) {
      const date = addDays(DAY, -i);
      if (i % 7 === 3) continue; // forgotten
      const ids = ALL_BY_HAND.slice(0, 1 + (i % 4));
      data = life.markHabits(data, date, ids, 'done');
      checks += ids.length;
    }
    const result = rhythm(indexLife(data), at(22), 12);
    expect(result.habitsDone).toBe(checks);
    expect(result.activeDays).toBe(data.habitDays.length);
    expect(checkedDays(data, 'habitude-lit')).toBe(data.habitDays.length);
  });
});

describe('history of a habit', () => {
  it('shows done, empty, and the days that did not count', () => {
    const data = base({ habits: starterHabits('2027-01-10'), habitDays: [makeHabitDay('2027-01-11', ['habitude-lit']), makeHabitDay('2027-01-12', [], ['habitude-lit'])] });
    const history = habitHistory(indexLife(data), 'habitude-lit', at(22), 6);
    expect(history.days.map((d) => d.state)).toEqual(['hors', 'vide', 'fait', 'hors', 'vide', 'hors']);
    expect(history).toMatchObject({ done: 1, total: 3 });
  });
});

describe('« je ne sais plus »', () => {
  const screens = (values: [number, number, true?][]): ScreenTimeLog[] =>
    values.map(([ago, minutes, estimated]) => makeScreenTime({ date: addDays(DAY, -ago), minutes, ...(estimated ? { estimated } : {}) }));

  it('takes the 7 days before, else 30, else nothing; never the day itself nor an estimate', () => {
    expect(estimateScreen(screens([[1, 100], [3, 110], [7, 126], [20, 600]]), DAY)).toBe(110);
    expect(estimateScreen(screens([[0, 900], [1, 100], [3, 110], [20, 150]]), DAY)).toBe(120);
    expect(estimateScreen(screens([[1, 100], [3, 110], [31, 150]]), DAY)).toBeNull();
    expect(estimateScreen(screens([[1, 100], [3, 110], [4, 600, true]]), DAY)).toBeNull();
  });

  it('averages nights around midnight', () => {
    const nights = (values: [number, string, string][]): SleepLog[] => values.map(([ago, bedtime, wakeTime]) => makeSleepLog({ date: addDays(DAY, -ago), bedtime, wakeTime }));
    expect(estimateNight(nights([[1, '23:40', '07:00'], [2, '00:20', '07:30'], [3, '00:00', '08:00']]), DAY)).toEqual({ bedtime: '00:00', wakeTime: '07:30' });
    expect(estimateNight(nights([[1, '23:40', '07:00'], [2, '00:20', '07:30']]), DAY)).toBeNull();
    expect(bedtimeProposals(nights([[1, '22:50', '07:00'], [2, '22:50', '07:00'], [3, '22:50', '07:00']]), DAY)).toEqual(['22:15', '22:45', '23:15']);
    expect(bedtimeProposals([], DAY)).toEqual(['22:30', '23:00', '23:30']);
  });

  it('proposes six screen times, without doubles nor negatives', () => {
    expect(screenShortcuts([], DAY)).toEqual([60, 90, 120, 150, 180, 240]);
    expect(screenShortcuts(screens([[1, 150], [2, 150], [3, 155]]), DAY)).toEqual([90, 120, 150, 180, 210, 240]);
    const low = screenShortcuts(screens([[1, 20], [2, 10], [3, 15]]), DAY);
    expect(low).toHaveLength(6);
    expect(Math.min(...low)).toBeGreaterThanOrEqual(0);
  });

  it('never counts in an average, a deviation nor a crossing, but stays in the series', () => {
    const sleepLogs = [1, 2, 3].map((ago) => makeSleepLog({ date: addDays(DAY, -ago), bedtime: '23:00', wakeTime: '07:00' }));
    const guess = makeSleepLog({ date: DAY, bedtime: '20:00', wakeTime: '11:00', estimated: true });
    const { series, ...stats } = sleepStats([...sleepLogs, guess], DAY, 7);
    const { series: _without, ...real } = sleepStats(sleepLogs, DAY, 7);
    void _without;
    expect(stats).toEqual(real);
    expect(series.at(-1)).toEqual({ date: DAY, minutes: 900, estimated: true });
    const shown = screenStats([...screens([[1, 100]]), makeScreenTime({ date: DAY, minutes: 900, topApp: 'Jeu', estimated: true })], DAY, 7);
    expect(shown).toMatchObject({ days: 1, averageMin: 100, topApps: [] });
    expect(shown.series.at(-1)).toMatchObject({ minutes: 900, estimated: true });
    const pairs = (estimated?: true) =>
      crossings({
        sleepLogs: [1, 2].map((ago) => makeSleepLog({ date: addDays(DAY, -ago), ...(estimated ? { estimated } : {}) })),
        screenTimeLogs: screens([[2, 100, estimated], [3, 90, estimated]]),
        studySessions: [],
        grades: [],
      }).find((c) => c.id === 'screen-sleep')!.comparison.pairs;
    expect(pairs()).toBe(2);
    expect(pairs(true)).toBe(0);
  });
});

describe('open night', () => {
  const open = (startedAt: string, sleepLogs: SleepLog[] = []) => ({ settings: { ...makeData().settings, nightStartedAt: startedAt }, sleepLogs });

  it('stays open 16 hours, then asks; closes with a saved night; means nothing after two days', () => {
    const night = open(`${DAY}T23:10`);
    expect(openNight(night, at(23, 30))).toMatchObject({ wakeDay: NEXT, bedtime: '23:10', forgotten: false });
    expect(openNight(night, at(15, 10, NEXT))).toMatchObject({ forgotten: false });
    expect(openNight(night, at(15, 11, NEXT))).toMatchObject({ forgotten: true });
    expect(openNight(night, at(8, 0, '2027-01-17'))).toBeNull();
    expect(openNight(open(`${DAY}T23:10`, [makeSleepLog({ date: NEXT })]), at(8, 0, NEXT))).toBeNull();
    expect(openNight(makeData(), at(8))).toBeNull();
  });

  it('starts from 19:00 until 4:00, never for a nap', () => {
    expect([at(14), at(18, 59), at(19), at(0, 30, NEXT), at(4, 0, NEXT)].map(canGoToBed)).toEqual([false, false, true, true, false]);
  });

  it('counts the change of time in March and in October', () => {
    vi.stubEnv('TZ', 'Europe/Paris');
    expect(sleepDuration({ date: '2027-03-28', bedtime: '23:00', wakeTime: '07:00' })).toBe(7 * 60);
    expect(sleepDuration({ date: '2027-10-31', bedtime: '23:00', wakeTime: '07:00' })).toBe(9 * 60);
    expect(sleepDuration({ date: DAY, bedtime: '23:00', wakeTime: '07:00' })).toBe(8 * 60);
    vi.unstubAllEnvs();
  });
});

describe('list of the day', () => {
  const ids = (data: AppData, now: Date, leftEmpty: string | null = null) => todayList(data, now, leftEmpty).map((i) => `${i.id}${i.done ? ' ✓' : ''}`);
  const filled = (patch: Partial<AppData> = {}) => base({ sleepLogs: [makeSleepLog({ date: '2027-01-13' })], screenTimeLogs: [makeScreenTime({ date: '2027-01-13' })], ...patch });

  it('follows the day', () => {
    const data = filled({ busySlots: [...lessons, { id: 's', weekday: 4, start: '18:00', end: '20:00', kind: 'sport', label: 'Gym' }] });
    expect(ids(data, at(7))).toEqual(['reveil', 'matin']);
    expect(ids(data, at(12))).toEqual(['reveil']);
    expect(ids(data, at(14))).toEqual([]);
    expect(ids(data, at(15))).toEqual(['gouter', 'devoirs']);
    expect(ids(data, at(15, 30))).toEqual(['gouter', 'bilan', 'devoirs']);
    expect(ids(data, at(17))).toEqual(['gouter', 'bilan', 'devoirs', 'sport']);
    expect(ids(data, at(21))).toEqual(['bilan', 'devoirs', 'sport', 'ecran', 'ressenti', 'coucher']);
    expect(ids(data, at(0, 30, NEXT))).toEqual(['bilan', 'devoirs', 'sport', 'ecran', 'ressenti', 'coucher']);
  });

  it('marks what is filled in', () => {
    let data = filled({ sleepLogs: [makeSleepLog({ date: '2027-01-13' }), makeSleepLog({ date: DAY })], screenTimeLogs: [makeScreenTime({ date: '2027-01-13' }), makeScreenTime({ date: DAY })], moodLogs: [makeMood({ date: DAY })] });
    data = life.startNight(life.markHabits(data, DAY, ALL_BY_HAND, 'done'), `${DAY}T22:40`);
    expect(ids(data, at(7))).toEqual(['reveil ✓', 'matin ✓']);
    expect(ids({ ...data, journal: [{ id: 'j', date: DAY, text: 'Bien.' }] }, at(22, 45))).toEqual(['bilan ✓', 'devoirs ✓', 'ecran ✓', 'ressenti ✓', 'coucher ✓']);
    expect(ids({ ...data, moodLogs: [makeMood({ date: DAY, mind: undefined })] }, at(22))).toContain('ressenti');
  });

  it('asks about yesterday in the morning only, and no further back', () => {
    const yesterdayEmpty = base({ sleepLogs: [makeSleepLog({ date: '2027-01-13' })] });
    expect(ids(yesterdayEmpty, at(7))).toEqual(['reveil', 'matin', 'ecran-hier']);
    expect(ids(yesterdayEmpty, at(7), '2027-01-13')).toEqual(['reveil', 'matin']);
    expect(ids(yesterdayEmpty, at(12))).not.toContain('ecran-hier');
    expect(ids(base(), at(7))).toEqual(['reveil', 'matin', 'hier']);
    expect(ids(filled(), at(7))).toEqual(['reveil', 'matin']);
    // The very first day, nothing is asked about the day before.
    expect(missingQuantities(base({ habits: starterHabits(DAY) }), '2027-01-13')).toEqual({ screen: false, night: false });
  });

  it('asks for the wake-up time once the night is open for too long', () => {
    const data = filled();
    data.settings = { ...data.settings, nightStartedAt: '2027-01-13T23:10' };
    expect(ids(data, at(9))).toContain('reveil');
    expect(ids(data, at(15, 30))).toContain('lever');
    // Twenty minutes after « Je vais dormir », nothing is asked.
    expect(ids(data, at(23, 30, '2027-01-13'))).not.toContain('lever');
  });

  it('leaves out what was set aside', () => {
    const data = life.markHabits(filled(), DAY, ['habitude-gouter', 'habitude-devoirs', 'habitude-ecran', 'habitude-cours-du-jour'], 'skipped');
    expect(ids(data, at(18))).toEqual([]);
    expect(ids(data, at(22))).toEqual(['ressenti', 'coucher']);
  });
});
