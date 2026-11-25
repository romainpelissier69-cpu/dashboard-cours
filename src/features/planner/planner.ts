// Revision planner (SPEC §6). Pure and deterministic: no React, no clock, no randomness.
import type {
  BusySlot,
  CalendarEvent,
  Chapter,
  Deadline,
  Fiche,
  FicheStatus,
  Holiday,
  ManualBlock,
  RevisionTask,
  Settings,
  SlotException,
  Subject,
} from '../../lib/schemas';
import { addDays, daysBetween, isWeekendDate } from '../../lib/dates';
import { fromMinutes, subtractIntervals, toMinutes, type Interval } from '../../lib/time';
import type { AppData, PlanAlert } from '../../store/data';
import { scopeFiches } from '../deadlines/deadlines';
import { blockingEventsOn } from '../agenda/agenda';
import { isSchoolDaySlot, slotOccurrences } from '../schedule/schedule';
import { revisionUnitKey, scopeChapters } from '../chapters/chapters';

export type { PlanAlert } from '../../store/data';

export type Pass = RevisionTask['pass'];

export type PlanInput = {
  today: string;
  /** Current time (`HH:mm`). When given, nothing is placed earlier today. */
  now?: string;
  deadlines: Deadline[];
  fiches: Fiche[];
  /** Chapters (V2.1): a deadline with `chapterIds` is revised chapter by chapter. */
  chapters?: Chapter[];
  subjects: Subject[];
  busySlots: BusySlot[];
  manualBlocks: ManualBlock[];
  slotExceptions?: SlotException[];
  holidays?: Holiday[];
  events?: CalendarEvent[];
  settings: Settings;
  existingTasks: RevisionTask[];
};

export type PlanResult = { tasks: RevisionTask[]; alerts: PlanAlert[] };

const PASSES: Pass[] = [1, 2, 3];

/** Target date of each pass: J-7, J-3, J-1. */
export const PASS_OFFSET_DAYS: Record<Pass, number> = { 1: 7, 2: 3, 3: 1 };

/** Share of the full duration: pass 1 = 100 %, pass 2 = 60 %, pass 3 = 40 %. */
export const PASS_SHARE: Record<Pass, number> = { 1: 1, 2: 0.6, 3: 0.4 };

export const STATUS_FACTOR: Record<FicheStatus, number> = { a_revoir: 1.5, moyen: 1, maitrise: 0.5 };

/** Time blocked for a deadline that has a start time but no duration. */
export const DEFAULT_DEADLINE_MIN = 60;

/** A whole chapter (course and fiches) weighs as much as this many fiches. */
export const CHAPTER_FACTOR = 2;

/** Duration of one pass, rounded to 5 minutes and kept within the session bounds. */
export function passDuration(status: FicheStatus, pass: Pass, settings: Settings, factor = 1): number {
  const raw = settings.baseMinutesPerFiche * factor * STATUS_FACTOR[status] * PASS_SHARE[pass];
  const rounded = Math.round(raw / 5) * 5;
  return Math.min(settings.sessionMaxMin, Math.max(settings.sessionMinMin, rounded));
}

/** Stable id, so regenerating the plan keeps the same ids. */
export function taskId(deadlineId: string, ficheId: string, pass: Pass): string {
  return `${deadlineId}__${ficheId}__p${pass}`;
}

/** Stable id of a session that revises a whole chapter. */
export function chapterTaskId(deadlineId: string, chapterId: string, pass: Pass): string {
  return `${deadlineId}__chapitre-${chapterId}__p${pass}`;
}

/** One thing to revise for a deadline: a fiche, or a whole chapter. */
export type RevisionUnit = {
  /** Same key as `revisionUnitKey` of its sessions. */
  key: string;
  ref: { ficheId: string } | { chapterId: string };
  status: FicheStatus;
  factor: number;
};

