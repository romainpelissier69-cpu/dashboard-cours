// The « day of life » (P2-M30): it ends at 4 in the morning, so brushing one's teeth at half past midnight still
// belongs to the evening that ends. Lessons, homework and deadlines keep the calendar day (`todayLocal`). Pure.
import { addDays, currentTimeLocal, todayLocal } from './dates';

export const LIFE_DAY_START = '04:00';

/** The day being lived: before 4 a.m., still the day before. */
export function lifeDay(now: Date): string {
  const today = todayLocal(now);
  return currentTimeLocal(now) < LIFE_DAY_START ? addDays(today, -1) : today;
}

/** Time on the clock of the day being lived, as minutes since its midnight: 00:30 is 1470, after 23:30 (1410). */
export function lifeMinutes(now: Date): number {
  const minutes = now.getHours() * 60 + now.getMinutes();
  return currentTimeLocal(now) < LIFE_DAY_START ? minutes + 24 * 60 : minutes;
}

/** `2027-01-14T23:10`, local. */
export function localDateTime(now: Date): string {
  return `${todayLocal(now)}T${currentTimeLocal(now)}`;
}

/** The wake-up day of a night started at a local date and time: the next day after noon, else the same day. */
export function wakeDayOf(startedAt: string): string {
  const date = startedAt.slice(0, 10);
  return startedAt.slice(11) >= '12:00' ? addDays(date, 1) : date;
}
