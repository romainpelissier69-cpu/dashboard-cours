// Mastery levels (P2-M19): a common scale from 0 to 4 per chapter, worded according to the kind of subject. Pure.
// The level typed by the user is stored (`Chapter.level`); the level 1 of a scientific chapter whose fiches are all
// mastered is derived on reading (`effectiveLevel`) and never stored, so there is nothing to merge or to repair.
import type { Chapter, Fiche, Level, StudySession, Subject, SubjectKind } from '../../lib/schemas';

export const LEVELS: readonly Level[] = [0, 1, 2, 3, 4];

/** A chapter is ready for a test from this level (P2-M27). */
export const READY_LEVEL: Level = 3;

export const KIND_LABELS: Record<SubjectKind, string> = { scientifique: 'Scientifique', litteraire: 'Littéraire' };

type Wording = { short: string; full: string };

/** Short wording for the buttons, full wording (the user's own words) for the chosen level and the texts. */
const WORDINGS: Record<SubjectKind, Record<Level, Wording>> = {
  scientifique: {
    0: { short: 'Pas appris', full: 'Pas encore appris' },
    1: { short: 'Cours appris', full: 'Cours appris' },
    2: { short: 'Exercices', full: 'Exercices de base faits ou commencés' },
    3: { short: 'Avancé', full: 'Approfondissement' },
    4: { short: 'Niveau bac', full: 'Niveau bac et sujets difficiles' },
  },
  litteraire: {
    0: { short: 'Non appris', full: 'Sujet et connaissances non appris' },
    1: { short: 'Peu maîtrisé', full: 'Peu maîtrisé' },
    2: { short: 'Moyen', full: 'Moyen' },
    3: { short: 'Bien', full: 'Bien (forme bien, contenu bien à moyen)' },
    4: { short: 'Excellent', full: 'Excellent (forme et contenu excellents)' },
  },
};

/** « Approfondi » (button wording); just the number when the kind of subject is not chosen yet. */
export function levelShort(kind: SubjectKind | undefined, level: Level): string {
  return kind ? WORDINGS[kind][level].short : `Niveau ${level}`;
}

/** « Niveau 3 – Approfondissement »; « Niveau 3 » when the kind of subject is not chosen yet. */
export function levelText(kind: SubjectKind | undefined, level: Level): string {
  return kind ? `Niveau ${level} – ${WORDINGS[kind][level].full}` : `Niveau ${level}`;
}

/** « 0 pas appris · 1 cours appris · … »: what the bare numbers of the compact picker mean; undefined without a kind. */
export function levelLegend(kind: SubjectKind | undefined): string | undefined {
  return kind && LEVELS.map((level) => `${level} ${WORDINGS[kind][level].short.toLowerCase()}`).join(' · ');
}

/** Text of the small badge: « Niv. 2 ». */
export function levelBadge(level: Level): string {
  return `Niv. ${level}`;
}

/** Text for a level read from outside (a stored number); undefined when it is not a level. */
export function levelTextOf(kind: SubjectKind | undefined, value: unknown): string | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 4 ? levelText(kind, value as Level) : undefined;
}

export type EffectiveLevel = {
  /** Level shown, undefined = « pas encore évalué ». */
  level: Level | undefined;
  /** True when the level shown comes from the fiches (derived level 1), not from what the user typed. */
  auto: boolean;
};

/** True when a scientific chapter has at least one fiche and all of them are mastered. */
export function allFichesMastered(chapterId: string, fiches: readonly Pick<Fiche, 'chapterId' | 'status'>[]): boolean {
  const own = fiches.filter((f) => f.chapterId === chapterId);
  return own.length > 0 && own.every((f) => f.status === 'maitrise');
}

/**
 * Level shown for a chapter: the largest of the typed level and the derived level 1 (scientific subject whose
 * fiches, at least one, are all mastered). A chapter without a typed level and nothing derived is not rated yet.
 */
export function effectiveLevel(
  chapter: Pick<Chapter, 'id' | 'level'>,
  kind: SubjectKind | undefined,
  fiches: readonly Pick<Fiche, 'chapterId' | 'status'>[],
): EffectiveLevel {
  const derived = kind === 'scientifique' && allFichesMastered(chapter.id, fiches) ? 1 : undefined;
  if (derived !== undefined && (chapter.level === undefined || chapter.level < derived)) return { level: derived, auto: true };
  return { level: chapter.level, auto: false };
}

/** Kind of the subject of an item, undefined when the subject or its kind is unknown. */
export function kindOfSubject(subjectId: string, subjects: readonly Pick<Subject, 'id' | 'kind'>[]): SubjectKind | undefined {
  return subjects.find((s) => s.id === subjectId)?.kind;
}

/** Level shown for a chapter, looked up from the whole data. */
export function chapterLevel(
  chapter: Pick<Chapter, 'id' | 'subjectId' | 'level'>,
  subjects: readonly Pick<Subject, 'id' | 'kind'>[],
  fiches: readonly Pick<Fiche, 'chapterId' | 'status'>[],
): EffectiveLevel {
  return effectiveLevel(chapter, kindOfSubject(chapter.subjectId, subjects), fiches);
}

/** Level shown for the chapter with this id (undefined when not rated yet or when the chapter does not exist). */
export function chapterLevelById(
  chapterId: string,
  data: { chapters: readonly Chapter[]; subjects: readonly Pick<Subject, 'id' | 'kind'>[]; fiches: readonly Pick<Fiche, 'chapterId' | 'status'>[] },
): Level | undefined {
  const chapter = data.chapters.find((c) => c.id === chapterId);
  return chapter ? chapterLevel(chapter, data.subjects, data.fiches).level : undefined;
}

