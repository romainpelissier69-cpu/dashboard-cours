// Data of the phone layouts of the Agenda (conception §9.6, §10.2). Pure functions, no React.
import type { CalendarEvent } from '../../lib/schemas';
import { dayItems, type DayItemRef } from '../schedule/schedule';
import type { AgendaEntry, AgendaLayer } from './agenda';

type DayData = Parameters<typeof dayItems>[1];

/** One line of a day on the phone: a class, a deadline, an event, a revision session. */
export type DayRow = {
  key: string;
  ref: DayItemRef;
  date: string;
  /** All-day rows come first. */
  allDay: boolean;
  /** `HH:mm` to `HH:mm`; undefined for all-day rows. */
  start?: string;
  end?: string;
  label: string;
  detail: string;
  /** Subject color, when there is one. */
  color?: string;
  /** Agenda layer (filter); classes and unavailabilities have none and always show. */
  layer?: AgendaLayer;
  done?: boolean;
  /** Homework: can be ticked. */
  category?: CalendarEvent['category'];
};

function pad(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** Everything of `date` as rows, all-day first then by time, hiding the layers that are switched off. */
export function dayRows(date: string, data: DayData, visible: ReadonlySet<AgendaLayer>): DayRow[] {
  const items = dayItems(date, data);
  const subjectColor = new Map(data.subjects.map((s) => [s.id, s.color]));
  const rows: DayRow[] = [];

  for (const deadline of items.allDay) {
    rows.push({
      key: `deadline-${deadline.id}`,
      ref: { type: 'deadline', id: deadline.id },
      date,
      allDay: true,
      label: deadline.title,
      detail: 'Toute la journée',
      color: subjectColor.get(deadline.subjectId),
      layer: 'echeance',
    });
  }
  for (const event of items.allDayEvents) {
    rows.push({
      key: `event-${event.id}`,
      ref: { type: 'event', id: event.id },
      date,
      allDay: true,
      label: event.title,
      detail: 'Toute la journée',
      color: event.subjectId ? subjectColor.get(event.subjectId) : undefined,
      layer: event.category,
      done: event.done,
      category: event.category,
    });
  }
  for (const item of items.timed) {
    const layer: AgendaLayer | undefined =
      item.ref.type === 'event' ? item.category : item.ref.type === 'deadline' ? 'echeance' : item.ref.type === 'task' ? 'revision' : undefined;
    rows.push({
      key: item.key,
      ref: item.ref,
      date,
      allDay: false,
      start: pad(item.start),
      end: pad(item.end),
      label: item.label,
      detail: item.detail,
      color: item.color,
      layer,
      done: item.done,
      category: item.category,
    });
  }
  return rows.filter((row) => row.layer === undefined || visible.has(row.layer));
}

/** The seven days of a week as rows, for the phone week list. */
export function weekRows(dates: string[], data: DayData, visible: ReadonlySet<AgendaLayer>): { date: string; rows: DayRow[] }[] {
  return dates.map((date) => ({ date, rows: dayRows(date, data, visible) }));
}

/** Dot of a month cell: one per kind of entry (layer). */
export type Dot = { layer: AgendaLayer };

export function monthDots(entries: AgendaEntry[], max = 3): { dots: Dot[]; more: number } {
  const seen = new Set<AgendaLayer>();
  const dots: Dot[] = [];
  for (const entry of entries) {
    if (seen.has(entry.layer)) continue;
    seen.add(entry.layer);
    dots.push({ layer: entry.layer });
  }
  return { dots: dots.slice(0, max), more: Math.max(0, entries.length - Math.min(dots.length, max)) };
}

/** Which day of the month is selected: the chosen one if it is in the month, else today, else the 1st. */
export function selectedDay(month: string, chosen: string | undefined, today: string): string {
  if (chosen && chosen.slice(0, 7) === month) return chosen;
  if (today.slice(0, 7) === month) return today;
  return `${month}-01`;
}

