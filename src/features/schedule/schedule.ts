// Week view helpers (SPEC §5 écran 2). Pure functions, no React.
import type {
  Chapter,
  BusySlot,
  CalendarEvent,
  Deadline,
  Fiche,
  Holiday,
  ManualBlock,
  RevisionTask,
  Settings,
  SlotException,
  Subject,
  Weekday,
} from '../../lib/schemas';
import { revisionTarget } from '../chapters/chapters';
import { addDays, weekdayOf, weekParity } from '../../lib/dates';
import { fromMinutes, toMinutes } from '../../lib/time';
import { EVENT_CATEGORY_LABELS, eventEnd, eventsOn } from '../agenda/agenda';

export const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7];

export const WEEKDAY_LABELS: Record<Weekday, string> = {
  1: 'Lundi',
  2: 'Mardi',
  3: 'Mercredi',
  4: 'Jeudi',
  5: 'Vendredi',
  6: 'Samedi',
  7: 'Dimanche',
};

export const WEEKDAY_SHORT: Record<Weekday, string> = {
  1: 'Lun',
  2: 'Mar',
  3: 'Mer',
  4: 'Jeu',
  5: 'Ven',
  6: 'Sam',
  7: 'Dim',
};

export const BUSY_KINDS = ['cours', 'sport', 'autre'] as const satisfies readonly BusySlot['kind'][];

export const BUSY_KIND_LABELS: Record<BusySlot['kind'], string> = {
  cours: 'Cours',
  sport: 'Sport',
  autre: 'Autre',
};

export const PASS_LABELS: Record<RevisionTask['pass'], string> = {
  1: '1re passe',
  2: '2e passe',
  3: '3e passe',
};

/** Height used to draw a deadline that has a start time but no duration. */
export const DEFAULT_DEADLINE_DISPLAY_MIN = 60;

export function sortBusySlots(slots: BusySlot[]): BusySlot[] {
  return [...slots].sort(
    (a, b) =>
      a.weekday - b.weekday ||
      a.start.localeCompare(b.start) ||
      a.end.localeCompare(b.end) ||
      a.label.localeCompare(b.label, 'fr') ||
      a.id.localeCompare(b.id),
  );
}

export function sortManualBlocks(blocks: ManualBlock[]): ManualBlock[] {
  return [...blocks].sort(
    (a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start) || a.id.localeCompare(b.id),
  );
}

/** What decides whether a weekly slot happens on a given date. */
export type OccurrenceContext = {
  busySlots: BusySlot[];
  slotExceptions?: SlotException[];
  holidays?: Holiday[];
  /** See `Settings.referenceEvenWeek`. */
  referenceEvenWeek?: string;
  /** See `Settings.parityByWeekNumber`. */
  parityByWeekNumber?: boolean;
};

export const WEEK_PARITY_LABELS: Record<NonNullable<BusySlot['weeks']>, string> = {
  paire: 'Semaines paires',
  impaire: 'Semaines impaires',
};

/** The holiday period containing `date`, if any. */
export function holidayOn(date: string, holidays: Holiday[] = []): Holiday | undefined {
  return holidays.find((h) => h.start <= date && date <= h.end);
}

/** True when a slot is suspended during school holidays. */
export function isSchoolDaySlot(slot: BusySlot): boolean {
  return slot.kind === 'cours' || slot.schoolDaysOnly === true;
}

export function sortHolidays(holidays: Holiday[]): Holiday[] {
  return [...holidays].sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
}

/** One occurrence of a weekly slot on a date, with the hours of that day (moved when overridden). */
export type SlotOccurrence = {
  slot: BusySlot;
  start: string;
  end: string;
  label: string;
  /** True when the hours of this occurrence differ from the usual ones (exception). */
  overridden: boolean;
};

/** Weekly slots happening on `date`, after applying the exceptions of that date. */
export function slotOccurrences(date: string, ctx: OccurrenceContext): SlotOccurrence[] {
  const weekday = weekdayOf(date);
  const exceptions = new Map(
    (ctx.slotExceptions ?? []).filter((e) => e.date === date).map((e) => [e.slotId, e] as const),
  );
  const result: SlotOccurrence[] = [];
  const onHoliday = holidayOn(date, ctx.holidays) !== undefined;
  const parity = weekParity(date, ctx.referenceEvenWeek, ctx.parityByWeekNumber);
  for (const slot of ctx.busySlots) {
    if (slot.weekday !== weekday) continue;
    if (onHoliday && isSchoolDaySlot(slot)) continue;
    if (slot.weeks && slot.weeks !== parity) continue;
    const exception = exceptions.get(slot.id);
    if (exception?.action === 'skip') continue;
    const overridden = exception?.action === 'override' && !!exception.start && !!exception.end;
    result.push({
      slot,
      start: overridden ? exception.start! : slot.start,
      end: overridden ? exception.end! : slot.end,
      label: (overridden && exception.label) || slot.label || BUSY_KIND_LABELS[slot.kind],
      overridden,
    });
  }
  return result;
}

