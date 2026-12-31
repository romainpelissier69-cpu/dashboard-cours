import { describe, expect, it } from 'vitest';
import type { Flashcard } from '../../lib/schemas';
import { makeCard, makeFiche } from '../../test/fixtures';
import { addCards, cardsLeft, giveAnswer, revisedFiches, sessionProgress, sessionSummary, startSession, undoAnswer, type SessionState } from './cardSession';
import type { Answer } from './spacing';

const today = '2026-12-29';
const deck = (...ids: string[]): Flashcard[] => ids.map((id) => makeCard({ id }));
const mapOf = (cards: Flashcard[]) => new Map(cards.map((c) => [c.id, c]));

/** Answers the card on the screen. */
function answer(state: SessionState, cards: Flashcard[], value: Answer, spentMs = 10_000): SessionState {
  return giveAnswer(state, cardsLeft(state, mapOf(cards))[0]!, value, undefined, spentMs);
}
const ids = (state: SessionState, cards: Flashcard[]) => cardsLeft(state, mapOf(cards)).map((entry) => entry.cardId);

describe('session of flashcards', () => {
  it('shows each card once, and a missed one again at the end', () => {
    const cards = deck('a', 'b', 'c');
    let state = answer(startSession(cards), cards, 'pas_su');
    expect(ids(state, cards)).toEqual(['b', 'c', 'a']);
    state = answer(answer(state, cards, 'su'), cards, 'moyen');
    expect(ids(state, cards)).toEqual(['a']);
    // Known this time: the session is over.
    expect(ids(answer(state, cards, 'su'), cards)).toEqual([]);
  });

  it('shows a missed card again twice at most', () => {
    const cards = deck('a');
    let state = startSession(cards);
    const shown: number[] = [];
    while (cardsLeft(state, mapOf(cards)).length > 0) {
      shown.push(cardsLeft(state, mapOf(cards))[0]!.repeat);
      state = answer(state, cards, 'pas_su');
    }
    expect(shown).toEqual([0, 1, 2]);
  });

  it('counts a card once in the progress, and says how many come back', () => {
    const cards = deck('a', 'b', 'c');
    const progress = (state: SessionState) => sessionProgress(state, cardsLeft(state, mapOf(cards)));
    let state = startSession(cards);
    expect(progress(state)).toEqual({ position: 1, total: 3, repeats: 0 });
    state = answer(state, cards, 'pas_su');
    expect(progress(state)).toEqual({ position: 2, total: 3, repeats: 0 });
    state = answer(answer(state, cards, 'pas_su'), cards, 'su');
    expect(progress(state)).toEqual({ position: 3, total: 3, repeats: 2 });
    state = answer(answer(state, cards, 'su'), cards, 'su');
    expect(progress(state)).toEqual({ position: 3, total: 3, repeats: 0 });
  });

  it('takes back the last answer, with the state of the card before it', () => {
    const cards = deck('a', 'b');
    const review = { step: 2, dueOn: today, lastOn: '2026-12-22', count: 3, lapses: 0 };
    const start = startSession(cards);
    const after = giveAnswer(start, start.queue[0]!, 'pas_su', review, 5000);
    const back = undoAnswer(after)!;
    expect(back.undone).toMatchObject({ cardId: 'a', answer: 'pas_su', before: review });
    expect(back.state).toEqual(start);
    expect(undoAnswer(start)).toBeNull();
  });

  it('skips a card set aside or deleted, and finds it again at the same place', () => {
    const cards = deck('a', 'b', 'c');
    const state = startSession(cards);
    const aside = cards.map((c) => (c.id === 'a' ? { ...c, suspended: true } : c));
    expect(ids(state, aside)).toEqual(['b', 'c']);
    expect(sessionProgress(state, cardsLeft(state, mapOf(aside)))).toEqual({ position: 1, total: 2, repeats: 0 });
    // « b » is answered while « a » is aside; « Annuler » brings « b » back first.
    const answered = answer(state, aside, 'su');
    expect(ids(answered, aside)).toEqual(['c']);
    expect(ids(answered, cards)).toEqual(['a', 'c']);
    expect(ids(undoAnswer(answered)!.state, cards)).toEqual(['b', 'a', 'c']);
  });

  it('adds cards at the end, never one that is waiting', () => {
    const cards = deck('a', 'b', 'c');
    const state = answer(startSession(cards.slice(0, 2)), cards, 'pas_su');
    expect(ids(addCards(state, cards), cards)).toEqual(['b', 'a', 'c']);
  });

  it('sums up the first answers, and one minute per card at most', () => {
    const cards = deck('a', 'b', 'c');
    let state = startSession(cards);
    state = answer(state, cards, 'pas_su', 3_600_000);
    state = answer(state, cards, 'su', 30_000);
    state = answer(state, cards, 'moyen', 30_000);
    // « a » comes back and is known: it stays « à revoir » (tomorrow).
    state = answer(state, cards, 'su', 1000);
    expect(sessionSummary(state)).toEqual({ seen: 3, known: 1, toReview: 2, minutes: 2 });
    expect(sessionSummary(startSession(cards))).toEqual({ seen: 0, known: 0, toReview: 0, minutes: 1 });
  });
});

describe('fiches revised by a session', () => {
  const fiches = [makeFiche({ id: 'f1' }), makeFiche({ id: 'f2' }), makeFiche({ id: 'f3', lastReviewedAt: today, reviewedOn: [today] })];
  const of = (ficheId: string, count: number, overrides: Partial<Flashcard> = {}) =>
    Array.from({ length: count }, (_, i) => makeCard({ id: `${ficheId}-${i}`, ficheId, ...overrides }));
  const seenToday = { step: 1, dueOn: '2027-01-01', lastOn: today, count: 1, lapses: 0 };

  it('needs three cards, or all of them when there are fewer', () => {
    const cards = [...of('f1', 12), ...of('f2', 2)];
    expect(revisedFiches(fiches, cards, new Set(['f1-0', 'f1-1', 'f2-0']), today)).toEqual([]);
    expect(revisedFiches(fiches, cards, new Set(['f1-0', 'f1-1', 'f1-2', 'f2-0', 'f2-1']), today)).toEqual(['f1', 'f2']);
  });

  it('counts the cards answered earlier today (session closed too soon, other device)', () => {
    const cards = [...of('f1', 5), makeCard({ id: 'x', ficheId: 'f1', review: seenToday }), makeCard({ id: 'y', ficheId: 'f1', review: seenToday })];
    expect(revisedFiches(fiches, cards, new Set(['f1-0']), today)).toEqual(['f1']);
    // Nothing answered in this session: nothing to mark, even with enough cards seen earlier.
    expect(revisedFiches(fiches, [...cards, makeCard({ id: 'z', ficheId: 'f1', review: seenToday })], new Set(), today)).toEqual([]);
  });

  it('leaves out a fiche already checked, and counts a card set aside after its answer', () => {
    expect(revisedFiches(fiches, of('f3', 3), new Set(['f3-0', 'f3-1', 'f3-2']), today)).toEqual([]);
    const cards = of('f1', 4).map((c, i) => (i === 0 ? { ...c, suspended: true } : c));
    expect(revisedFiches(fiches, cards, new Set(['f1-0', 'f1-1', 'f1-2']), today)).toEqual(['f1']);
  });
});
