// What Claude reads and writes through the connector (P2-M24, conception §5.6 and §6.3). Pure functions on
// `AppData`, shared with the app: the connector reuses the app's own context, report, import rules and
// checks instead of copies of them. Nothing here talks to the network (see connectorTools.ts).
import type { z } from 'zod';
import { HABIT_MOMENTS, MAX_CARD_STEP, type CalendarEvent, type Chapter, type Copy, type Fiche, type Flashcard } from '../../lib/schemas';
import { COLLECTION_KEYS, TRACKING_KEYS, type AppData, type CollectionKey } from '../../store/data';
import { journalId } from '../../store/operations';
import { cardCountSuffix, countCards } from '../cards/cardsText';
import { ficheStatus, statusSource, withStatuses } from '../cards/ficheStatus';
import { chapterLabel, sortChapters } from '../chapters/chapters';
import { DEADLINE_TYPE_LABELS, EXAM_TYPES, splitDeadlines } from '../deadlines/deadlines';
import { STATUS_LABELS } from '../fiches/fiches';
import { COPY_KIND_LABELS, formatGrade, sortCopies } from '../copies/copies';
import { chapterLevelPhrase } from '../mastery/mastery';
import { addDays, daysBetween, formatLongDate, weekParity } from '../../lib/dates';
import { homeworkDue } from '../agenda/homework';
import { describePreparation, timedReport, unitState } from '../importer/coach';
import { countLabel, examProgram, isReviewedOn, reviewDays, todayRevisions } from '../revisions/revisions';
import { HABIT_MOMENT_LABELS } from '../habits/labels';
import { holidayOn, type OccurrenceContext } from '../schedule/schedule';
import { lessonsOn, nextSchoolDay } from '../schedule/schoolDays';
import { formatDuration, sessionLine, sessionsOn, totalMinutes } from '../study/study';
import {
  applyImport,
  checkReferences,
  formatImportIssues,
  IMPORT_FORMAT,
  IMPORT_VERSION,
  importPayloadSchema,
  MAX_IMPORT_BYTES,
  previewItems,
  stableStringify,
  type ImportPayload,
} from '../importer/importFormat';

/** Today in Paris (`YYYY-MM-DD`), whatever the time zone of the server (the connector runs in UTC). */
export function parisToday(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Collections Claude can list and read one by one. */
export const READABLE_COLLECTIONS = [
  'subjects',
  'teachers',
  'studentProfiles',
  'chapters',
  'fiches',
  'cards',
  'deadlines',
  'copies',
  'events',
  'journal',
  'studySessions',
  'holidays',
  // P2-M30: read only.
  'habits',
  'habitDays',
] as const satisfies readonly CollectionKey[];
export type ReadableCollection = (typeof READABLE_COLLECTIONS)[number];

export function isReadableCollection(value: unknown): value is ReadableCollection {
  return typeof value === 'string' && (READABLE_COLLECTIONS as readonly string[]).includes(value);
}

/** Most lines returned by {@link listItems} (Claude filters by subject beyond that). */
export const LIST_LIMIT = 200;

const subjectNameOf = (data: AppData) => {
  const names = new Map(data.subjects.map((s) => [s.id, s.name]));
  return (id: string | undefined) => (id ? (names.get(id) ?? id) : '');
};

function cut(text: string, max: number): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

/** Where a flashcard stands (P2-M28), in words for Claude. */
function cardState({ suspended, review }: Flashcard): string {
  if (suspended) return 'mise de côté';
  if (!review) return 'jamais vue';
  return `étape ${review.step} sur ${MAX_CARD_STEP}${review.lapses > 0 ? `, ratée ${review.lapses} fois` : ''}`;
}

const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id, 'fr', { numeric: true });

/** « - carte-japon-01 : Capitale du Japon ? → Tokyo. (jamais vue) » */
const cardLine = (card: Flashcard, origin = '') => `- ${card.id} : ${cut(card.front, 120)} → ${cut(card.back, 120)} (${origin}${cardState(card)})`;