export type DayItemKind = BusySlot['kind'] | 'indispo' | 'echeance' | 'revision' | 'evenement';

/** What a grid item stands for, so the grid can edit it. */
export type DayItemRef = { type: 'busy' | 'block' | 'deadline' | 'task' | 'event'; id: string };

export type DayItem = {
  key: string;
  ref: DayItemRef;
  kind: DayItemKind;
  start: number;
  end: number;
  label: string;
  detail: string;
  color?: string;
  done?: boolean;
  pinned?: boolean;
  /** Weekly slot whose hours were changed for this date only. */
  overridden?: boolean;
  /** Agenda category of an event (for its color and the filters). */
  category?: CalendarEvent['category'];
  /** Revision session: page of the fiche or chapter revised. */
  target?: { kind: 'fiche' | 'chapter'; href: string };
};

type DayData = OccurrenceContext & {
  events?: CalendarEvent[];
  manualBlocks: ManualBlock[];
  deadlines: Deadline[];
  revisionTasks: RevisionTask[];
  subjects: Subject[];
  fiches: Fiche[];
  chapters?: Chapter[];
};

/** Everything happening on `date`: timed items for the grid, deadlines and events without a start time. */
export function dayItems(
  date: string,
  data: DayData,
): { timed: DayItem[]; allDay: Deadline[]; allDayEvents: CalendarEvent[] } {
  const subjectById = new Map(data.subjects.map((s) => [s.id, s]));
  const ficheById = new Map(data.fiches.map((f) => [f.id, f]));
  const chapterById = new Map((data.chapters ?? []).map((c) => [c.id, c]));
  const deadlineById = new Map(data.deadlines.map((d) => [d.id, d]));
  const timed: DayItem[] = [];
  const allDay: Deadline[] = [];
  const allDayEvents: CalendarEvent[] = [];

  for (const { slot, start, end, label, overridden } of slotOccurrences(date, data)) {
    timed.push({
      key: `busy-${slot.id}`,
      ref: { type: 'busy', id: slot.id },
      kind: slot.kind,
      start: toMinutes(start),
      end: toMinutes(end),
      label,
      detail: `${start}–${end}${overridden ? ' (horaire modifié cette fois)' : ''}`,
      color: slot.subjectId ? subjectById.get(slot.subjectId)?.color : undefined,
      overridden,
    });
  }

  for (const block of data.manualBlocks) {
    if (block.date !== date) continue;
    timed.push({
      key: `block-${block.id}`,
      ref: { type: 'block', id: block.id },
      kind: 'indispo',
      start: toMinutes(block.start),
      end: toMinutes(block.end),
      label: block.label || 'Indisponible',
      detail: `${block.start}–${block.end}`,
    });
  }

  for (const event of eventsOn(date, data.events ?? [])) {
    if (!event.start) {
      allDayEvents.push(event);
      continue;
    }
    const end = eventEnd(event as CalendarEvent & { start: string });
    timed.push({
      key: `event-${event.id}`,
      ref: { type: 'event', id: event.id },
      kind: 'evenement',
      category: event.category,
      start: toMinutes(event.start),
      end: toMinutes(end),
      label: event.title,
      detail: `${event.start}–${end} · ${EVENT_CATEGORY_LABELS[event.category]}${event.recurrence ? ' · répété' : ''}`,
      color: event.subjectId ? subjectById.get(event.subjectId)?.color : undefined,
      done: event.done,
    });
  }

  for (const deadline of data.deadlines) {
    if (deadline.date !== date) continue;
    if (!deadline.startTime) {
      allDay.push(deadline);
      continue;
    }
    const start = toMinutes(deadline.startTime);
    timed.push({
      key: `deadline-${deadline.id}`,
      ref: { type: 'deadline', id: deadline.id },
      kind: 'echeance',
      start,
      end: Math.min(24 * 60, start + (deadline.durationMin ?? DEFAULT_DEADLINE_DISPLAY_MIN)),
      label: deadline.title,
      detail: subjectById.get(deadline.subjectId)?.name ?? '',
      color: subjectById.get(deadline.subjectId)?.color,
    });
  }

  for (const task of data.revisionTasks) {
    if (task.date !== date) continue;
    const target = revisionTarget(task, ficheById, chapterById);
    const deadline = deadlineById.get(task.deadlineId);
    timed.push({
      key: `task-${task.id}`,
      ref: { type: 'task', id: task.id },
      kind: 'revision',
      start: toMinutes(task.start),
      end: toMinutes(task.end),
      label: target?.title ?? 'Révision',
      detail: [PASS_LABELS[task.pass], deadline?.title, task.pinned ? 'épinglée' : undefined].filter(Boolean).join(' · '),
      color: target ? subjectById.get(target.subjectId)?.color : undefined,
      done: task.done,
      pinned: task.pinned,
      ...(target ? { target: { kind: target.kind, href: target.href } } : {}),
    });
  }

  timed.sort((a, b) => a.start - b.start || a.end - b.end || a.key.localeCompare(b.key));
  return { timed, allDay, allDayEvents };
}

