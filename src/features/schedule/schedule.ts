// Week view helpers (SPEC §5 écran 2). Pure functions, no React.
import type {
  BusySlot,
  Deadline,
  Fiche,
  ManualBlock,
  RevisionTask,
  Settings,
  Subject,
  Weekday,
} from '../../lib/schemas';
import { weekdayOf } from '../../lib/dates';
import { toMinutes } from '../../lib/time';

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

export type DayItemKind = BusySlot['kind'] | 'indispo' | 'echeance' | 'revision';

export type DayItem = {
  key: string;
  kind: DayItemKind;
  start: number;
  end: number;
  label: string;
  detail: string;
  color?: string;
  done?: boolean;
  ficheId?: string;
};

type DayData = {
  busySlots: BusySlot[];
  manualBlocks: ManualBlock[];
  deadlines: Deadline[];
  revisionTasks: RevisionTask[];
  subjects: Subject[];
  fiches: Fiche[];
};

/** Everything happening on `date`: timed items for the grid, and deadlines without a start time. */
export function dayItems(date: string, data: DayData): { timed: DayItem[]; allDay: Deadline[] } {
  const weekday = weekdayOf(date);
  const subjectById = new Map(data.subjects.map((s) => [s.id, s]));
  const ficheById = new Map(data.fiches.map((f) => [f.id, f]));
  const deadlineById = new Map(data.deadlines.map((d) => [d.id, d]));
  const timed: DayItem[] = [];
  const allDay: Deadline[] = [];

  for (const slot of data.busySlots) {
    if (slot.weekday !== weekday) continue;
    timed.push({
      key: `busy-${slot.id}`,
      kind: slot.kind,
      start: toMinutes(slot.start),
      end: toMinutes(slot.end),
      label: slot.label || BUSY_KIND_LABELS[slot.kind],
      detail: `${slot.start}–${slot.end}`,
      color: slot.subjectId ? subjectById.get(slot.subjectId)?.color : undefined,
    });
  }

  for (const block of data.manualBlocks) {
    if (block.date !== date) continue;
    timed.push({
      key: `block-${block.id}`,
      kind: 'indispo',
      start: toMinutes(block.start),
      end: toMinutes(block.end),
      label: block.label || 'Indisponible',
      detail: `${block.start}–${block.end}`,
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
    const fiche = ficheById.get(task.ficheId);
    const deadline = deadlineById.get(task.deadlineId);
    timed.push({
      key: `task-${task.id}`,
      kind: 'revision',
      start: toMinutes(task.start),
      end: toMinutes(task.end),
      label: fiche?.title ?? 'Révision',
      detail: [PASS_LABELS[task.pass], deadline?.title].filter(Boolean).join(' · '),
      color: fiche ? subjectById.get(fiche.subjectId)?.color : undefined,
      done: task.done,
      ficheId: task.ficheId,
    });
  }

  timed.sort((a, b) => a.start - b.start || a.end - b.end || a.key.localeCompare(b.key));
  return { timed, allDay };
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
