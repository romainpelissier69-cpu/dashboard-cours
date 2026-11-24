import type { Fiche, FicheStatus } from '../../lib/schemas';
import type { BadgeTone } from '../../ui/Badge';

export const STATUS_LABELS: Record<FicheStatus, string> = {
  a_revoir: 'À revoir',
  moyen: 'Moyen',
  maitrise: 'Maîtrisée',
};

/** Chart color of each status (same meaning as the badges: danger, warning, success). */
export const STATUS_COLORS: Record<FicheStatus, string> = {
  a_revoir: 'rgb(var(--c-danger))',
  moyen: 'rgb(var(--c-warning))',
  maitrise: 'rgb(var(--c-success))',
};

export const STATUS_TONES: Record<FicheStatus, BadgeTone> = {
  a_revoir: 'danger',
  moyen: 'warning',
  maitrise: 'success',
};

/** Most recent course first, then by title. */
export function sortFiches(fiches: Fiche[]): Fiche[] {
  return [...fiches].sort(
    (a, b) => b.courseDate.localeCompare(a.courseDate) || a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' }),
  );
}

export function createFiche(input: { id: string; subjectId: string; title: string; courseDate: string }): Fiche {
  return { ...input, contentMd: '', tags: [], status: 'a_revoir' };
}

export function countByStatus(fiches: Fiche[]): Record<FicheStatus, number> {
  const counts: Record<FicheStatus, number> = { a_revoir: 0, moyen: 0, maitrise: 0 };
  for (const fiche of fiches) counts[fiche.status]++;
  return counts;
}
