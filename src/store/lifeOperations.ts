// Pure state transitions of daily life (P2-M30): habits, their checks, training and mood. Wired up by the screens
// through `update` (src/features/habits/habitActions.ts).
import { addDays } from '../lib/dates';
import { wakeDayOf } from '../lib/lifeDay';
import type { Habit, HabitDay, HabitMoment, MoodLog, SleepLog, TrainingKind, TrainingLog } from '../lib/schemas';
import type { AppData } from './data';
import { setSleepLog, updateSettings, upsertById } from './operations';

/** Id of the checks of a day: one per day, the same on every device. */
export const habitDayId = (date: string) => `habitudes-${date}`;
export const moodLogId = (date: string) => `ressenti-${date}`;

/** Versions of one habit share their root: `habitude-ecran` and `habitude-ecran-2027-02-01`. */
export const habitRoot = (id: string) => id.replace(/-\d{4}-\d{2}-\d{2}$/, '');

const byDate = <T extends { date: string }>(items: T[]): T[] => items.sort((a, b) => a.date.localeCompare(b.date));

/** A day of checks without empty lists, or null when nothing is left: such a day has no entry. */
export function tidyHabitDay(day: HabitDay): HabitDay | null {
  const { skipped, ...rest } = day;
  const done = new Set(day.done);
  // Done wins over « pas aujourd'hui ».
  const aside = [...new Set(skipped ?? [])].filter((id) => !done.has(id));
  if (done.size === 0 && aside.length === 0) return null;
  return { ...rest, done: [...done], ...(aside.length ? { skipped: aside } : {}) };
}

export type HabitMark = 'done' | 'skipped' | null;

/** Checks by hand, sets aside or clears habits on one day, in one step. */
export function markHabits(data: AppData, date: string, ids: readonly string[], mark: HabitMark): AppData {
  const existing = data.habitDays.find((day) => day.date === date);
  const without = (list: readonly string[] = []) => list.filter((id) => !ids.includes(id));
  const day = tidyHabitDay({
    id: existing?.id ?? habitDayId(date),
    date,
    done: [...without(existing?.done), ...(mark === 'done' ? ids : [])],
    skipped: [...without(existing?.skipped), ...(mark === 'skipped' ? ids : [])],
  });
  const others = data.habitDays.filter((d) => d.date !== date);
  return { ...data, habitDays: day ? byDate([...others, day]) : others };
}

export function addHabits(data: AppData, habits: readonly Habit[]): AppData {
  return { ...data, habits: habits.reduce((all, habit) => upsertById(all, habit), data.habits) };
}

/** Changes a habit in place: its past follows (a name, an icon, a place). For a goal, see {@link changeHabitTarget}. */
export function updateHabit(data: AppData, id: string, patch: Partial<Omit<Habit, 'id'>>): AppData {
  return {
    ...data,
    habits: data.habits.map((habit) => {
      if (habit.id !== id) return habit;
      const next = { ...habit, ...patch };
      for (const key of Object.keys(next) as (keyof Habit)[]) if (next[key] === undefined) delete next[key];
      return next;
    }),
  };
}

/** Replaces what is counted from today (goal, days, bonus) without rewriting any past day: the old version stops yesterday. */
function newVersion(data: AppData, id: string, patch: Partial<Habit>, today: string): AppData {
  const old = data.habits.find((habit) => habit.id === id);
  if (!old) return data;
  if (old.from >= today) return updateHabit(data, id, patch);
  const next = { ...old, ...patch, id: `${habitRoot(id)}-${today}`, from: today };
  for (const key of Object.keys(next) as (keyof Habit)[]) if (next[key] === undefined) delete next[key];
  const stopped = old.until !== undefined && old.until < today ? data : updateHabit(data, id, { until: addDays(today, -1) });
  const added = addHabits(stopped, [next]);
  // What was already checked today goes with the new version.
  return {
    ...added,
    habitDays: added.habitDays.map((day) => {
      if (day.date < today) return day;
      const swap = (list: string[]) => list.map((done) => (done === id ? next.id : done));
      return { ...day, done: swap(day.done), ...(day.skipped ? { skipped: swap(day.skipped) } : {}) };
    }),
  };
}

export function changeHabitTarget(data: AppData, id: string, target: number | string, today: string): AppData {
  return newVersion(data, id, { target }, today);
}

/** Saves a habit edited in its form: name, icon, moment in place; days and bonus from today only. */
export function editHabit(data: AppData, id: string, edit: Pick<Habit, 'name' | 'icon' | 'moment' | 'weekdays' | 'bonus'>, today: string): AppData {
  const old = data.habits.find((habit) => habit.id === id);
  if (!old) return data;
  const { weekdays, bonus, ...look } = edit;
  const root = habitRoot(id);
  const moved = old.moment !== look.moment;
  const order = moved ? nextOrder(data, look.moment) : old.order;
  // Every version keeps the same name and the same place.
  const renamed: AppData = { ...data, habits: data.habits.map((habit) => (habitRoot(habit.id) === root ? { ...habit, ...look, order } : habit)) };
  const sameDays = JSON.stringify(old.weekdays ?? []) === JSON.stringify(weekdays ?? []);
  return sameDays && old.bonus === bonus ? renamed : newVersion(renamed, id, { weekdays, bonus }, today);
}

