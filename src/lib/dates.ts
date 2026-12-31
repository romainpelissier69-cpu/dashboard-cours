import { addDays as addDaysToDate, differenceInCalendarDays, format, getISOWeek, isWeekend } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { Weekday } from './schemas';

/** Today's local date as `YYYY-MM-DD` (never via UTC serialization). */
export function todayLocal(now: Date = new Date()): string {
  return format(now, 'yyyy-MM-dd');
}

/** Current local time as `HH:mm`. */
export function currentTimeLocal(now: Date = new Date()): string {
  return format(now, 'HH:mm');
}

/** Parses `YYYY-MM-DD` as a local date at midnight. */
export function parseLocalDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Number of calendar days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: string, to: string): number {
  return differenceInCalendarDays(parseLocalDate(to), parseLocalDate(from));
}

/** `YYYY-MM-DD` shifted by `days` calendar days (DST-safe). */
export function addDays(value: string, days: number): string {
  return format(addDaysToDate(parseLocalDate(value), days), 'yyyy-MM-dd');
}

export function isWeekendDate(value: string): boolean {
  return isWeekend(parseLocalDate(value));
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export function weekdayOf(value: string): Weekday {
  const day = parseLocalDate(value).getDay();
  return (day === 0 ? 7 : day) as Weekday;
}

/** Monday of the week containing `value`. */
export function startOfWeek(value: string): string {
  return addDays(value, 1 - weekdayOf(value));
}

export type WeekParity = 'paire' | 'impaire';

/** Monday of ISO week 2 of 2026, an even week: the default reference for the week parity. */
const DEFAULT_EVEN_WEEK = '2026-01-05';

/**
 * Whether the week of `value` is even or odd.
 * - By default, counted week after week from the week of `referenceEvenWeek` when given (that week is
 *   even), otherwise from a fixed even week. This keeps the alternation unbroken at year boundaries;
 *   it matches the ISO parity from 2021 to the end of 2026.
 * - With `byWeekNumber`, it follows the ISO week number instead, aligned on the reference week (weeks
 *   whose number has the same parity as the reference are even). A 53-week year then gives the same
 *   parity twice in a row at New Year (week 53, then week 1), as some schools count.
 */
export function weekParity(value: string, referenceEvenWeek: string = DEFAULT_EVEN_WEEK, byWeekNumber = false): WeekParity {
  if (byWeekNumber) {
    const sameParity = getISOWeek(parseLocalDate(value)) % 2 === getISOWeek(parseLocalDate(referenceEvenWeek)) % 2;
    return sameParity ? 'paire' : 'impaire';
  }
  const index = daysBetween(startOfWeek(referenceEvenWeek), startOfWeek(value)) / 7;
  return Math.abs(index) % 2 === 0 ? 'paire' : 'impaire';
}

/**
 * Reference week (a Monday) that makes the week of `date` even or odd as `wanted`: the week itself,
 * or a neighbouring week. Neighbours can share the same parity with `byWeekNumber` (weeks 53 and 1).
 */
export function referenceForParity(date: string, wanted: WeekParity, byWeekNumber = false): string {
  for (const offset of [0, 7, -7, 14, -14]) {
    const reference = startOfWeek(addDays(date, offset));
    if (weekParity(date, reference, byWeekNumber) === wanted) return reference;
  }
  return startOfWeek(date);
}

/** Number of days in the month of `value` (`YYYY-MM-DD`). */
export function daysInMonth(value: string): number {
  const [year, month] = value.split('-').map(Number);
  return new Date(year, month, 0).getDate();
}

/** The 7 dates of the week starting on `monday`. */
export function weekDates(monday: string): string[] {
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

const fr_ = (date: Date, pattern: string) => format(date, pattern, { locale: fr });

/** Day of the month the French way: "1er", "2", "3"… */
function dayOfMonth(date: Date): string {
  return date.getDate() === 1 ? '1er' : String(date.getDate());
}

/** e.g. "du 16 au 22 novembre 2026", "du 30 novembre au 6 décembre 2026", "du 1er au 7 février 2027". */
export function formatWeekRange(monday: string): string {
  const from = parseLocalDate(monday);
  const to = parseLocalDate(addDays(monday, 6));
  const end = `${dayOfMonth(to)} ${fr_(to, 'MMMM yyyy')}`;
  if (from.getFullYear() !== to.getFullYear()) return `du ${dayOfMonth(from)} ${fr_(from, 'MMMM yyyy')} au ${end}`;
  if (from.getMonth() !== to.getMonth()) return `du ${dayOfMonth(from)} ${fr_(from, 'MMMM')} au ${end}`;
  return `du ${dayOfMonth(from)} au ${end}`;
}

/** e.g. "vendredi 5 décembre 2026", "mardi 1er décembre 2026". */
export function formatLongDate(value: string): string {
  const date = parseLocalDate(value);
  return `${fr_(date, 'EEEE')} ${dayOfMonth(date)} ${fr_(date, 'MMMM yyyy')}`;
}

/** e.g. "jeudi 14 janvier", "mardi 1er décembre". */
export function formatWeekdayDate(value: string): string {
  return `${fr_(parseLocalDate(value), 'EEEE')} ${formatDayMonth(value)}`;
}

/** e.g. "7 décembre", "1er février". */
export function formatDayMonth(value: string): string {
  const date = parseLocalDate(value);
  return `${dayOfMonth(date)} ${fr_(date, 'MMMM')}`;
}

/** e.g. "novembre 2026". */
export function formatMonthYear(value: string): string {
  return fr_(parseLocalDate(value), 'MMMM yyyy');
}

/** An ISO timestamp in local time, e.g. "mercredi 18 novembre à 16:05". */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return `${fr_(date, 'EEEE')} ${dayOfMonth(date)} ${fr_(date, 'MMMM')} à ${fr_(date, 'HH:mm')}`;
}

/** e.g. "ven. 5 déc.", "mar. 1er déc.". */
export function formatShortDate(value: string): string {
  const date = parseLocalDate(value);
  return `${fr_(date, 'EEE')} ${dayOfMonth(date)} ${fr_(date, 'MMM')}`;
}
