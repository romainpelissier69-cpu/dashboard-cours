// « Cycle et suivi » (P2-M10): grades and averages, sleep, screen time and what they look like side by side.
// Pure functions, no React, no clock: `today` is always given.
import { addDays, parseLocalDate } from '../../lib/dates';
import {
  MAX_SLEEP_MIN,
  sleepMinutes,
  type Copy,
  type Deadline,
  type Grade,
  type GradeEntry,
  type ScreenTimeLog,
  type SleepLog,
  type SleepQuality,
  type StudySession,
  type Subject,
} from '../../lib/schemas';
import { formatMinutes, toMinutes } from '../../lib/time';

// ---------------------------------------------------------------------------------------------------------
// Numbers typed by hand

/** A decimal typed the French way (« 14,5 ») or not (« 14.5 »); null when it is not a plain number. */
export function parseDecimal(text: string): number | null {
  const trimmed = text.trim().replace(/\s/g, '');
  if (!/^\d+(?:[.,]\d+)?$/.test(trimmed)) return null;
  return Number(trimmed.replace(',', '.'));
}

/** « 14,5 », « 13 », « 12,33 »: two decimals at most, French comma. */
export function formatDecimal(value: number, digits = 2): string {
  const factor = 10 ** digits;
  return String(Math.round(value * factor) / factor).replace('.', ',');
}

export type GradeInput = { value: string; outOf: string; coef: string };
export type GradeInputResult = { ok: true; grade: Grade; coef: number } | { ok: false; errors: Partial<Record<keyof GradeInput, string>> };

/** Checks a grade typed in the form: N > 0, 0 ≤ grade ≤ N, coefficient > 0 (French comma accepted). */
export function readGradeInput(input: GradeInput): GradeInputResult {
  const errors: Partial<Record<keyof GradeInput, string>> = {};
  const value = parseDecimal(input.value);
  const outOf = parseDecimal(input.outOf);
  const coef = parseDecimal(input.coef);
  if (outOf === null || outOf <= 0) errors.outOf = 'Un barème plus grand que 0 (20, 10, 40…).';
  else if (outOf > 1000) errors.outOf = 'Barème de 1 000 au plus.';
  if (value === null) errors.value = 'Une note, par exemple 14,5.';
  else if (outOf !== null && outOf > 0 && value > outOf) errors.value = `La note dépasse le barème (${formatDecimal(outOf)}).`;
  if (coef === null || coef <= 0) errors.coef = 'Un coefficient plus grand que 0 (1, 2, 0,5…).';
  else if (coef > 100) errors.coef = 'Coefficient de 100 au plus.';
  if (Object.keys(errors).length || value === null || outOf === null || coef === null) return { ok: false, errors };
  return { ok: true, grade: { value, outOf }, coef };
}

// ---------------------------------------------------------------------------------------------------------
// Grades and averages

/** A grade on 20, whatever its scale (7,5/10 → 15). */
export function on20(grade: Grade): number {
  return (grade.value / grade.outOf) * 20;
}

/**
 * One grade, wherever it lives: entered in « Cycle et suivi » (`grade`) or recorded in a graded copy (`copy`,
 * P2-M23, corrected in the copy). A grade lives in one place only: nothing is typed twice.
 */
export type GradeItem = {
  id: string;
  source: 'grade' | 'copy';
  subjectId: string;
  date: string;
  title?: string;
  grade: Grade;
  coef: number;
  deadlineId?: string;
  /** Title of the graded copy of the same deadline: this entered grade is a duplicate, not counted. */
  duplicateOf?: string;
};

/**
 * Every grade of the student, oldest first: grades entered by hand and graded copies of kind « copie » (practice
 * exams and reference copies of other students are not school grades). A grade entered for a deadline that
 * already has a graded copy is flagged as a duplicate and left out of the averages.
 */