/** The place after the last habit of a moment. */
export function nextOrder(data: AppData, moment: HabitMoment): number {
  return data.habits.reduce((max, habit) => (habit.moment === moment ? Math.max(max, habit.order + 1) : max), 0);
}

/** Stops a habit: its past stays. Checked today, today still counts. */
export function stopHabit(data: AppData, id: string, today: string): AppData {
  const doneToday = data.habitDays.some((day) => day.date === today && day.done.includes(id));
  return updateHabit(data, id, { until: doneToday ? today : addDays(today, -1) });
}

/** Takes a stopped habit up again: the days in between are not counted as missed. */
export function resumeHabit(data: AppData, id: string, today: string): AppData {
  const habit = data.habits.find((h) => h.id === id);
  if (!habit?.until) return data;
  if (habit.until >= addDays(today, -1)) return updateHabit(data, id, { until: undefined });
  return newVersion(data, id, { until: undefined }, today);
}

/** Puts the current habits of a moment in a new order (given by their ids). */
export function orderHabits(data: AppData, ids: readonly string[]): AppData {
  const place = new Map(ids.map((id, index) => [habitRoot(id), index]));
  return {
    ...data,
    habits: data.habits.map((habit) => {
      const order = place.get(habitRoot(habit.id));
      return order === undefined || order === habit.order ? habit : { ...habit, order };
    }),
  };
}

/** Deletes a habit for good, all its versions and its checks. */
export function deleteHabit(data: AppData, id: string): AppData {
  const root = habitRoot(id);
  const gone = new Set(data.habits.filter((habit) => habitRoot(habit.id) === root).map((habit) => habit.id));
  return withoutUnknownHabits({ ...data, habits: data.habits.filter((habit) => !gone.has(habit.id)) });
}

/** Checks of habits that no longer exist go; an empty day goes too. */
export function withoutUnknownHabits(data: AppData): AppData {
  const known = new Set(data.habits.map((habit) => habit.id));
  let changed = false;
  const habitDays = data.habitDays.flatMap((day) => {
    if (day.done.every((id) => known.has(id)) && (day.skipped ?? []).every((id) => known.has(id))) return [day];
    changed = true;
    const tidy = tidyHabitDay({ ...day, done: day.done.filter((id) => known.has(id)), skipped: day.skipped?.filter((id) => known.has(id)) });
    return tidy ? [tidy] : [];
  });
  return changed ? { ...data, habitDays } : data;
}

// ——— Night in two taps ————————————————————————————————————————————————————————————

/** « Je vais dormir »: the second press replaces the first. */
export function startNight(data: AppData, startedAt: string): AppData {
  return updateSettings(data, { nightStartedAt: startedAt });
}

/** The open night is forgotten (cancelled, or saved). */
export function clearNight(data: AppData): AppData {
  const { nightStartedAt: _night, ...settings } = data.settings;
  void _night;
  return { ...data, settings };
}

/** Saves a night and closes the open one when it is this one (or an older one). */
export function saveNight(data: AppData, log: Omit<SleepLog, 'id'>, previousDate?: string): AppData {
  const saved = setSleepLog(data, log, previousDate);
  const open = data.settings.nightStartedAt;
  return open !== undefined && wakeDayOf(open) <= log.date ? clearNight(saved) : saved;
}

// ——— Training and mood ————————————————————————————————————————————————————————————

/** `sport-<date>-<kind>` for the first of its kind that day, then `-2`, `-3`… */
export function trainingLogId(logs: readonly TrainingLog[], date: string, kind: TrainingKind): string {
  const base = `sport-${date}-${kind}`;
  const taken = new Set(logs.map((log) => log.id));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

export function upsertTraining(data: AppData, log: TrainingLog): AppData {
  return { ...data, trainingLogs: byDate([...upsertById(data.trainingLogs, log)]) };
}

export function deleteTraining(data: AppData, id: string): AppData {
  return { ...data, trainingLogs: data.trainingLogs.filter((log) => log.id !== id) };
}

/** Sets one or both marks of a day; without any mark left, the day has no entry. */
export function setMood(data: AppData, date: string, patch: Partial<Pick<MoodLog, 'body' | 'mind'>>): AppData {
  const existing = data.moodLogs.find((log) => log.date === date);
  const next: MoodLog = { ...(existing ?? { id: moodLogId(date), date }), ...patch };
  if (next.body === undefined) delete next.body;
  if (next.mind === undefined) delete next.mind;
  const others = data.moodLogs.filter((log) => log.date !== date);
  return { ...data, moodLogs: next.body === undefined && next.mind === undefined ? others : byDate([...others, next]) };
}
