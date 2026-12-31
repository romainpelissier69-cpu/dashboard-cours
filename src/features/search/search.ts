// General search (P2-M27): titles, keywords, subjects and contents, without accents, in the browser only. Pure.
// The data read here is limited by `SearchData`: « Cycle et suivi » (grades, sleep, screen time), the evening
// journal and « Mon profil » can never come out, since the screen may be shown to someone.
import { addDays } from '../../lib/dates';
import { excerptAround, plainSegments, type Piece } from '../../lib/excerpt';
import type { CalendarEvent } from '../../lib/schemas';
import type { AppData } from '../../store/data';
import { EVENT_CATEGORY_LABELS, eventOccursOn } from '../agenda/agenda';
import { chapterLabel } from '../chapters/chapters';
import { COPY_KIND_LABELS } from '../copies/copies';
import { DEADLINE_TYPE_LABELS } from '../deadlines/deadlines';

/** The only collections the search can read. */
export type SearchData = Pick<AppData, 'subjects' | 'chapters' | 'fiches' | 'deadlines' | 'events' | 'copies' | 'cards'>;

export const SEARCH_GROUPS = ['fiches', 'chapitres', 'matieres', 'echeances', 'agenda', 'copies', 'cartes'] as const;
export type SearchGroup = (typeof SEARCH_GROUPS)[number];

export const GROUP_LABELS: Record<SearchGroup, string> = {
  fiches: 'Fiches',
  chapitres: 'Chapitres',
  matieres: 'Matières',
  echeances: 'Échéances',
  agenda: 'Devoirs et événements',
  copies: 'Copies',
  cartes: 'Cartes',
};

export type SearchFilter = 'tout' | 'cours' | 'dates';

export const FILTER_LABELS: Record<SearchFilter, string> = { tout: 'Tout', cours: 'Cours', dates: 'Dates' };

const FILTER_GROUPS: Record<SearchFilter, readonly SearchGroup[]> = {
  tout: SEARCH_GROUPS,
  cours: ['fiches', 'chapitres', 'matieres', 'cartes'],
  dates: ['echeances', 'agenda'],
};

/** Results shown per group before « Voir les N autres ». */
export const GROUP_LIMIT = 5;

// ---- Text ----

const DIACRITICS = /[̀-ͯ]/g;

