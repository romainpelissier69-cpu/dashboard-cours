import { addDays as addDaysToDate, differenceInCalendarDays, format, isWeekend } from 'date-fns';
import { fr } from 'date-fns/locale';

/** Today's local date as `YYYY-MM-DD` (never via UTC serialization). */
export function todayLocal(now: Date = new Date()): string {
  return format(now, 'yyyy-MM-dd');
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

/** e.g. "vendredi 5 décembre 2026". */
export function formatLongDate(value: string): string {
  return format(parseLocalDate(value), 'EEEE d MMMM yyyy', { locale: fr });
}

/** e.g. "ven. 5 déc.". */
export function formatShortDate(value: string): string {
  return format(parseLocalDate(value), 'EEE d MMM', { locale: fr });
}