/** One line per item of a collection (id first, as Claude must reuse it), optionally for one subject. */
export function listItems(raw: AppData, collection: ReadableCollection, subjectId?: string): string[] {
  const data = withStatuses(raw);
  const subject = subjectNameOf(data);
  const ofSubject = <T extends { subjectId?: string }>(items: readonly T[]) => (subjectId ? items.filter((i) => i.subjectId === subjectId) : [...items]);
  const cardCount = cardCountSuffix(data.cards);
  let lines: string[];
  switch (collection) {
    case 'subjects':
      lines = [...data.subjects].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map((s) => `- ${s.id} : ${s.name} (coef. ${s.coef})`);
      break;
    case 'teachers':
      lines = ofSubject(data.teachers).map((t) => `- ${t.id} : ${t.name} (${subject(t.subjectId)}, mis à jour le ${t.updatedAt})`);
      break;
    case 'studentProfiles':
      lines = ofSubject(data.studentProfiles).map(
        (p) => `- ${p.id} : Mon profil en ${subject(p.subjectId)} (${p.strengths.length} points forts, ${p.weaknesses.length} points faibles, mis à jour le ${p.updatedAt})`,
      );
      break;
    case 'chapters':
      lines = sortChapters(ofSubject(data.chapters)).map(
        (c) => `- ${c.id} : ${chapterLabel(c)} (${subject(c.subjectId)}, ${chapterLevelPhrase(c, data)})`,
      );
      break;
    case 'fiches':
      lines = ofSubject(data.fiches)
        .sort((a, b) => b.courseDate.localeCompare(a.courseDate) || a.id.localeCompare(b.id))
        .map(
          (f) =>
            `- ${f.id} : ${f.title} (${subject(f.subjectId)}, cours du ${f.courseDate}, ${STATUS_LABELS[f.status].toLowerCase()}` +
            `${f.chapterId ? `, chapitre ${f.chapterId}` : ''}${cardCount(f.id)})`,
        );
      break;
    case 'cards': {
      const origin = (c: Flashcard) => (c.ficheId !== undefined ? `fiche ${c.ficheId}` : `chapitre ${c.chapterId}`);
      lines = ofSubject(data.cards)
        .sort((a, b) => origin(a).localeCompare(origin(b)) || byId(a, b))
        .map((c) => cardLine(c, `${subject(c.subjectId)}, ${origin(c)}, `));
      break;
    }
    case 'deadlines':
      lines = ofSubject(data.deadlines)
        .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
        .map((d) => `- ${d.id} : ${DEADLINE_TYPE_LABELS[d.type]} « ${d.title} » (${subject(d.subjectId)}, ${d.date})`);
      break;
    case 'copies':
      lines = sortCopies(ofSubject(data.copies)).map(
        (c) =>
          `- ${c.id} : ${c.title} (${COPY_KIND_LABELS[c.kind].toLowerCase()}, ${subject(c.subjectId)}, ${c.date}, ` +
          `${c.grade ? formatGrade(c.grade) : 'pas de note'}, ${c.files?.length ?? 0} fichier${(c.files?.length ?? 0) > 1 ? 's' : ''})`,
      );
      break;
    case 'events':
      lines = ofSubject(data.events)
        .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id))
        .map((e) => `- ${e.id} : ${e.title} (${e.date}${e.subjectId ? `, ${subject(e.subjectId)}` : ''})`);
      break;
    case 'journal':
      lines = [...data.journal].sort((a, b) => b.date.localeCompare(a.date)).map((j) => `- ${j.id} : ${j.date} — ${cut(j.text, 120)}`);
      break;
    case 'studySessions':
      lines = ofSubject(data.studySessions)
        .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id))
        .map((s) => `- ${s.id} : ${s.date}, ${subject(s.subjectId)}, ${s.durationMin} min (${s.type})`);
      break;
    case 'holidays':
      lines = [...data.holidays].sort((a, b) => a.start.localeCompare(b.start)).map((h) => `- ${h.id} : ${h.label} (${h.start} → ${h.end})`);
      break;
    case 'habits':
      lines = [...data.habits]
        .sort((a, b) => HABIT_MOMENTS.indexOf(a.moment) - HABIT_MOMENTS.indexOf(b.moment) || a.order - b.order || a.id.localeCompare(b.id))
        .map((h) => {
          const about = [HABIT_MOMENT_LABELS[h.moment].toLowerCase(), h.auto ? 'se coche seule' : '', h.bonus ? 'bonus' : '', `depuis le ${h.from}`, h.until ? `jusqu’au ${h.until}` : ''];
          return `- ${h.id} : ${h.name} (${about.filter(Boolean).join(', ')})`;
        });
      break;
    case 'habitDays': {
      const names = new Map(data.habits.map((h) => [h.id, h.name]));
      const list = (ids: readonly string[]) => ids.map((id) => names.get(id) ?? id).join(', ');
      // Only the checks made by hand are stored: what checks itself comes from private data and stays in the app.
      lines = [...data.habitDays]
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((d) => `- ${d.id} : ${d.date}, cochées à la main : ${list(d.done) || 'aucune'}${d.skipped ? ` ; pas ce jour-là : ${list(d.skipped)}` : ''}`);
      break;
    }
  }
  if (lines.length === 0) return ['(aucun élément)'];
  if (lines.length > LIST_LIMIT) {
    const how = collection === 'cards' ? 'précise une matière (subject_id), ou lis une fiche avec get_item : ses cartes y sont toutes' : 'précise une matière (subject_id)';
    return [...lines.slice(0, LIST_LIMIT), `… et ${lines.length - LIST_LIMIT} autres : ${how}.`];
  }
  return lines;
}

