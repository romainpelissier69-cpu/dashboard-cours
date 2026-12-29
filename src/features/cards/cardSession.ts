// A session of flashcards while it runs (P2-M28, conception §6.6): the cards left to show, the answers given and what
// « Annuler » needs. Pure. The page keeps it in memory only: each answer is saved in the data at once, so closing the
// app loses nothing but the cards that were to come back at the end.
import type { CardReview, Fiche, Flashcard } from '../../lib/schemas';
import { isReviewedOn } from '../revisions/revisions';
import { MAX_REPEATS, type Answer } from './spacing';

/** A card to show. `repeat`: 0 the first time, then 1 and 2 when a missed card comes back at the end. */
export type SessionEntry = { cardId: string; repeat: number };

export type GivenAnswer = SessionEntry & {
  answer: Answer;
  /** Time spent on the card. */
  spentMs: number;
  /** The card before this answer, and the cards that were left: what « Annuler » gives back. */
  before: CardReview | undefined;
  queue: readonly SessionEntry[];
};

export type SessionState = { queue: readonly SessionEntry[]; answers: readonly GivenAnswer[] };

type CardMap = ReadonlyMap<string, Flashcard>;

/** A card counts one minute at most, however long it stays on the screen. */
export const MAX_CARD_MS = 60_000;

/** Cards of a fiche to answer in a day for it to count as revised (all of them when it has fewer). */
const REVISED_AFTER = 3;

function toEntries(cards: readonly Pick<Flashcard, 'id'>[]): SessionEntry[] {
  return cards.map((card) => ({ cardId: card.id, repeat: 0 }));
}

export function startSession(cards: readonly Pick<Flashcard, 'id'>[]): SessionState {
  return { queue: toEntries(cards), answers: [] };
}

/**
 * The cards really left to show: the ones set aside or deleted meanwhile are skipped. They stay in the state, so
 * « Annuler » (of « Mettre de côté », of a deletion) puts them back at the same place.
 */
export function cardsLeft(state: SessionState, cards: CardMap): SessionEntry[] {
  return state.queue.filter((entry) => {
    const card = cards.get(entry.cardId);
    return card !== undefined && !card.suspended;
  });
}

/** Takes an answer to the card on the screen: a missed one comes back at the end of the session, twice at most. */
export function giveAnswer(state: SessionState, entry: SessionEntry, answer: Answer, before: CardReview | undefined, spentMs: number): SessionState {
  const index = state.queue.indexOf(entry);
  if (index < 0) return state;
  const queue = [...state.queue.slice(0, index), ...state.queue.slice(index + 1)];
  if (answer === 'pas_su' && entry.repeat < MAX_REPEATS) queue.push({ cardId: entry.cardId, repeat: entry.repeat + 1 });
  const given: GivenAnswer = { ...entry, answer, before, queue: state.queue, spentMs: Math.min(Math.max(spentMs, 0), MAX_CARD_MS) };
  return { queue, answers: [...state.answers, given] };
}

/** Takes back the last answer: the card returns on the screen, and `undone.before` goes back in the data. */
export function undoAnswer(state: SessionState): { state: SessionState; undone: GivenAnswer } | null {
  const undone = state.answers[state.answers.length - 1];
  if (!undone) return null;
  // The undone card first, even when others were set aside before it since then.
  const own = undone.queue.find((entry) => entry.cardId === undone.cardId)!;
  return { state: { queue: [own, ...undone.queue.filter((entry) => entry !== own)], answers: state.answers.slice(0, -1) }, undone };
}

/** More cards at the end (« Encore 10 », the next batch of a DS), never one that is already waiting. */
export function addCards(state: SessionState, cards: readonly Pick<Flashcard, 'id'>[]): SessionState {
  const waiting = new Set(state.queue.map((entry) => entry.cardId));
  return { ...state, queue: [...state.queue, ...toEntries(cards.filter((card) => !waiting.has(card.id)))] };
}

/** Every card answered in this session, once. */
export function answeredIds(state: SessionState): Set<string> {
  return new Set(state.answers.map((given) => given.cardId));
}

export type SessionProgress = {
  /** Rank of the card on the screen among the cards of the session, and their number (a card counts once). */
  position: number;
  total: number;
  /** Cards to see again at the end, the one on the screen included; 0 while there are cards seen for the first time. */
  repeats: number;
};

export function sessionProgress(state: SessionState, left: readonly SessionEntry[]): SessionProgress {
  const answered = answeredIds(state);
  const total = new Set([...answered, ...left.map((entry) => entry.cardId)]).size;
  const current = left[0];
  const repeating = current !== undefined && current.repeat > 0;
  return { position: Math.min(answered.size + (current && !answered.has(current.cardId) ? 1 : 0), total), total, repeats: repeating ? left.length : 0 };
}

export type SessionSummary = { seen: number; known: number; toReview: number; minutes: number };

/** Cards seen, known and to see again, from the first answer to each card; minutes rounded up. */
export function sessionSummary(state: SessionState): SessionSummary {
  const first = new Map<string, Answer>();
  for (const given of state.answers) if (!first.has(given.cardId)) first.set(given.cardId, given.answer);
  const known = [...first.values()].filter((answer) => answer === 'su').length;
  const spent = state.answers.reduce((sum, given) => sum + given.spentMs, 0);
  return { seen: first.size, known, toReview: first.size - known, minutes: Math.max(1, Math.round(spent / 60_000)) };
}

/**
 * Fiches this session revised (P2-M28, nothing left to check by hand): among the ones with a card answered here, those
 * with at least three cards answered today, or all of them when they have fewer. Already checked ones are left out.
 */
export function revisedFiches(fiches: readonly Fiche[], cards: readonly Flashcard[], answered: ReadonlySet<string>, today: string): string[] {
  const active = new Map<string, number>();
  const seen = new Map<string, number>();
  const touched = new Set<string>();
  for (const card of cards) {
    if (card.ficheId === undefined) continue;
    if (!card.suspended) active.set(card.ficheId, (active.get(card.ficheId) ?? 0) + 1);
    if (answered.has(card.id)) touched.add(card.ficheId);
    if (answered.has(card.id) || card.review?.lastOn === today) seen.set(card.ficheId, (seen.get(card.ficheId) ?? 0) + 1);
  }
  return fiches
    .filter((fiche) => touched.has(fiche.id) && !isReviewedOn(fiche, today) && seen.get(fiche.id)! >= Math.min(REVISED_AFTER, active.get(fiche.id) ?? 0))
    .map((fiche) => fiche.id);
}
