// Sentences of the « Bilan de la semaine » (P2-M18), pure so the wording is tested in one place.
import { formatLongDate } from '../../lib/dates';
import type { Subject } from '../../lib/schemas';
import { formatDuration, STUDY_TYPE_LABELS, type WeekSummary } from './study';

function plural(count: number, word: string): string {
  return `${count} ${word}${count > 1 ? 's' : ''}`;
}

/** e.g. « 3 h 20 sur 4 jours (6 sessions) », « Plus que la semaine dernière (+ 40 min) »… */
export function weekReviewLines(summary: WeekSummary, subjects: readonly Pick<Subject, 'id' | 'name'>[], thisWeek = true): string[] {
  if (summary.total === 0) return [];
  const lines = [`${formatDuration(summary.total)} sur ${plural(summary.activeDays, 'jour')} (${plural(summary.sessions, 'session')}).`];
  const diff = summary.total - summary.previousTotal;
  const before = thisWeek ? 'la semaine dernière' : 'la semaine d’avant';
  if (summary.previousTotal === 0) lines.push(`Rien de chronométré ${before}.`);
  else if (diff > 0) lines.push(`Plus que ${before} (+ ${formatDuration(diff)}).`);
  else if (diff < 0) lines.push(`Moins que ${before} (− ${formatDuration(-diff)}).`);
  else lines.push(`Autant que ${before}.`);
  const top = summary.bySubject[0];
  if (top) {
    const name = subjects.find((s) => s.id === top.subjectId)?.name ?? 'une matière supprimée';
    lines.push(`Matière la plus travaillée : ${name} (${formatDuration(top.minutes)}).`);
  }
  if (summary.bestDay) lines.push(`Meilleur jour : ${formatLongDate(summary.bestDay.date)} (${formatDuration(summary.bestDay.minutes)}).`);
  if (summary.byType.length > 0) {
    lines.push(`Répartition : ${summary.byType.map((t) => `${STUDY_TYPE_LABELS[t.type].toLowerCase()} ${formatDuration(t.minutes)}`).join(', ')}.`);
  }
  return lines;
}
