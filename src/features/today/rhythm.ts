// Weeks and month names of « Mon rythme » (V4), pure and tested.
import { addDays, parseLocalDate, startOfWeek } from '../../lib/dates';

export const RHYTHM_WEEKS = 12;

const MONTH_NAMES = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/** Mondays of the last weeks (twelve by default), this one included, oldest first. */
export function rhythmWeeks(today: string, count = RHYTHM_WEEKS): string[] {
  const monday = startOfWeek(today);
  return Array.from({ length: count }, (_, index) => addDays(monday, (index - count + 1) * 7));
}

/**
 * Name written over each week: the month that begins in it, and the month of the first week unless the next
 * name would touch it.
 */
export function monthLabels(weeks: readonly string[]): string[] {
  const labels = weeks.map((monday, index) => {
    const sunday = parseLocalDate(addDays(monday, 6));
    const begins = sunday.getDate() <= 7;
    return index === 0 || begins ? MONTH_NAMES[sunday.getMonth()]! : '';
  });
  if (labels[1] || labels[2]) labels[0] = '';
  return labels;
}
