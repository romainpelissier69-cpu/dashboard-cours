// What Aujourd'hui says and proposes (V4), without React nor clock: `now` is always given.
import { BookCheck, CalendarClock, Cookie, Dumbbell, GraduationCap, Heart, Moon, NotebookPen, Smartphone, Sun, Sunrise, type LucideIcon } from 'lucide-react';
import { addDays } from '../../lib/dates';
import { lifeDay, lifeMinutes, wakeDayOf } from '../../lib/lifeDay';
import { greetingFor } from '../../lib/stats';
import { toMinutes } from '../../lib/time';
import type { AppData } from '../../store/data';
import { habitRoot } from '../../store/lifeOperations';
import { habitItems, indexLife, MORNING_END_MIN, occurrenceContext, openNight, type LifeData, type LifeIndex } from '../habits/habits';
import { HOMEWORK_HABIT_ID, SNACK_HABIT_ID } from '../habits/starter';
import { slotOccurrences } from '../schedule/schedule';
import { lessonsOn } from '../schedule/schoolDays';

/** « Bonsoir, Léa. », or « Bonsoir. » without a name. */
export function greeting(now: Date, firstName: string | null): string {
  const hello = greetingFor(now.getHours());
  return firstName ? `${hello}, ${firstName}.` : `${hello}.`;
}

/** What a tap on a thing to fill in does. */
export type TodayAction =
  | { kind: 'dialog'; dialog: 'wake-time' | 'screen' | 'screen-yesterday' | 'training' | 'mood' }
  | { kind: 'link'; to: string }
  | { kind: 'wake' }
  | { kind: 'bed' }
  /** Checks the habit at once. */
  | { kind: 'check'; habitId: string }
  /** Goes to the cards of the habits. */
  | { kind: 'habits' };

export type TodayItem = {
  id: 'installer' | 'reveil' | 'lever' | 'matin' | 'gouter' | 'bilan' | 'devoirs' | 'sport' | 'ecran' | 'ressenti' | 'coucher' | 'ecran-hier' | 'hier';
  label: string;
  icon: LucideIcon;
  done: boolean;
  action: TodayAction;
};

export type TodayData = LifeData & Pick<AppData, 'subjects'>;

const NOON = 12 * 60;
const at = (hour: number) => hour * 60;

/** What was not entered yesterday, among the quantities this user does enter (a goal, or an entry before). */
export function missingQuantities(data: LifeData, date: string): { screen: boolean; night: boolean } {
  const goal = (auto: 'ecran' | 'coucher', day: string) => data.habits.some((h) => h.auto === auto && h.from <= day && (!h.until || day <= h.until));
  const before = (logs: readonly { date: string }[]) => logs.some((log) => log.date < date);
  const has = (logs: readonly { date: string }[]) => logs.some((log) => log.date === date);
  return {
    screen: !has(data.screenTimeLogs) && (goal('ecran', date) || before(data.screenTimeLogs)),
    night: !has(data.sleepLogs) && (goal('coucher', addDays(date, -1)) || before(data.sleepLogs)),
  };
}

/** Path of the Habitudes tab on a given day. */
export const habitsPath = (date: string) => `/habitudes?jour=${date}`;

/**
 * The things to fill in now, in the order of the day (V4 reference, M30 §2.6). Nothing older than yesterday comes
 * back: further away, a day is corrected in the history. `leftEmpty`: the day the user chose to leave empty.
 */
export function todayList(data: TodayData, now: Date, leftEmpty: string | null = null, index: LifeIndex = indexLife(data)): TodayItem[] {
  const day = lifeDay(now);
  const minutes = lifeMinutes(now);
  const between = (from: number, to = Infinity) => minutes >= from && minutes < to;
  const habits = habitItems(index, day, now);
  const habit = (root: string) => habits.find((item) => habitRoot(item.habit.id) === root && (item.counted || item.done));
  const items: TodayItem[] = [];
  const add = (id: TodayItem['id'], label: string, icon: LucideIcon, done: boolean, action: TodayAction) => items.push({ id, label, icon, done, action });

  if (data.subjects.length === 0) add('installer', 'Installer tes cours', GraduationCap, false, { kind: 'link', to: '/cours' });

  const slept = index.nights.has(day);
  const open = openNight(data, now);
  if (open && open.wakeDay <= day && (open.forgotten || !between(0, MORNING_END_MIN))) add('lever', 'Heure du lever', Sunrise, false, { kind: 'dialog', dialog: 'wake-time' });
  else if (between(0, MORNING_END_MIN)) add('reveil', 'Je suis réveillé', Sun, slept, { kind: 'wake' });

  const morning = habits.filter((item) => item.habit.moment === 'reveil' && (item.counted || item.done));
  if (between(0, NOON) && morning.length) add('matin', 'Habitudes du matin', Sunrise, morning.every((item) => item.done), { kind: 'habits' });

  const snack = habit(SNACK_HABIT_ID);
  if (snack && between(at(15), at(19))) add('gouter', 'Goûter', Cookie, snack.done, { kind: 'check', habitId: snack.habit.id });

  const lessons = lessonsOn(day, occurrenceContext(data));
  const lastEnd = lessons.reduce((max, lesson) => Math.max(max, toMinutes(lesson.end)), 0);
  const review = habits.find((item) => item.habit.auto === 'cours');
  if (lessons.length && between(lastEnd) && !review?.skipped) {
    add('bilan', 'Cours du jour', NotebookPen, index.written.has(day) || review?.done === true, { kind: 'link', to: '/agenda?vue=jour#bilan-du-soir' });
  }

  const homework = habit(HOMEWORK_HABIT_ID);
  if (homework?.counted && between(at(15))) add('devoirs', 'Devoirs', BookCheck, homework.done, { kind: 'check', habitId: homework.habit.id });

  const training = habits.find((item) => item.habit.auto === 'sport');
  const planned = slotOccurrences(day, occurrenceContext(data)).some((o) => o.slot.kind === 'sport');
  if (planned && between(at(17)) && !training?.skipped) add('sport', 'Sport', Dumbbell, index.trainings.has(day), { kind: 'dialog', dialog: 'training' });

  const screen = habits.find((item) => item.habit.auto === 'ecran');
  if (between(at(20)) && !screen?.skipped) add('ecran', 'Écran', Smartphone, index.screens.has(day), { kind: 'dialog', dialog: 'screen' });

  const mood = data.moodLogs.find((log) => log.date === day);
  if (between(at(19))) add('ressenti', 'Ressenti', Heart, mood?.body !== undefined && mood.mind !== undefined, { kind: 'dialog', dialog: 'mood' });

  const tonight = data.settings.nightStartedAt;
  if (between(at(21))) add('coucher', 'Je vais dormir', Moon, tonight !== undefined && wakeDayOf(tonight) === addDays(day, 1), { kind: 'bed' });

  const yesterday = addDays(day, -1);
  if (between(0, NOON) && leftEmpty !== yesterday) {
    const missing = missingQuantities(data, yesterday);
    if (missing.night) add('hier', 'Hier à compléter', CalendarClock, false, { kind: 'link', to: habitsPath(yesterday) });
    else if (missing.screen) add('ecran-hier', 'Écran d’hier', Smartphone, false, { kind: 'dialog', dialog: 'screen-yesterday' });
  }
  return items;
}