/** Vertical range of the grid: the planning window, widened to whole hours to fit every item. */
export function gridRange(items: { start: number; end: number }[], settings: Settings): { start: number; end: number } {
  let start = toMinutes(settings.dayStart);
  let end = toMinutes(settings.dayEnd);
  for (const item of items) {
    start = Math.min(start, item.start);
    end = Math.max(end, item.end);
  }
  return { start: Math.floor(start / 60) * 60, end: Math.min(24 * 60, Math.ceil(end / 60) * 60) };
}

/**
 * Side-by-side layout for overlapping items: each item gets a lane, and `lanes` is the number of
 * lanes used by its group of overlapping items (so widths can be `1 / lanes`).
 */
export function layoutLanes<T extends { start: number; end: number }>(items: T[]): (T & { lane: number; lanes: number })[] {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const result: (T & { lane: number; lanes: number })[] = [];
  let group: (T & { lane: number })[] = [];
  let laneEnds: number[] = [];
  let groupEnd = -Infinity;

  const flush = () => {
    for (const item of group) result.push({ ...item, lanes: laneEnds.length });
    group = [];
    laneEnds = [];
    groupEnd = -Infinity;
  };

  for (const item of sorted) {
    if (group.length > 0 && item.start >= groupEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= item.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(item.end);
    } else {
      laneEnds[lane] = item.end;
    }
    group.push({ ...item, lane });
    groupEnd = Math.max(groupEnd, item.end);
  }
  flush();
  return result;
}

/** Grid snapping step, in minutes. */
export const GRID_SNAP_MIN = 15;

/** Time (in minutes) under a vertical offset of the grid, rounded down to the snapping step. */
export function minuteAtOffset(offsetPx: number, rangeStart: number, pxPerMin: number, step = GRID_SNAP_MIN): number {
  const raw = rangeStart + offsetPx / pxPerMin;
  return Math.max(0, Math.min(24 * 60 - step, Math.floor(raw / step) * step));
}

/** Start and end (`HH:mm`) of a new item starting at `startMinute`, never past 23:59. */
export function creationTimes(startMinute: number, durationMin = 60): { start: string; end: string } {
  return { start: fromMinutes(startMinute), end: fromMinutes(Math.min(24 * 60 - 1, startMinute + durationMin)) };
}

export function nextWeekday(day: Weekday): Weekday {
  return ((day % 7) + 1) as Weekday;
}

/** Copy of a weekly slot on the following day of the week. */
export function duplicateBusySlot(slot: BusySlot, id: string): BusySlot {
  return { ...slot, id, weekday: nextWeekday(slot.weekday) };
}

/** Copy of a one-off block on the following day. */
export function duplicateManualBlock(block: ManualBlock, id: string): ManualBlock {
  return { ...block, id, date: addDays(block.date, 1) };
}

/**
 * New position of an item moved by `deltaMin` minutes and `deltaDays` columns (or resized when
 * `resize` is true), snapped to `step` and kept inside the day.
 */
export function movedPosition(
  item: { start: number; end: number },
  deltaMin: number,
  step: number,
  resize = false,
): { start: number; end: number } {
  const snap = (value: number) => Math.round(value / step) * step;
  if (resize) {
    const end = Math.max(item.start + step, Math.min(24 * 60 - 1, snap(item.end + deltaMin)));
    return { start: item.start, end };
  }
  const duration = item.end - item.start;
  const start = Math.max(0, Math.min(24 * 60 - 1 - duration, snap(item.start + deltaMin)));
  return { start, end: start + duration };
}

