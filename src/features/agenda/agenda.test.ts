import { describe, expect, it } from 'vitest';
import { addDays } from '../../lib/dates';
import { calendarEventSchema, DEFAULT_SETTINGS, type CalendarEvent } from '../../lib/schemas';
import { makeData, makeDeadline, makeFiche } from '../../test/fixtures';
import { buildPlanInput, generatePlan, planFingerprint } from '../planner/planner';
import {
  AGENDA_LAYER_LABELS,
  AGENDA_LAYERS,
  agendaEntries,
  agendaList,
  blockingEventsOn,
  eventOccursOn,
  eventsOn,
  monthWeeks,
  shiftMonth,
} from './agenda';

const event = (overrides: Partial<CalendarEvent>): CalendarEvent => ({
  id: 'e',
  title: 'Événement',
  date: '2026-11-18',
  category: 'perso',
  blocksRevision: true,
  ...overrides,
});

const all = new Set(AGENDA_LAYERS);

describe('event schema', () => {
  it('accepts a timed recurring event and rejects inconsistent times', () => {
    expect(calendarEventSchema.safeParse(event({ start: '18:00', end: '19:00', recurrence: { freq: 'weekly' } })).success).toBe(true);
    expect(calendarEventSchema.safeParse(event({ end: '19:00' })).success).toBe(false);
    expect(calendarEventSchema.safeParse(event({ start: '19:00', end: '18:00' })).success).toBe(false);
    expect(calendarEventSchema.safeParse(event({ recurrence: { freq: 'weekly', until: '2026-11-01' } })).success).toBe(false);
  });
});

describe('eventOccursOn', () => {
  it('handles one-off events', () => {
    expect(eventOccursOn(event({}), '2026-11-18')).toBe(true);
    expect(eventOccursOn(event({}), '2026-11-25')).toBe(false);
  });

  it('repeats weekly until the end date', () => {
    const weekly = event({ recurrence: { freq: 'weekly', until: '2026-12-02' } });
    expect(eventOccursOn(weekly, '2026-11-25')).toBe(true);
    expect(eventOccursOn(weekly, '2026-12-02')).toBe(true);
    expect(eventOccursOn(weekly, '2026-12-09')).toBe(false);
    expect(eventOccursOn(weekly, '2026-11-11')).toBe(false);
    expect(eventOccursOn(weekly, '2026-11-26')).toBe(false);
  });

  it('repeats monthly on the same day of the month', () => {
    const monthly = event({ date: '2026-03-14', recurrence: { freq: 'monthly' } });
    expect(eventOccursOn(monthly, '2026-04-14')).toBe(true);
    expect(eventOccursOn(monthly, '2026-04-15')).toBe(false);
    expect(eventOccursOn(monthly, '2026-03-13')).toBe(false);
  });

  it('moves a monthly event of the 29th to 31st to the last day of shorter months', () => {
    const monthly = event({ date: '2026-01-31', recurrence: { freq: 'monthly' } });
    expect(eventOccursOn(monthly, '2026-02-28')).toBe(true);
    expect(eventOccursOn(monthly, '2026-02-27')).toBe(false);
    expect(eventOccursOn(monthly, '2026-03-31')).toBe(true);
    expect(eventOccursOn(monthly, '2026-04-30')).toBe(true);
    expect(eventOccursOn(monthly, '2026-04-29')).toBe(false);
    expect(eventOccursOn(monthly, '2028-02-29')).toBe(true); // leap year
    expect(eventOccursOn(monthly, '2028-02-28')).toBe(false);
  });

  it('happens once a month, whatever the length of the month', () => {
    const monthly = event({ date: '2026-01-30', recurrence: { freq: 'monthly' } });
    const days = Array.from({ length: 365 }, (_, i) => addDays('2026-01-01', i));
    const hits = days.filter((day) => eventOccursOn(monthly, day));
    expect(hits).toHaveLength(12);
    expect(hits.slice(0, 3)).toEqual(['2026-01-30', '2026-02-28', '2026-03-30']);
  });

  it('brings a birthday back every year', () => {
    const birthday = event({ date: '2026-03-14', category: 'anniversaire', recurrence: { freq: 'yearly' } });
    expect(eventOccursOn(birthday, '2027-03-14')).toBe(true);
    expect(eventOccursOn(birthday, '2030-03-14')).toBe(true);
    expect(eventOccursOn(birthday, '2027-03-15')).toBe(false);
  });

  it('moves a yearly event of 29 February to the 28th in non-leap years', () => {
    const leap = event({ date: '2028-02-29', category: 'anniversaire', recurrence: { freq: 'yearly' } });
    expect(eventOccursOn(leap, '2029-02-28')).toBe(true);
    expect(eventOccursOn(leap, '2029-03-01')).toBe(false);
    expect(eventOccursOn(leap, '2032-02-29')).toBe(true);
    expect(eventOccursOn(leap, '2032-02-28')).toBe(false);
  });

  it('sorts the events of a day: all day first, then by time', () => {
    const events = [event({ id: 'b', start: '18:00' }), event({ id: 'a', title: 'Journée' }), event({ id: 'c', start: '09:00' })];
    expect(eventsOn('2026-11-18', events).map((e) => e.id)).toEqual(['a', 'c', 'b']);
  });
});