/** What a deadline asks to revise: its chapters when it has some, otherwise its fiches (as before V2.1). */
export function revisionUnits(deadline: Deadline, fiches: Fiche[], chapters: Chapter[] = []): RevisionUnit[] {
  if (deadline.chapterIds && deadline.chapterIds.length > 0) {
    return scopeChapters(deadline, chapters).map((c) => ({
      key: revisionUnitKey({ chapterId: c.id }),
      ref: { chapterId: c.id },
      status: c.status,
      factor: CHAPTER_FACTOR,
    }));
  }
  return scopeFiches(deadline, fiches).map((f) => ({ key: f.id, ref: { ficheId: f.id }, status: f.status, factor: 1 }));
}

/**
 * Passes still to schedule for one fiche and one deadline, with their target dates.
 * Only targets that are not in the past are kept (at least one: today when the deadline is today);
 * passes already handled (done or past tasks) are skipped, and the remaining ones keep their order.
 */
export function planPasses(deadlineDate: string, today: string, handled: ReadonlySet<Pass>): { pass: Pass; target: string }[] {
  const possible = PASSES.map((pass) => addDays(deadlineDate, -PASS_OFFSET_DAYS[pass])).filter((date) => date >= today);
  const targets = possible.length > 0 ? possible : [today];
  const missing = PASSES.filter((pass) => !handled.has(pass));
  const count = Math.min(missing.length, targets.length);
  const chosen = targets.slice(targets.length - count);
  return missing.slice(0, count).map((pass, index) => ({ pass, target: chosen[index] }));
}

/** Done, pinned and already started tasks are kept as they are; the others are recomputed. */
export function isLockedTask(task: RevisionTask, today: string, now?: string): boolean {
  return (
    task.done ||
    task.pinned === true ||
    task.date < today ||
    (task.date === today && now !== undefined && task.start < now)
  );
}

/**
 * A session that should have happened (its day is over, or it ended before `now` today) but was not
 * checked. Pinned sessions are never "missed": they stay where the user put them.
 */
export function isMissedTask(task: RevisionTask, today: string, now?: string): boolean {
  if (task.done || task.pinned === true) return false;
  return task.date < today || (task.date === today && now !== undefined && task.end <= now);
}

type BusyInput = Pick<PlanInput, 'busySlots' | 'slotExceptions' | 'holidays' | 'events' | 'manualBlocks' | 'deadlines' | 'settings'>;

type Busy = Interval & { label: string; kind?: BusySlot['kind'] };

/** Busy time of a day for the planner: weekly slots (with exceptions), one-off blocks, timed deadlines. */
export function busyIntervals(date: string, input: BusyInput): Busy[] {
  const busy: Busy[] = [];
  const ctx = {
    ...input,
    referenceEvenWeek: input.settings.referenceEvenWeek,
    parityByWeekNumber: input.settings.parityByWeekNumber,
  };
  for (const occurrence of slotOccurrences(date, ctx)) {
    busy.push({
      start: toMinutes(occurrence.start),
      end: toMinutes(occurrence.end),
      label: occurrence.label,
      kind: occurrence.slot.kind,
    });
  }
  for (const block of input.manualBlocks) {
    if (block.date === date)
      busy.push({ start: toMinutes(block.start), end: toMinutes(block.end), label: block.label || 'Indisponible' });
  }
  for (const event of blockingEventsOn(date, input.events ?? [])) {
    busy.push({ start: toMinutes(event.start), end: toMinutes(event.end), label: event.title });
  }
  for (const deadline of input.deadlines) {
    if (deadline.date !== date || !deadline.startTime) continue;
    const deadlineStart = toMinutes(deadline.startTime);
    busy.push({
      start: deadlineStart,
      end: deadlineStart + (deadline.durationMin ?? DEFAULT_DEADLINE_MIN),
      label: deadline.title,
    });
  }
  return busy;
}

function isUpcoming(deadline: Deadline, today: string, now?: string): boolean {
  if (deadline.date !== today) return deadline.date > today;
  return now === undefined || deadline.startTime === undefined || deadline.startTime > now;
}

const pairKey = (deadlineId: string, unitKey: string) => `${deadlineId}|${unitKey}`;

