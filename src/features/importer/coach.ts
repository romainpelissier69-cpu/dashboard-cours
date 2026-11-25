// « Demander conseil à Claude » (V2.1): a report of the revision activity, added to the context, with a
// ready-made question. Pure: the text is copied by the user and pasted in the Claude project (no network).
import { addDays, daysBetween, formatShortDate } from '../../lib/dates';
import type { Deadline, RevisionTask } from '../../lib/schemas';
import { deadlineReadiness } from '../../lib/stats';
import { formatMinutes, toMinutes } from '../../lib/time';
import type { AppData } from '../../store/data';
import { chapterLabel, revisionTarget, scopeChapters, sortChapters } from '../chapters/chapters';
import { DEADLINE_TYPE_LABELS, splitDeadlines } from '../deadlines/deadlines';
import { STATUS_LABELS } from '../fiches/fiches';
import { isMissedTask } from '../planner/planner';
import { PASS_LABELS } from '../schedule/schedule';
import { buildChatContext } from './chatContext';

/** Days of history in the report. */
export const HISTORY_DAYS = 14;
/** Days of the coming plan in the report. */
export const PLAN_DAYS = 7;
/** A chapter not reviewed for this many days is reported as stale. */
export const STALE_DAYS = 14;
/** Journal entries (bilan du soir) quoted, and their maximum length. */
export const JOURNAL_ENTRIES = 3;
export const JOURNAL_CHARS = 500;

const length = (t: RevisionTask) => toMinutes(t.end) - toMinutes(t.start);

/** Lines describing what was revised and missed, what is stale and what comes next. */
export function buildActivityReport(data: AppData, today: string, now?: string): string[] {
  const subjectName = new Map(data.subjects.map((s) => [s.id, s.name]));
  const ficheById = new Map(data.fiches.map((f) => [f.id, f]));
  const chapterById = new Map(data.chapters.map((c) => [c.id, c]));
  const deadlineById = new Map(data.deadlines.map((d) => [d.id, d]));
  const name = (t: RevisionTask) => revisionTarget(t, ficheById, chapterById)?.title ?? 'élément supprimé';
  const subjectOf = (t: RevisionTask) => {
    const target = revisionTarget(t, ficheById, chapterById);
    return target ? (subjectName.get(target.subjectId) ?? target.subjectId) : 'Autre';
  };
  const lines: string[] = [];

  // 1. History of the last days.
  const since = addDays(today, -HISTORY_DAYS);
  const past = data.revisionTasks.filter((t) => t.date >= since && (t.date < today || (t.date === today && (t.done || isMissedTask(t, today, now)))));
  const done = past.filter((t) => t.done);
  const missed = past.filter((t) => isMissedTask(t, today, now));
  lines.push(`Mes révisions des ${HISTORY_DAYS} derniers jours :`);
  if (past.length === 0) lines.push('- aucune séance prévue sur cette période');
  else {
    lines.push(
      `- ${done.length} séance${done.length > 1 ? 's' : ''} faite${done.length > 1 ? 's' : ''} (${formatMinutes(done.reduce((s, t) => s + length(t), 0))}), ` +
        `${missed.length} manquée${missed.length > 1 ? 's' : ''}`,
    );
    const bySubject = new Map<string, { done: number; missed: number; minutes: number }>();
    for (const t of past) {
      const entry = bySubject.get(subjectOf(t)) ?? { done: 0, missed: 0, minutes: 0 };
      if (t.done) {
        entry.done++;
        entry.minutes += length(t);
      } else if (isMissedTask(t, today, now)) entry.missed++;
      bySubject.set(subjectOf(t), entry);
    }
    for (const [subject, e] of [...bySubject].sort(([a], [b]) => a.localeCompare(b, 'fr'))) {
      lines.push(`- ${subject} : ${e.done} faite${e.done > 1 ? 's' : ''} (${formatMinutes(e.minutes)}), ${e.missed} manquée${e.missed > 1 ? 's' : ''}`);
    }
  }

  // 2. Missed sessions not done, of deadlines still ahead.
  const upcoming = splitDeadlines(data.deadlines, today).upcoming;
  const upcomingIds = new Set(upcoming.map((d) => d.id));
  const toCatchUp = missed.filter((t) => upcomingIds.has(t.deadlineId)).sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
  if (toCatchUp.length > 0) {
    lines.push('', 'Séances manquées à rattraper :');
    for (const t of toCatchUp) {
      lines.push(`- ${formatShortDate(t.date)} ${t.start} : ${name(t)} (${PASS_LABELS[t.pass]}, pour « ${deadlineById.get(t.deadlineId)?.title ?? '?'} »)`);
    }
  }

  // 3. Chapters never or long not reviewed.
  const stale = sortChapters(data.chapters).filter((c) => !c.lastReviewedAt || daysBetween(c.lastReviewedAt, today) >= STALE_DAYS);
  if (stale.length > 0) {
    lines.push('', `Chapitres jamais révisés ou pas depuis ${STALE_DAYS} jours :`);
    for (const c of stale) {
      const when = c.lastReviewedAt ? `dernière révision le ${c.lastReviewedAt}` : 'jamais révisé';
      lines.push(`- ${c.id} : ${chapterLabel(c)} (${subjectName.get(c.subjectId) ?? c.subjectId}, ${STATUS_LABELS[c.status].toLowerCase()}, ${when})`);
    }
  }

  // 4. Preparation of the upcoming deadlines.
  if (upcoming.length > 0) {
    lines.push('', 'Préparation des prochaines échéances :');
    for (const d of upcoming.slice(0, 6)) lines.push(`- ${describePreparation(d, data, today)}`);
  }

  // 5. Plan of the coming days.
  const until = addDays(today, PLAN_DAYS);
  const coming = data.revisionTasks
    .filter((t) => !t.done && t.date >= today && t.date < until && !isMissedTask(t, today, now))
    .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
  lines.push('', `Mon planning des ${PLAN_DAYS} prochains jours :`);
  if (coming.length === 0) lines.push('- aucune séance prévue');
  const byDay = new Map<string, RevisionTask[]>();
  for (const t of coming) byDay.set(t.date, [...(byDay.get(t.date) ?? []), t]);
  for (const [date, tasks] of byDay) {
    lines.push(`- ${formatShortDate(date)} : ${tasks.map((t) => `${t.start}–${t.end} ${name(t)}`).join(' ; ')}`);
  }

  // 6. Last evening reviews.
  const journal = [...data.journal].filter((e) => e.date <= today && e.text.trim()).sort((a, b) => b.date.localeCompare(a.date)).slice(0, JOURNAL_ENTRIES);
  if (journal.length > 0) {
    lines.push('', 'Mes derniers bilans du soir :');
    for (const e of journal) {
      const text = e.text.trim().replace(/\s+/g, ' ');
      lines.push(`- ${e.date} : ${text.length > JOURNAL_CHARS ? `${text.slice(0, JOURNAL_CHARS - 1)}…` : text}`);
    }
  }
  return lines;
}

