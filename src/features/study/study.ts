// Figures of the time really spent revising (P2-M18), pure. Only durations are shown: the start time of
// a session is stored but never displayed (P2-M17 rule).
import { addDays, currentTimeLocal, weekDates } from '../../lib/dates';
import { formatMinutes, fromMinutes, toMinutes } from '../../lib/time';
import type { Chapter, Fiche, StudySession, StudyType, Subject } from '../../lib/schemas';
import { chapterLabel } from '../chapters/chapters';

export const STUDY_TYPE_LABELS: Record<StudyType, string> = {
  cours: 'Cours',
  exercices: 'Exercices',
  fiche: 'Fiche',
  entrainement: 'Entraînement',
  cartes: 'Flashcards',
};

/** Types chosen by hand: the time on flashcards is counted by itself (P2-M28). */
export const MANUAL_STUDY_TYPES = ['cours', 'exercices', 'fiche', 'entrainement'] as const satisfies readonly StudyType[];

/** « 45 min », « 1 h », « 1 h 20 ». */
export function formatDuration(minutes: number): string {
  return formatMinutes(Math.max(0, Math.round(minutes)));
}

export function totalMinutes(sessions: readonly StudySession[]): number {
  return sessions.reduce((sum, s) => sum + s.durationMin, 0);
}

/** Sessions of a day (a session crossing midnight belongs to the day it started), latest entered last. */
export function sessionsOn(sessions: readonly StudySession[], date: string): StudySession[] {
  return sessions.filter((s) => s.date === date);
}

function between(sessions: readonly StudySession[], from: string, to: string): StudySession[] {
  return sessions.filter((s) => s.date >= from && s.date <= to);
}

export type DayMinutes = { date: string; minutes: number };

/** Minutes revised on each of the seven days of the week starting on `monday` (chart « Cette semaine »). */
export function weekMinutes(sessions: readonly StudySession[], monday: string): DayMinutes[] {
  return weekDates(monday).map((date) => ({ date, minutes: totalMinutes(sessionsOn(sessions, date)) }));
}

export type SubjectMinutes = { subjectId: string; minutes: number };

/** Minutes per subject between two days (included), the most revised first. */
export function minutesBySubject(sessions: readonly StudySession[], from: string, to: string): SubjectMinutes[] {
  const totals = new Map<string, number>();
  for (const s of between(sessions, from, to)) totals.set(s.subjectId, (totals.get(s.subjectId) ?? 0) + s.durationMin);
  return [...totals].map(([subjectId, minutes]) => ({ subjectId, minutes })).sort((a, b) => b.minutes - a.minutes);
}

export type TypeMinutes = { type: StudyType; minutes: number };

/** Minutes per type of activity, in the order of the types, without empty ones. */
export function minutesByType(sessions: readonly StudySession[]): TypeMinutes[] {
  return (Object.keys(STUDY_TYPE_LABELS) as StudyType[])
    .map((type) => ({ type, minutes: totalMinutes(sessions.filter((s) => s.type === type)) }))
    .filter((t) => t.minutes > 0);
}

/** Total time spent on a fiche or a chapter (all days). A chapter counts the time on its fiches too. */
export function minutesOnTarget(
  sessions: readonly StudySession[],
  target: { kind: 'fiche' | 'chapter'; id: string },
  fiches: readonly Pick<Fiche, 'id' | 'chapterId'>[] = [],
): number {
  if (target.kind === 'fiche') return totalMinutes(sessions.filter((s) => s.ficheId === target.id));
  const ficheIds = new Set(fiches.filter((f) => f.chapterId === target.id).map((f) => f.id));
  return totalMinutes(sessions.filter((s) => s.chapterId === target.id || (s.ficheId !== undefined && ficheIds.has(s.ficheId))));
}

export type WeekSummary = {
  monday: string;
  total: number;
  /** Days with at least one session. */
  activeDays: number;
  sessions: number;
  bySubject: SubjectMinutes[];
  byType: TypeMinutes[];
  /** The day with the most time, or null when nothing was revised. */
  bestDay: DayMinutes | null;
  previousTotal: number;
};

/** Summary of the week starting on `monday`, compared with the week before. */
export function weekSummary(sessions: readonly StudySession[], monday: string): WeekSummary {
  const sunday = addDays(monday, 6);
  const week = between(sessions, monday, sunday);
  const days = weekMinutes(sessions, monday);
  const best = days.reduce<DayMinutes | null>((top, day) => (day.minutes > 0 && (!top || day.minutes > top.minutes) ? day : top), null);
  return {
    monday,
    total: totalMinutes(week),
    activeDays: days.filter((d) => d.minutes > 0).length,
    sessions: week.length,
    bySubject: minutesBySubject(sessions, monday, sunday),
    byType: minutesByType(week),
    bestDay: best,
    previousTotal: totalMinutes(between(sessions, addDays(monday, -7), addDays(monday, -1))),
  };
}

/** One line of a session, without any time of day: « Maths · Ch1 – Suites · Exercices · 30 min ». */
export function sessionLine(
  session: StudySession,
  data: { subjects: readonly Subject[]; fiches: readonly Fiche[]; chapters: readonly Chapter[] },
): string {
  const subject = data.subjects.find((s) => s.id === session.subjectId)?.name ?? 'Matière supprimée';
  const parts = [subject];
  const target = sessionTargetLabel(session, data);
  if (target) parts.push(target);
  parts.push(STUDY_TYPE_LABELS[session.type], formatDuration(session.durationMin));
  return parts.join(' · ');
}

/** Title of the fiche or chapter of a session, if any (and still there). */
export function sessionTargetLabel(
  session: Pick<StudySession, 'ficheId' | 'chapterId'>,
  data: { fiches: readonly Fiche[]; chapters: readonly Chapter[] },
): string | undefined {
  if (session.ficheId) return data.fiches.find((f) => f.id === session.ficheId)?.title;
  if (session.chapterId) {
    const chapter = data.chapters.find((c) => c.id === session.chapterId);
    return chapter ? chapterLabel(chapter) : undefined;
  }
  return undefined;
}

/**
 * Start time stored for a session entered by hand (never shown). Today: now minus the duration (not before
 * midnight); another day: midday, a neutral value.
 */
export function manualStart(date: string, today: string, durationMin: number, now: Date = new Date()): string {
  if (date !== today) return '12:00';
  return fromMinutes(Math.max(0, toMinutes(currentTimeLocal(now)) - Math.max(0, durationMin)));
}

/** `fiche:<id>`, `chapter:<id>` or '' (subject only). */
export function encodeTarget(target: { ficheId?: string; chapterId?: string }): string {
  if (target.ficheId) return `fiche:${target.ficheId}`;
  if (target.chapterId) return `chapter:${target.chapterId}`;
  return '';
}

export function decodeTarget(value: string): { ficheId?: string; chapterId?: string } {
  if (value.startsWith('fiche:')) return { ficheId: value.slice(6) };
  if (value.startsWith('chapter:')) return { chapterId: value.slice(8) };
  return {};
}
