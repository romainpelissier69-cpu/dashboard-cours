// Revisions without timetable (P2-M17): a fiche or a chapter is checked as revised, « révisée N fois » is the
// number of days it was checked. The next two big tests (DS) and their program drive what is shown. Pure.
import { daysBetween, startOfWeek } from '../../lib/dates';
import type { Chapter, Deadline, Fiche, FicheStatus, Level, Subject } from '../../lib/schemas';
import { chapterLabel } from '../chapters/chapters';
import { EXAM_TYPES, splitDeadlines } from '../deadlines/deadlines';
import { deadlineProgram, type DeadlineProgram, type ProgramData } from '../deadlines/program';
import { chapterLevel } from '../mastery/mastery';

/** Anything that can be checked as revised: fiches and chapters. */
export type Reviewable = { lastReviewedAt?: string; reviewedOn?: string[] };

/** A week of compositions shows up in the Planning this many days before its Monday (about five weeks). */
export const COMPOSITION_LEAD_DAYS = 35;
/** Number of next DS shown in the Planning. */
export const EXAM_COUNT = 2;
/** Units still to do shown in « Révisions du jour ». */
export const TODAY_LIMIT = 10;

/** Days checked as revised, oldest first, without duplicates. `lastReviewedAt` counts as one (data from before P2-M17). */
export function reviewDays(item: Reviewable): string[] {
  const days = new Set(item.reviewedOn ?? []);
  if (item.lastReviewedAt) days.add(item.lastReviewedAt);
  return [...days].sort();
}

/** « révisée N fois »: at most one per day. */
export function reviewCount(item: Reviewable): number {
  return reviewDays(item).length;
}

export function isReviewedOn(item: Reviewable, date: string): boolean {
  return reviewDays(item).includes(date);
}

/** « révisée 3 fois », « révisée 1 fois », « jamais révisée » (feminine for fiches, masculine for chapters). */
export function countLabel(count: number, feminine = true): string {
  const adjective = feminine ? 'révisée' : 'révisé';
  return count === 0 ? `jamais ${adjective}` : `${adjective} ${count} fois`;
}

export function reviewCountLabel(item: Reviewable, feminine = true): string {
  return countLabel(reviewCount(item), feminine);
}

/**
 * The item checked (or unchecked) as revised on `today`. Checking adds the day (once) and makes it the last
 * review; unchecking removes only that day and gives back the previous last review. Same object when nothing changes.
 */
export function withReview<T extends Reviewable>(item: T, today: string, reviewed: boolean): T {
  const days = reviewDays(item);
  if (days.includes(today) === reviewed) return item;
  const next = reviewed ? [...days, today].sort() : days.filter((d) => d !== today);
  const { lastReviewedAt: _last, reviewedOn: _on, ...rest } = item;
  void _last;
  void _on;
  if (next.length === 0) return rest as T;
  return { ...rest, lastReviewedAt: next[next.length - 1], reviewedOn: next } as T;
}

export type UnitKind = 'fiche' | 'chapter';

/** What is needed to list units: the program, and the kind of the subjects for the automatic level 1. */
export type RevisionData = ProgramData & { subjects: Pick<Subject, 'id' | 'kind'>[] };

/** A thing to check: a chapter, or a fiche. */
export type RevisionUnit = {
  kind: UnitKind;
  id: string;
  title: string;
  subjectId: string;
  /** Status of a fiche; a chapter has none (its scale is the level, P2-M27). */
  status?: FicheStatus;
  /** Level shown for a chapter, from 0 to 4; undefined = « non évalué ». */
  level?: Level;
  href: string;
  count: number;
  lastReviewedAt?: string;
  reviewedToday: boolean;
};

export function ficheUnit(fiche: Fiche, today: string): RevisionUnit {
  return {
    kind: 'fiche',
    id: fiche.id,
    title: fiche.title,
    subjectId: fiche.subjectId,
    status: fiche.status,
    href: `/fiches/${fiche.id}`,
    count: reviewCount(fiche),
    lastReviewedAt: fiche.lastReviewedAt,
    reviewedToday: isReviewedOn(fiche, today),
  };
}

export function chapterUnit(chapter: Chapter, today: string, data: Pick<RevisionData, 'subjects' | 'fiches'>): RevisionUnit {
  return {
    kind: 'chapter',
    id: chapter.id,
    title: chapterLabel(chapter),
    subjectId: chapter.subjectId,
    level: chapterLevel(chapter, data.subjects, data.fiches).level,
    href: `/chapitres/${chapter.id}`,
    count: reviewCount(chapter),
    lastReviewedAt: chapter.lastReviewedAt,
    reviewedToday: isReviewedOn(chapter, today),
  };
}

