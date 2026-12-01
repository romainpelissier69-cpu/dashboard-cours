// Revisions without timetable (P2-M17): a fiche or a chapter is checked as revised, « révisée N fois » is the
// number of days it was checked. The next two big tests (DS) and their program drive what is shown. Pure.
import { daysBetween, startOfWeek } from '../../lib/dates';
import type { Chapter, Deadline, DeadlineType, Fiche, FicheStatus } from '../../lib/schemas';
import { chapterLabel, sortChapters } from '../chapters/chapters';
import { splitDeadlines } from '../deadlines/deadlines';

/** Anything that can be checked as revised: fiches and chapters. */
export type Reviewable = { lastReviewedAt?: string; reviewedOn?: string[] };

/** Deadline types counted as « DS » in the Planning (small evaluations do not count). */
export const EXAM_TYPES: readonly DeadlineType[] = ['DS', 'composition', 'bac_blanc'];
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

/** A thing to check: a chapter, or a fiche. */
export type RevisionUnit = {
  kind: UnitKind;
  id: string;
  title: string;
  subjectId: string;
  status: FicheStatus;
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

export function chapterUnit(chapter: Chapter, today: string): RevisionUnit {
  return {
    kind: 'chapter',
    id: chapter.id,
    title: chapterLabel(chapter),
    subjectId: chapter.subjectId,
    status: chapter.status,
    href: `/chapitres/${chapter.id}`,
    count: reviewCount(chapter),
    lastReviewedAt: chapter.lastReviewedAt,
    reviewedToday: isReviewedOn(chapter, today),
  };
}

/** The next DS (DS, composition, bac blanc), soonest first; today's included. */
export function nextExams(deadlines: Deadline[], today: string, count = EXAM_COUNT): Deadline[] {
  return splitDeadlines(
    deadlines.filter((d) => EXAM_TYPES.includes(d.type)),
    today,
  ).upcoming.slice(0, count);
}

export type ExamProgram = {
  deadline: Deadline;
  /** What the units are: chapters of the program, or the fiches listed on the deadline. */
  unit: 'chapitre' | 'fiche';
  units: RevisionUnit[];
  /** Neither chapters nor fiches were chosen: « programme à préciser ». */
  needsProgram: boolean;
};

/**
 * What to revise for a deadline: its chapters (in the year's order), else the fiches listed on it. An empty
 * program is not « the whole subject »: it asks to be filled in.
 */
export function examProgram(deadline: Deadline, data: { fiches: Fiche[]; chapters: Chapter[] }, today: string): ExamProgram {
  const chapterIds = new Set(deadline.chapterIds ?? []);
  if (chapterIds.size > 0) {
    const units = sortChapters(data.chapters.filter((c) => chapterIds.has(c.id))).map((c) => chapterUnit(c, today));
    return { deadline, unit: 'chapitre', units, needsProgram: units.length === 0 };
  }
  const ficheIds = new Set(deadline.ficheIds);
  const units = data.fiches
    .filter((f) => ficheIds.has(f.id))
    .sort((a, b) => a.courseDate.localeCompare(b.courseDate) || a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' }))
    .map((f) => ficheUnit(f, today));
  return { deadline, unit: 'fiche', units, needsProgram: units.length === 0 };
}

/**
 * What the Planning shows: the next two DS, plus every composition of a week of compositions as soon as that week
 * is `COMPOSITION_LEAD_DAYS` days away (the compositions of a term come together, one per subject). Soonest first.
 */
export function planningDeadlines(deadlines: Deadline[], today: string): Deadline[] {
  const next = nextExams(deadlines, today);
  const shown = new Set(next.map((d) => d.id));
  const compositions = splitDeadlines(
    deadlines.filter((d) => d.type === 'composition' && !shown.has(d.id)),
    today,
  ).upcoming.filter((d) => daysBetween(today, startOfWeek(d.date)) <= COMPOSITION_LEAD_DAYS);
  return splitDeadlines([...next, ...compositions], today).upcoming;
}

/** The Planning screen: the next two DS and the coming week of compositions, each with its program. */
export function planningPrograms(data: { deadlines: Deadline[]; fiches: Fiche[]; chapters: Chapter[] }, today: string): ExamProgram[] {
  return planningDeadlines(data.deadlines, today).map((deadline) => examProgram(deadline, data, today));
}

/** The next two DS and their program: what « Aujourd’hui » and the Claude report use. */
export function planningExams(data: { deadlines: Deadline[]; fiches: Fiche[]; chapters: Chapter[] }, today: string): ExamProgram[] {
  return nextExams(data.deadlines, today).map((deadline) => examProgram(deadline, data, today));
}

const STATUS_RANK: Record<FicheStatus, number> = { a_revoir: 0, moyen: 1, maitrise: 2 };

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
  data: { deadlines: Deadline[]; fiches: Fiche[]; chapters: Chapter[] },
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
  candidates.sort((a, b) => STATUS_RANK[a.unit.status] - STATUS_RANK[b.unit.status] || a.exam - b.exam || a.order - b.order);
  const todo = candidates.filter((c) => !c.unit.reviewedToday).length;
  let shown = 0;
  const items = candidates
    .filter((c) => c.unit.reviewedToday || ++shown <= limit)
    .map(({ unit, deadline }) => ({ unit, deadline }));
  return { items, todo, done: candidates.length - todo };
}
