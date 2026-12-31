// Status of a fiche (P2-M28, conception §6.6): computed from its flashcards once enough of them were seen, else the
// one chosen by hand. Every screen, chart and text for Claude reads it from here; `fiche.status` is never rewritten.
import type { Fiche, FicheStatus, Flashcard } from '../../lib/schemas';

/** The stored status is kept until this share of the cards was seen: new cards must not lower a mastered fiche. */
const SEEN_PERCENT = 50;
/** « Maîtrisée »: this share of the cards at this step or above. */
const MASTERED = { percent: 80, step: 3 };
/** « Moyen »: this share of the cards at this step or above. */
const HALFWAY = { percent: 50, step: 2 };

type CardState = Pick<Flashcard, 'ficheId' | 'suspended' | 'review'>;

const reaches = (percent: number, count: number, total: number) => count * 100 >= percent * total;

function enoughSeen(cards: readonly CardState[]): boolean {
  return cards.length > 0 && reaches(SEEN_PERCENT, cards.filter((card) => card.review).length, cards.length);
}

function statusFromCards(stored: FicheStatus, cards: readonly CardState[]): FicheStatus {
  if (!enoughSeen(cards)) return stored;
  const from = (step: number) => cards.filter((card) => (card.review?.step ?? -1) >= step).length;
  if (reaches(MASTERED.percent, from(MASTERED.step), cards.length)) return 'maitrise';
  return reaches(HALFWAY.percent, from(HALFWAY.step), cards.length) ? 'moyen' : 'a_revoir';
}

/** Cards that count for each fiche: the ones set aside do not. */
function cardsByFiche<T extends CardState>(cards: readonly T[]): Map<string, T[]> {
  const byFiche = new Map<string, T[]>();
  for (const card of cards) {
    if (card.ficheId === undefined || card.suspended) continue;
    const own = byFiche.get(card.ficheId);
    if (own) own.push(card);
    else byFiche.set(card.ficheId, [card]);
  }
  return byFiche;
}

/** The status of a fiche, from all the cards (its own are picked out). */
export function ficheStatus(fiche: Pick<Fiche, 'id' | 'status'>, cards: readonly CardState[]): FicheStatus {
  return statusFromCards(fiche.status, cardsByFiche(cards).get(fiche.id) ?? []);
}

/**
 * Where the status of a fiche comes from: chosen by hand (no card), its cards, or its cards soon (`waiting`: less than
 * half of them were seen, the one chosen by hand still shows). With cards, it can no longer be chosen by hand.
 */
export function statusSource(ficheId: string, cards: readonly CardState[]): 'manual' | 'waiting' | 'cards' {
  const own = cardsByFiche(cards).get(ficheId);
  if (!own) return 'manual';
  return enoughSeen(own) ? 'cards' : 'waiting';
}

/** Last result for each list of fiches: the components that read the same data share the same array. */
const computedLists = new WeakMap<readonly Fiche[], { cards: readonly Flashcard[]; result: Fiche[] }>();

/** The fiches with their computed status, to read (lists, charts, levels of the chapters, texts): never to write back. */
export function withFicheStatus(fiches: Fiche[], cards: readonly Flashcard[]): Fiche[] {
  if (cards.length === 0) return fiches;
  const known = computedLists.get(fiches);
  if (known?.cards === cards) return known.result;
  const byFiche = cardsByFiche(cards);
  let changed = false;
  const computed = fiches.map((fiche) => {
    const status = statusFromCards(fiche.status, byFiche.get(fiche.id) ?? []);
    if (status === fiche.status) return fiche;
    changed = true;
    return { ...fiche, status };
  });
  const result = changed ? computed : fiches;
  computedLists.set(fiches, { cards, result });
  return result;
}

/** The same for the whole data (a screen or a text that reads several collections). */
export function withStatuses<T extends { fiches: Fiche[]; cards: readonly Flashcard[] }>(data: T): T {
  const fiches = withFicheStatus(data.fiches, data.cards);
  return fiches === data.fiches ? data : { ...data, fiches };
}