type Candidate = {
  id: string;
  deadline: Deadline;
  unit: RevisionUnit;
  pass: Pass;
  target: string;
  duration: number;
  score: number;
};

export function generatePlan(input: PlanInput): PlanResult {
  const { today, now, settings } = input;
  const subjectById = new Map(input.subjects.map((s) => [s.id, s]));

  // 7. Regeneration: keep done and past tasks, recompute the rest. With `replanMissed`, a missed
  // session of a deadline still ahead is not kept: its pass is planned again (same id, new time).
  const upcomingIds = new Set(input.deadlines.filter((d) => isUpcoming(d, today, now)).map((d) => d.id));
  const replanned = (task: RevisionTask) =>
    settings.replanMissed === true && isMissedTask(task, today, now) && upcomingIds.has(task.deadlineId);
  const locked = input.existingTasks.filter((task) => isLockedTask(task, today, now) && !replanned(task));
  const handled = new Map<string, Set<Pass>>();
  for (const task of locked) {
    const key = pairKey(task.deadlineId, revisionUnitKey(task));
    if (!handled.has(key)) handled.set(key, new Set());
    handled.get(key)!.add(task.pass);
  }

  // Occupancy of each day by tasks (kept ones first, then placed ones).
  const occupied = new Map<string, Interval[]>();
  const usedMinutes = new Map<string, number>();
  const unitDays = new Map<string, Set<string>>();
  const lastPass = new Map<string, { date: string; end: number }>();
  const occupy = (task: RevisionTask) => {
    const interval = { start: toMinutes(task.start), end: toMinutes(task.end) };
    if (task.date >= today) {
      occupied.set(task.date, [...(occupied.get(task.date) ?? []), interval]);
      usedMinutes.set(task.date, (usedMinutes.get(task.date) ?? 0) + interval.end - interval.start);
    }
    const unitKey = revisionUnitKey(task);
    if (!unitDays.has(unitKey)) unitDays.set(unitKey, new Set());
    unitDays.get(unitKey)!.add(task.date);
    const key = pairKey(task.deadlineId, unitKey);
    const previous = lastPass.get(key);
    if (!previous || task.date > previous.date || (task.date === previous.date && interval.end > previous.end)) {
      lastPass.set(key, { date: task.date, end: interval.end });
    }
  };
  for (const task of locked) occupy(task);

  // 2–4. Passes to place, with their duration and priority.
  const candidates: Candidate[] = [];
  const upcoming = input.deadlines
    .filter((deadline) => isUpcoming(deadline, today, now))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  for (const deadline of upcoming) {
    const coef = subjectById.get(deadline.subjectId)?.coef ?? 1;
    const score = (deadline.weight * coef) / Math.max(1, daysBetween(today, deadline.date));
    for (const unit of revisionUnits(deadline, input.fiches, input.chapters)) {
      const done = handled.get(pairKey(deadline.id, unit.key)) ?? new Set<Pass>();
      for (const { pass, target } of planPasses(deadline.date, today, done)) {
        candidates.push({
          id: 'chapterId' in unit.ref ? chapterTaskId(deadline.id, unit.ref.chapterId, pass) : taskId(deadline.id, unit.ref.ficheId, pass),
          deadline,
          unit,
          pass,
          target,
          duration: passDuration(unit.status, pass, settings, unit.factor),
          score,
        });
      }
    }
  }
  candidates.sort((a, b) => a.target.localeCompare(b.target) || b.score - a.score || a.id.localeCompare(b.id));

  // 1. Free time of a day: planning window minus weekly slots, one-off blocks and deadlines.
  // Preferences (P2-M6): later start on weekends, free time kept after sport.
  const afterSport = settings.afterSportMin ?? 0;
  const freeCache = new Map<string, Interval[]>();
  const baseFree = (date: string): Interval[] => {
    const cached = freeCache.get(date);
    if (cached) return cached;
    let start = toMinutes(isWeekendDate(date) && settings.dayStartWeekend ? settings.dayStartWeekend : settings.dayStart);
    const end = toMinutes(settings.dayEnd);
    if (date === today && now !== undefined) start = Math.max(start, Math.ceil(toMinutes(now) / 5) * 5);
    const busy = busyIntervals(date, input).map((b) => (b.kind === 'sport' ? { ...b, end: b.end + afterSport } : b));
    const free =
      start < end
        ? subtractIntervals({ start, end }, busy).filter((i) => i.end - i.start >= settings.sessionMinMin)
        : [];
    freeCache.set(date, free);
    return free;
  };

  /** Earliest free slot of `duration` minutes on `date` within [earliestStart, latestEnd], with the break around sessions. */
  const pause = settings.breakMin ?? 0;
  const findSlotIn = (date: string, duration: number, earliestStart: number, latestEnd: number): Interval | null => {
    const sessions = (occupied.get(date) ?? []).map((i) => ({ start: i.start - pause, end: i.end + pause }));
    for (const piece of baseFree(date)) {
      for (const gap of subtractIntervals(piece, sessions)) {
        const start = Math.max(gap.start, earliestStart);
        if (Math.min(gap.end, latestEnd) - start >= duration) return { start, end: start + duration };
      }
    }
    return null;
  };

  /** Inside the preferred window first (when there is one), then anywhere in the day. */
  const preferred = settings.preferredWindow;
  const findSlot = (date: string, duration: number, earliestStart: number, latestEnd: number): Interval | null =>
    (preferred
      ? findSlotIn(date, duration, Math.max(earliestStart, toMinutes(preferred.start)), Math.min(latestEnd, toMinutes(preferred.end)))
      : null) ?? findSlotIn(date, duration, earliestStart, latestEnd);

  // 5. Greedy placement: target day first, then earlier days, never after the deadline.
  const placed: RevisionTask[] = [];
  const missing = new Map<string, number>();
  for (const candidate of candidates) {
    const { deadline, unit, duration } = candidate;
    const known = lastPass.get(pairKey(deadline.id, unit.key));
    // A later pass never goes before an earlier one of the same fiche for the same deadline
    // (unless that earlier pass was already done after this pass's target date).
    const previous = known && known.date <= candidate.target ? known : undefined;
    const lowestDay = previous && previous.date > today ? previous.date : today;
    let slot: { date: string; interval: Interval } | null = null;

    // First try to keep passes of the same fiche on different days, then accept the same day.
    for (const spread of [true, false]) {
      for (let day = candidate.target; day >= lowestDay && !slot; day = addDays(day, -1)) {
        if (spread && unitDays.get(unit.key)?.has(day)) continue;
        const cap = isWeekendDate(day) ? settings.maxMinutesPerDayWeekend : settings.maxMinutesPerDayWeek;
        if ((usedMinutes.get(day) ?? 0) + duration > cap) continue;
        const earliestStart = previous && previous.date === day ? previous.end : 0;
        const latestEnd = day === deadline.date && deadline.startTime ? toMinutes(deadline.startTime) : 24 * 60;
        const interval = findSlot(day, duration, earliestStart, latestEnd);
        if (interval) slot = { date: day, interval };
      }
      if (slot) break;
    }

    if (!slot) {
      // 6. Whatever could not be placed becomes an alert for its deadline.
      missing.set(deadline.id, (missing.get(deadline.id) ?? 0) + duration);
      continue;
    }
    const task: RevisionTask = {
      id: candidate.id,
      deadlineId: deadline.id,
      ...unit.ref,
      date: slot.date,
      start: fromMinutes(slot.interval.start),
      end: fromMinutes(slot.interval.end),
      pass: candidate.pass,
      done: false,
    };
    placed.push(task);
    occupy(task);
  }

  const deadlineDate = new Map(input.deadlines.map((d) => [d.id, d.date]));
  return {
    tasks: [...locked, ...placed].sort(
      (a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start) || a.id.localeCompare(b.id),
    ),
    alerts: [...missing]
      .map(([deadlineId, missingMin]) => ({ deadlineId, missingMin }))
      .sort(
        (a, b) =>
          (deadlineDate.get(a.deadlineId) ?? '').localeCompare(deadlineDate.get(b.deadlineId) ?? '') ||
          a.deadlineId.localeCompare(b.deadlineId),
      ),
  };
}