export function gradeItems(data: { grades: readonly GradeEntry[]; copies: readonly Copy[] }): GradeItem[] {
  const copies: GradeItem[] = data.copies
    .filter((c): c is Copy & { grade: Grade } => c.kind === 'copie' && c.grade !== undefined)
    .map((c) => ({
      id: c.id,
      source: 'copy',
      subjectId: c.subjectId,
      date: c.date,
      title: c.title,
      grade: c.grade,
      coef: c.coef ?? 1,
      ...(c.deadlineId ? { deadlineId: c.deadlineId } : {}),
    }));
  const copyOfDeadline = new Map(copies.filter((c) => c.deadlineId).map((c) => [c.deadlineId!, c.title ?? c.id]));
  const entered: GradeItem[] = data.grades.map((g) => {
    const duplicateOf = g.deadlineId ? copyOfDeadline.get(g.deadlineId) : undefined;
    return {
      id: g.id,
      source: 'grade',
      subjectId: g.subjectId,
      date: g.date,
      ...(g.title ? { title: g.title } : {}),
      grade: g.grade,
      coef: g.coef ?? 1,
      ...(g.deadlineId ? { deadlineId: g.deadlineId } : {}),
      ...(duplicateOf !== undefined ? { duplicateOf } : {}),
    };
  });
  return [...entered, ...copies].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

/** Past deadlines of a subject a grade can come from (DS, composition, evaluation…), latest first. */
export function pastDeadlines(deadlines: readonly Deadline[], subjectId: string, today: string): Deadline[] {
  return deadlines
    .filter((d) => d.subjectId === subjectId && d.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'fr'));
}

/** The graded copy (kind « copie ») of a deadline: its grade already counts, it is not entered again. */
export function gradedCopyOf(copies: readonly Copy[], deadlineId: string | undefined): Copy | undefined {
  if (!deadlineId) return undefined;
  return copies.find((c) => c.kind === 'copie' && c.grade !== undefined && c.deadlineId === deadlineId);
}