/** A copy as Claude reads it: everything but its files, which are listed apart (never their path). */
export function copyForClaude(copy: Copy): { item: Omit<Copy, 'files' | 'anonymized'>; files: string[] } {
  const { files, anonymized: _anonymized, ...item } = copy;
  void _anonymized;
  return {
    item,
    files: (files ?? []).map((f, index) => `${index + 1}. ${f.name} (${f.type === 'application/pdf' ? 'PDF' : 'photo'}, ${Math.max(1, Math.round(f.size / 1024))} Ko)`),
  };
}

/** The flashcards of a fiche, or of a chapter alone, after its content: Claude adds to them without writing one twice. */
function ownCards(data: AppData, collection: ReadableCollection, id: string): string {
  if (collection !== 'fiches' && collection !== 'chapters') return '';
  const cards = data.cards.filter((card) => (collection === 'fiches' ? card.ficheId : card.chapterId) === id).sort(byId);
  if (cards.length === 0) return '';
  const title = collection === 'fiches' ? 'Cartes de cette fiche' : 'Cartes de ce chapitre, sans fiche';
  const lines = [`${title} (${cards.length}), à ne pas réécrire en double ni renuméroter :`, ...cards.map((card) => cardLine(card))];
  const fiche = collection === 'fiches' ? data.fiches.find((f) => f.id === id) : undefined;
  if (fiche && statusSource(id, data.cards) !== 'manual') {
    lines.push('', `Statut dans l’app : ${STATUS_LABELS[ficheStatus(fiche, data.cards)].toLowerCase()}. Il suit les cartes : le champ "status" ne se change plus.`);
  }
  return `\n\n${lines.join('\n')}`;
}

/**
 * The full content of one item, as JSON in the import format (so Claude can change it and write it back),
 * or null when there is no such item. A copy comes without its files (listed apart), a flashcard without its
 * progress, and a fiche is followed by its flashcards.
 */
export function getItem(data: AppData, collection: ReadableCollection, id: string): string | null {
  const item = (data[collection] as readonly { id: string }[]).find((i) => i.id === id);
  if (!item) return null;
  if (collection === 'copies') {
    const { item: copy, files } = copyForClaude(item as Copy);
    const filesText = files.length
      ? `\n\nFichiers de cette copie (lisibles avec get_copy_files, par leur numéro) :\n${files.join('\n')}`
      : '\n\nAucun fichier (photo ou PDF) pour cette copie.';
    return `${JSON.stringify({ copies: [copy] }, null, 2)}${filesText}`;
  }
  if (collection === 'cards') {
    const card = item as Flashcard;
    return `${JSON.stringify({ cards: [withoutCardState(card)] }, null, 2)}\n\nAvancement (il ne change que dans l’app) : ${cardState(card)}.`;
  }
  return `${JSON.stringify({ [collection]: [item] }, null, 2)}${ownCards(data, collection, id)}`;
}

/** What Claude reads and writes of a flashcard: never its progress, nor whether Romain set it aside. */
function withoutCardState<T extends object>(card: T): Omit<T, 'review' | 'suspended'> {
  const { review: _review, suspended: _suspended, ...rest } = card as T & { review?: unknown; suspended?: unknown };
  void _review;
  void _suspended;
  return rest;
}

