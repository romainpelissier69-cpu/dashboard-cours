// « Demander conseil à Claude » (V2.1, reworked in P2-M17): a report of the revision activity, added to the context,
// with a ready-made question. Revising is checking fiches and chapters: the report counts those checks and lists the
// program of the next DS, with no planned session or time of day. Since P2-M18 it also sums the time measured by the
// timer (durations only). Pure: the text is copied by the user and pasted in the Claude project (no network).
import { addDays, daysBetween, startOfWeek } from '../../lib/dates';
import type { Deadline } from '../../lib/schemas';
import { deadlineReadiness } from '../../lib/stats';
import type { AppData } from '../../store/data';
import { countKnown } from '../cards/cardScope';
import { countCards } from '../cards/cardsText';
import { withStatuses } from '../cards/ficheStatus';
import { chapterLabel, sortChapters } from '../chapters/chapters';
import { DEADLINE_TYPE_LABELS, splitDeadlines } from '../deadlines/deadlines';
import { autoProgramRule, emptyAutoText, isManualProgram, preparationProgram } from '../deadlines/program';
import { STATUS_LABELS } from '../fiches/fiches';
import { chapterLevelPhrase, kindOfSubject, levelText, READY_LEVEL } from '../mastery/mastery';
import { countLabel, isReviewedOn, planningExams, reviewCount, reviewDays, type RevisionUnit } from '../revisions/revisions';
import { formatDuration, minutesBySubject, minutesByType, sessionTargetLabel, STUDY_TYPE_LABELS, totalMinutes } from '../study/study';
import { buildChatContext } from './chatContext';

/** Days of history in the report. */
export const HISTORY_DAYS = 14;
/** A chapter not reviewed for this many days is reported as stale. */
export const STALE_DAYS = 14;
/** Fiches or chapters listed as the most worked on (timed). */
export const TOP_TARGETS = 5;
/** Fiches listed as the ones whose flashcards are missed the most. */
export const TOP_MISSED = 3;
/** Practice exams listed (the most recent ones), and the maximum length of their note. */
export const PRACTICE_ENTRIES = 5;
export const PRACTICE_NOTE_CHARS = 300;
/** Journal entries (bilan du soir) quoted, and their maximum length. */
export const JOURNAL_ENTRIES = 3;
export const JOURNAL_CHARS = 500;

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

function whenLabel(deadline: Deadline, today: string): string {
  const days = daysBetween(today, deadline.date);
  const when = days === 0 ? "aujourd'hui" : days === 1 ? 'demain' : `J-${days}`;
  return `${when} (${deadline.date})`;
}