/** Badge of a chapter: « Niv. 2 », or « Non évalué ». */
export function levelBadgeOf(level: Level | undefined): string {
  return level === undefined ? 'Non évalué' : levelBadge(level);
}

/** Chapters without any level, typed or automatic: what is left to rate. */
export function chaptersToRate(
  chapters: readonly Chapter[],
  subjects: readonly Pick<Subject, 'id' | 'kind'>[],
  fiches: readonly Pick<Fiche, 'chapterId' | 'status'>[],
): Chapter[] {
  const known = new Set(subjects.map((s) => s.id));
  return chapters.filter((c) => known.has(c.subjectId) && chapterLevel(c, subjects, fiches).level === undefined);
}

/** « niveau 3 – Approfondissement », « niveau 1 – Cours appris (automatique) » or « niveau non évalué »: the text of the reports for Claude. */
export function levelPhrase(kind: SubjectKind | undefined, shown: EffectiveLevel): string {
  if (shown.level === undefined) return 'niveau non évalué';
  const text = levelText(kind, shown.level);
  return `n${text.slice(1)}${shown.auto ? ' (automatique)' : ''}`;
}

/** The phrase for the chapter with this id, from the whole data. */
export function chapterLevelPhrase(
  chapter: Pick<Chapter, 'id' | 'subjectId' | 'level'>,
  data: { subjects: readonly Pick<Subject, 'id' | 'kind'>[]; fiches: readonly Pick<Fiche, 'chapterId' | 'status'>[] },
): string {
  return levelPhrase(kindOfSubject(chapter.subjectId, data.subjects), chapterLevel(chapter, data.subjects, data.fiches));
}

function normalize(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

const SCIENTIFIC_WORDS =
  /\b(maths?|mathematiques?|physique|chimie|svt|nsi|numerique|informatique|biologie|geologie|sciences? de la (vie|terre)|sciences? physiques?|sciences? de l['’ ]?ingenieur)\b/;
const LITERARY_WORDS =
  /\b(philo|philosophie|francais|lettres?|litterature|histoire|geo|geographie|hggsp|hlp|humanites?|llce|llcer|lv[abc123]?|langues?|anglais|espagnol|allemand|italien|portugais|arabe|chinois|japonais|russe|latin|grec)\b/;

/**
 * Kind proposed for a subject from its name (never applied silently: the user confirms). Undefined when the name
 * says nothing clear (sport, EMC, an unknown subject…).
 */
export function suggestKind(name: string): SubjectKind | undefined {
  const text = normalize(name);
  if (SCIENTIFIC_WORDS.test(text)) return 'scientifique';
  if (LITERARY_WORDS.test(text)) return 'litteraire';
  return undefined;
}

/** Practice exams (study sessions of type `entrainement`) of a chapter, most recent first. */
export function practicesOfChapter(sessions: readonly StudySession[], chapterId: string): StudySession[] {
  return sessions
    .filter((s) => s.type === 'entrainement' && s.chapterId === chapterId)
    .sort((a, b) => b.date.localeCompare(a.date) || b.start.localeCompare(a.start) || a.id.localeCompare(b.id));
}

export type PracticeSummary = {
  count: number;
  /** Rated practice exams (with a level). */
  rated: number;
  /** Level of the most recent rated practice exam. */
  lastLevel: Level | undefined;
  totalMinutes: number;
};

export function practiceSummary(practices: readonly StudySession[]): PracticeSummary {
  const ordered = [...practices].sort((a, b) => b.date.localeCompare(a.date) || b.start.localeCompare(a.start));
  return {
    count: practices.length,
    rated: practices.filter((p) => p.level !== undefined).length,
    lastLevel: ordered.find((p) => p.level !== undefined)?.level,
    totalMinutes: practices.reduce((sum, p) => sum + p.durationMin, 0),
  };
}

/**
 * Level to offer for a chapter after a rated practice exam (« Mettre le chapitre au niveau N »): never applied
 * by itself. Undefined when the session is not a rated practice exam of a chapter, or the chapter already has this level.
 */
export function proposedChapterLevel(
  session: Pick<StudySession, 'type' | 'level' | 'chapterId'>,
  chapter: Pick<Chapter, 'level'> | undefined,
): Level | undefined {
  if (session.type !== 'entrainement' || session.level === undefined || session.chapterId === undefined || !chapter) return undefined;
  return chapter.level === session.level ? undefined : session.level;
}

/** Practice rating (level and note) allowed on a session: only for the type `entrainement`, an empty note is dropped. */
export function withRating(session: StudySession, rating: { level?: Level; note?: string }): StudySession {
  const { level: _level, note: _note, ...rest } = session;
  void _level;
  void _note;
  if (session.type !== 'entrainement') return rest;
  const note = rating.note?.trim();
  return { ...rest, ...(rating.level !== undefined ? { level: rating.level } : {}), ...(note ? { note } : {}) };
}

/** True when the rating of a practice exam is offered for this kind of subject (literary subjects, as decided). */
export function offersPracticeRating(kind: SubjectKind | undefined): boolean {
  return kind === 'litteraire';
}

/** The chapter with a level typed by hand, or without any when `level` is undefined. */
export function withLevel(chapter: Chapter, level: Level | undefined): Chapter {
  const { level: _old, ...rest } = chapter;
  void _old;
  return level === undefined ? rest : { ...rest, level };
}