export function buildPlanInput(data: AppData, today: string, now?: string): PlanInput {
  return {
    today,
    now,
    deadlines: data.deadlines,
    fiches: data.fiches,
    chapters: data.chapters,
    subjects: data.subjects,
    busySlots: data.busySlots,
    manualBlocks: data.manualBlocks,
    slotExceptions: data.slotExceptions,
    holidays: data.holidays,
    events: data.events,
    settings: data.settings,
    existingTasks: data.revisionTasks,
  };
}

/** Tasks grouped by day, days in chronological order and tasks by start time. */
export function groupByDate(tasks: RevisionTask[]): { date: string; tasks: RevisionTask[]; minutes: number }[] {
  const byDate = new Map<string, RevisionTask[]>();
  for (const task of [...tasks].sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start) || a.id.localeCompare(b.id))) {
    byDate.set(task.date, [...(byDate.get(task.date) ?? []), task]);
  }
  return [...byDate].map(([date, dayTasks]) => ({
    date,
    tasks: dayTasks,
    minutes: dayTasks.reduce((sum, t) => sum + toMinutes(t.end) - toMinutes(t.start), 0),
  }));
}

/** Sessions of one day, with the planned and already done minutes. */
export function daySummary(tasks: RevisionTask[], date: string): { tasks: RevisionTask[]; minutes: number; doneMinutes: number } {
  const dayTasks = groupByDate(tasks.filter((t) => t.date === date))[0]?.tasks ?? [];
  const length = (t: RevisionTask) => toMinutes(t.end) - toMinutes(t.start);
  return {
    tasks: dayTasks,
    minutes: dayTasks.reduce((sum, t) => sum + length(t), 0),
    doneMinutes: dayTasks.filter((t) => t.done).reduce((sum, t) => sum + length(t), 0),
  };
}

