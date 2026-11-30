// Export of the agenda to a .ics file (conception §10.2, §14 Q3): deadlines and events (homework included).
// Revision sessions and fixed weekly slots are left out on purpose. Pure functions: nothing leaves the device.
import { addDays } from '../../lib/dates';
import { recurrenceRule, serializeCalendar, type IcsEvent } from '../../lib/ics';
import type { CalendarEvent, Deadline, Subject } from '../../lib/schemas';
import { fromMinutes, toMinutes } from '../../lib/time';
import { DEADLINE_TYPE_LABELS } from '../deadlines/deadlines';
import { EVENT_CATEGORY_LABELS, eventEnd } from './agenda';

/** Days of the past kept in the file. */
export const EXPORT_PAST_DAYS = 30;

/** Name of the calendar suggested to Calendar. */
export const EXPORT_CALENDAR_NAME = 'Cours';

/** Length of a timed deadline without a duration (same default as the planner form: 60 min). */
const DEFAULT_DEADLINE_MIN = 60;

type ExportData = { events: CalendarEvent[]; deadlines: Deadline[]; subjects: Subject[] };

/** The end time of a deadline on its own day (capped at 23:59). */
function deadlineEnd(start: string, durationMin: number | undefined): string {
  return fromMinutes(Math.min(24 * 60 - 1, toMinutes(start) + (durationMin ?? DEFAULT_DEADLINE_MIN)));
}

/** Events to write: deadlines and events from `EXPORT_PAST_DAYS` ago on; recurring ones until their end. */
export function exportEvents(data: ExportData, today: string): IcsEvent[] {
  const since = addDays(today, -EXPORT_PAST_DAYS);
  const subjectName = new Map(data.subjects.map((s) => [s.id, s.name]));
  const result: IcsEvent[] = [];

  for (const deadline of [...data.deadlines].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))) {
    if (deadline.date < since) continue;
    const subject = subjectName.get(deadline.subjectId);
    const type = DEADLINE_TYPE_LABELS[deadline.type];
    result.push({
      uid: `deadline-${deadline.id}@dashboard-cours`,
      summary: deadline.title,
      date: deadline.date,
      start: deadline.startTime,
      end: deadline.startTime ? deadlineEnd(deadline.startTime, deadline.durationMin) : undefined,
      description: [type, subject].filter(Boolean).join(' · '),
      categories: ['Échéance', ...(subject ? [subject] : [])],
    });
  }

  for (const event of [...data.events].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))) {
    const lastDay = event.recurrence ? (event.recurrence.until ?? '9999-12-31') : event.date;
    if (lastDay < since) continue;
    const timed = event.start !== undefined;
    const subject = event.subjectId ? subjectName.get(event.subjectId) : undefined;
    result.push({
      uid: `event-${event.id}@dashboard-cours`,
      summary: event.title,
      date: event.date,
      start: event.start,
      end: timed ? eventEnd(event as CalendarEvent & { start: string }) : undefined,
      description: [subject, event.notes].filter(Boolean).join('\n') || undefined,
      categories: [EVENT_CATEGORY_LABELS[event.category], ...(subject ? [subject] : [])],
      rrule: event.recurrence ? recurrenceRule(event.date, event.recurrence, !timed) : undefined,
    });
  }
  return result;
}

/** The .ics text and the number of events it holds. */
export function buildCalendarFile(data: ExportData, today: string, now: Date = new Date()): { text: string; count: number } {
  const events = exportEvents(data, today);
  return { text: serializeCalendar(EXPORT_CALENDAR_NAME, events, now), count: events.length };
}

/** `dashboard-cours-2026-11-30.ics`. */
export function calendarFileName(today: string): string {
  return `dashboard-cours-${today}.ics`;
}
