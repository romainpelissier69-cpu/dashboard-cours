import type { Deadline, DeadlineType, Fiche, Weight } from '../../lib/schemas';
import { daysBetween } from '../../lib/dates';
import type { BadgeTone } from '../../ui/Badge';

export const DEADLINE_TYPE_LABELS: Record<DeadlineType, string> = {
  DS: 'DS',
  composition: 'Composition',
  bac_blanc: 'Bac blanc',
  oral: 'Oral',
  autre: 'Autre',
};

export const WEIGHT_LABELS: Record<Weight, string> = {
  1: 'Normale',
  2: 'Importante',
  3: 'Très importante',
};

export type Countdown = { days: number; label: string; tone: BadgeTone };

/** "J-5", "Demain", "Aujourd'hui" or "Passée", with an urgency tone. */
export function countdown(date: string, today: string): Countdown {
  const days = daysBetween(today, date);
  if (days < 0) return { days, label: 'Passée', tone: 'neutral' };
  if (days === 0) return { days, label: "Aujourd'hui", tone: 'danger' };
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

export function describeScope(deadline: Deadline, fiches: Fiche[]): string {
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
  if (deadline.durationMin) {
    const h = Math.floor(deadline.durationMin / 60);
    const m = deadline.durationMin % 60;
    parts.push(h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`);
  }
  return parts.join(' · ');
}
