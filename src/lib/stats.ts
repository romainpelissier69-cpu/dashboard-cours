// Figures shown by the V2 charts and counters, computed from the existing data only (nothing stored).
import type { Chapter, Deadline, Fiche, FicheStatus } from './schemas';
import { daysBetween } from './dates';
import { splitDeadlines } from '../features/deadlines/deadlines';
import { preparationProgram, type ProgramData } from '../features/deadlines/program';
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

/** Preparation of a deadline: chapters (or fiches) of its program already mastered. */
export function deadlineReadiness(deadline: Deadline, data: ProgramData, today: string): Readiness {
  const program = preparationProgram(deadline, data, today);
  const items = program.unit === 'chapitre' ? program.chapters : program.fiches;
  const mastered = items.filter((item) => item.status === 'maitrise').length;
  return { mastered, total: items.length, ratio: items.length > 0 ? mastered / items.length : 0, unit: program.unit };
}

export type StatusBreakdown = Record<FicheStatus, number> & { total: number };

/** Fiches by status (« À revoir », « Moyen », « Maîtrisée ») and in total. */
export function statusBreakdown(fiches: Fiche[]): StatusBreakdown {
  const counts: StatusBreakdown = { a_revoir: 0, moyen: 0, maitrise: 0, total: fiches.length };
  for (const fiche of fiches) counts[fiche.status]++;
  return counts;
}