describe('blocking events', () => {
  it('keeps timed blocking events, with one hour when there is no end', () => {
    const events = [
      event({ id: 'a', start: '14:00', end: '16:00' }),
      event({ id: 'b', start: '18:00' }),
      event({ id: 'c', start: '20:00', end: '21:00', blocksRevision: false }),
      event({ id: 'd' }),
    ];
    expect(blockingEventsOn('2026-11-18', events)).toEqual([
      { title: 'Événement', start: '14:00', end: '16:00' },
      { title: 'Événement', start: '18:00', end: '19:00' },
    ]);
  });

  it('removes the time of a blocking event from the revision plan', () => {
    const settings = { ...DEFAULT_SETTINGS, dayStart: '14:00', dayEnd: '18:00' };
    const fiches = [makeFiche({ id: 'f1' })];
    const deadline = makeDeadline({ id: 'ds', date: '2026-11-19' });
    const outing = event({ start: '14:00', end: '18:00', category: 'sortie' });
    const base = makeData({ fiches, deadlines: [deadline], settings });
    const plan = (data: typeof base) => generatePlan(buildPlanInput(data, '2026-11-18')).tasks;
    expect(plan(base).some((t) => t.date === '2026-11-18')).toBe(true);
    expect(plan({ ...base, events: [outing] }).some((t) => t.date === '2026-11-18')).toBe(false);
    expect(plan({ ...base, events: [{ ...outing, blocksRevision: false }] }).some((t) => t.date === '2026-11-18')).toBe(true);
    expect(planFingerprint({ ...base, events: [outing] })).not.toBe(planFingerprint(base));
    expect(planFingerprint({ ...base, events: [event({})] })).toBe(planFingerprint(base));
  });
});

describe('month helpers', () => {
  it('covers the month with whole weeks starting on Monday', () => {
    const weeks = monthWeeks('2026-11-18');
    expect(weeks[0][0]).toBe('2026-10-26');
    expect(weeks.at(-1)!.at(-1)).toBe('2026-12-06');
    expect(weeks).toHaveLength(6);
    expect(monthWeeks('2027-02-10')).toHaveLength(4); // February 2027 starts on a Monday
  });

  it('shifts months across years', () => {
    expect(shiftMonth('2026-12-15', 1)).toBe('2027-01-01');
    expect(shiftMonth('2026-01-15', -1)).toBe('2025-12-01');
  });
});

describe('agenda entries', () => {
  const data = {
    events: [event({ id: 'devoir', category: 'devoir', title: 'Exercices', done: false })],
    deadlines: [makeDeadline({ id: 'ds', date: '2026-11-18', startTime: '10:00' })],
    subjects: [],
  };

  it('lists all-day entries first, then by time', () => {
    expect(agendaEntries('2026-11-18', data, all).map((e) => e.key)).toEqual(['event-devoir-2026-11-18', 'deadline-ds']);
  });

  it('has no revision layer any more, and shows no session even when old ones are stored (P2-M17)', () => {
    expect(AGENDA_LAYERS).not.toContain('revision');
    expect(Object.keys(AGENDA_LAYER_LABELS)).not.toContain('revision');
    const old = { ...data, revisionTasks: [{ id: 't', deadlineId: 'ds', ficheId: 'fiche-1', date: '2026-11-18', start: '08:00', end: '08:30', pass: 3, done: false }] };
    expect(agendaEntries('2026-11-18', old, all).map((e) => e.key)).toEqual(['event-devoir-2026-11-18', 'deadline-ds']);
  });

  it('hides filtered layers', () => {
    const onlyDeadlines = new Set(['echeance'] as const);
    expect(agendaEntries('2026-11-18', data, onlyDeadlines).map((e) => e.layer)).toEqual(['echeance']);
  });

  it('groups the list by day and skips empty days', () => {
    expect(agendaList('2026-11-17', 3, data, all).map((d) => d.date)).toEqual(['2026-11-18']);
  });
});