/** Upcoming deadlines (and those of the last `pastDays` days), with their program and preparation. */
export function deadlinesReport(data: AppData, today: string, pastDays = 0): string[] {
  const { upcoming, past } = splitDeadlines(data.deadlines, today);
  const lines = ['Échéances à venir (les plus proches d’abord) :'];
  if (upcoming.length === 0) lines.push('- (aucune)');
  for (const d of upcoming) lines.push(`- ${d.id} : ${describePreparation(d, data, today)}`);
  if (pastDays > 0) {
    const since = addDays(today, -pastDays);
    const recent = past.filter((d) => d.date >= since).sort((a, b) => b.date.localeCompare(a.date));
    lines.push('', `Échéances passées des ${pastDays} derniers jours :`);
    if (recent.length === 0) lines.push('- (aucune)');
    for (const d of recent) lines.push(`- ${d.id} : ${DEADLINE_TYPE_LABELS[d.type]} « ${d.title} » (${subjectNameOf(data)(d.subjectId)}, ${d.date})`);
  }
  return lines;
}

/** « Temps révisé » : the timed report of the activity card (durations only, never a time of day). */
export function studyTimeReport(data: AppData, today: string): string[] {
  return timedReport(data, today);
}

// ——— Evening review (P2-M25) ———————————————————————————————————————————————————————————

/** DS and evaluations shown in the evening review: those of the next days (today included). */
export const EVENING_EXAM_DAYS = 7;
/** Homework questions asked at most (the rest is listed above them). */
export const EVENING_HOMEWORK_QUESTIONS = 5;
const EVENING_TYPES = [...EXAM_TYPES, 'evaluation'];

function occurrenceContext(data: AppData): OccurrenceContext {
  return {
    busySlots: data.busySlots,
    slotExceptions: data.slotExceptions,
    holidays: data.holidays,
    referenceEvenWeek: data.settings.referenceEvenWeek,
    parityByWeekNumber: data.settings.parityByWeekNumber,
  };
}

function dayWord(date: string, today: string): string {
  const days = daysBetween(today, date);
  if (days === 0) return 'aujourd’hui';
  if (days === 1) return 'demain';
  return `J-${days}`;
}

/**
 * « Bilan du soir » for Claude: today's lessons (week parity, holidays, exceptions), homework for the next school day
 * and late, DS and evaluations of the next 7 days with their program, fiches and chapters checked today and those of
 * « Révisions du jour » still to check, time measured today, whether today's journal exists, and the short
 * questions to ask Romain. Read only; the same app functions as the screens.
 */
