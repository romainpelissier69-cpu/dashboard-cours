import { addDays as addDaysToDate, differenceInCalendarDays, format, isWeekend } from 'date-fns';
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

/** The 7 dates of the week starting on `monday`. */
export function weekDates(monday: string): string[] {
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

/** e.g. "du 16 au 22 novembre 2026", "du 30 novembre au 6 décembre 2026". */
export function formatWeekRange(monday: string): string {
  const from = parseLocalDate(monday);
  const to = parseLocalDate(addDays(monday, 6));
  const end = format(to, 'd MMMM yyyy', { locale: fr });
  if (from.getFullYear() !== to.getFullYear()) return `du ${format(from, 'd MMMM yyyy', { locale: fr })} au ${end}`;
  if (from.getMonth() !== to.getMonth()) return `du ${format(from, 'd MMMM', { locale: fr })} au ${end}`;
  return `du ${format(from, 'd', { locale: fr })} au ${end}`;
}

/** e.g. "vendredi 5 décembre 2026". */
export function formatLongDate(value: string): string {
  return format(parseLocalDate(value), 'EEEE d MMMM yyyy', { locale: fr });
}

/** An ISO timestamp in local time, e.g. "mercredi 18 novembre à 16:05". */
export function formatDateTime(iso: string): string {
  return format(new Date(iso), "EEEE d MMMM 'à' HH:mm", { locale: fr });
}

/** e.g. "ven. 5 déc.". */
export function formatShortDate(value: string): string {
  return format(parseLocalDate(value), 'EEE d MMM', { locale: fr });
}
