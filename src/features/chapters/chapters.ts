// Chapters (V2.1): the complete course of one part of the program, with fiches attached to it. Pure.
import type { Chapter, Deadline, Fiche, RevisionTask } from '../../lib/schemas';

/** Year's order: by number, then start date, then title. */
export function sortChapters(chapters: Chapter[]): Chapter[] {
  return [...chapters].sort(
    (a, b) =>
      (a.number ?? Number.MAX_SAFE_INTEGER) - (b.number ?? Number.MAX_SAFE_INTEGER) ||
      (a.startDate ?? '').localeCompare(b.startDate ?? '') ||
      a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' }),
  );
}

/** « Ch4 – Dérivation et convexité » (the number is not repeated when the title already starts with it). */
export function chapterLabel(chapter: Pick<Chapter, 'number' | 'title'>): string {
  if (chapter.number === undefined || /^ch(apitre)?\s*\d+/i.test(chapter.title)) return chapter.title;
  return `Ch${chapter.number} – ${chapter.title}`;
}

/** Number proposed for a new chapter of a subject: one more than the highest. */
export function nextChapterNumber(chapters: Chapter[], subjectId: string): number {
  const numbers = chapters.filter((c) => c.subjectId === subjectId && c.number !== undefined).map((c) => c.number!);
  return numbers.length > 0 ? Math.max(...numbers) + 1 : 1;
}

export function createChapter(input: { id: string; subjectId: string; title: string; number?: number; startDate?: string }): Chapter {
  return {
    id: input.id,
    subjectId: input.subjectId,
    title: input.title,
    ...(input.number !== undefined ? { number: input.number } : {}),
    ...(input.startDate ? { startDate: input.startDate } : {}),
    contentMd: '',
    status: 'a_revoir',
  };
}

/** Fiches attached to a chapter, most recent course first. */
export function fichesOfChapter(fiches: Fiche[], chapterId: string): Fiche[] {
  return fiches
    .filter((f) => f.chapterId === chapterId)
    .sort((a, b) => b.courseDate.localeCompare(a.courseDate) || a.title.localeCompare(b.title, 'fr'));
}

/** Chapters on the program of a deadline (in the year's order); empty when it is planned with fiches. */
export function scopeChapters(deadline: Pick<Deadline, 'chapterIds'>, chapters: Chapter[]): Chapter[] {
  if (!deadline.chapterIds || deadline.chapterIds.length === 0) return [];
  const ids = new Set(deadline.chapterIds);
  return sortChapters(chapters.filter((c) => ids.has(c.id)));
}

export type RevisionTarget = {
  kind: 'fiche' | 'chapter';
  id: string;
  title: string;
  subjectId: string;
  /** Screen of the fiche or of the chapter. */
  href: string;
};

/** What a revision session is about: its fiche or its chapter (undefined once deleted). */
export function revisionTarget(
  task: Pick<RevisionTask, 'ficheId' | 'chapterId'>,
  ficheById: ReadonlyMap<string, Fiche>,
  chapterById: ReadonlyMap<string, Chapter>,
): RevisionTarget | undefined {
  if (task.chapterId !== undefined) {
    const chapter = chapterById.get(task.chapterId);
    return chapter && { kind: 'chapter', id: chapter.id, title: chapterLabel(chapter), subjectId: chapter.subjectId, href: `/chapitres/${chapter.id}` };
  }
  const fiche = task.ficheId !== undefined ? ficheById.get(task.ficheId) : undefined;
  return fiche && { kind: 'fiche', id: fiche.id, title: fiche.title, subjectId: fiche.subjectId, href: `/fiches/${fiche.id}` };
}

/** Key of the revised unit of a session, used by the planner (a fiche id, or `chapter:` + chapter id). */
export function revisionUnitKey(task: Pick<RevisionTask, 'ficheId' | 'chapterId'>): string {
  return task.chapterId !== undefined ? `chapter:${task.chapterId}` : (task.ficheId ?? '');
}