/** « 12/11 »: day and month, for the labels of a chart. */
export function dayMonth(date: string): string {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

/** Grades that count in the averages (duplicates left out). */
export function countedGrades(items: readonly GradeItem[]): GradeItem[] {
  return items.filter((item) => item.duplicateOf === undefined);
}

/** Σ(grade on 20 × its coefficient) / Σ coefficients; null without any grade (shown « — », never 0). */
export function weightedAverage(items: readonly { grade: Grade; coef: number }[]): number | null {
  const coefs = items.reduce((sum, item) => sum + item.coef, 0);
  if (items.length === 0 || coefs <= 0) return null;
  return items.reduce((sum, item) => sum + on20(item.grade) * item.coef, 0) / coefs;
}

export type SubjectAverage = { subjectId: string; average: number | null; count: number };

export type Averages = {
  /** Every subject, in the given order; `average` is null when the subject has no grade. */
  bySubject: SubjectAverage[];
  /** Average of the subject averages weighted by `Subject.coef`, subjects without a grade left out. */
  general: number | null;
};

/** Estimated averages (the school's own calculation may differ: always shown as an estimate). */
export function averages(items: readonly GradeItem[], subjects: readonly Subject[]): Averages {
  const counted = countedGrades(items);
  const bySubject = subjects.map((subject) => {
    const own = counted.filter((item) => item.subjectId === subject.id);
    return { subjectId: subject.id, average: weightedAverage(own), count: own.length };
  });
  let sum = 0;
  let coefs = 0;
  for (const line of bySubject) {
    if (line.average === null) continue;
    const coef = subjects.find((s) => s.id === line.subjectId)!.coef;
    sum += line.average * coef;
    coefs += coef;
  }
  return { bySubject, general: coefs > 0 ? sum / coefs : null };
}

/** « 14,35 » or « — » (never 0 for a subject without a grade). */
export function formatAverage(average: number | null): string {
  return average === null ? '—' : formatDecimal(average);
}

// ---------------------------------------------------------------------------------------------------------
// Sleep

export const SLEEP_QUALITY_LABELS: Record<SleepQuality, string> = {
  1: 'Très mauvaise',
  2: 'Mauvaise',
  3: 'Moyenne',
  4: 'Bonne',
  5: 'Très bonne',
};

/**
 * Length of a night. With its wake-up day, the change to summer or winter time counts: 23:00 → 07:00 lasts 7 hours
 * on the last Sunday of March.
 */
export function sleepDuration(log: Pick<SleepLog, 'bedtime' | 'wakeTime'> & { date?: string }): number {
  const clock = sleepMinutes(log.bedtime, log.wakeTime);
  if (!log.date) return clock;
  const wake = parseLocalDate(log.date);
  const offset = (time: string, before: number) => new Date(wake.getFullYear(), wake.getMonth(), wake.getDate() - before, 0, toMinutes(time)).getTimezoneOffset();
  const shift = offset(log.bedtime, log.bedtime < log.wakeTime ? 0 : 1) - offset(log.wakeTime, 0);
  return Math.max(0, clock - shift);
}

/** A night the format accepts: not empty, 16 hours at most. */
export function sleepMinutesOk(log: Pick<SleepLog, 'bedtime' | 'wakeTime'>): boolean {
  const minutes = sleepMinutes(log.bedtime, log.wakeTime);
  return minutes > 0 && minutes <= MAX_SLEEP_MIN;
}

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

function dayLabel(date: string): string {
  const day = Number(date.slice(8, 10));
  return day === 1 ? '1er' : String(day);
}

/** The night that ends on a wake-up day: « Nuit du 1er au 2 déc. », « Nuit du 30 nov. au 1er déc. ». */
export function nightLabel(wakeDate: string): string {
  const evening = addDays(wakeDate, -1);
  const month = (date: string) => MONTHS[parseLocalDate(date).getMonth()];
  const from = month(evening) === month(wakeDate) ? dayLabel(evening) : `${dayLabel(evening)} ${month(evening)}`;
  return `Nuit du ${from} au ${dayLabel(wakeDate)} ${month(wakeDate)}`;
}

/** Population standard deviation, rounded to the minute; null with fewer than 3 values (too few to mean anything). */
export function spread(values: readonly number[]): number | null {
  if (values.length < 3) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
  return Math.round(Math.sqrt(variance));
}

/**
 * Bedtimes measured from noon (22:00 → 600, 01:00 → 780) and wake-up times from 18:00 (07:00 → 780):
 * a bedtime after midnight stays next to one before it, so the regularity is not broken by midnight.
 */
export function bedtimeFromNoon(time: string): number {
  return (toMinutes(time) - 12 * 60 + 24 * 60) % (24 * 60);
}

export function wakeTimeFrom18(time: string): number {
  return (toMinutes(time) - 18 * 60 + 24 * 60) % (24 * 60);
}

/** The `days` days that end today, oldest first. */
export function lastDays(today: string, days: number): string[] {
  return Array.from({ length: days }, (_, index) => addDays(today, index - days + 1));
}

/** Time axis of the regularity chart: from 20:00 to 13:00 the next day, in minutes since 20:00. */
export const NIGHT_AXIS = { from: 20 * 60, length: 17 * 60 } as const;

/** Where a night sits on {@link NIGHT_AXIS} (clamped to it): its bedtime and wake-up time, in minutes since 20:00. */
export function nightWindow(log: Pick<SleepLog, 'bedtime' | 'wakeTime'>): { start: number; end: number } {
  const since20 = (time: string) => (toMinutes(time) - NIGHT_AXIS.from + 24 * 60) % (24 * 60);
  const bed = since20(log.bedtime);
  // A bedtime before 20:00 (an afternoon nap, a very early night) starts at the left edge.
  const start = bed > NIGHT_AXIS.length ? 0 : bed;
  const end = Math.min(NIGHT_AXIS.length, Math.max(start, start + sleepDuration(log)));
  return { start, end };
}

export type SleepStats = {
  /** Every day of the window, oldest first; `minutes` null when the night was not entered. */
  series: { date: string; minutes: number | null; quality?: SleepQuality; estimated?: true }[];
  /** Nights really entered: « estimé » is drawn, and never counted in an average. */
  nights: number;
  averageMin: number | null;
  /** Standard deviation of the bedtimes and of the wake-up times, in minutes (null under 3 nights). */
  bedtimeSpread: number | null;
  wakeSpread: number | null;
  averageQuality: number | null;
};

/** Sleep over the last `days` days (7 or 30). */
export function sleepStats(logs: readonly SleepLog[], today: string, days: number): SleepStats {
  const byDate = new Map(logs.map((log) => [log.date, log]));
  const series = lastDays(today, days).map((date) => {
    const log = byDate.get(date);
    return { date, minutes: log ? sleepDuration(log) : null, ...(log?.quality ? { quality: log.quality } : {}), ...(log?.estimated ? { estimated: true as const } : {}) };
  });
  const inWindow = series.map((day) => byDate.get(day.date)).filter((log): log is SleepLog => log !== undefined && !log.estimated);
  const durations = inWindow.map(sleepDuration);
  const qualities = inWindow.map((log) => log.quality).filter((q): q is SleepQuality => q !== undefined);
  return {
    series,
    nights: inWindow.length,
    averageMin: durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null,
    bedtimeSpread: spread(inWindow.map((log) => bedtimeFromNoon(log.bedtime))),
    wakeSpread: spread(inWindow.map((log) => wakeTimeFrom18(log.wakeTime))),
    averageQuality: qualities.length ? qualities.reduce<number>((a, b) => a + b, 0) / qualities.length : null,
  };
}

/** « 7 h 45 » (a duration of sleep or of screen time). */
export function formatHours(minutes: number): string {
  return formatMinutes(Math.max(0, Math.round(minutes)));
}

// ---------------------------------------------------------------------------------------------------------
// Screen time

/** Hours and minutes typed for a day's screen time (« 2 » h « 35 » min); empty hours or minutes count as 0. */
export function readScreenInput(hours: string, minutes: string): { ok: true; minutes: number } | { ok: false; error: string } {
  const read = (text: string) => (text.trim() === '' ? 0 : /^\d+$/.test(text.trim()) ? Number(text.trim()) : null);
  const h = read(hours);
  const m = read(minutes);
  if (hours.trim() === '' && minutes.trim() === '') return { ok: false, error: 'Indique le total : des heures, des minutes, ou les deux.' };
  if (h === null || m === null) return { ok: false, error: 'Des nombres entiers seulement (par exemple 2 h 35).' };
  if (m > 59) return { ok: false, error: 'Les minutes vont de 0 à 59.' };
  const total = h * 60 + m;
  if (total > 24 * 60) return { ok: false, error: 'Pas plus de 24 heures dans une journée.' };
  return { ok: true, minutes: total };
}

export type ScreenStats = {
  series: { date: string; minutes: number | null; topApp?: string; estimated?: true }[];
  days: number;
  averageMin: number | null;
  /** Most used apps of the window, most frequent first (how many days each was the top one). */
  topApps: { name: string; days: number }[];
};

export function screenStats(logs: readonly ScreenTimeLog[], today: string, days: number): ScreenStats {
  const byDate = new Map(logs.map((log) => [log.date, log]));
  const series = lastDays(today, days).map((date) => {
    const log = byDate.get(date);
    return { date, minutes: log ? log.minutes : null, ...(log?.topApp ? { topApp: log.topApp } : {}), ...(log?.estimated ? { estimated: true as const } : {}) };
  });
  const entered = series.filter((day) => day.minutes !== null && !day.estimated);
  const counts = new Map<string, { name: string; days: number }>();
  for (const day of entered) {
    if (!day.topApp) continue;
    const key = day.topApp.toLocaleLowerCase('fr');
    const current = counts.get(key);
    counts.set(key, { name: current?.name ?? day.topApp, days: (current?.days ?? 0) + 1 });
  }
  return {
    series,
    days: entered.length,
    averageMin: entered.length ? Math.round(entered.reduce((sum, day) => sum + day.minutes!, 0) / entered.length) : null,
    topApps: [...counts.values()].sort((a, b) => b.days - a.days || a.name.localeCompare(b.name, 'fr')),
  };
}

// ---------------------------------------------------------------------------------------------------------
// Side by side (« croisements »): observations on the student's own data, never causes

/**
 * Fewest days (or grades) with both values before anything is shown, and fewest on each side of the median.
 * Under a week of pairs, one unusual day is enough to flip an average; under 3 on a side, that side's
 * average is one or two days, not a tendency.
 */
export const MIN_PAIRS = 7;
export const MIN_PER_SIDE = 3;

export type Pair = { x: number; y: number };

export type Comparison =
  /** `few`: fewer pairs than needed; `unbalanced`: enough pairs, but too many equal values to make two sides of 3. */
  | { enough: false; reason: 'few' | 'unbalanced'; pairs: number; needed: number }
  | {
      enough: true;
      pairs: number;
      /** Median of x: the line between the « low » and the « high » side. */
      median: number;
      /** x at or under the median. */
      low: { count: number; meanY: number };
      /** x over the median. */
      high: { count: number; meanY: number };
    };

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/** Average of y on each side of the median of x, only with enough pairs (see {@link MIN_PAIRS}). */
export function compareByMedian(pairs: readonly Pair[]): Comparison {
  if (pairs.length < MIN_PAIRS) return { enough: false, reason: 'few', pairs: pairs.length, needed: MIN_PAIRS };
  const line = median(pairs.map((p) => p.x));
  const low = pairs.filter((p) => p.x <= line);
  const high = pairs.filter((p) => p.x > line);
  // Many equal values can put almost everything on one side: then nothing honest can be said yet.
  if (low.length < MIN_PER_SIDE || high.length < MIN_PER_SIDE) return { enough: false, reason: 'unbalanced', pairs: pairs.length, needed: MIN_PAIRS };
  const mean = (side: readonly Pair[]) => side.reduce((sum, p) => sum + p.y, 0) / side.length;
  return { enough: true, pairs: pairs.length, median: line, low: { count: low.length, meanY: mean(low) }, high: { count: high.length, meanY: mean(high) } };
}

export type CrossingId = 'sleep-study' | 'sleep-grades' | 'screen-sleep' | 'screen-study' | 'screen-grades';

export type Crossing = {
  id: CrossingId;
  /** What is compared, e.g. « Sommeil et temps révisé ». */
  title: string;
  /** What one pair is, e.g. « jours avec une nuit saisie et du temps chronométré ». */
  unit: string;
  /** How x and y are read. */
  x: 'sleep' | 'screen';
  y: 'study' | 'grade' | 'sleep';
  comparison: Comparison;
};

type CrossingData = {
  sleepLogs: readonly SleepLog[];
  screenTimeLogs: readonly ScreenTimeLog[];
  studySessions: readonly StudySession[];
  grades: readonly GradeItem[];
};

/**
 * The five comparisons of the module, on all the data entered so far:
 * sleep of the night → time revised that day, and → grade of that day;
 * screen time of a day → the night after it, → time revised that day, and → grade of the next day.
 * Averages put for « je ne sais plus » (P2-M30) are left out. Only days where both values exist are used (a day without the timer is unknown, not 0).
 */
export function crossings(data: CrossingData): Crossing[] {
  const sleepOf = new Map(data.sleepLogs.filter((log) => !log.estimated).map((log) => [log.date, sleepDuration(log)]));
  const screenOf = new Map(data.screenTimeLogs.filter((log) => !log.estimated).map((log) => [log.date, log.minutes]));
  const studyOf = new Map<string, number>();
  for (const session of data.studySessions) studyOf.set(session.date, (studyOf.get(session.date) ?? 0) + session.durationMin);
  const grades = countedGrades(data.grades);

  const pairsOver = (xs: Map<string, number>, ys: Map<string, number>, shift = 0): Pair[] =>
    [...xs].flatMap(([date, x]) => {
      const y = ys.get(addDays(date, shift));
      return y === undefined ? [] : [{ x, y }];
    });
  const gradePairs = (xs: Map<string, number>, shift: number): Pair[] =>
    grades.flatMap((item) => {
      const x = xs.get(addDays(item.date, shift));
      return x === undefined ? [] : [{ x, y: on20(item.grade) }];
    });

  return [
    { id: 'sleep-study', title: 'Sommeil et temps révisé', unit: 'jours avec une nuit saisie et du temps chronométré', x: 'sleep', y: 'study', comparison: compareByMedian(pairsOver(sleepOf, studyOf)) },
    { id: 'sleep-grades', title: 'Sommeil et notes', unit: 'notes avec la nuit d’avant saisie', x: 'sleep', y: 'grade', comparison: compareByMedian(gradePairs(sleepOf, 0)) },
    { id: 'screen-sleep', title: 'Temps d’écran et sommeil', unit: 'jours avec le temps d’écran et la nuit suivante saisis', x: 'screen', y: 'sleep', comparison: compareByMedian(pairsOver(screenOf, sleepOf, 1)) },
    { id: 'screen-study', title: 'Temps d’écran et temps révisé', unit: 'jours avec le temps d’écran et du temps chronométré', x: 'screen', y: 'study', comparison: compareByMedian(pairsOver(screenOf, studyOf)) },
    { id: 'screen-grades', title: 'Temps d’écran et notes', unit: 'notes avec le temps d’écran de la veille saisi', x: 'screen', y: 'grade', comparison: compareByMedian(gradePairs(screenOf, -1)) },
  ];
}

const X_WORDS = {
  sleep: { low: 'Nuits les plus courtes', high: 'Nuits les plus longues' },
  screen: { low: 'Jours avec le moins d’écran', high: 'Jours avec le plus d’écran' },
} as const;

function formatY(kind: Crossing['y'], value: number): string {
  if (kind === 'grade') return `${formatDecimal(value, 1)}/20`;
  return formatHours(value);
}

const Y_WORDS: Record<Crossing['y'], string> = {
  study: 'révisées en moyenne',
  grade: 'de moyenne',
  sleep: 'de sommeil en moyenne la nuit suivante',
};

/** Two plain sentences for one comparison, or the reason nothing is shown yet. */
export function crossingLines(crossing: Crossing): string[] {
  const { comparison } = crossing;
  if (!comparison.enough && comparison.reason === 'few') {
    return [`Pas assez de données : ${comparison.pairs} ${crossing.unit} sur ${comparison.needed} nécessaires.`];
  }
  if (!comparison.enough) {
    return [`Pas assez de données : ${comparison.pairs} ${crossing.unit}, mais trop de valeurs identiques pour faire deux groupes d’au moins ${MIN_PER_SIDE}.`];
  }
  const words = X_WORDS[crossing.x];
  const line = formatHours(comparison.median);
  const side = (label: string, part: { count: number; meanY: number }) =>
    `${label} : ${formatY(crossing.y, part.meanY)} ${Y_WORDS[crossing.y]} (${part.count} ${crossing.y === 'grade' ? 'notes' : 'jours'}).`;
  return [side(`${words.low} (${line} ou moins)`, comparison.low), side(`${words.high} (plus de ${line})`, comparison.high)];
}