export function eveningReview(raw: AppData, today: string): string[] {
  const data = withStatuses(raw);
  const subject = subjectNameOf(data);
  const ctx = occurrenceContext(data);
  const lines = [`Bilan du soir du ${formatLongDate(today)} (${today}).`];

  const holiday = holidayOn(today, data.holidays);
  if (holiday) {
    lines.push(
      `Vacances : « ${holiday.label} » (du ${holiday.start} au ${holiday.end}). Pas de cours aujourd’hui : rien à faire ce soir.`,
      '',
      'Questions à poser à Romain : aucune. Dis-lui seulement « Vacances : rien à faire ce soir. » et n’écris rien.',
    );
    return lines;
  }

  // 1. Today's lessons.
  const lessons = lessonsOn(today, ctx);
  const usesParity = data.busySlots.some((s) => s.kind === 'cours' && s.weeks);
  const parity = usesParity ? ` (semaine ${weekParity(today, ctx.referenceEvenWeek, ctx.parityByWeekNumber)})` : '';
  lines.push('');
  if (lessons.length === 0) lines.push(`Cours du jour${parity} : aucun dans l’emploi du temps.`);
  else {
    lines.push(`Cours du jour${parity} :`);
    for (const o of lessons) {
      const name = o.slot.subjectId ? `${subject(o.slot.subjectId)} (${o.slot.subjectId})` : o.label;
      lines.push(`- ${o.start}–${o.end} ${name}${o.overridden ? ', horaires changés aujourd’hui' : ''}`);
    }
  }

  // 2. Homework: due by the next school day, and still to do from today or before.
  const nextDay = nextSchoolDay(today, ctx);
  const dueSoon: CalendarEvent[] = [];
  for (let date = addDays(today, 1); date <= nextDay; date = addDays(date, 1)) dueSoon.push(...homeworkDue(data.events, date).due);
  const { late } = homeworkDue(data.events, addDays(today, 1));
  const homeworkLine = (e: CalendarEvent, withDate: boolean) =>
    `- ${e.id} : « ${e.title} »${e.subjectId ? ` (${subject(e.subjectId)})` : ''}${withDate ? `, pour le ${e.date}` : ''}, ${e.done ? 'fait' : 'à faire'}`;
  const nextLabel = nextDay === addDays(today, 1) ? `demain, ${formatLongDate(nextDay)}` : `le prochain jour de cours, ${formatLongDate(nextDay)}`;
  lines.push('', `Devoirs pour ${nextLabel} (${nextDay}) :`);
  if (dueSoon.length === 0) lines.push('- (aucun)');
  for (const e of dueSoon) lines.push(homeworkLine(e, nextDay !== addDays(today, 1)));
  lines.push('', 'Devoirs d’aujourd’hui ou en retard, pas cochés « fait » :');
  if (late.length === 0) lines.push('- (aucun)');
  for (const e of late) lines.push(homeworkLine(e, true));

  // 3. DS and evaluations of the next days, with their program.
  const until = addDays(today, EVENING_EXAM_DAYS);
  const exams = splitDeadlines(
    data.deadlines.filter((d) => EVENING_TYPES.includes(d.type) && d.date <= until),
    today,
  ).upcoming;
  lines.push('', `DS et évaluations des ${EVENING_EXAM_DAYS} prochains jours :`);
  if (exams.length === 0) lines.push('- (aucun)');
  for (const d of exams) {
    lines.push(`- ${d.id} : ${describePreparation(d, data, today)}`);
    const program = examProgram(d, data, today);
    if (program.needsProgram) lines.push('  - programme à préciser');
    for (const unit of program.units) {
      const last = unit.lastReviewedAt ? `, dernière révision le ${unit.lastReviewedAt}` : '';
      lines.push(`  - ${unit.id} : ${unit.title} (${unitState(unit, data)}, ${countLabel(unit.count, unit.kind === 'fiche')}${last}${unit.reviewedToday ? ', cochée aujourd’hui' : ''})`);
    }
  }

  // 4. Revisions: checked today, and « Révisions du jour » still to check.
  const checked = [
    ...data.fiches.filter((f) => isReviewedOn(f, today)).map((f) => `- fiche ${f.id} : ${f.title} (${subject(f.subjectId)})`),
    ...sortChapters(data.chapters.filter((c) => isReviewedOn(c, today))).map((c) => `- chapitre ${c.id} : ${chapterLabel(c)} (${subject(c.subjectId)})`),
  ];
  lines.push('', 'Fiches et chapitres cochés « révisé » aujourd’hui :', ...(checked.length ? checked : ['- (aucun)']));
  const todo = todayRevisions(data, today).items.filter((item) => !item.unit.reviewedToday);
  lines.push('', 'Révisions du jour encore à cocher (programme des 2 prochains DS, les moins maîtrisées d’abord) :');
  if (todo.length === 0) lines.push('- (aucune)');
  for (const { unit, deadline } of todo) {
    lines.push(
      `- ${unit.kind === 'fiche' ? 'fiche' : 'chapitre'} ${unit.id} : ${unit.title} (${subject(unit.subjectId)}, ${unitState(unit, data)}, ` +
        `${countLabel(unit.count, unit.kind === 'fiche')}) pour « ${deadline.title} » (${dayWord(deadline.date, today)})`,
    );
  }

  // 5. Time measured today (durations only).
  const sessions = sessionsOn(data.studySessions, today);
  const minutes = totalMinutes(sessions);
  if (sessions.length === 0) lines.push('', 'Temps chronométré aujourd’hui : aucun.');
  else {
    lines.push('', `Temps chronométré aujourd’hui : ${formatDuration(minutes)} (${sessions.length} session${sessions.length > 1 ? 's' : ''}) :`);
    for (const session of sessions) lines.push(`- ${session.id} : ${sessionLine(session, data)}`);
  }

  // 6. Today's journal.
  const journal = data.journal.find((entry) => entry.date === today && entry.text.trim());
  lines.push(
    '',
    journal
      ? `Bilan du soir (journal) d’aujourd’hui : déjà écrit (id ${journal.id}) : « ${cut(journal.text, 300)} »`
      : `Bilan du soir (journal) d’aujourd’hui : pas encore écrit (id à utiliser : ${journalId(today)}).`,
  );

  // 7. Questions to ask.
  const questions: string[] = [
    journal ? 'Ton bilan du soir est déjà écrit : veux-tu y ajouter quelque chose ?' : 'Comment s’est passée ta journée ? (je l’écris dans ton bilan du soir)',
  ];
  if (lessons.length > 0) {
    const names = [...new Set(lessons.map((o) => (o.slot.subjectId ? subject(o.slot.subjectId) : o.label)))];
    questions.push('Quels devoirs as-tu eus aujourd’hui ? Pour chacun : la matière et pour quand.');
    questions.push(`Qu’avez-vous vu en cours (${names.join(', ')}) ? Je peux compléter une fiche si tu le veux.`);
  }
  const unfinished = [...late, ...dueSoon.filter((e) => !e.done)];
  for (const e of unfinished.slice(0, EVENING_HOMEWORK_QUESTIONS)) {
    questions.push(`« ${e.title} »${e.subjectId ? ` (${subject(e.subjectId)})` : ''}, pour ${e.date < today ? `le ${e.date}, en retard` : dayWord(e.date, today) === 'aujourd’hui' ? 'aujourd’hui' : `le ${e.date}`} : c’est fait ?`);
  }
  if (unfinished.length > EVENING_HOMEWORK_QUESTIONS) questions.push(`Et les ${unfinished.length - EVENING_HOMEWORK_QUESTIONS} autres devoirs de la liste : faits ?`);
  for (const d of exams) {
    questions.push(
      d.date === today
        ? `Comment s’est passé « ${d.title} » (${subject(d.subjectId)}) aujourd’hui ?`
        : `« ${d.title} » (${subject(d.subjectId)}, ${dayWord(d.date, today)}) : qu’est-ce qui te pose encore problème ?`,
    );
  }
  if (todo.length > 0) {
    questions.push(`As-tu révisé aujourd’hui des fiches ou des chapitres pas encore cochés (par exemple : ${todo.slice(0, 3).map((t) => t.unit.title).join(', ')}) ? Je les coche.`);
  } else if (checked.length === 0) {
    questions.push('As-tu révisé une fiche ou un chapitre aujourd’hui ? Je le coche.');
  }
  if (minutes === 0) questions.push('As-tu révisé sans le chronomètre ? Si tu veux que je l’ajoute : combien de temps, dans quelle matière ?');
  lines.push('', 'Questions à poser à Romain (courtes, toutes d’un coup ; n’écris rien avant ses réponses) :', ...questions.map((q, i) => `${i + 1}. ${q}`));
  return lines;
}

