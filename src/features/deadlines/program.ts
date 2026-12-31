// What a deadline asks to revise (P2-M27, V3.1): the single answer used by every screen, the report for Claude and
// the connector. A program chosen by hand always wins; otherwise a DS, a composition or a bac blanc gets the chapters
// (or the fiches of a subject without chapters) seen since the previous one. Computed on reading, never stored. Pure.
import { daysBetween, formatDayMonth } from '../../lib/dates';
import type { Chapter, Deadline, DeadlineType, Fiche } from '../../lib/schemas';
import { sortChapters } from '../chapters/chapters';
import { EXAM_TYPES, scopeFiches } from './deadlines';

export type ProgramData = { deadlines: readonly Deadline[]; fiches: Fiche[]; chapters: Chapter[] };

export type DeadlineProgram = {
  /** What the program is made of; only the matching list below is filled. */
  unit: 'chapitre' | 'fiche';
  chapters: Chapter[];
  fiches: Fiche[];
  /** `manuel`: chosen by hand (or never computed: evaluation, oral, autre). `auto`: computed. */
  source: 'manuel' | 'auto';
  /** Automatic program: the test it starts from; undefined = everything seen so far. */
  since?: Deadline;
  /** Why it is empty: the user has to choose, or nothing new was seen yet (it fills itself). */
  empty?: 'a_preciser' | 'rien_de_nouveau';
};

/** Types whose program is computed when nothing was chosen. */
export function hasAutoProgram(type: DeadlineType): boolean {
  return EXAM_TYPES.includes(type);
}

export function isManualProgram(deadline: Pick<Deadline, 'chapterIds' | 'ficheIds'>): boolean {
  return (deadline.chapterIds?.length ?? 0) > 0 || deadline.ficheIds.length > 0;
}

/** Day a chapter was started: its own date, else its oldest fiche, else unknown. */
export function chapterDate(chapter: Pick<Chapter, 'id' | 'startDate'>, fiches: readonly Pick<Fiche, 'chapterId' | 'courseDate'>[]): string | undefined {
  if (chapter.startDate) return chapter.startDate;
  return fiches
    .filter((f) => f.chapterId === chapter.id)
    .map((f) => f.courseDate)
    .sort()[0];
}