/** Lower case, no accent, œ = oe, æ = ae. */
function fold(text: string): string {
  return text.normalize('NFD').replace(DIACRITICS, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae');
}

/** « l’ », « d’ », « qu’ »: an elision says nothing. */
const ELISION = /(^|[^a-z0-9])(?:[ldjmtscn]|qu)['’ʼ]/g;
const HYPHENATED = /[a-z0-9]+(?:['’ʼ‑–-][a-z0-9]+)+/g;
const NOT_WORD = /[^a-z0-9]+/g;

/** Words separated by one space, with one around (« includes(' mot') » finds a start of word); « auto-évaluation » also counts as « autoevaluation ». */
export function normalize(text: string): string {
  const folded = fold(text);
  const joined = folded.replace(ELISION, '$1').match(HYPHENATED)?.map((word) => word.replace(NOT_WORD, '')) ?? [];
  return ` ${folded.replace(NOT_WORD, ' ').trim()} ${joined.length > 0 ? `${joined.join(' ')} ` : ''}`;
}

/** One thing asked: the start of a word (in one or several parts), or a chapter number. */
export type Term = { kind: 'word'; parts: string[]; joined?: string } | { kind: 'chapter'; number: number };

export type Query = { terms: Term[]; /** The whole text typed, normalized without spaces around. */ text: string };

const CHAPTER_NUMBER = /(^|\s)(?:ch|chap|chapitre)\s?(\d{1,2})(?=\s|$)/g;

export function parseQuery(raw: string): Query {
  const folded = fold(raw).replace(/\bch(ap|apitre)?\./g, 'ch').replace(ELISION, '$1');
  const terms: Term[] = [];
  // « ch6 », « ch 6 », « chapitre 6 » are one number, not a word and a digit.
  const words = folded.replace(CHAPTER_NUMBER, (_all, before: string, number: string) => {
    terms.push({ kind: 'chapter', number: Number(number) });
    return `${before} `;
  });
  for (const word of words.split(/\s+/)) {
    const parts = word.split(NOT_WORD).filter(Boolean);
    if (parts.length > 0) terms.push({ kind: 'word', parts, ...(parts.length > 1 ? { joined: parts.join('') } : {}) });
  }
  return { terms, text: folded.replace(NOT_WORD, ' ').trim() };
}

function termIn(term: Term, normalized: string): boolean {
  if (term.kind === 'chapter') return [`ch${term.number}`, `ch ${term.number}`, `chapitre ${term.number}`].some((form) => normalized.includes(` ${form} `));
  return (term.joined !== undefined && normalized.includes(` ${term.joined}`)) || term.parts.every((part) => normalized.includes(` ${part}`));
}

// ---- Index ----

export type SearchEntry = {
  group: SearchGroup;
  id: string;
  /** Where a press leads. */
  to: string;
  title: string;
  /** Question of a flashcard, with its formulas. */
  titlePieces?: Piece[];
  subjectId?: string;
  /** Date shown (« 14 déc. ») and used to sort: course, test, next day of an event, copy. */
  date?: string;
  /** Second line: type of the deadline or the event, chapter of a fiche, fiche of a card. */
  detail?: string;
  /** Number of a chapter. */
  number?: number;
  titleText: string;
  /** Keywords, subject, type. */
  keyText: string;
  contentText: string;
  /** Markdown or plain text the excerpt comes from. */
  source?: { text: string; markdown: boolean };
};

export type SearchIndex = { entries: SearchEntry[]; today: string };

const contentCache = new Map<string, string>();
/** Contents kept normalized, enough for a school year (a flashcard makes two of them). */
const CACHE_LIMIT = 6000;

/** Normalized content without the Markdown marks nor the formulas (their TeX commands are not words). Kept in memory. */
function contentOf(markdown: string): string {
  if (!markdown.trim()) return '';
  let text = contentCache.get(markdown);
  if (text === undefined) {
    text = normalize(
      plainSegments(markdown)
        .map((segment) => segment.map((piece) => (piece.type === 'text' ? piece.text : ' ')).join(''))
        .join('\n'),
    );
    if (contentCache.size >= CACHE_LIMIT) contentCache.clear();
    contentCache.set(markdown, text);
  }
  return text;
}

/** Both usual names of maths: « maths » is not the start of « mathématiques ». */
function subjectKeys(name: string): string {
  return /\bmath/.test(fold(name)) ? `${name} maths mathématiques` : name;
}

/** The day to show for an event: its next one from today when it repeats, else its date. */
function eventDate(event: CalendarEvent, today: string): string {
  if (!event.recurrence || event.date >= today) return event.date;
  for (let offset = 0; offset <= 366; offset++) {
    const date = addDays(today, offset);
    if (eventOccursOn(event, date)) return date;
  }
  return event.date;
}

export function buildIndex(data: SearchData, today: string): SearchIndex {
  const subjectName = new Map(data.subjects.map((s) => [s.id, s.name]));
  const keysOf = (subjectId: string | undefined) => (subjectId ? subjectKeys(subjectName.get(subjectId) ?? '') : '');
  const chapterById = new Map(data.chapters.map((c) => [c.id, c]));
  const ficheById = new Map(data.fiches.map((f) => [f.id, f]));
  const id = encodeURIComponent;
  const entries: SearchEntry[] = [
    ...data.fiches.map((f): SearchEntry => {
      const chapter = f.chapterId ? chapterById.get(f.chapterId) : undefined;
      return {
        group: 'fiches',
        id: f.id,
        to: `/fiches/${id(f.id)}`,
        title: f.title,
        subjectId: f.subjectId,
        date: f.courseDate,
        ...(chapter ? { detail: chapterLabel(chapter) } : {}),
        titleText: normalize(f.title),
        keyText: normalize(`${f.tags.join(' ')} ${keysOf(f.subjectId)}`),
        contentText: contentOf(f.contentMd),
        source: { text: f.contentMd, markdown: true },
      };
    }),
    ...data.chapters.map(
      (c): SearchEntry => ({
        group: 'chapitres',
        id: c.id,
        to: `/chapitres/${id(c.id)}`,
        title: chapterLabel(c),
        subjectId: c.subjectId,
        ...(c.startDate ? { date: c.startDate } : {}),
        ...(c.number !== undefined ? { number: c.number } : {}),
        titleText: normalize(c.title),
        keyText: normalize(`chapitre ${keysOf(c.subjectId)}`),
        contentText: contentOf(c.contentMd),
        source: { text: c.contentMd, markdown: true },
      }),
    ),
    ...data.subjects.map(
      (s): SearchEntry => ({
        group: 'matieres',
        id: s.id,
        to: `/matieres/${id(s.id)}`,
        title: s.name,
        subjectId: s.id,
        titleText: normalize(subjectKeys(s.name)),
        keyText: ' ',
        contentText: '',
      }),
    ),
    ...data.deadlines.map(
      (d): SearchEntry => ({
        group: 'echeances',
        id: d.id,
        to: `/echeances?voir=${id(d.id)}`,
        title: d.title,
        subjectId: d.subjectId,
        date: d.date,
        detail: DEADLINE_TYPE_LABELS[d.type],
        titleText: normalize(d.title),
        keyText: normalize(`${DEADLINE_TYPE_LABELS[d.type]} ${keysOf(d.subjectId)}`),
        contentText: '',
      }),
    ),
    ...data.events.map((e): SearchEntry => {
      const date = eventDate(e, today);
      return {
        group: 'agenda',
        id: e.id,
        to: `/agenda?vue=jour&date=${date}`,
        title: e.title,
        ...(e.subjectId ? { subjectId: e.subjectId } : {}),
        date,
        detail: `${EVENT_CATEGORY_LABELS[e.category]}${e.category === 'devoir' && e.done ? ' fait' : ''}`,
        titleText: normalize(e.title),
        keyText: normalize(`${EVENT_CATEGORY_LABELS[e.category]} ${keysOf(e.subjectId)}`),
        contentText: e.notes ? normalize(e.notes) : '',
        source: { text: e.notes ?? '', markdown: false },
      };
    }),
    ...data.copies.map(
      (c): SearchEntry => ({
        group: 'copies',
        id: c.id,
        to: `/copies/${id(c.id)}`,
        title: c.title,
        subjectId: c.subjectId,
        date: c.date,
        // Never the grade: the screen may be shown to someone.
        detail: COPY_KIND_LABELS[c.kind],
        titleText: normalize(c.title),
        keyText: normalize(keysOf(c.subjectId)),
        contentText: contentOf(c.analysisMd),
        source: { text: c.analysisMd, markdown: true },
      }),
    ),
    ...data.cards.flatMap((c): SearchEntry[] => {
      const fiche = c.ficheId !== undefined ? ficheById.get(c.ficheId) : undefined;
      const chapter = c.chapterId !== undefined ? chapterById.get(c.chapterId) : undefined;
      // Shown where it can be read and changed: the page of its fiche, else of its chapter, unfolded on it.
      const place = fiche ? { path: `/fiches/${id(fiche.id)}`, name: fiche.title } : chapter && { path: `/chapitres/${id(chapter.id)}`, name: chapterLabel(chapter) };
      if (!place) return [];
      const pieces = plainSegments(c.front).flatMap((segment, i): Piece[] => (i > 0 ? [{ type: 'text', text: ' ' }, ...segment] : segment));
      return [
        {
          group: 'cartes',
          id: c.id,
          to: `${place.path}?carte=${id(c.id)}`,
          title: pieces.map((piece) => (piece.type === 'text' ? piece.text : piece.tex)).join(''),
          titlePieces: pieces,
          subjectId: c.subjectId,
          detail: place.name,
          titleText: contentOf(c.front),
          keyText: normalize(`${place.name} ${keysOf(c.subjectId)}`),
          contentText: contentOf(c.back),
          source: { text: c.back, markdown: true },
        },
      ];
    }),
  ];
  return { entries, today };
}

let last: { data: SearchData; index: SearchIndex } | null = null;

/** The index of these data, computed again only when one of the collections (or the day) changed. */
export function getIndex(data: SearchData, today: string): SearchIndex {
  const same =
    last !== null &&
    last.index.today === today &&
    (['subjects', 'chapters', 'fiches', 'deadlines', 'events', 'copies', 'cards'] as const).every((key) => last!.data[key] === data[key]);
  if (!same) last = { data, index: buildIndex(data, today) };
  return last!.index;
}

// ---- Search ----

/** 5 exact title, 4 start of the title, 3 word of the title, 2 keyword or subject, 1 content, 0 not found. */
export type Score = 0 | 1 | 2 | 3 | 4 | 5;

function termScore(term: Term, entry: SearchEntry): 0 | 1 | 2 | 3 {
  if (term.kind === 'chapter' && entry.group === 'chapitres' && entry.number === term.number) return 3;
  if (termIn(term, entry.titleText)) return 3;
  if (termIn(term, entry.keyText)) return 2;
  return entry.contentText && termIn(term, entry.contentText) ? 1 : 0;
}

/** The weakest place where a term was found (a word found only in the content makes a « content » result). */
export function scoreOf(entry: SearchEntry, query: Query): Score {
  if (query.terms.length === 0) return 0;
  // A card is found by its own words: its subject or its fiche alone would bring hundreds of them.
  if (entry.group === 'cartes' && !query.terms.some((term) => termIn(term, entry.titleText) || termIn(term, entry.contentText))) return 0;
  let score: Score = 3;
  for (const term of query.terms) {
    const found = termScore(term, entry);
    if (found === 0) return 0;
    if (found < score) score = found;
  }
  if (score < 3) return score;
  const title = entry.titleText.trim();
  const only = query.terms.length === 1 ? query.terms[0]! : undefined;
  if (title === query.text || (only?.kind === 'chapter' && entry.number === only.number)) return 5;
  return title.startsWith(query.text) ? 4 : 3;
}

const DATED: readonly SearchGroup[] = ['echeances', 'agenda'];

type Hit = { entry: SearchEntry; score: Score };

function compare(a: Hit, b: Hit, today: string): number {
  if (a.score !== b.score) return b.score - a.score;
  const [x, y] = [a.entry.date ?? '', b.entry.date ?? ''];
  const byTitle = a.entry.title.localeCompare(b.entry.title, 'fr', { sensitivity: 'base', numeric: true }) || a.entry.id.localeCompare(b.entry.id);
  if (DATED.includes(a.entry.group)) {
    // Coming first, soonest first; then the past, most recent first.
    const [nextA, nextB] = [x >= today, y >= today];
    if (nextA !== nextB) return nextA ? -1 : 1;
    return (nextA ? x.localeCompare(y) : y.localeCompare(x)) || byTitle;
  }
  return y.localeCompare(x) || byTitle;
}

export type SearchGroupResult = { group: SearchGroup; hits: { entry: SearchEntry; /** Only the content explains the result: show the excerpt. */ inContent: boolean }[] };

/** Results by group, in the order of the groups, best first. Empty groups are left out. */
export function search(index: SearchIndex, query: Query, filter: SearchFilter = 'tout'): SearchGroupResult[] {
  if (query.terms.length === 0) return [];
  const groups = FILTER_GROUPS[filter];
  const hits = new Map<SearchGroup, Hit[]>(groups.map((group) => [group, []]));
  for (const entry of index.entries) {
    const list = hits.get(entry.group);
    if (!list) continue;
    const score = scoreOf(entry, query);
    if (score > 0) list.push({ entry, score });
  }
  return groups
    .map((group) => ({
      group,
      hits: hits
        .get(group)!
        .sort((a, b) => compare(a, b, index.today))
        .map(({ entry, score }) => ({ entry, inContent: score === 1 })),
    }))
    .filter((result) => result.hits.length > 0);
}

// ---- Words found, shown ----

const WORD = /[\p{L}\p{N}\p{M}]+/gu;

/** Length, in the text shown, of the start of `word` that matches; 0 when it does not. */
function matchedLength(word: string, starts: readonly string[]): number {
  const folded = fold(word);
  const start = starts.filter((s) => folded.startsWith(s)).sort((a, b) => b.length - a.length)[0];
  if (start === undefined) return 0;
  // « œ » counts for two letters once folded: walk the word until enough letters are covered.
  let covered = 0;
  let length = 0;
  for (const char of word) {
    if (covered >= start.length) break;
    covered += fold(char).length;
    length += char.length;
  }
  return length;
}

const startsOf = (query: Query) => query.terms.flatMap((term) => (term.kind === 'word' ? [...term.parts, ...(term.joined ? [term.joined] : [])] : []));

export type MarkedText = { text: string; marked: boolean }[];

/** The text cut into parts, the ones found by the query marked (to be put in `<mark>` by React, never as HTML). */
export function highlight(text: string, query: Query): MarkedText {
  const source = text.normalize('NFC');
  const starts = startsOf(query);
  const parts: MarkedText = [];
  let from = 0;
  if (starts.length > 0) {
    for (const match of source.matchAll(WORD)) {
      const length = matchedLength(match[0], starts);
      if (length === 0) continue;
      if (match.index > from) parts.push({ text: source.slice(from, match.index), marked: false });
      parts.push({ text: source.slice(match.index, match.index + length), marked: true });
      from = match.index + length;
    }
  }
  if (from < source.length || parts.length === 0) parts.push({ text: source.slice(from), marked: false });
  return parts;
}

/** One line of the content around the words found: the passage holding the most of them. Null when there is none. */
export function contentExcerpt(entry: SearchEntry, query: Query): Piece[] | null {
  if (!entry.source?.text.trim()) return null;
  const starts = startsOf(query);
  const segments: Piece[][] = entry.source.markdown ? plainSegments(entry.source.text) : entry.source.text.split('\n').map((text) => [{ type: 'text', text }]);
  let best: Piece[] | undefined;
  let bestCount = 0;
  for (const segment of segments) {
    const text = normalize(segment.map((piece) => (piece.type === 'text' ? piece.text : ' ')).join(''));
    const count = query.terms.filter((term) => termIn(term, text)).length;
    if (count > bestCount) [best, bestCount] = [segment, count];
  }
  return best ? excerptAround(best, (text) => [...text.normalize('NFC').matchAll(WORD)].some((m) => matchedLength(m[0], starts) > 0)) : null;
}