// ——— Writing ———————————————————————————————————————————————————————————————————————————

/** Words for the summary of a write: singular, plural, feminine (agreement of « ajouté », « mis à jour »). */
const ITEM_WORDS: Record<CollectionKey, [string, string, boolean]> = {
  subjects: ['matière', 'matières', true],
  teachers: ['profil de prof', 'profils de prof', false],
  chapters: ['chapitre', 'chapitres', false],
  fiches: ['fiche', 'fiches', true],
  cards: ['carte', 'cartes', true],
  deadlines: ['échéance', 'échéances', true],
  busySlots: ['créneau', 'créneaux', false],
  manualBlocks: ['bloc', 'blocs', false],
  revisionTasks: ['séance du planificateur', 'séances du planificateur', true],
  slotExceptions: ['exception de créneau', 'exceptions de créneau', true],
  holidays: ['période de vacances', 'périodes de vacances', true],
  events: ['événement', 'événements', false],
  journal: ['bilan du soir', 'bilans du soir', false],
  studySessions: ['session de révision', 'sessions de révision', true],
  studentProfiles: ['« Mon profil »', '« Mon profil »', false],
  copies: ['copie', 'copies', true],
  grades: ['note', 'notes', true],
  sleepLogs: ['nuit', 'nuits', true],
  screenTimeLogs: ['temps d’écran', 'temps d’écran', false],
  habits: ['habitude', 'habitudes', true],
  habitDays: ['journée d’habitudes', 'journées d’habitudes', true],
  trainingLogs: ['entraînement', 'entraînements', false],
  moodLogs: ['ressenti', 'ressentis', false],
};

