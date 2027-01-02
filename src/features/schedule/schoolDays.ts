// The lessons of a day and the next school day (P2-M25), shared by the evening review of the connector and, since
// P2-M30, the habits of the day. Pure.
import { addDays, weekdayOf } from '../../lib/dates';
import { holidayOn, slotOccurrences, type OccurrenceContext } from './schedule';

/** How far ahead the next school day is looked for (a Friday evening looks at Monday). */
const NEXT_SCHOOL_DAY_HORIZON = 7;

export const lessonsOn = (date: string, ctx: OccurrenceContext) =>
  slotOccurrences(date, ctx)
    .filter((o) => o.slot.kind === 'cours')
    .sort((a, b) => a.start.localeCompare(b.start) || a.slot.id.localeCompare(b.slot.id));

/**
 * The next day with a lesson after `today` (a Friday gives the Monday); without any, the next weekday outside the
 * holidays, else tomorrow. `hasLessons`: the same answer, when the caller already keeps it day by day.
 */
export function nextSchoolDay(today: string, ctx: OccurrenceContext, hasLessons = (date: string) => lessonsOn(date, ctx).length > 0): string {
  const days: string[] = [];
  for (let i = 1; i <= NEXT_SCHOOL_DAY_HORIZON; i += 1) {
    const date = addDays(today, i);
    if (hasLessons(date)) return date;
    days.push(date);
  }
  return days.find((date) => weekdayOf(date) <= 5 && !holidayOn(date, ctx.holidays)) ?? days[0]!;
}
