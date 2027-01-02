// Rules of the habits (P2-M30, conception §6.6). Pure: `now` is always given. A habit that checks itself is
// computed here from the other data and is never written in `habitDays`.
import { addDays, daysBetween, formatWeekdayDate, startOfWeek, todayLocal, weekdayOf } from '../../lib/dates';
import { lifeDay, lifeMinutes, wakeDayOf } from '../../lib/lifeDay';
import { HABIT_MOMENTS, type Habit, type HabitDay, type HabitMoment, type ScreenTimeLog, type SleepLog } from '../../lib/schemas';
import { toMinutes } from '../../lib/time';
import type { AppData } from '../../store/data';
import { habitRoot } from '../../store/lifeOperations';
import type { OccurrenceContext } from '../schedule/schedule';
import { lessonsOn, nextSchoolDay } from '../schedule/schoolDays';
import { HOMEWORK_HABIT_ID } from './starter';

export const LIFE_KEYS = [
  'habits',
  'habitDays',
  'sleepLogs',
  'screenTimeLogs',
  'trainingLogs',
  'moodLogs',
  'journal',
  'fiches',
  'chapters',
  'events',
  'busySlots',
  'slotExceptions',
  'holidays',
  'settings',
] as const satisfies readonly (keyof AppData)[];

/** What the habits are computed from. */
export type LifeData = Pick<AppData, (typeof LIFE_KEYS)[number]>;

/** The data ready to be read day by day: nothing is searched again inside a loop over the days. */
export type LifeIndex = {
  data: LifeData;
  /** In the order of the day. */
  habits: Habit[];
  days: Map<string, { done: Set<string>; skipped: Set<string> }>;
  nights: Map<string, SleepLog>;
  screens: Map<string, ScreenTimeLog>;
  trainings: Set<string>;
  /** Days with an evening review, a fiche or a chapter. */
  written: Set<string>;
  homework: Set<string>;
  /** The day after, kept: reading a date costs more than all the rest. */
  nextDay: (date: string) => string;
  hasLessons: (date: string) => boolean;
  /** Some homework is due by the next school day after `date`. */
  hasHomework: (date: string) => boolean;
};

export function occurrenceContext(data: Pick<AppData, 'busySlots' | 'slotExceptions' | 'holidays' | 'settings'>): OccurrenceContext {
  const { referenceEvenWeek, parityByWeekNumber } = data.settings;
  return { busySlots: data.busySlots, slotExceptions: data.slotExceptions, holidays: data.holidays, referenceEvenWeek, parityByWeekNumber };
}

function remember<T>(compute: (date: string) => T): (date: string) => T {
  const known = new Map<string, T>();
  return (date) => {
    if (!known.has(date)) known.set(date, compute(date));
    return known.get(date)!;
  };
}

export function indexLife(data: LifeData): LifeIndex {
  const ctx = { ...occurrenceContext(data), busySlots: data.busySlots.filter((slot) => slot.kind === 'cours') };
  const days = new Map(data.habitDays.map((day: HabitDay) => [day.date, { done: new Set(day.done), skipped: new Set(day.skipped ?? []) }]));
  const written = new Set<string>();
  for (const entry of data.journal) if (entry.text.trim()) written.add(entry.date);
  for (const fiche of data.fiches) written.add(fiche.courseDate);
  for (const chapter of data.chapters) if (chapter.startDate) written.add(chapter.startDate);
  const homework = new Set(data.events.filter((event) => event.category === 'devoir' && !event.recurrence).map((event) => event.date));
  const nextDay = remember((date) => addDays(date, 1));
  const hasLessons = remember((date) => lessonsOn(date, ctx).length > 0);
  return {
    data,
    habits: sortHabits(data.habits),
    days,
    nights: new Map(data.sleepLogs.map((log) => [log.date, log])),
    screens: new Map(data.screenTimeLogs.map((log) => [log.date, log])),
    trainings: new Set(data.trainingLogs.map((log) => log.date)),
    written,
    homework,
    nextDay,
    hasLessons,
    hasHomework: remember((date) => {
      if (homework.size === 0) return false;
      const due = nextDay(date);
      if (homework.has(due)) return true;
      if (hasLessons(due)) return false;
      const next = nextSchoolDay(date, ctx, hasLessons);
      for (let day = nextDay(due); day <= next; day = nextDay(day)) if (homework.has(day)) return true;
      return false;
    }),
  };
}

/** The evening starts at 18:00: a time before is not a bedtime. */
const EVENING_FROM_NOON = 6 * 60;
const fromNoon = (time: string) => (toMinutes(time) + 12 * 60) % (24 * 60);

/** In bed in time: from 18:00 to the goal, both included; after midnight is later than any goal before it. */
export function inBedInTime(bedtime: string, target: string): boolean {
  const at = fromNoon(bedtime);
  return at >= EVENING_FROM_NOON && at <= fromNoon(target);
}