function countPhrase(key: CollectionKey, count: number, verb: 'ajouté' | 'mis à jour'): string {
  const [singular, plural, feminine] = ITEM_WORDS[key];
  const agreed = verb === 'ajouté' ? `ajouté${feminine ? 'e' : ''}${count > 1 ? 's' : ''}` : `mis${feminine ? 'e' : ''}${count > 1 && feminine ? 's' : ''} à jour`;
  return `${count} ${count > 1 ? plural : singular} ${agreed}`;
}

export type WritePlan =
  | {
      ok: true;
      /** False when the data would not change (nothing to save). */
      changed: boolean;
      /** e.g. « 1 fiche mise à jour, 1 échéance ajoutée ». */
      summary: string;
      /** One line per changed item, e.g. « fiche mise à jour : japon-1 « Japon » ». */
      details: string[];
      /** What was sent but not applied: only Romain changes it, in the app. */
      warnings: string[];
      data: AppData;
    }
  | { ok: false; errors: string[] };

function refused(...errors: string[]): WritePlan {
  return { ok: false, errors };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * `progress` (P2-M25, evening review): the status sent for an existing fiche replaces Romain's (the status of a
 * chapter is technical since P2-M27 and stays as it is; the one of a fiche with flashcards follows them since P2-M28),
 * and the days a fiche or a chapter was checked as revised are ADDED to the days already there (never removed: unchecking
 * stays in the app). The level entered by hand is kept, as always.
 */
function withSentProgress(data: AppData, next: AppData, payload: ImportPayload): AppData {
  const merge = <T extends Fiche | Chapter>(current: T[], before: readonly T[], sent: readonly T[] | undefined, withStatus: (id: string) => boolean): T[] => {
    if (!sent?.length) return current;
    const sentById = new Map(sent.map((item) => [item.id, item]));
    const existed = new Set(before.map((item) => item.id));
    return current.map((item) => {
      const incoming = sentById.get(item.id);
      if (!incoming || !existed.has(item.id)) return item;
      const days = [...new Set([...reviewDays(item), ...reviewDays(incoming)])].sort();
      const { lastReviewedAt: _last, reviewedOn: _on, ...rest } = item;
      void _last;
      void _on;
      return { ...rest, status: withStatus(item.id) ? incoming.status : item.status, ...(days.length ? { lastReviewedAt: days[days.length - 1], reviewedOn: days } : {}) } as T;
    });
  };
  return {
    ...next,
    fiches: merge(next.fiches, data.fiches, payload.fiches as Fiche[] | undefined, (id) => statusSource(id, data.cards) === 'manual'),
    chapters: merge(next.chapters, data.chapters, payload.chapters as Chapter[] | undefined, () => false),
  };
}

/** Statuses sent with `progress` that change nothing: the cards of these fiches decide. */
function ignoredStatuses(data: AppData, payload: ImportPayload): string[] {
  return (payload.fiches ?? []).flatMap((sent) => {
    const fiche = data.fiches.find((f) => f.id === sent.id);
    if (!fiche || fiche.status === sent.status || statusSource(fiche.id, data.cards) === 'manual') return [];
    return [`statut de la fiche « ${cut(fiche.title, 60)} » ignoré : il est calculé par ses cartes.`];
  });
}

/**
 * Applies a block written by Claude (format `dashboard-import` v1) to the account's data, with the rules of the
 * import screen: strict schema, creation or update by id, progress kept (`keepProgress`), files of a copy kept,
 * links checked. Never deletes anything. Settings and the files of a copy are changed in the app only. So is the
 * progress of a flashcard (P2-M28): left out of what is written, even for a new one, with a warning.
 * With `progress`, the status and checked days sent are applied too (see {@link withSentProgress}).
 */
