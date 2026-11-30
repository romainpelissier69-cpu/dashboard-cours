// Figures shown by the V2 charts and counters, computed from the existing data only (nothing stored).
import type { Chapter, Deadline, Fiche, FicheStatus } from './schemas';
import { daysBetween } from './dates';
import { scopeFiches, splitDeadlines } from '../features/deadlines/deadlines';
import { isReviewedOn } from '../features/revisions/revisions';

/** Greeting of the welcome banner for a local hour (0 to 23). */
export function greetingFor(hour: number): string {
  if (hour < 5) return 'Bonne nuit';
  if (hour < 12) return 'Bonjour';
  if (hour < 18) return 'Bon après-midi';
  return 'Bonsoir';
}

export type HomeStats = {
  /** Fiches and chapters checked as revised today. */
  reviewedToday: number;
  /** Days before the next deadline (0 = today), or null when none is coming. */
  nextDeadlineDays: number | null;
  nextDeadline?: Deadline;
  fichesToReview: number;
};

/** The three counters of the welcome banner. */
export function homeStats(
  data: { deadlines: Deadline[]; fiches: Fiche[]; chapters?: Chapter[] },
  today: string,
): HomeStats {
  const next = splitDeadlines(data.deadlines, today).upcoming[0];
  return {
    reviewedToday: [...data.fiches, ...(data.chapters ?? [])].filter((item) => isReviewedOn(item, today)).length,
    nextDeadlineDays: next ? daysBetween(today, next.date) : null,
    nextDeadline: next,
    fichesToReview: data.fiches.filter((f) => f.status === 'a_revoir').length,
  };
}

export type Readiness = { mastered: number; total: number; ratio: number; unit: 'fiche' | 'chapitre' };

/** Preparation of a deadline: chapters on its program (or fiches of its scope) already mastered. */
export function deadlineReadiness(deadline: Deadline, fiches: Fiche[], chapters: Chapter[] = []): Readiness {
  if (deadline.chapterIds && deadline.chapterIds.length > 0) {
    const ids = new Set(deadline.chapterIds);
    const program = chapters.filter((c) => ids.has(c.id));
    const done = program.filter((c) => c.status === 'maitrise').length;
    return { mastered: done, total: program.length, ratio: program.length > 0 ? done / program.length : 0, unit: 'chapitre' };
  }
  const scope = scopeFiches(deadline, fiches);
  const mastered = scope.filter((f) => f.status === 'maitrise').length;
  return { mastered, total: scope.length, ratio: scope.length > 0 ? mastered / scope.length : 0, unit: 'fiche' };
}

export type StatusBreakdown = Record<FicheStatus, number> & { total: number };

/** Fiches by status (« À revoir », « Moyen », « Maîtrisée ») and in total. */
export function statusBreakdown(fiches: Fiche[]): StatusBreakdown {
  const counts: StatusBreakdown = { a_revoir: 0, moyen: 0, maitrise: 0, total: fiches.length };
  for (const fiche of fiches) counts[fiche.status]++;
  return counts;
}