/** A bedtime goal: an evening or the small hours, never a morning. */
export function isBedtimeGoal(time: string): boolean {
  return fromNoon(time) >= EVENING_FROM_NOON && fromNoon(time) <= 16 * 60;
}

/** Days after which a screen time that was never entered leaves the total. */
export const SCREEN_GRACE_DAYS = 2;

/** Life minutes from which a moment has come, today: before, its habits are « à venir ». */
export const MOMENT_FROM_MIN: Record<HabitMoment, number> = { reveil: 0, journee: 0, retour: 15 * 60, soir: 17 * 60, objectif: 20 * 60 };

export type HabitItem = {
  habit: Habit;
  done: boolean;
  /** In the total of the day. A habit done without being in it adds to the score, like a bonus. */
  counted: boolean;
  /** « Pas aujourd'hui ». */
  skipped: boolean;
  /** Not done yet, and its moment has not come (today only). */
  upcoming: boolean;
};

/** Whether a habit checks itself on a day, and whether that day counts for it. */
function judge(index: LifeIndex, habit: Habit, date: string, today: string): { done: boolean; counted: boolean } {
  const day = index.days.get(date);
  const checked = day?.done.has(habit.id) ?? false;
  switch (habit.auto) {
    case 'ecran': {
      const log = index.screens.get(date);
      if (log?.estimated) return { done: false, counted: false };
      if (log) return { done: log.minutes < Number(habit.target), counted: true };
      return { done: false, counted: daysBetween(date, today) <= SCREEN_GRACE_DAYS };
    }
    case 'coucher': {
      const log = index.nights.get(index.nextDay(date));
      const open = index.data.settings.nightStartedAt;
      if (log?.estimated) return { done: false, counted: false };
      const bedtime = log?.bedtime ?? (open !== undefined && wakeDayOf(open) === index.nextDay(date) ? open.slice(11) : undefined);
      if (bedtime === undefined) return { done: false, counted: date >= today };
      return { done: inBedInTime(bedtime, String(habit.target)), counted: true };
    }
    case 'sport': {
      const done = index.trainings.has(date);
      return { done, counted: done && !habit.bonus };
    }
    case 'cours':
      return { done: checked || index.written.has(date), counted: index.hasLessons(date) };
    default:
      if (habitRoot(habit.id) === HOMEWORK_HABIT_ID) return { done: checked, counted: index.hasHomework(date) };
      return { done: checked, counted: true };
  }
}

/** Order of the list: by moment, then by place. */
export function sortHabits(habits: readonly Habit[]): Habit[] {
  return [...habits].sort((a, b) => HABIT_MOMENTS.indexOf(a.moment) - HABIT_MOMENTS.indexOf(b.moment) || a.order - b.order || a.id.localeCompare(b.id));
}

const isOn = (habit: Habit, date: string) => habit.from <= date && (habit.until === undefined || date <= habit.until);

/** The habits of a day, in the order of the day. */
export function habitItems(index: LifeIndex, date: string, now: Date): HabitItem[] {
  const today = lifeDay(now);
  const minutes = lifeMinutes(now);
  const weekday = weekdayOf(date);
  return index.habits.filter((habit) => isOn(habit, date)).flatMap((habit) => {
    const { done, counted } = judge(index, habit, date, today);
    const planned = !habit.weekdays || habit.weekdays.includes(weekday);
    // Another day of the week: shown only when it was done all the same.
    if (!planned && !done) return [];
    const skipped = !done && (index.days.get(date)?.skipped.has(habit.id) ?? false);
    return [
      {
        habit,
        done,
        counted: counted && planned && !skipped && !habit.bonus,
        skipped,
        upcoming: !done && !skipped && date === today && minutes < MOMENT_FROM_MIN[habit.moment],
      },
    ];
  });
}

export type DayScore = {
  /** Done, bonus included: « 10 sur 9 » is possible. */
  done: number;
  total: number;
  bonusDone: number;
  state: 'vide' | 'en-cours' | 'complet';
  items: HabitItem[];
};

export function dayScore(index: LifeIndex, date: string, now: Date): DayScore {
  const items = habitItems(index, date, now);
  const counted = items.filter((item) => item.counted);
  const done = items.filter((item) => item.done).length;
  const countedDone = counted.filter((item) => item.done).length;
  const complete = counted.length > 0 && countedDone === counted.length;
  return { done, total: counted.length, bonusDone: done - countedDone, state: complete ? 'complet' : done > 0 ? 'en-cours' : 'vide', items };
}

/** « 2 sur 9 ». */
export const scoreLabel = ({ done, total }: Pick<DayScore, 'done' | 'total'>) => `${done} sur ${total}`;

// ——— Rhythm ——————————————————————————————————————————————————————————————————————————