/** The next DS (DS, composition, bac blanc), soonest first; today's included. */
export function nextExams(deadlines: readonly Deadline[], today: string, count = EXAM_COUNT): Deadline[] {
  return splitDeadlines(
    deadlines.filter((d) => EXAM_TYPES.includes(d.type)),
    today,
  ).upcoming.slice(0, count);
}

export type ExamProgram = {
  deadline: Deadline;
  /** Where the program comes from (by hand or automatic), and why it is empty. */
  program: DeadlineProgram;
  /** What the units are: chapters, or fiches. */
  unit: 'chapitre' | 'fiche';
  units: RevisionUnit[];
  /** Nothing chosen and nothing to compute: « programme à préciser ». */
  needsProgram: boolean;
};

/** What to revise for a deadline ({@link deadlineProgram}), as units to check. */
export function examProgram(deadline: Deadline, data: RevisionData, today: string): ExamProgram {
  const program = deadlineProgram(deadline, data, today);
  const units = [...program.chapters.map((c) => chapterUnit(c, today, data)), ...program.fiches.map((f) => ficheUnit(f, today))];
  return { deadline, program, unit: program.unit, units, needsProgram: program.empty === 'a_preciser' };
}

/**
 * What the Planning shows: the next two DS, plus every composition of a week of compositions as soon as that week
 * is `COMPOSITION_LEAD_DAYS` days away (the compositions of a term come together, one per subject). Soonest first.
 */
export function planningDeadlines(deadlines: readonly Deadline[], today: string): Deadline[] {
  const next = nextExams(deadlines, today);
  const shown = new Set(next.map((d) => d.id));
  const compositions = splitDeadlines(
    deadlines.filter((d) => d.type === 'composition' && !shown.has(d.id)),
    today,
  ).upcoming.filter((d) => daysBetween(today, startOfWeek(d.date)) <= COMPOSITION_LEAD_DAYS);
  return splitDeadlines([...next, ...compositions], today).upcoming;
}

/** The Planning screen: the next two DS and the coming week of compositions, each with its program. */
export function planningPrograms(data: RevisionData, today: string): ExamProgram[] {
  return planningDeadlines(data.deadlines, today).map((deadline) => examProgram(deadline, data, today));
}

/** The next two DS and their program: what « Aujourd’hui » and the Claude report use. */
export function planningExams(data: RevisionData, today: string): ExamProgram[] {
  return nextExams(data.deadlines, today).map((deadline) => examProgram(deadline, data, today));
}

/** Where a fiche stands on the scale of the chapters (0 to 4), only to sort them together. */
const STATUS_RANK: Record<FicheStatus, number> = { a_revoir: 1, moyen: 2, maitrise: 4 };

/** Mastery of a unit from 0 (most urgent) to 4: the level of a chapter (0 when not rated yet), or the status of a fiche. */
export function masteryRank(unit: Pick<RevisionUnit, 'kind' | 'status' | 'level'>): number {
  return unit.kind === 'chapter' ? (unit.level ?? 0) : STATUS_RANK[unit.status ?? 'a_revoir'];
}

export type TodayItem = { unit: RevisionUnit; deadline: Deadline };

export type TodayList = {
  /** To do first (least mastered, then closest DS), checked ones stay where they were. */
  items: TodayItem[];
  /** Units still to do today, shown or not. */
  todo: number;
  /** Units checked today. */
  done: number;
};

/**
 * « Révisions du jour »: the program of the next two DS, a unit once (for its closest DS), least mastered first,
 * then closest DS, then the order of the program. At most `limit` units still to do; the ones already checked
 * today stay in place so ticking never makes a line jump or vanish.
 */
export function todayRevisions(
  data: RevisionData,
  today: string,
  limit = TODAY_LIMIT,
): TodayList {
  const seen = new Set<string>();
  const candidates: (TodayItem & { order: number; exam: number })[] = [];
  planningExams(data, today).forEach((program, exam) => {
    program.units.forEach((unit, index) => {
      const key = `${unit.kind}:${unit.id}`;
      if (seen.has(key)) return;
      seen.add(key);
      candidates.push({ unit, deadline: program.deadline, order: index, exam });
    });
  });
  candidates.sort((a, b) => masteryRank(a.unit) - masteryRank(b.unit) || a.exam - b.exam || a.order - b.order);
  const todo = candidates.filter((c) => !c.unit.reviewedToday).length;
  let shown = 0;
  const items = candidates
    .filter((c) => c.unit.reviewedToday || ++shown <= limit)
    .map(({ unit, deadline }) => ({ unit, deadline }));
  return { items, todo, done: candidates.length - todo };
}
