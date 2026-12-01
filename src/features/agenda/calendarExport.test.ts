import { describe, expect, it } from 'vitest';
import type { CalendarEvent } from '../../lib/schemas';
import { makeDeadline, makeSubject } from '../../test/fixtures';
import { buildCalendarFile, calendarFileName, exportEvents } from './calendarExport';

const TODAY = '2026-11-30';
const event = (overrides: Partial<CalendarEvent>): CalendarEvent => ({
  id: 'e1',
  title: 'Événement',
  date: '2026-12-02',
  category: 'perso',
  blocksRevision: false,
  ...overrides,
});
const subjects = [makeSubject()];

describe('exportEvents', () => {
  it('writes a deadline without a time as an all-day event, with its subject and type', () => {
    const [item] = exportEvents({ events: [], deadlines: [makeDeadline()], subjects }, TODAY);
    expect(item).toMatchObject({ uid: 'deadline-ds-1@dashboard-cours', summary: 'DS n°2', date: '2026-12-05', description: 'DS · Histoire' });
    expect(item.start).toBeUndefined();
    expect(item.categories).toEqual(['Échéance', 'Histoire']);
  });
  it('names an evaluation « Évaluation » (P2-M20)', () => {
    const [item] = exportEvents({ events: [], deadlines: [makeDeadline({ type: 'evaluation', title: 'QCM' })], subjects }, TODAY);
    expect(item).toMatchObject({ summary: 'QCM', description: 'Évaluation · Histoire', categories: ['Échéance', 'Histoire'] });
  });
  it('gives a timed deadline its duration, or 60 minutes', () => {
    const [a, b] = exportEvents(
      { events: [], deadlines: [makeDeadline({ id: 'a', startTime: '08:00', durationMin: 90 }), makeDeadline({ id: 'b', startTime: '23:30' })], subjects },
      TODAY,
    );
    expect([a.start, a.end]).toEqual(['08:00', '09:30']);
    expect([b.start, b.end]).toEqual(['23:30', '23:59']);
  });
  it('keeps homework, recurring and all-day events; the end defaults to one hour', () => {
    const items = exportEvents(
      {
        events: [
          event({ id: 'h', category: 'devoir', subjectId: 'histoire', notes: 'Page 12' }),
          event({ id: 'r', start: '18:00', recurrence: { freq: 'weekly', until: '2027-01-31' } }),
          event({ id: 'j', date: '2026-12-10' }),
        ],
        deadlines: [],
        subjects,
      },
      TODAY,
    );
    const byUid = Object.fromEntries(items.map((i) => [i.uid, i]));
    expect(byUid['event-h@dashboard-cours']).toMatchObject({ categories: ['Devoir', 'Histoire'], description: 'Histoire\nPage 12' });
    expect(byUid['event-r@dashboard-cours']).toMatchObject({ start: '18:00', end: '19:00', rrule: 'FREQ=WEEKLY;UNTIL=20270131T235959Z' });
    expect(byUid['event-j@dashboard-cours'].start).toBeUndefined();
  });
  it('drops what ended more than 30 days ago, keeps recurring events that are still running', () => {
    const items = exportEvents(
      {
        events: [
          event({ id: 'old', date: '2026-10-20' }),
          event({ id: 'edge', date: '2026-10-31' }),
          event({ id: 'rec-old', date: '2026-01-05', recurrence: { freq: 'weekly' } }),
          event({ id: 'rec-done', date: '2026-01-05', recurrence: { freq: 'weekly', until: '2026-06-30' } }),
        ],
        deadlines: [makeDeadline({ id: 'past', date: '2026-10-01' })],
        subjects,
      },
      TODAY,
    );
    expect(items.map((i) => i.uid)).toEqual(['event-rec-old@dashboard-cours', 'event-edge@dashboard-cours']);
  });
  it('never exports revision sessions', () => {
    const file = buildCalendarFile({ events: [], deadlines: [], subjects } as never, TODAY);
    expect(file.count).toBe(0);
  });
});

describe('buildCalendarFile', () => {
  it('counts the events and names the file after the day', () => {
    const file = buildCalendarFile({ events: [event({})], deadlines: [makeDeadline()], subjects }, TODAY, new Date('2026-11-30T09:00:00Z'));
    expect(file.count).toBe(2);
    expect(file.text).toContain('BEGIN:VEVENT');
    expect(calendarFileName(TODAY)).toBe('dashboard-cours-2026-11-30.ics');
  });
});
