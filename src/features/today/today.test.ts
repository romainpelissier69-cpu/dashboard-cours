import { describe, expect, it } from 'vitest';
import { makeData, makeScreenTime, makeSleepLog, makeSubject } from '../../test/fixtures';
import type { BusySlot } from '../../lib/schemas';
import { greeting, todayList } from './today';
import { monthLabels, rhythmWeeks } from './rhythm';

// Tuesday 1 December 2026.
const at = (hour: number, minute = 0, day = 1) => new Date(2026, 11, day, hour, minute);
const TODAY = '2026-12-01';
const lesson: BusySlot = { id: 'c', weekday: 2, start: '08:00', end: '10:00', kind: 'cours', label: 'Maths' };
const settings = (cycleTracking?: boolean) => ({ ...makeData().settings, ...(cycleTracking === undefined ? {} : { cycleTracking }) });
const ids = (...args: Parameters<typeof todayList>) => todayList(...args).map((item) => `${item.id}${item.done ? ' ✓' : ''}`);

describe('greeting', () => {
  it('follows the hour, with and without a name', () => {
    expect(greeting(at(7), 'Camille')).toBe('Bonjour, Camille.');
    expect(greeting(at(13), 'Camille')).toBe('Bon après-midi, Camille.');
    expect(greeting(at(18), '')).toBe('Bonsoir.');
    expect(greeting(at(2), null)).toBe('Bonne nuit.');
  });
});

describe('list of the day', () => {
  it('proposes nothing when the module is off and the day has no class', () => {
    expect(ids(makeData({ subjects: [makeSubject()] }), at(20))).toEqual([]);
  });

  it('proposes the night and the screen time with « Cycle et suivi », and marks what is entered', () => {
    const base = { subjects: [makeSubject()], settings: settings(true) };
    expect(ids(makeData(base), at(7))).toEqual(['sommeil', 'ecran']);
    const filled = makeData({ ...base, sleepLogs: [makeSleepLog({ date: TODAY })], screenTimeLogs: [makeScreenTime({ date: '2026-11-30' })] });
    expect(ids(filled, at(7))).toEqual(['sommeil ✓', 'ecran']);
  });

  it('proposes the evening review from 17:00, on a day with classes only', () => {
    const data = makeData({ subjects: [makeSubject()], busySlots: [lesson] });
    expect(ids(data, at(16, 59))).toEqual([]);
    expect(ids(data, at(17))).toEqual(['bilan']);
    expect(ids(data, at(17, 0, 2))).toEqual([]);
    expect(ids({ ...data, holidays: [{ id: 'v', name: 'Vacances', start: '2026-11-30', end: '2026-12-06' }] as never }, at(18))).toEqual([]);
    expect(ids({ ...data, busySlots: [{ ...lesson, kind: 'sport' }] }, at(18))).toEqual([]);
    expect(ids({ ...data, journal: [{ id: 'j', date: TODAY, text: 'Bien.' }] }, at(18))).toEqual(['bilan ✓']);
    expect(todayList(data, at(17))[0]!.action).toEqual({ kind: 'link', to: '/agenda?vue=jour#bilan-du-soir' });
  });

  it('starts with the courses on an empty account', () => {
    expect(todayList(makeData(), at(9))).toMatchObject([{ id: 'installer', label: 'Installer tes cours', done: false, action: { to: '/cours' } }]);
  });
});

describe('weeks of the rhythm', () => {
  it('are twelve Mondays, this week last, also over the end of a year', () => {
    const weeks = rhythmWeeks('2027-01-14');
    expect(weeks).toHaveLength(12);
    expect(weeks[0]).toBe('2026-10-26');
    expect(weeks.at(-1)).toBe('2027-01-11');
    expect(rhythmWeeks('2026-12-07').at(-1)).toBe('2026-12-07');
    expect(rhythmWeeks('2026-12-06').at(-1)).toBe('2026-11-30');
  });

  it('name each month over the week in which it begins, without touching names', () => {
    expect(monthLabels(rhythmWeeks('2027-01-14'))).toEqual(['nov.', '', '', '', '', 'déc.', '', '', '', 'janv.', '', '']);
    const named = monthLabels(rhythmWeeks('2027-03-01'));
    expect(named.filter(Boolean)).toEqual(['janv.', 'févr.', 'mars']);
    expect(named[0]).toBe('');
  });
});