export type RhythmLevel = 0 | 1 | 2 | 3 | 4;
export type RhythmDay = { date: string; level: RhythmLevel; label: string };
export type Rhythm = { days: RhythmDay[]; activeDays: number; completeDays: number; habitsDone: number };

export function rhythmLevel({ done, total, state }: DayScore): RhythmLevel {
  if (done === 0) return 0;
  if (state === 'complet') return 4;
  const ratio = total > 0 ? done / total : 0;
  return ratio <= 0.25 ? 1 : ratio <= 0.5 ? 2 : 3;
}

/** The last weeks up to today: how full each day was, and three totals that never go down because of a missed day. */
export function rhythm(index: LifeIndex, now: Date, weeks: number): Rhythm {
  const today = lifeDay(now);
  const first = index.data.habits.reduce((min, habit) => (habit.from < min ? habit.from : min), today);
  const result: Rhythm = { days: [], activeDays: 0, completeDays: 0, habitsDone: 0 };
  for (let date = addDays(startOfWeek(today), (1 - weeks) * 7); date <= today; date = index.nextDay(date)) {
    if (date < first) {
      result.days.push({ date, level: 0, label: `${formatWeekdayDate(date)}, pas encore d’habitudes` });
      continue;
    }
    const score = dayScore(index, date, now);
    result.days.push({ date, level: rhythmLevel(score), label: `${formatWeekdayDate(date)}, ${scoreLabel(score)}` });
    if (score.done > 0) result.activeDays += 1;
    if (score.state === 'complet') result.completeDays += 1;
    result.habitsDone += score.done;
  }
  return result;
}

// ——— List and history ————————————————————————————————————————————————————————————————

/** One line per habit, whatever its versions (goal changed, stopped and taken up again): the latest version. */
export function habitsByRoot(habits: readonly Habit[]): Habit[] {
  const latest = new Map<string, Habit>();
  for (const habit of habits) {
    const current = latest.get(habitRoot(habit.id));
    if (!current || habit.from > current.from) latest.set(habitRoot(habit.id), habit);
  }
  return sortHabits([...latest.values()]);
}

export const isStopped = (habit: Habit, today: string) => habit.until !== undefined && habit.until < today;

export type HistoryDay = { date: string; state: 'fait' | 'vide' | 'hors' };
export type HabitHistory = { days: HistoryDay[]; done: number; total: number };

/** The last days of one habit, all versions together: done, empty, or « did not count » (today still open included). */
export function habitHistory(index: LifeIndex, id: string, now: Date, count = 30): HabitHistory {
  const today = lifeDay(now);
  const root = habitRoot(id);
  const only: LifeIndex = { ...index, habits: index.habits.filter((habit) => habitRoot(habit.id) === root) };
  const days = Array.from({ length: count }, (_, i): HistoryDay => {
    const date = addDays(today, i - count + 1);
    const item = habitItems(only, date, now)[0];
    if (item?.done) return { date, state: 'fait' };
    return { date, state: item?.counted && date < today ? 'vide' : 'hors' };
  });
  const done = days.filter((day) => day.state === 'fait').length;
  return { days, done, total: days.filter((day) => day.state !== 'hors').length };
}

/** Number of days on which a habit was checked by hand or aside: what deleting it loses. */
export function checkedDays(data: Pick<AppData, 'habitDays'>, id: string): number {
  const root = habitRoot(id);
  return data.habitDays.filter((day) => day.done.some((done) => habitRoot(done) === root)).length;
}

// ——— The night in two taps ———————————————————————————————————————————————————————————

/** Beyond, an open night is not saved by itself: the wake-up was forgotten. */
export const OPEN_NIGHT_MAX_MIN = 16 * 60;

export type OpenNight = {
  startedAt: string;
  bedtime: string;
  /** Day of its wake-up. */
  wakeDay: string;
  /** More than 16 hours ago: the app asks when the night ended. */
  forgotten: boolean;
};

/** The night that is open at `now`, if any: not one already saved, nor one so old that it means nothing any more. */
export function openNight(data: Pick<AppData, 'settings' | 'sleepLogs'>, now: Date): OpenNight | null {
  const startedAt = data.settings.nightStartedAt;
  if (!startedAt) return null;
  const wakeDay = wakeDayOf(startedAt);
  if (wakeDay < addDays(todayLocal(now), -1) || data.sleepLogs.some((log) => log.date === wakeDay && !log.estimated)) return null;
  const elapsed = (now.getTime() - new Date(startedAt).getTime()) / 60_000;
  return { startedAt, bedtime: startedAt.slice(11), wakeDay, forgotten: elapsed > OPEN_NIGHT_MAX_MIN };
}

/** « Je vais dormir » exists from 19:00 to 4:00: never for an afternoon nap. */
export const canGoToBed = (now: Date) => lifeMinutes(now) >= 19 * 60;
export const MORNING_END_MIN = 14 * 60;
