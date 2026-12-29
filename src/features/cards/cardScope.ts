// Cards the student asks for (P2-M28, conception §6.6): « Réviser ce DS », and « Réviser ces cartes » of a fiche, a
// chapter or a subject. These sessions are outside the dose of the day. Pure.
import type { Fiche, Flashcard } from '../../lib/schemas';
import { deadlineProgram, type DeadlineProgram, type ProgramData } from '../deadlines/program';
import { isKnown } from './spacing';

const SCOPE_KINDS = ['ds', 'fiche', 'chapitre', 'matiere'] as const;
export type CardScope = { kind: (typeof SCOPE_KINDS)[number]; id: string };

/** Address of the session on these cards: `/cartes?ds=<id>`. */
export function scopePath({ kind, id }: CardScope): string {
  return `/cartes?${kind}=${encodeURIComponent(id)}`;
}

/** The cards asked for by an address, or `null` for the session of the day. */
export function readScope(search: string): CardScope | null {
  const params = new URLSearchParams(search);
  for (const kind of SCOPE_KINDS) {
    const id = params.get(kind);
    if (id) return { kind, id };
  }
  return null;
}

type Cards = readonly Flashcard[];

/** Cards of these chapters: the ones attached to them, and the ones of their fiches. */
export function cardsOfChapters(chapterIds: readonly string[], cards: Cards, fiches: readonly Pick<Fiche, 'id' | 'chapterId'>[]): Flashcard[] {
  const chapters = new Set(chapterIds);
  const own = new Set(fiches.filter((f) => f.chapterId !== undefined && chapters.has(f.chapterId)).map((f) => f.id));
  return cards.filter((card) => (card.ficheId !== undefined ? own.has(card.ficheId) : card.chapterId !== undefined && chapters.has(card.chapterId)));
}

/** Cards of the program of a DS, chosen by hand or computed. */
export function programCards(program: Pick<DeadlineProgram, 'unit' | 'chapters' | 'fiches'>, cards: Cards, fiches: readonly Fiche[]): Flashcard[] {
  if (program.unit === 'chapitre') return cardsOfChapters(program.chapters.map((c) => c.id), cards, fiches);
  const own = new Set(program.fiches.map((f) => f.id));
  return cards.filter((card) => card.ficheId !== undefined && own.has(card.ficheId));
}

export function scopeCards({ kind, id }: CardScope, data: ProgramData & { cards: Cards }, today: string): Flashcard[] {
  switch (kind) {
    case 'ds': {
      const deadline = data.deadlines.find((d) => d.id === id);
      return deadline ? programCards(deadlineProgram(deadline, data, today), data.cards, data.fiches) : [];
    }
    case 'fiche':
      return data.cards.filter((card) => card.ficheId === id);
    case 'chapitre':
      return cardsOfChapters([id], data.cards, data.fiches);
    case 'matiere':
      return data.cards.filter((card) => card.subjectId === id);
  }
}

/** « 34 cartes sues sur 60 »: the cards set aside do not count. */
export function countKnown(cards: Cards): { known: number; total: number } {
  const active = cards.filter((card) => !card.suspended);
  return { known: active.filter(isKnown).length, total: active.length };
}
