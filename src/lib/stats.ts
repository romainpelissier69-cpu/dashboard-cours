// Figures shown by the V2 charts and counters, computed from the existing data only (nothing stored).
import type { Chapter, Deadline, Fiche, FicheStatus } from './schemas';
import { daysBetween } from './dates';
import { splitDeadlines } from '../features/deadlines/deadlines';
import { preparationProgram } from '../features/deadlines/program';
import { chapterLevel, READY_LEVEL } from '../features/mastery/mastery';
import { isReviewedOn, type RevisionData } from '../features/revisions/revisions';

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

export type Readiness = { ready: number; total: number; ratio: number; unit: 'fiche' | 'chapitre' };

/** Preparation of a deadline: chapters of its program at level 3 or more, or fiches already mastered. */
export function deadlineReadiness(deadline: Deadline, data: RevisionData, today: string): Readiness {
  const program = preparationProgram(deadline, data, today);
  const byChapters = program.unit === 'chapitre';
  const total = byChapters ? program.chapters.length : program.fiches.length;
  const ready = byChapters
    ? program.chapters.filter((c) => (chapterLevel(c, data.subjects, data.fiches).level ?? 0) >= READY_LEVEL).length
    : program.fiches.filter((f) => f.status === 'maitrise').length;
  return { ready, total, ratio: total > 0 ? ready / total : 0, unit: program.unit };
}

/** « 4 chapitres sur 7 au niveau 3 ou plus », « 1 fiche sur 3 maîtrisée ». */
export function readinessText({ ready, total, unit }: Readiness): string {
  const plural = ready > 1 ? 's' : '';
  return `${ready} ${unit}${plural} sur ${total} ${unit === 'chapitre' ? `au niveau ${READY_LEVEL} ou plus` : `maîtrisée${plural}`}`;
}

export type StatusBreakdown = Record<FicheStatus, number> & { total: number };

/** Fiches by status (« À revoir », « Moyen », « Maîtrisée ») and in total. */
export function statusBreakdown(fiches: Fiche[]): StatusBreakdown {
  const counts: StatusBreakdown = { a_revoir: 0, moyen: 0, maitrise: 0, total: fiches.length };
  for (const fiche of fiches) counts[fiche.status]++;
  return counts;
}
