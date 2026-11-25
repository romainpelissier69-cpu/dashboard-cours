// Agenda helpers (conception §10.2). Pure functions, no React.
import type {
  Chapter, CalendarEvent, Deadline, EventCategory, Fiche, RevisionTask, Subject } from '../../lib/schemas';
import { revisionTarget } from '../chapters/chapters';
import { addDays, daysBetween, daysInMonth, formatLongDate, startOfWeek } from '../../lib/dates';
import { capitalizeFirst } from '../../lib/text';
import { fromMinutes, toMinutes } from '../../lib/time';

export const EVENT_CATEGORY_LABELS: Record<EventCategory, string> = {
  perso: 'Perso',
  rdv: 'Rendez-vous',
  sortie: 'Sortie',
  anniversaire: 'Anniversaire',
  devoir: 'Devoir',
  autre: 'Autre',
};

export const RECURRENCE_LABELS: Record<NonNullable<CalendarEvent['recurrence']>['freq'], string> = {
  weekly: 'Chaque semaine',
  monthly: 'Chaque mois',
  yearly: 'Chaque année',
};

/** Shown height of a timed event without an end time. */
export const DEFAULT_EVENT_MIN = 60;

/** What the agenda can show or hide: each event category, deadlines and revision sessions. */
export type AgendaLayer = EventCategory | 'echeance' | 'revision';

export const AGENDA_LAYERS: AgendaLayer[] = ['echeance', 'revision', 'devoir', 'perso', 'rdv', 'sortie', 'anniversaire', 'autre'];

export const AGENDA_LAYER_LABELS: Record<AgendaLayer, string> = {
  ...EVENT_CATEGORY_LABELS,
  devoir: 'Devoirs',
  anniversaire: 'Anniversaires',
  rdv: 'Rendez-vous',
  sortie: 'Sorties',
  echeance: 'Échéances',
  revision: 'Révisions',
};

/** True when `event` (one-off or recurring) happens on `date`. */
export function eventOccursOn(event: CalendarEvent, date: string): boolean {
  if (date < event.date) return false;
  const { recurrence } = event;
  if (!recurrence) return date === event.date;
  if (recurrence.until && date > recurrence.until) return false;
  switch (recurrence.freq) {
    case 'weekly':
      return daysBetween(event.date, date) % 7 === 0;
    case 'monthly':
      // Same day of the month; an event on the 29th to 31st falls on the last day of shorter months.
      return Number(date.slice(8)) === Math.min(Number(event.date.slice(8)), daysInMonth(date));
    case 'yearly':
      // Same day of the same month; an event on 29 February falls on the 28th in non-leap years.
      return (
        date.slice(5, 7) === event.date.slice(5, 7) &&
        Number(date.slice(8)) === Math.min(Number(event.date.slice(8)), daysInMonth(date))
      );
  }
}

/** Events happening on `date`: all-day ones first, then by start time. */
export function eventsOn(date: string, events: CalendarEvent[]): CalendarEvent[] {
  return events
    .filter((event) => eventOccursOn(event, date))
    .sort(
      (a, b) =>
        (a.start ?? '').localeCompare(b.start ?? '') || a.title.localeCompare(b.title, 'fr') || a.id.localeCompare(b.id),
    );
}

/** End time of a timed event (its end, or one hour after its start). */
export function eventEnd(event: CalendarEvent & { start: string }): string {
  return event.end ?? fromMinutes(Math.min(24 * 60 - 1, toMinutes(event.start) + DEFAULT_EVENT_MIN));
}

/** Timed events of `date` that take the time away from revision. */
export function blockingEventsOn(date: string, events: CalendarEvent[]): { title: string; start: string; end: string }[] {
  return eventsOn(date, events)
    .filter((event): event is CalendarEvent & { start: string } => event.blocksRevision && event.start !== undefined)
    .map((event) => ({ title: event.title, start: event.start, end: eventEnd(event) }));
}