function byCourseDate(fiches: Fiche[]): Fiche[] {
  return [...fiches].sort((a, b) => a.courseDate.localeCompare(b.courseDate) || a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' }));
}

/** The test an automatic program starts from: the previous composition for a composition, any previous big test for a DS. */
function previousExam(deadline: Pick<Deadline, 'id' | 'subjectId' | 'date' | 'type'>, deadlines: readonly Deadline[]): Deadline | undefined {
  if (deadline.type === 'bac_blanc') return undefined;
  const types: readonly DeadlineType[] = deadline.type === 'composition' ? ['composition'] : EXAM_TYPES;
  return deadlines
    .filter((d) => d.id !== deadline.id && d.subjectId === deadline.subjectId && d.date < deadline.date && types.includes(d.type))
    .sort((a, b) => b.date.localeCompare(a.date))[0];
}

/**
 * Chapters seen since the previous test. A chapter started on the very day of a test belongs to the next one, so the
 * day itself is out here (upper bound) and in for the next (lower bound).
 */
function autoChapters(own: Chapter[], date: string, previous: Deadline | undefined, fiches: Fiche[], today: string): Chapter[] {
  const dates = new Map(own.map((c) => [c.id, chapterDate(c, fiches)]));
  const seen = own.filter((c) => (dates.get(c.id) ?? '') < date);
  if (!previous) return seen;
  const since = (c: Chapter) => (dates.get(c.id) ?? '') >= previous.date;
  const highest = (list: Chapter[]) => list.reduce<number | undefined>((max, c) => (c.number !== undefined && c.number > (max ?? -1) ? c.number : max), undefined);

  if ((previous.chapterIds?.length ?? 0) > 0) {
    // The previous program was chosen: what comes after its last chapter, plus what started since.
    const covered = new Set(previous.chapterIds);
    const last = highest(own.filter((c) => covered.has(c.id)));
    return seen.filter(
      (c) =>
        !covered.has(c.id) &&
        (since(c) || (c.number !== undefined && last !== undefined ? c.number > last : dates.get(c.id) === undefined)),
    );
  }
  // Without a chosen program before, only the dates speak. A chapter without a date already exists today: it goes to
  // the closest test to come, and after a past test it counts as new when its number follows the chapters seen then.
  const last = highest(own.filter((c) => dates.get(c.id) !== undefined && !since(c)));
  return seen.filter((c) => {
    if (dates.get(c.id) !== undefined) return since(c);
    return previous.date < today && (c.number === undefined || last === undefined || c.number > last);
  });
}

/** Same rule with the fiches, for a subject without chapters (languages): their course date plays the part of the number. */
function autoFiches(own: Fiche[], date: string, previous: Deadline | undefined): Fiche[] {
  const seen = own.filter((f) => f.courseDate < date);
  if (!previous) return byCourseDate(seen);
  const covered = new Set(previous.ficheIds);
  const last = own.filter((f) => covered.has(f.id)).map((f) => f.courseDate).sort().pop();
  return byCourseDate(seen.filter((f) => !covered.has(f.id) && (f.courseDate >= previous.date || (last !== undefined && f.courseDate > last))));
}

/** The automatic program of a test, whatever is stored on it (the form also uses it to propose a first choice). */
export function autoProgram(deadline: Pick<Deadline, 'id' | 'subjectId' | 'date' | 'type'>, data: ProgramData, today: string): DeadlineProgram {
  const previous = previousExam(deadline, data.deadlines);
  const ownChapters = sortChapters(data.chapters.filter((c) => c.subjectId === deadline.subjectId));
  const unit = ownChapters.length > 0 ? 'chapitre' : 'fiche';
  const ownFiches = data.fiches.filter((f) => f.subjectId === deadline.subjectId);
  const chapters = unit === 'chapitre' ? autoChapters(ownChapters, deadline.date, previous, ownFiches, today) : [];
  const fiches = unit === 'fiche' ? autoFiches(ownFiches, deadline.date, previous) : [];
  return {
    unit,
    chapters,
    fiches,
    source: 'auto',
    ...(previous ? { since: previous } : {}),
    ...(chapters.length + fiches.length === 0 ? { empty: 'rien_de_nouveau' as const } : {}),
  };
}

/** What to revise for a deadline: the program chosen by hand, else the automatic one (DS, composition, bac blanc). */
export function deadlineProgram(deadline: Deadline, data: ProgramData, today: string): DeadlineProgram {
  if (!isManualProgram(deadline) && hasAutoProgram(deadline.type)) return autoProgram(deadline, data, today);
  const chapterIds = new Set(deadline.chapterIds ?? []);
  const unit = chapterIds.size > 0 ? 'chapitre' : 'fiche';
  const chapters = unit === 'chapitre' ? sortChapters(data.chapters.filter((c) => chapterIds.has(c.id))) : [];
  const ficheIds = new Set(deadline.ficheIds);
  const fiches = unit === 'fiche' ? byCourseDate(data.fiches.filter((f) => ficheIds.has(f.id))) : [];
  return { unit, chapters, fiches, source: 'manuel', ...(chapters.length + fiches.length === 0 ? { empty: 'a_preciser' as const } : {}) };
}

/**
 * The program to measure the preparation on: an evaluation, an oral or an « autre » without a program still counts
 * every fiche of its subject, as its card says.
 */
export function preparationProgram(deadline: Deadline, data: ProgramData, today: string): DeadlineProgram {
  if (isManualProgram(deadline) || hasAutoProgram(deadline.type)) return deadlineProgram(deadline, data, today);
  return { unit: 'fiche', chapters: [], fiches: scopeFiches(deadline, data.fiches), source: 'manuel' };
}

const EXAM_WORDS: Partial<Record<DeadlineType, { since: string; for: string; pronoun: string; alone: string }>> = {
  DS: { since: 'le DS', for: 'ce DS', pronoun: 'Il', alone: 'tout seul' },
  composition: { since: 'la composition', for: 'cette composition', pronoun: 'Elle', alone: 'toute seule' },
  bac_blanc: { since: 'le bac blanc', for: 'ce bac blanc', pronoun: 'Il', alone: 'tout seul' },
};

/** « ce DS », « cette composition », « ce bac blanc ». */
export function thisExam(type: DeadlineType): string {
  return (EXAM_WORDS[type] ?? EXAM_WORDS.DS!).for;
}

/** « 7 décembre », « 1er février 2026 » (the year only when it is more than about six months away). */
function dayAndMonth(date: string, today: string): string {
  return `${formatDayMonth(date)}${Math.abs(daysBetween(date, today)) > 183 ? ` ${date.slice(0, 4)}` : ''}`;
}

/** « chapitres depuis le DS du 7 décembre », « tous les chapitres vus », « toutes les fiches vues ». */
export function autoProgramRule(program: Pick<DeadlineProgram, 'unit' | 'since'>, today: string): string {
  if (!program.since) return program.unit === 'chapitre' ? 'tous les chapitres vus' : 'toutes les fiches vues';
  const words = EXAM_WORDS[program.since.type] ?? EXAM_WORDS.DS!;
  return `${program.unit}s depuis ${words.since} du ${dayAndMonth(program.since.date, today)}`;
}

/** « Pas encore de nouveau chapitre pour ce DS. Il se remplira tout seul. » (`target` replaces « ce DS »). */
export function emptyAutoText(deadline: Pick<Deadline, 'type'>, program: Pick<DeadlineProgram, 'unit' | 'since'>, target?: string): string {
  const words = EXAM_WORDS[deadline.type] ?? EXAM_WORDS.DS!;
  const what = program.unit === 'chapitre' ? (program.since ? 'nouveau chapitre' : 'chapitre') : program.since ? 'nouvelle fiche' : 'fiche';
  // With a title in quotes the subject of the second sentence is the program itself.
  return `Pas encore de ${what} pour ${target ?? words.for}. ${target ? 'Le programme se remplira tout seul.' : `${words.pronoun} se remplira ${words.alone}.`}`;
}

/** « Ch3, Ch4 (2 chapitres) », « 5 fiches ». */
export function describeProgram(program: DeadlineProgram): string {
  if (program.unit === 'chapitre') {
    const count = program.chapters.length;
    return `${program.chapters.map((c) => (c.number !== undefined ? `Ch${c.number}` : c.title)).join(', ')} (${count} chapitre${count > 1 ? 's' : ''})`;
  }
  return `${program.fiches.length} fiche${program.fiches.length > 1 ? 's' : ''}`;
}

/** Address that opens the form of a deadline on its program. */
export function programFormPath(deadlineId: string): string {
  return `/echeances?programme=${encodeURIComponent(deadlineId)}`;
}
