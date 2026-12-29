import type { Chapter, Deadline, DeadlineType, Fiche, Weight } from '../../lib/schemas';
import { daysBetween } from '../../lib/dates';
import { formatMinutes } from '../../lib/time';
import type { BadgeTone } from '../../ui/Badge';

/** Deadline types counted as « DS »: shown in the Planning, with an automatic program (small evaluations do not count). */
export const EXAM_TYPES: readonly DeadlineType[] = ['DS', 'composition', 'bac_blanc'];

export const DEADLINE_TYPE_LABELS: Record<DeadlineType, string> = {
  DS: 'DS',
  composition: 'Composition',
  bac_blanc: 'Bac blanc',
  evaluation: 'Évaluation',
  oral: 'Oral',
  autre: 'Autre',
};

/** Importance suggested when a deadline is created: « Normale » for a small evaluation (P2-M20), « Importante » otherwise. */
export function defaultWeight(type: DeadlineType): Weight {
  return type === 'evaluation' ? 1 : 2;
}

export const WEIGHT_LABELS: Record<Weight, string> = {
  1: 'Normale',
  2: 'Importante',
  3: 'Très importante',
};

/** Id of the card of a deadline in the page, to scroll to it. */
export const deadlineCardId = (id: string) => `echeance-${id}`;

export type Countdown = { days: number; label: string; tone: BadgeTone };

/** "J-5", "Demain", "Aujourd'hui" or "Passée", with an urgency tone. */
export function countdown(date: string, today: string): Countdown {
  const days = daysBetween(today, date);
  if (days < 0) return { days, label: 'Passée', tone: 'neutral' };
  if (days === 0) return { days, label: "Aujourd’hui", tone: 'danger' };
  if (days === 1) return { days, label: 'Demain', tone: 'danger' };
  return { days, label: `J-${days}`, tone: days <= 3 ? 'danger' : days <= 7 ? 'warning' : 'primary' };
}

function compareUpcoming(a: Deadline, b: Deadline): number {
  return (
    a.date.localeCompare(b.date) ||
    (a.startTime ?? '99:99').localeCompare(b.startTime ?? '99:99') ||
    b.weight - a.weight ||
    a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' }) ||
    a.id.localeCompare(b.id)
  );
}

/** Upcoming deadlines (today included) soonest first; past ones most recent first. */
export function splitDeadlines(deadlines: Deadline[], today: string): { upcoming: Deadline[]; past: Deadline[] } {
  const upcoming = deadlines.filter((d) => d.date >= today).sort(compareUpcoming);
  const past = deadlines.filter((d) => d.date < today).sort((a, b) => -compareUpcoming(a, b));
  return { upcoming, past };
}

/** Fiches covered by a deadline: its explicit list, or every fiche of its subject when the list is empty. */
export function scopeFiches(deadline: Deadline, fiches: Fiche[]): Fiche[] {
  if (deadline.ficheIds.length === 0) return fiches.filter((f) => f.subjectId === deadline.subjectId);
  const ids = new Set(deadline.ficheIds);
  return fiches.filter((f) => ids.has(f.id));
}

export function describeScope(deadline: Deadline, fiches: Fiche[], chapters: Chapter[] = []): string {
  if (deadline.chapterIds && deadline.chapterIds.length > 0) {
    const ids = new Set(deadline.chapterIds);
    const program = chapters
      .filter((c) => ids.has(c.id))
      .sort((a, b) => (a.number ?? 99) - (b.number ?? 99) || a.title.localeCompare(b.title, 'fr'));
    const names = program.map((c) => (c.number !== undefined ? `Ch${c.number}` : c.title));
    return `${names.join(', ')} (${program.length} chapitre${program.length > 1 ? 's' : ''})`;
  }
  const total = fiches.filter((f) => f.subjectId === deadline.subjectId).length;
  if (deadline.ficheIds.length === 0) {
    return total === 0 ? 'Toutes les fiches de la matière (aucune pour l’instant)' : `Toutes les fiches (${total})`;
  }
  const count = scopeFiches(deadline, fiches).length;
  return `${count} fiche${count > 1 ? 's' : ''} sur ${total}`;
}

/** "08:00 · 2 h", "14:30 · 1 h 30", "45 min" or "" when unknown. */
export function formatTimeAndDuration(deadline: Pick<Deadline, 'startTime' | 'durationMin'>): string {
  const parts: string[] = [];
  if (deadline.startTime) parts.push(deadline.startTime);
  if (deadline.durationMin) parts.push(formatMinutes(deadline.durationMin));
  return parts.join(' · ');
}
