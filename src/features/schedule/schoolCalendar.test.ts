import { describe, expect, it } from 'vitest';
import { addDays, referenceForParity, weekdayOf, weekParity } from '../../lib/dates';
import { DEFAULT_SETTINGS, type BusySlot, type Holiday } from '../../lib/schemas';
import { makeData, makeDeadline, makeFiche } from '../../test/fixtures';
import { generatePlan, buildPlanInput, planFingerprint } from '../planner/planner';
import { dayItems, holidayOn, slotOccurrences } from './schedule';

const lycee: BusySlot = { id: 'lycee', weekday: 1, start: '08:00', end: '17:00', kind: 'cours', label: 'Lycée' };
const trajet: BusySlot = { id: 'trajet', weekday: 1, start: '07:15', end: '08:00', kind: 'autre', label: 'Trajet', schoolDaysOnly: true };
const gym: BusySlot = { id: 'gym', weekday: 1, start: '18:00', end: '19:00', kind: 'sport', label: 'Gym' };
const toussaint: Holiday = { id: 'toussaint', label: 'Toussaint', start: '2026-10-17', end: '2026-11-01' };
const HOLIDAY_MONDAY = '2026-10-19';
const SCHOOL_MONDAY = '2026-11-16';

describe('weekParity', () => {
  it('matches the ISO week number by default in 2026', () => {
    expect(weekParity('2026-11-16')).toBe('impaire'); // ISO week 47
    expect(weekParity('2026-11-22')).toBe('impaire'); // Sunday of week 47
    expect(weekParity('2026-11-23')).toBe('paire'); // week 48
  });

  it('keeps alternating at the end of a 53-week year', () => {
    expect(weekParity('2026-12-28')).toBe('impaire'); // ISO week 53 of 2026
    expect(weekParity('2027-01-04')).toBe('paire'); // ISO week 1 of 2027: not odd twice in a row
    expect(weekParity('2027-01-11')).toBe('impaire');
  });

  it('alternates every single week over several years', () => {
    let monday = '2024-01-01';
    let previous = weekParity(monday);
    for (let i = 0; i < 6 * 52 + 10; i++) {
      monday = addDays(monday, 7);
      const current = weekParity(monday);
      expect(current).not.toBe(previous);
      previous = current;
    }
  });

  it('counts from a reference even week when given', () => {
    expect(weekParity('2026-11-18', '2026-11-17')).toBe('paire');
    expect(weekParity('2026-11-25', '2026-11-17')).toBe('impaire');
    expect(weekParity('2026-11-04', '2026-11-17')).toBe('paire');
    expect(weekParity('2026-11-11', '2026-11-17')).toBe('impaire');
  });
});

describe('holidays and parity in occurrences', () => {
  it('finds the holiday of a date (bounds included)', () => {
    expect(holidayOn('2026-10-17', [toussaint])).toBe(toussaint);
    expect(holidayOn('2026-11-01', [toussaint])).toBe(toussaint);
    expect(holidayOn('2026-11-02', [toussaint])).toBeUndefined();
  });

  it('removes classes and school-day slots during holidays, but keeps the others', () => {
    const ctx = { busySlots: [lycee, trajet, gym], holidays: [toussaint] };
    expect(slotOccurrences(HOLIDAY_MONDAY, ctx).map((o) => o.slot.id)).toEqual(['gym']);
    expect(slotOccurrences(SCHOOL_MONDAY, ctx).map((o) => o.slot.id)).toEqual(['lycee', 'trajet', 'gym']);
  });

  it('shows an odd-week slot every other week only', () => {
    const latin: BusySlot = { ...gym, id: 'latin', kind: 'cours', label: 'Latin', weeks: 'impaire' };
    const ctx = { busySlots: [latin] };
    expect(slotOccurrences('2026-11-16', ctx)).toHaveLength(1);
    expect(slotOccurrences('2026-11-23', ctx)).toEqual([]);
    expect(slotOccurrences('2026-11-30', ctx)).toHaveLength(1);
    // With a reference that makes the week of the 16th even.
    expect(slotOccurrences('2026-11-16', { ...ctx, referenceEvenWeek: '2026-11-18' })).toEqual([]);
  });

  it('drops classes from the grid during holidays', () => {
    const base = { busySlots: [lycee], manualBlocks: [], deadlines: [], revisionTasks: [], subjects: [], fiches: [] };
    expect(dayItems(HOLIDAY_MONDAY, { ...base, holidays: [toussaint] }).timed).toEqual([]);
    expect(dayItems(HOLIDAY_MONDAY, base).timed).toHaveLength(1);
  });
});

