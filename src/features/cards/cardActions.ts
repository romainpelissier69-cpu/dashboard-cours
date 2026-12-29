// What the buttons of the flashcards do (P2-M28): each answer is saved in the data at once, on this device. Every
// « Annuler » undoes its own change only: other answers may have been given meanwhile.
import { todayLocal } from '../../lib/dates';
import type { CardReview, Flashcard } from '../../lib/schemas';
import * as ops from '../../store/operations';
import { useAppStore } from '../../store/useAppStore';
import { showToast } from '../../ui/toast';
import { nextReview, type Answer } from './spacing';

/** Changes one card of the current data; does nothing when it was deleted meanwhile. */
function changeCard(cardId: string, change: (card: Flashcard) => Flashcard): void {
  const { cards, update } = useAppStore.getState();
  const card = cards.find((c) => c.id === cardId);
  if (!card) return;
  const next = change(card);
  if (next !== card) update((data) => ops.upsertCard(data, next));
}

/** Saves an answer. `free`: the student chose these cards (« Réviser ce DS »), outside the dose of the day. */
export function answerCard(cardId: string, answer: Answer, free: boolean): void {
  changeCard(cardId, (card) => {
    const review = nextReview(card.review, answer, todayLocal(), free);
    return review === card.review ? card : { ...card, review };
  });
}

/** Gives a card the state it had before an answer. */
export function restoreReview(cardId: string, before: CardReview | undefined): void {
  changeCard(cardId, (card) => {
    if (card.review === before) return card;
    const { review: _review, ...rest } = card;
    void _review;
    return before ? { ...rest, review: before } : rest;
  });
}

export function setSuspended(cardId: string, suspended: boolean): void {
  changeCard(cardId, (card) => {
    const { suspended: _suspended, ...rest } = card;
    void _suspended;
    return suspended ? { ...rest, suspended: true } : rest;
  });
}

/** « Mettre de côté »: the card is kept, with its progress, but no longer shown. */
export function suspendCard(cardId: string): void {
  setSuspended(cardId, true);
  showToast('Carte mise de côté', { label: 'Annuler', run: () => setSuspended(cardId, false) });
}

/** Checks (or unchecks) several fiches as revised today, in one change. */
export function markRevised(ficheIds: readonly string[], revised: boolean): void {
  if (ficheIds.length === 0) return;
  const today = todayLocal();
  useAppStore.getState().update((data) => ficheIds.reduce((next, id) => ops.setReviewed(next, { kind: 'fiche', id }, revised, today), data));
}

/** « 4 fiches marquées révisées »: the only message of the end of a session. */
export function announceRevised(ficheIds: readonly string[], onUndo: () => void): void {
  const many = ficheIds.length > 1;
  showToast(`${ficheIds.length} fiche${many ? 's' : ''} marquée${many ? 's' : ''} révisée${many ? 's' : ''}`, {
    label: 'Annuler',
    run: () => {
      markRevised(ficheIds, false);
      onUndo();
    },
  });
}
