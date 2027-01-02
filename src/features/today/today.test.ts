import { describe, expect, it } from 'vitest';
import { makeData, makeSubject } from '../../test/fixtures';
import type { BusySlot } from '../../lib/schemas';
import { greeting, todayList } from './today';
import { monthLabels, rhythmWeeks } from './rhythm';

// Tuesday 1 December 2026.
const at = (hour: number, minute = 0, day = 1) => new Date(2026, 11, day, hour, minute);
const lesson: BusySlot = { id: 'c', weekday: 2, start: '08:00', end: '10:00', kind: 'cours', label: 'Maths' };

describe('greeting', () => {
  it('follows the hour, with and without a name', () => {
    expect(greeting(at(7), 'Camille')).toBe('Bonjour, Camille.');
    expect(greeting(at(13), 'Camille')).toBe('Bon après-midi, Camille.');
    expect(greeting(at(18), '')).toBe('Bonsoir.');
    expect(greeting(at(2), null)).toBe('Bonne nuit.');
  });
});

// The hours of each thing are tested with the rules of the habits (../habits/habits.test.ts).
describe('list of the day', () => {
  it('starts with the courses on an empty account', () => {
    expect(todayList(makeData(), at(15))).toMatchObject([{ id: 'installer', label: 'Installer tes cours', done: false, action: { to: '/cours' } }]);
  });

  it('leads to the evening review, right after the last class', () => {
    const data = makeData({ subjects: [makeSubject()], busySlots: [lesson] });
    expect(todayList(data, at(14))).toMatchObject([{ id: 'bilan', action: { kind: 'link', to: '/agenda?vue=jour#bilan-du-soir' } }]);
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