describe('planner and holidays', () => {
  const settings = { ...DEFAULT_SETTINGS, maxMinutesPerDayWeek: 600 };
  const fiches = Array.from({ length: 6 }, (_, i) => makeFiche({ id: `f${i}`, subjectId: 'histoire' }));
  const deadline = makeDeadline({ id: 'ds', date: '2026-10-20', subjectId: 'histoire' });

  it('uses the class hours of a holiday day for revision', () => {
    const school = makeData({ fiches, deadlines: [deadline], busySlots: [lycee], settings });
    const holidays = { ...school, holidays: [toussaint] };
    const during = (data: typeof school) =>
      generatePlan(buildPlanInput(data, HOLIDAY_MONDAY, '07:00')).tasks.filter((t) => t.date === HOLIDAY_MONDAY);

    expect(during(school).every((t) => t.start >= '17:00')).toBe(true);
    expect(during(holidays).some((t) => t.start < '17:00')).toBe(true);
  });

  it('keeps the fingerprint of data without holidays nor parity', () => {
    const data = makeData({ busySlots: [lycee, gym] });
    expect(planFingerprint({ ...data, holidays: [] })).toBe(planFingerprint(data));
    expect(planFingerprint({ ...data, holidays: [toussaint] })).not.toBe(planFingerprint(data));
  });
});

// Romain's school (2026-2027): « paire » on 30/11/2026 and 14/12/2026, then « paire » again on 04/01/2027
// after the Christmas break, because it counts with the ISO week number (2026 has 53 weeks).
describe('week parity from the week number', () => {
  const REFERENCE = '2026-11-30'; // ISO week 49, « paire » at school

  it('follows the ISO week number, aligned on the reference week', () => {
    expect(weekParity('2026-11-27', REFERENCE, true)).toBe('impaire'); // week 48
    expect(weekParity('2026-12-07', REFERENCE, true)).toBe('impaire');
    expect(weekParity('2026-12-14', REFERENCE, true)).toBe('paire');
    expect(weekParity('2027-01-04', REFERENCE, true)).toBe('paire'); // week 1, same parity as week 53
    expect(weekParity('2027-01-11', REFERENCE, true)).toBe('impaire');
    expect(weekParity('2027-05-31', REFERENCE, true)).toBe('impaire'); // last line of the school sheet
  });

  it('repeats the parity at New Year after a 53-week year, unlike the weekly alternation', () => {
    expect(weekParity('2026-12-28', REFERENCE, true)).toBe(weekParity('2027-01-04', REFERENCE, true));
    expect(weekParity('2026-12-28', REFERENCE)).not.toBe(weekParity('2027-01-04', REFERENCE));
  });

  it('is the plain ISO parity with the default reference', () => {
    expect(weekParity('2026-11-23', undefined, true)).toBe('paire'); // week 48
    expect(weekParity('2026-12-28', undefined, true)).toBe('impaire'); // week 53
    expect(weekParity('2027-01-04', undefined, true)).toBe('impaire'); // week 1
  });

  it('finds a reference week giving the wanted parity, even between weeks 53 and 1', () => {
    for (const byWeekNumber of [false, true]) {
      for (const date of ['2026-11-25', '2026-12-30', '2027-01-06']) {
        for (const wanted of ['paire', 'impaire'] as const) {
          const reference = referenceForParity(date, wanted, byWeekNumber);
          expect(weekParity(date, reference, byWeekNumber)).toBe(wanted);
          expect(weekdayOf(reference)).toBe(1);
        }
      }
    }
  });

  it('shows an odd-week slot on the school’s odd weeks only, also after New Year', () => {
    const emc: BusySlot = { id: 'emc', weekday: 5, start: '12:50', end: '13:45', kind: 'cours', label: 'EMC', weeks: 'impaire' };
    const ctx = { busySlots: [emc], referenceEvenWeek: REFERENCE, parityByWeekNumber: true };
    const fridays = ['2026-11-27', '2026-12-04', '2026-12-11', '2027-01-08', '2027-01-15'];
    expect(fridays.map((date) => slotOccurrences(date, ctx).length)).toEqual([1, 0, 1, 0, 1]);
  });

  it('changes the plan fingerprint only when the setting is used', () => {
    const emc: BusySlot = { id: 'emc', weekday: 5, start: '12:50', end: '13:45', kind: 'cours', label: 'EMC', weeks: 'impaire' };
    const data = makeData({ busySlots: [emc] });
    const withReference = { ...data, settings: { ...DEFAULT_SETTINGS, referenceEvenWeek: REFERENCE } };
    expect(planFingerprint({ ...withReference, settings: { ...withReference.settings, parityByWeekNumber: undefined } })).toBe(
      planFingerprint(withReference),
    );
    expect(planFingerprint({ ...withReference, settings: { ...withReference.settings, parityByWeekNumber: true } })).not.toBe(
      planFingerprint(withReference),
    );
  });
});