/** First session not done after `date`, if any. */
export function nextSession(tasks: RevisionTask[], date: string): RevisionTask | undefined {
  return groupByDate(tasks.filter((t) => t.date > date && !t.done))[0]?.tasks[0];
}

/** Alerts of the last plan that still concern an upcoming deadline. */
export function activeAlerts(alerts: PlanAlert[], deadlines: Deadline[], today: string): PlanAlert[] {
  const dateOf = new Map(deadlines.map((d) => [d.id, d.date]));
  return alerts.filter((a) => (dateOf.get(a.deadlineId) ?? '') >= today);
}

/** Upcoming deadlines with nothing to revise (no fiche, or no chapter left): nothing can be planned for them. */
export function deadlinesWithoutFiches(deadlines: Deadline[], fiches: Fiche[], today: string, chapters: Chapter[] = []): Deadline[] {
  return deadlines
    .filter((d) => d.date >= today && revisionUnits(d, fiches, chapters).length === 0)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

function hashString(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/** Summary of everything the plan depends on, to tell when it needs to be regenerated. */
export function planFingerprint(data: AppData): string {
  const s = data.settings;
  const relevant = [
    data.deadlines
      .map((d) => [
        d.id,
        d.subjectId,
        d.date,
        d.startTime ?? '',
        d.durationMin ?? 0,
        d.weight,
        [...d.ficheIds].sort().join(','),
        // V2.1, only when used so that older plans keep their fingerprint.
        ...(d.chapterIds && d.chapterIds.length > 0 ? [[...d.chapterIds].sort().join(',')] : []),
      ])
      .map((parts) => parts.join('|'))
      .sort(),
    data.fiches.map((f) => `${f.id}|${f.subjectId}|${f.status}`).sort(),
    ...(data.chapters.length > 0 ? [data.chapters.map((c) => `${c.id}|${c.subjectId}|${c.status}`).sort()] : []),
    data.subjects.map((x) => `${x.id}|${x.coef}`).sort(),
    data.busySlots
      .map((b) => {
        const base = `${b.weekday}|${b.start}|${b.end}`;
        // Extra parts only when used, so older plans keep their fingerprint.
        const school = data.holidays.length > 0 && isSchoolDaySlot(b) ? '|school' : '';
        return `${base}${b.weeks ? `|${b.weeks}` : ''}${school}`;
      })
      .sort(),
    data.manualBlocks.map((b) => `${b.date}|${b.start}|${b.end}`).sort(),
    [s.dayStart, s.dayEnd, s.maxMinutesPerDayWeek, s.maxMinutesPerDayWeekend, s.sessionMinMin, s.sessionMaxMin, s.baseMinutesPerFiche],
  ];
  if (data.slotExceptions.length > 0) {
    relevant.push(data.slotExceptions.map((e) => `${e.slotId}|${e.date}|${e.action}|${e.start ?? ''}|${e.end ?? ''}`).sort());
  }
  if (data.holidays.length > 0) relevant.push(data.holidays.map((h) => `${h.start}|${h.end}`).sort());
  const blocking = data.events.filter((e) => e.blocksRevision && e.start);
  if (blocking.length > 0) {
    relevant.push(
      blocking
        .map((e) => [e.date, e.start, e.end ?? '', e.recurrence?.freq ?? '', e.recurrence?.until ?? ''].join('|'))
        .sort(),
    );
  }
  if (s.referenceEvenWeek && data.busySlots.some((b) => b.weeks)) relevant.push([s.referenceEvenWeek]);
  // Added in version 7, only when used so that older plans keep their fingerprint.
  if (s.parityByWeekNumber && data.busySlots.some((b) => b.weeks)) relevant.push(['parity-by-week-number']);
  // Planner preferences (P2-M6), only when used so that older plans keep their fingerprint.
  if (s.dayStartWeekend || s.breakMin || s.afterSportMin || s.preferredWindow || s.replanMissed) {
    relevant.push([
      s.dayStartWeekend ?? '',
      s.breakMin ?? 0,
      s.afterSportMin ?? 0,
      s.preferredWindow ? `${s.preferredWindow.start}-${s.preferredWindow.end}` : '',
      s.replanMissed ? 'replan' : '',
    ]);
    if (s.afterSportMin) relevant.push(data.busySlots.filter((b) => b.kind === 'sport').map((b) => b.id).sort());
  }
  return hashString(JSON.stringify(relevant));
}

/** A pinned task that collides with something, or that is after its deadline. */
export type PinnedConflict = { task: RevisionTask; reason: string };

/** Pinned tasks still to do that overlap busy time or another task, or that come after their deadline. */
export function pinnedConflicts(data: AppData, today: string): PinnedConflict[] {
  const input = buildPlanInput(data, today);
  const deadlineById = new Map(data.deadlines.map((d) => [d.id, d]));
  const conflicts: PinnedConflict[] = [];
  for (const task of data.revisionTasks) {
    if (!task.pinned || task.done || task.date < today) continue;
    const interval = { start: toMinutes(task.start), end: toMinutes(task.end) };
    const deadline = deadlineById.get(task.deadlineId);
    if (deadline && task.date > deadline.date) {
      conflicts.push({ task, reason: `après l’échéance « ${deadline.title} »` });
      continue;
    }
    const busy = busyIntervals(task.date, input).find((b) => b.start < interval.end && interval.start < b.end);
    if (busy) {
      conflicts.push({ task, reason: `chevauche « ${busy.label} »` });
      continue;
    }
    const other = data.revisionTasks.find(
      (t) =>
        t.id !== task.id &&
        t.date === task.date &&
        toMinutes(t.start) < interval.end &&
        interval.start < toMinutes(t.end),
    );
    if (other) conflicts.push({ task, reason: 'chevauche une autre séance' });
  }
  return conflicts.sort((a, b) => a.task.date.localeCompare(b.task.date) || a.task.start.localeCompare(b.task.start));
}