/** « DS 2 (Maths), J-5 (2026-12-14) : programme Ch3, Ch4 ; 1/2 chapitres maîtrisés ; 2/6 séances faites ». */
export function describePreparation(deadline: Deadline, data: AppData, today: string): string {
  const subject = data.subjects.find((s) => s.id === deadline.subjectId)?.name ?? deadline.subjectId;
  const days = daysBetween(today, deadline.date);
  const when = days === 0 ? "aujourd'hui" : days === 1 ? 'demain' : `J-${days}`;
  const readiness = deadlineReadiness(deadline, data.fiches, data.chapters);
  const program =
    readiness.unit === 'chapitre'
      ? `programme ${scopeChapters(deadline, data.chapters).map((c) => chapterLabel(c)).join(', ')}`
      : deadline.ficheIds.length > 0
        ? `${deadline.ficheIds.length} fiche${deadline.ficheIds.length > 1 ? 's' : ''} au programme`
        : 'toutes les fiches de la matière';
  const tasks = data.revisionTasks.filter((t) => t.deadlineId === deadline.id);
  const doneTasks = tasks.filter((t) => t.done).length;
  return (
    `${DEADLINE_TYPE_LABELS[deadline.type]} « ${deadline.title} » (${subject}), ${when} (${deadline.date}) : ${program} ; ` +
    // Agreement on the total: « 1/2 chapitres maîtrisés », « 0/6 séances faites ».
    `${readiness.mastered}/${readiness.total} ${readiness.unit}${readiness.total > 1 ? 's' : ''} maîtrisé${readiness.unit === 'fiche' ? 'e' : ''}${readiness.total > 1 ? 's' : ''} ; ` +
    `${doneTasks}/${tasks.length} séance${tasks.length > 1 ? 's' : ''} faite${tasks.length > 1 ? 's' : ''}`
  );
}

export type CoachQuestion = 'ce-soir' | 'semaine' | 'prochain-ds';

export const COACH_QUESTIONS: Record<CoachQuestion, string> = {
  'ce-soir': 'Que réviser ce soir ?',
  semaine: 'Bilan de la semaine',
  'prochain-ds': 'Préparer la prochaine échéance',
};

function question(kind: CoachQuestion, data: AppData, today: string): string {
  const next = splitDeadlines(data.deadlines, today).upcoming[0];
  switch (kind) {
    case 'ce-soir':
      return [
        'Avec ce contexte, dis-moi quoi réviser ce soir, dans quel ordre et combien de temps, en tenant compte de mon planning,',
        'de mes séances manquées et de mes prochaines échéances. Donne-moi 3 questions ou exercices courts pour vérifier.',
        'Si un statut de chapitre ou de fiche devrait changer, propose-le à la fin dans un bloc json d’import ; sinon, pas de bloc.',
      ].join('\n');
    case 'semaine':
      return [
        'Fais le bilan de ma semaine de révision : ce qui va, ce qui coince (séances manquées, chapitres jamais revus avant',
        'une échéance, matières délaissées) et 3 conseils concrets pour la semaine prochaine.',
        'Termine par un bloc json d’import seulement si des changements sont utiles (statuts, programme d’une échéance).',
      ].join('\n');
    case 'prochain-ds':
      return [
        next
          ? `Aide-moi à préparer « ${next.title} » (${next.date}) : priorités selon mes statuts, points du cours à revoir,`
          : 'Je n’ai pas d’échéance à venir : aide-moi à organiser mes révisions des prochaines semaines :',
        'exercices types corrigés, et un plan jour par jour jusqu’à l’échéance qui respecte mon planning.',
        'Si le programme ou un statut doit changer, donne à la fin un bloc json d’import ; sinon, pas de bloc.',
      ].join('\n');
  }
}

/** Everything to paste in the Claude project: ids, activity and the question. */
export function buildCoachRequest(kind: CoachQuestion, data: AppData, today: string, now?: string): string {
  return [buildChatContext(data, today), '', ...buildActivityReport(data, today, now), '', question(kind, data, today)].join('\n');
}