export function planWrite(data: AppData, input: unknown, { progress = false }: { progress?: boolean } = {}): WritePlan {
  let raw: unknown = input;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      return refused('Le bloc n’est pas un JSON valide : envoie un objet au format "dashboard-import".');
    }
  }
  if (!isRecord(raw)) return refused('Bloc vide ou illisible : envoie un objet au format "dashboard-import" (par exemple { "fiches": [ … ] }).');
  if (new TextEncoder().encode(JSON.stringify(raw)).length > MAX_IMPORT_BYTES) return refused('Bloc trop volumineux (5 Mo maximum) : envoie-le en plusieurs fois.');
  // The two fixed fields may be left out: they are always the same.
  const json: Record<string, unknown> = { format: IMPORT_FORMAT, version: IMPORT_VERSION, ...raw };

  const rules: string[] = [];
  if ('settings' in json) rules.push('Paramètres : ils se modifient seulement dans l’app (retire "settings").');
  // The private « Cycle et suivi » module (P2-M10): out of Claude's reach, in both directions.
  for (const key of TRACKING_KEYS) {
    if (key in json) rules.push(`"${key}" : ces données privées se saisissent seulement dans l’app (retire "${key}").`);
  }
  for (const key of ['habits', 'habitDays']) {
    if (key in json) rules.push(`"${key}" : Ça se coche dans l’app pour l’instant. (retire "${key}")`);
  }
  if (Array.isArray(json.copies)) {
    json.copies.forEach((copy, index) => {
      if (isRecord(copy) && ('files' in copy || 'anonymized' in copy)) {
        rules.push(`Copie n°${index + 1} : les fichiers ("files") et "anonymized" se gèrent seulement dans l’app (retire-les ; les fichiers existants sont gardés).`);
      }
    });
  }
  if (rules.length) return refused(...rules);

  const warnings: string[] = [];
  if (Array.isArray(json.cards)) {
    const stateful = json.cards.filter((card) => isRecord(card) && ('review' in card || 'suspended' in card)).length;
    if (stateful > 0) {
      json.cards = json.cards.map((card: unknown) => (isRecord(card) ? withoutCardState(card) : card));
      warnings.push(`avancement ignoré pour ${countCards(stateful)} (« review », « suspended ») : il ne change que dans l’app, quand Romain répond.`);
    }
  }

  const parsed = importPayloadSchema.safeParse(json);
  if (!parsed.success) return refused(...formatImportIssues(parsed.error as z.ZodError, json));
  const payload: ImportPayload = parsed.data;

  const options = { keepProgress: true };
  let next = applyImport(data, payload, options);
  if (progress) {
    next = withSentProgress(data, next, payload);
    warnings.push(...ignoredStatuses(data, payload));
  }
  // Links: only problems this block would bring are refused (an old one already in the data does not block Claude).
  const before = new Set(checkReferences(data));
  const broken = checkReferences(next).filter((error) => !before.has(error));
  if (broken.length) return refused(...broken.map((error) => `Lien cassé : ${error}`));

  // Never a deletion: every item of the account is still there (guard, applyImport never deletes).
  for (const key of COLLECTION_KEYS) {
    const kept = new Set(next[key].map((i) => i.id));
    const lost = data[key].filter((i) => !kept.has(i.id));
    if (lost.length) return refused(`Suppression refusée (${ITEM_WORDS[key][1]} : ${lost.map((i) => i.id).join(', ')}). Seul Romain supprime, dans l’app.`);
  }

  // Changes are measured on the final data (with `progress`, a status or a checked day is a change too).
  const items = previewItems(data, payload, options);
  for (const key of COLLECTION_KEYS) {
    const after = new Map<string, unknown>(next[key].map((item) => [item.id, item]));
    const before = new Map<string, unknown>(data[key].map((item) => [item.id, item]));
    for (const item of items[key] ?? []) {
      if (item.change === 'new') continue;
      item.change = stableStringify(before.get(item.id)) === stableStringify(after.get(item.id)) ? 'unchanged' : 'updated';
    }
  }
  const parts: string[] = [];
  const details: string[] = [];
  for (const key of COLLECTION_KEYS) {
    const list = items[key];
    if (!list) continue;
    const created = list.filter((i) => i.change === 'new');
    const updated = list.filter((i) => i.change === 'updated');
    if (created.length) parts.push(countPhrase(key, created.length, 'ajouté'));
    if (updated.length) parts.push(countPhrase(key, updated.length, 'mis à jour'));
    const [singular, , feminine] = ITEM_WORDS[key];
    for (const i of created) details.push(`${singular} ajouté${feminine ? 'e' : ''} : ${i.id} « ${cut(i.label, 60)} »`);
    for (const i of updated) details.push(`${singular} mis${feminine ? 'e' : ''} à jour : ${i.id} « ${cut(i.label, 60)} »`);
  }
  const changed = stableStringify(next) !== stableStringify(data);
  return { ok: true, changed, summary: changed && parts.length ? parts.join(', ') : 'rien ne change', details, warnings, data: next };
}