/** Lines describing what was checked, what is on the program of the next DS, what is stale and what comes next. */
export function buildActivityReport(raw: AppData, today: string): string[] {
  const data = withStatuses(raw);
  const subjectName = new Map(data.subjects.map((s) => [s.id, s.name]));
  const lines: string[] = [];

  // 1. Fiches and chapters checked as revised over the last days.
  const since = addDays(today, -HISTORY_DAYS);
  const units = [
    ...data.fiches.map((item) => ({ kind: 'fiche' as const, item, title: item.title })),
    ...data.chapters.map((item) => ({ kind: 'chapter' as const, item, title: chapterLabel(item) })),
  ].map((unit) => ({ ...unit, checks: reviewDays(unit.item).filter((day) => day >= since && day <= today).length }));
  const checked = units.filter((unit) => unit.checks > 0);
  const totalChecks = checked.reduce((sum, unit) => sum + unit.checks, 0);
  lines.push(`Mes révisions des ${HISTORY_DAYS} derniers jours :`);
  if (checked.length === 0) lines.push('- aucune fiche ni aucun chapitre coché sur cette période');
  else {
    const countOf = (list: typeof checked) =>
      `${plural(list.filter((u) => u.kind === 'fiche').length, 'fiche')}, ${plural(list.filter((u) => u.kind === 'chapter').length, 'chapitre')}`;
    lines.push(`- ${plural(totalChecks, 'coche')} sur ${plural(checked.length, 'élément')} (${countOf(checked)})`);
    const bySubject = new Map<string, typeof checked>();
    for (const unit of checked) {
      const name = subjectName.get(unit.item.subjectId) ?? unit.item.subjectId;
      bySubject.set(name, [...(bySubject.get(name) ?? []), unit]);
    }
    for (const [subject, list] of [...bySubject].sort(([a], [b]) => a.localeCompare(b, 'fr'))) {
      lines.push(`- ${subject} : ${plural(list.reduce((sum, u) => sum + u.checks, 0), 'coche')} (${countOf(list)})`);
    }
  }
  const checkedToday = units.filter((unit) => isReviewedOn(unit.item, today));
  if (checkedToday.length > 0) lines.push(`- cochées aujourd’hui : ${checkedToday.map((unit) => unit.title).join(', ')}`);
  lines.push(...cardsReport(data, today));

  // 1bis. Time measured by the timer (P2-M18): durations only, never a time of day.
  lines.push('', ...timedReport(data, today));

  // 1ter. Practice exams (P2-M19): level and note, never a time of day.
  const practices = practiceReport(data, today);
  if (practices.length > 0) lines.push('', ...practices);

  // 2. Program of the next two DS.
  const exams = planningExams(data, today);
  if (exams.length > 0) {
    lines.push('', 'Programme des prochains DS :');
    for (const { deadline, program: source, units: program, needsProgram } of exams) {
      const header = `- ${DEADLINE_TYPE_LABELS[deadline.type]} « ${deadline.title} » (${subjectName.get(deadline.subjectId) ?? deadline.subjectId}), ${whenLabel(deadline, today)} :`;
      if (needsProgram) lines.push(`${header} programme à préciser`);
      else if (source.empty) lines.push(`${header} ${lowerFirst(emptyAutoText(deadline, source))}`);
      else {
        lines.push(header);
        for (const unit of program) {
          const last = unit.lastReviewedAt ? `, dernière révision le ${unit.lastReviewedAt}` : '';
          lines.push(`  - ${unit.id} : ${unit.title} (${unitState(unit, data)}, ${countLabel(unit.count, unit.kind === 'fiche')}${last})`);
        }
      }
    }
  }

  // 3. Chapters never or long not reviewed.
  const stale = sortChapters(data.chapters).filter((c) => !c.lastReviewedAt || daysBetween(c.lastReviewedAt, today) >= STALE_DAYS);
  if (stale.length > 0) {
    lines.push('', `Chapitres jamais révisés ou pas depuis ${STALE_DAYS} jours :`);
    for (const c of stale) {
      const when = c.lastReviewedAt ? `dernière révision le ${c.lastReviewedAt}` : 'jamais révisé';
      lines.push(
        `- ${c.id} : ${chapterLabel(c)} (${subjectName.get(c.subjectId) ?? c.subjectId}, ${chapterLevelPhrase(c, data)}, ${when})`,
      );
    }
  }

  // 4. Preparation of the upcoming deadlines.
  const upcoming = splitDeadlines(data.deadlines, today).upcoming;
  if (upcoming.length > 0) {
    lines.push('', 'Préparation des prochaines échéances :');
    for (const d of upcoming.slice(0, 6)) lines.push(`- ${describePreparation(d, data, today)}`);
  }

  // 5. Last evening reviews.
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

/** Flashcards in two lines at most (P2-M28): how many were seen and known lately, and the fiches missed the most. */
export function cardsReport(data: Pick<AppData, 'cards' | 'fiches'>, today: string): string[] {
  const cards = data.cards.filter((card) => !card.suspended);
  if (cards.length === 0) return [];
  const since = addDays(today, -HISTORY_DAYS);
  const seen = cards.filter(({ review }) => review && review.lastOn >= since && review.lastOn <= today);
  const { known } = countKnown(seen);
  const lines = [
    seen.length === 0
      ? `- flashcards : aucune carte vue (${countCards(cards.length)} en tout)`
      : `- flashcards : ${countCards(seen.length)} vue${seen.length > 1 ? 's' : ''}, dont ${known} sue${known > 1 ? 's' : ''} (${Math.round((known * 100) / seen.length)} %)`,
  ];
  const missed = data.fiches
    .map((fiche) => ({ fiche, count: cards.reduce((sum, card) => sum + (card.ficheId === fiche.id ? (card.review?.lapses ?? 0) : 0), 0) }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count || a.fiche.title.localeCompare(b.fiche.title, 'fr'))
    .slice(0, TOP_MISSED);
  if (missed.length > 0) lines.push(`- fiches aux cartes les plus ratées : ${missed.map(({ fiche, count }) => `${fiche.id} : ${fiche.title} (${count} fois)`).join(' ; ')}`);
  return lines;
}

/** Where the user stands on a unit: the status of a fiche (« à revoir »), the level alone for a chapter (P2-M27). */
export function unitState(unit: RevisionUnit, data: AppData): string {
  if (unit.kind === 'fiche') return STATUS_LABELS[unit.status ?? 'a_revoir'].toLowerCase();
  const chapter = data.chapters.find((c) => c.id === unit.id);
  return chapter ? chapterLevelPhrase(chapter, data) : 'niveau non évalué';
}

/** « Mes derniers entraînements »: the most recent practice exams with their level and note (lines empty when none). */
export function practiceReport(data: AppData, today: string): string[] {
  const exams = data.studySessions
    .filter((s) => s.type === 'entrainement' && s.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date) || b.start.localeCompare(a.start) || a.id.localeCompare(b.id))
    .slice(0, PRACTICE_ENTRIES);
  if (exams.length === 0) return [];
  const lines = ['Mes derniers entraînements (sujets faits) :'];
  for (const exam of exams) {
    const subject = data.subjects.find((s) => s.id === exam.subjectId)?.name ?? exam.subjectId;
    const target = sessionTargetLabel(exam, data);
    const kind = kindOfSubject(exam.subjectId, data.subjects);
    const rating = exam.level !== undefined ? levelText(kind, exam.level).replace(/^N/, 'n') : 'pas noté';
    const note = exam.note?.trim().replace(/\s+/g, ' ');
    const shortNote = note ? (note.length > PRACTICE_NOTE_CHARS ? `${note.slice(0, PRACTICE_NOTE_CHARS - 1)}…` : note) : undefined;
    lines.push(`- ${exam.date} : ${subject}${target ? ` (${target})` : ''}, ${formatDuration(exam.durationMin)}, ${rating}${shortNote ? `, note : « ${shortNote} »` : ''}`);
  }
  return lines;
}

/** « Temps chronométré » section of the report: totals per subject, type, week and fiche or chapter. */
export function timedReport(data: AppData, today: string): string[] {
  const since = addDays(today, -HISTORY_DAYS);
  const sessions = data.studySessions.filter((s) => s.date >= since && s.date <= today);
  const lines = [`Mon temps chronométré des ${HISTORY_DAYS} derniers jours :`];
  if (sessions.length === 0) return [...lines, '- aucun temps chronométré sur cette période'];
  const days = new Set(sessions.map((s) => s.date)).size;
  lines.push(`- ${formatDuration(totalMinutes(sessions))} sur ${plural(days, 'jour')} (${plural(sessions.length, 'session')})`);
  const subjectName = (id: string) => data.subjects.find((s) => s.id === id)?.name ?? id;
  lines.push(`- par matière : ${minutesBySubject(sessions, since, today).map((m) => `${subjectName(m.subjectId)} ${formatDuration(m.minutes)}`).join(', ')}`);
  lines.push(`- par type : ${minutesByType(sessions).map((t) => `${STUDY_TYPE_LABELS[t.type].toLowerCase()} ${formatDuration(t.minutes)}`).join(', ')}`);
  const monday = startOfWeek(today);
  const thisWeek = totalMinutes(data.studySessions.filter((s) => s.date >= monday && s.date <= today));
  const lastWeek = totalMinutes(data.studySessions.filter((s) => s.date >= addDays(monday, -7) && s.date < monday));
  lines.push(`- cette semaine : ${formatDuration(thisWeek)} (semaine dernière : ${formatDuration(lastWeek)})`);
  lines.push(`- aujourd’hui : ${formatDuration(totalMinutes(sessions.filter((s) => s.date === today)))}`);
  const byTarget = new Map<string, { label: string; minutes: number }>();
  for (const s of sessions) {
    const id = s.ficheId ?? s.chapterId;
    const label = sessionTargetLabel(s, data);
    if (!id || !label) continue;
    const entry = byTarget.get(id) ?? { label: `${id} : ${label}`, minutes: 0 };
    entry.minutes += s.durationMin;
    byTarget.set(id, entry);
  }
  const top = [...byTarget.values()].sort((a, b) => b.minutes - a.minutes || a.label.localeCompare(b.label, 'fr')).slice(0, TOP_TARGETS);
  if (top.length > 0) lines.push(`- fiches et chapitres les plus travaillés : ${top.map((t) => `${t.label} (${formatDuration(t.minutes)})`).join(' ; ')}`);
  return lines;
}

/** « DS 2 (Maths), J-5 (2026-12-14) : programme Ch3, Ch4 ; 1/2 chapitres au niveau 3 ou plus ; 2/2 chapitres révisés au moins une fois ». */
export function describePreparation(deadline: Deadline, raw: AppData, today: string): string {
  const data = withStatuses(raw);
  const subject = data.subjects.find((s) => s.id === deadline.subjectId)?.name ?? deadline.subjectId;
  const start = `${DEADLINE_TYPE_LABELS[deadline.type]} « ${deadline.title} » (${subject}), ${whenLabel(deadline, today)} : `;
  const scope = preparationProgram(deadline, data, today);
  if (scope.source === 'auto' && scope.empty) return `${start}programme automatique (${autoProgramRule(scope, today)}) : ${lowerFirst(emptyAutoText(deadline, scope))}`;
  const readiness = deadlineReadiness(deadline, data, today);
  const items = scope.unit === 'chapitre' ? scope.chapters : scope.fiches;
  const list = scope.unit === 'chapitre' ? scope.chapters.map((c) => chapterLabel(c)).join(', ') : plural(scope.fiches.length, 'fiche');
  const program =
    scope.source === 'auto'
      ? `programme automatique (${autoProgramRule(scope, today)}) : ${list}`
      : scope.unit === 'chapitre'
        ? `programme ${list}`
        : isManualProgram(deadline)
          ? `${list} au programme`
          : 'toutes les fiches de la matière';
  const revised = items.filter((item) => reviewCount(item) > 0).length;
  const feminine = readiness.unit === 'fiche';
  const agree = (word: string) => `${word}${feminine ? 'e' : ''}${readiness.total > 1 ? 's' : ''}`;
  return (
    `${start}${program} ; ` +
    // Agreement on the total: « 1/2 fiches maîtrisées », « 0/6 fiches révisées au moins une fois ».
    `${readiness.ready}/${readiness.total} ${readiness.unit}${readiness.total > 1 ? 's' : ''} ${feminine ? agree('maîtrisé') : `au niveau ${READY_LEVEL} ou plus`} ; ` +
    `${revised}/${readiness.total} ${readiness.unit}${readiness.total > 1 ? 's' : ''} ${agree('révisé')} au moins une fois`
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
        'Avec ce contexte, dis-moi quelles fiches ou quels chapitres cocher ce soir et dans quel ordre, sans horaires,',
        'en tenant compte du programme de mes prochains DS et de ce que j’ai déjà révisé. Donne-moi 3 questions ou exercices courts pour vérifier.',
        'Si le statut d’une fiche sans cartes devrait changer, propose-le à la fin dans un bloc json d’import ; sinon, pas de bloc. Le niveau d’un chapitre, c’est moi qui le règle dans l’app.',
      ].join('\n');
    case 'semaine':
      return [
        'Fais le bilan de ma semaine de révision : ce qui va, ce qui coince (fiches pas cochées, chapitres jamais revus avant',
        'une échéance, matières délaissées, temps chronométré mal réparti) et 3 conseils concrets pour la semaine prochaine.',
        'Termine par un bloc json d’import seulement si des changements sont utiles (statut d’une fiche sans cartes, programme d’une échéance).',
      ].join('\n');
    case 'prochain-ds':
      return [
        next
          ? `Aide-moi à préparer « ${next.title} » (${next.date}) : priorités selon mes niveaux et mes statuts de fiches, points du cours à revoir,`
          : 'Je n’ai pas d’échéance à venir : aide-moi à organiser mes révisions des prochaines semaines :',
        'exercices types corrigés, et l’ordre dans lequel cocher mes fiches jusqu’à l’échéance (sans horaires fixes).',
        'Si le programme ou le statut d’une fiche sans cartes doit changer, donne à la fin un bloc json d’import ; sinon, pas de bloc.',
      ].join('\n');
  }
}

/** Everything to paste in the Claude project: ids, activity and the question. */
export function buildCoachRequest(kind: CoachQuestion, data: AppData, today: string): string {
  return [buildChatContext(data, today), '', ...buildActivityReport(data, today), '', question(kind, data, today)].join('\n');
}
