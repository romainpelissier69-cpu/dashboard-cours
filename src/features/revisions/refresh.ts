// « À rafraîchir » (P2-M28, conception §6.6): what has no flashcard comes back too. Two things at most on the home
// screen, among those well known a month ago and not seen since. Pure.
import { daysBetween } from '../../lib/dates';
import type { Flashcard } from '../../lib/schemas';
import { chapterDate } from '../deadlines/program';
import { chapterLevel, READY_LEVEL } from '../mastery/mastery';
import { chapterUnit, ficheUnit, reviewDays, type Reviewable, type RevisionData, type RevisionUnit } from './revisions';

/** Lines shown at most. */
export const REFRESH_LIMIT = 2;
/** Days without a revision before something is offered again. */
export const REFRESH_AFTER_DAYS = 30;

/** `since`: day of the last revision (`revised`), else of the course; undefined for a chapter without any date. */
export type RefreshItem = { unit: RevisionUnit; since?: string; revised: boolean };

/**
 * Chapters at level 3 or 4 without any flashcard, and fiches « maîtrisées » without flashcards outside such chapters
 * (a chapter stands for its fiches), not revised for 30 days: the last revision, else the day of the course. Oldest
 * first. What is checked today is left out of the count, so a ticked line stays where it is until tomorrow.
 * `listed`: units already in « Révisions du jour » (`kind:id`), never offered twice.
 *
 * The fiches must carry the status shown everywhere (`withStatuses`).
 */
export function toRefresh(data: RevisionData & { cards: readonly Flashcard[] }, today: string, listed: ReadonlySet<string>): RefreshItem[] {
  // Cards set aside bring nothing back.
  const cards = data.cards.filter((card) => !card.suspended);
  const withCards = new Set(cards.flatMap((card) => card.ficheId ?? []));
  const chaptersWithCards = new Set([
    ...cards.flatMap((card) => card.chapterId ?? []),
    ...data.fiches.flatMap((fiche) => (withCards.has(fiche.id) && fiche.chapterId !== undefined ? [fiche.chapterId] : [])),
  ]);
  const seen = (items: readonly Reviewable[], courseDate: string | undefined) => {
    const last = items.flatMap(reviewDays).filter((day) => day < today).sort().pop();
    return { since: last ?? courseDate, revised: last !== undefined };
  };

  const solid = data.chapters.filter((chapter) => !chaptersWithCards.has(chapter.id) && (chapterLevel(chapter, data.subjects, data.fiches).level ?? 0) >= READY_LEVEL);
  const carried = new Set(solid.map((chapter) => chapter.id));
  const items: RefreshItem[] = [
    ...solid.map((chapter) => {
      // Revising one of its fiches is also seeing the chapter again.
      const own = data.fiches.filter((fiche) => fiche.chapterId === chapter.id);
      return { unit: chapterUnit(chapter, today, data), ...seen([chapter, ...own], chapterDate(chapter, data.fiches)) };
    }),
    ...data.fiches
      .filter((fiche) => fiche.status === 'maitrise' && !withCards.has(fiche.id) && !(fiche.chapterId !== undefined && carried.has(fiche.chapterId)))
      .map((fiche) => ({ unit: ficheUnit(fiche, today), ...seen([fiche], fiche.courseDate) })),
  ];
  const shownWithChapter = (unit: RevisionUnit) => {
    const chapterId = unit.kind === 'fiche' ? data.fiches.find((fiche) => fiche.id === unit.id)?.chapterId : undefined;
    return chapterId !== undefined && listed.has(`chapter:${chapterId}`);
  };
  return items
    .filter(({ unit, since }) => !listed.has(`${unit.kind}:${unit.id}`) && !shownWithChapter(unit) && (since === undefined || daysBetween(since, today) >= REFRESH_AFTER_DAYS))
    .sort((a, b) => (a.since ?? '9').localeCompare(b.since ?? '9') || a.unit.title.localeCompare(b.unit.title, 'fr', { sensitivity: 'base', numeric: true }))
    .slice(0, REFRESH_LIMIT);
}
