// « Je ne sais plus » (P2-M30): the average of the last real entries, for quantities only (V4 reference §7). Pure.
import { addDays } from '../../lib/dates';
import type { ScreenTimeLog, SleepLog } from '../../lib/schemas';
import { fromMinutes } from '../../lib/time';
import { bedtimeFromNoon, sleepMinutesOk, wakeTimeFrom18 } from '../tracking/tracking';

const WINDOWS = [7, 30];
const MIN_REAL = 3;
const DAY = 24 * 60;

const mean = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const roundTo5 = (minutes: number) => Math.round(minutes / 5) * 5;

/** The real entries of the 7 days before `date`, else of the 30 days before, or null under 3: nothing honest to say. */
function realBefore<T extends { date: string; estimated?: true }>(logs: readonly T[], date: string): T[] | null {
  for (const days of WINDOWS) {
    const from = addDays(date, -days);
    const real = logs.filter((log) => !log.estimated && log.date >= from && log.date < date);
    if (real.length >= MIN_REAL) return real;
  }
  return null;
}

export function estimateScreen(logs: readonly ScreenTimeLog[], date: string): number | null {
  const real = realBefore(logs, date);
  return real && Math.min(DAY, roundTo5(mean(real.map((log) => log.minutes))));
}

/** Bedtimes are averaged from noon and wake-up times from 18:00, like everywhere: 23:40 and 00:20 give midnight. */
export function estimateNight(logs: readonly SleepLog[], date: string): Pick<SleepLog, 'bedtime' | 'wakeTime'> | null {
  const real = realBefore(logs, date);
  if (!real) return null;
  const night = {
    bedtime: fromMinutes((roundTo5(mean(real.map((log) => bedtimeFromNoon(log.bedtime)))) + 12 * 60) % DAY),
    wakeTime: fromMinutes((roundTo5(mean(real.map((log) => wakeTimeFrom18(log.wakeTime)))) + 18 * 60) % DAY),
  };
  return sleepMinutesOk(night) ? night : null;
}

/** Six one-tap screen times: the rounded average, then half an hour and an hour around it. */
export function screenShortcuts(logs: readonly ScreenTimeLog[], date: string): number[] {
  const average = estimateScreen(logs, date);
  if (average === null) return [60, 90, 120, 150, 180, 240];
  const base = Math.round(average / 15) * 15;
  const values = new Set([base, base - 30, base + 30, base - 60, base + 60, base + 90].filter((value) => value >= 0 && value <= DAY));
  // Six buttons whatever the average: a low one goes further up.
  for (let next = base + 120; values.size < 6 && next <= DAY; next += 30) values.add(next);
  return [...values].sort((a, b) => a - b);
}

/** Three bedtimes to choose from when « Je vais dormir » was forgotten, from the nights before. */
export function bedtimeProposals(logs: readonly SleepLog[], date: string, usual = '23:00'): string[] {
  const bedtime = estimateNight(logs, date)?.bedtime ?? usual;
  const base = Math.round(bedtimeFromNoon(bedtime) / 15) * 15;
  return [base - 30, base, base + 30].map((minutes) => fromMinutes((minutes + 12 * 60) % DAY));
}