/** The weeks (Monday to Sunday) shown for the month of `anchor`. */
export function monthWeeks(anchor: string): string[][] {
  const first = `${anchor.slice(0, 7)}-01`;
  const month = anchor.slice(0, 7);
  const weeks: string[][] = [];
  for (let monday = startOfWeek(first); monday.slice(0, 7) <= month || weeks.length === 0; monday = addDays(monday, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(monday, i)));
    if (weeks.length >= 6) break;
  }
  return weeks;
}

/** First day of the month shifted by `delta` months from the month of `anchor`. */
export function shiftMonth(anchor: string, delta: number): string {
  const [y, m] = anchor.split('-').map(Number);
  const index = y * 12 + (m - 1) + delta;
  const year = Math.floor(index / 12);
  return `${year}-${String((index % 12) + 1).padStart(2, '0')}-01`;
}

/** One line of the agenda (month cell or list). */
export type AgendaEntry = {
  key: string;
  layer: AgendaLayer;
  title: string;
  /** `HH:mm` or `HH:mm–HH:mm`; undefined for all-day entries. */
  time?: string;
  done?: boolean;
  ref: { type: 'event'; id: string } | { type: 'deadline'; id: string } | { type: 'task'; id: string };
  subjectColor?: string;
};

type AgendaData = {
  events: CalendarEvent[];
  deadlines: Deadline[];
  revisionTasks: RevisionTask[];
  fiches: Fiche[];
  chapters?: Chapter[];
  subjects: Subject[];
};

/** Everything the agenda shows on `date`, in the visible layers, all-day entries first then by time. */
export function agendaEntries(date: string, data: AgendaData, visible: ReadonlySet<AgendaLayer>): AgendaEntry[] {
  const subjectById = new Map(data.subjects.map((s) => [s.id, s]));
  const ficheById = new Map(data.fiches.map((f) => [f.id, f]));
  const chapterById = new Map((data.chapters ?? []).map((c) => [c.id, c]));
  const entries: AgendaEntry[] = [];

  for (const deadline of data.deadlines) {
    if (deadline.date !== date || !visible.has('echeance')) continue;
    entries.push({
      key: `deadline-${deadline.id}`,
      layer: 'echeance',
      title: deadline.title,
      time: deadline.startTime,
      ref: { type: 'deadline', id: deadline.id },
      subjectColor: subjectById.get(deadline.subjectId)?.color,
    });
  }

  for (const event of eventsOn(date, data.events)) {
    if (!visible.has(event.category)) continue;
    entries.push({
      key: `event-${event.id}-${date}`,
      layer: event.category,
      title: event.title,
      time: event.start ? `${event.start}–${eventEnd(event as CalendarEvent & { start: string })}` : undefined,
      done: event.done,
      ref: { type: 'event', id: event.id },
      subjectColor: event.subjectId ? subjectById.get(event.subjectId)?.color : undefined,
    });
  }

  if (visible.has('revision')) {
    for (const task of data.revisionTasks) {
      if (task.date !== date) continue;
      const target = revisionTarget(task, ficheById, chapterById);
      entries.push({
        key: `task-${task.id}`,
        layer: 'revision',
        title: target?.title ?? 'Révision',
        time: `${task.start}–${task.end}`,
        done: task.done,
        ref: { type: 'task', id: task.id },
        subjectColor: target ? subjectById.get(target.subjectId)?.color : undefined,
      });
    }
  }

  return entries.sort(
    (a, b) =>
      Number(a.time !== undefined) - Number(b.time !== undefined) ||
      (a.time ?? '').localeCompare(b.time ?? '') ||
      a.key.localeCompare(b.key),
  );
}

/** Days from `from` (included) with at least one entry, at most `days` days ahead. */
export function agendaList(
  from: string,
  days: number,
  data: AgendaData,
  visible: ReadonlySet<AgendaLayer>,
): { date: string; entries: AgendaEntry[] }[] {
  const result: { date: string; entries: AgendaEntry[] }[] = [];
  for (let i = 0; i < days; i += 1) {
    const date = addDays(from, i);
    const entries = agendaEntries(date, data, visible);
    if (entries.length > 0) result.push({ date, entries });
  }
  return result;
}

/** e.g. "Mardi 17 novembre 2026". */
export function dayTitle(date: string): string {
  return capitalizeFirst(formatLongDate(date));
}
