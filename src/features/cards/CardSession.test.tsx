// The daily flashcards on the screen (P2-M28): the card of Aujourd'hui, then the full-screen session.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { courseHomeShown } from '../../test/courseHome';
import { addDays, todayLocal } from '../../lib/dates';
import type { Flashcard } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { useToastStore } from '../../ui/toast';
import { makeCard, makeFiche, makeSubject } from '../../test/fixtures';
import { resetStore } from '../../test/store';
import { getSyncEngine } from '../account/autoSync';

const today = todayLocal();
let now = 1_000_000;
/** Lets some time pass: a tap right after another one is ignored, and the time of each card is measured. */
const wait = (ms = 1000) => {
  now += ms;
};

const subjects = [makeSubject(), makeSubject({ id: 'maths', name: 'Maths', color: '#f8c9b0' })];
const fiches = [
  makeFiche({ id: 'asie', title: 'Asie-Pacifique', contentMd: '# Asie\n\nLe cours complet.' }),
  makeFiche({ id: 'suites', subjectId: 'maths', title: 'Suites' }),
];
const deck: Flashcard[] = [
  makeCard({ id: 'a1', ficheId: 'asie', front: 'Capitale du Japon ?', back: 'Tokyo.' }),
  makeCard({ id: 'a2', ficheId: 'asie', front: 'Capitale de la Chine ?', back: 'Pékin.' }),
  makeCard({ id: 's1', subjectId: 'maths', ficheId: 'suites', front: 'Suite croissante et majorée ?', back: 'Elle converge.' }),
];
const review = (cardId: string) => useAppStore.getState().cards.find((c) => c.id === cardId)?.review;
const fiche = (id: string) => useAppStore.getState().fiches.find((f) => f.id === id)!;

function open(path = '/cartes') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}
/** Opens the session from the home screen. */
async function start(name: RegExp = /Commencer|Continuer/) {
  const view = open('/cours');
  fireEvent.click(screen.getByRole('button', { name }));
  await screen.findByRole('main');
  await screen.findByRole('button', { name: 'Quitter la session' });
  return view;
}
const question = () => screen.getByRole('region', { name: 'Question' });
function reveal() {
  wait();
  fireEvent.click(screen.getByRole('button', { name: /Voir la réponse/ }));
}
function answer(name: 'Pas su' | 'Moyen' | 'Su') {
  reveal();
  wait(9000);
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}`) }));
}

describe('session of flashcards', () => {
  beforeEach(() => {
    now = 1_000_000;
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    useToastStore.setState({ toast: null });
    resetStore({ subjects, fiches, cards: deck });
  });
  afterEach(() => vi.restoreAllMocks());

  it('starts from the home screen, shows a question, then its answer with the next delays', async () => {
    const home = open('/cours');
    await courseHomeShown();
    const card = screen.getByRole('region', { name: 'Flashcards' });
    expect(within(card).getByText('3 cartes, environ 1 min')).toBeInTheDocument();
    home.unmount();

    await start();
    expect(document.title).toBe('Flashcards · Dashboard Cours');
    expect(screen.getByText(/1 \/ 3/)).toBeInTheDocument();
    // The subjects are mixed; the most recent course comes first among the same dates, then the ids.
    expect(question()).toHaveTextContent('Capitale du Japon ?');
    expect(screen.getByText('Histoire')).toBeInTheDocument();
    expect(screen.queryByText('Tokyo.')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Su/ })).not.toBeInTheDocument();

    // Anywhere on the card shows the answer.
    wait();
    fireEvent.click(question());
    const shown = screen.getByRole('region', { name: 'Réponse' });
    expect(shown).toHaveTextContent('Capitale du Japon ?Tokyo.');
    expect(screen.getByRole('button', { name: /^Pas su/ })).toHaveTextContent('demain');
    expect(screen.getByRole('button', { name: /^Moyen/ })).toHaveTextContent('demain');
    expect(screen.getByRole('button', { name: /^Su/ })).toHaveTextContent('dans 3 jours');
    // Nothing is saved until an answer is given.
    expect(review('a1')).toBeUndefined();
  });

  it('saves each answer at once, brings a missed card back at the end, then sums up', async () => {
    await start();
    answer('Pas su');
    expect(review('a1')).toEqual({ step: 0, dueOn: addDays(today, 1), lastOn: today, count: 1, lapses: 1 });
    expect(question()).toHaveTextContent('Suite croissante');
    expect(screen.getByText(/2 \/ 3/)).toBeInTheDocument();
    answer('Su');
    answer('Moyen');
    // The missed card again: this answer changes nothing.
    expect(question()).toHaveTextContent('Capitale du Japon ?');
    expect(screen.getByText('Encore 1 carte à revoir')).toBeInTheDocument();
    answer('Su');
    expect(review('a1')).toEqual({ step: 0, dueOn: addDays(today, 1), lastOn: today, count: 1, lapses: 1 });

    expect(screen.getByRole('heading', { level: 1, name: 'C’est fait pour aujourd’hui' })).toBeInTheDocument();
    const tile = (label: string) => screen.getByText(label, { selector: 'dt' }).parentElement;
    expect(within(tile('vues')!).getByText('3', { selector: '.sr-only' })).toBeInTheDocument();
    expect(within(tile('sue')!).getByText('1', { selector: '.sr-only' })).toBeInTheDocument();
    expect(within(tile('à revoir')!).getByText('2', { selector: '.sr-only' })).toBeInTheDocument();
    expect(screen.getByText('Prochaines cartes demain.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Encore/ })).not.toBeInTheDocument();

    wait();
    fireEvent.click(screen.getByRole('button', { name: 'Terminer' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Focus cours' })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Flashcards' })).getByText('C’est fait pour aujourd’hui')).toBeInTheDocument();
  });

  it('marks the revised fiches by itself, and « Annuler » takes it back for good', async () => {
    await start();
    answer('Su');
    expect(fiche('asie').lastReviewedAt).toBeUndefined();
    answer('Su');
    answer('Su');
    // Both fiches have fewer than three cards: all of them were answered.
    expect(screen.getByRole('status')).toHaveTextContent('2 fiches marquées révisées');
    expect(fiche('asie').lastReviewedAt).toBe(today);
    fireEvent.click(within(screen.getByRole('status')).getByRole('button', { name: 'Annuler' }));
    expect(fiche('asie').lastReviewedAt).toBeUndefined();
    expect(review('a1')).toBeDefined();
    wait();
    fireEvent.click(screen.getByRole('button', { name: 'Terminer' }));
    expect(fiche('asie').lastReviewedAt).toBeUndefined();
  });

  it('loses nothing when leaving in the middle, and goes on later', async () => {
    const view = await start();
    answer('Su');
    fireEvent.click(screen.getByRole('button', { name: 'Quitter la session' }));
    const card = screen.getByRole('region', { name: 'Flashcards' });
    expect(within(card).getByText(/^1 sur 3 cartes, encore environ 1 min/)).toBeInTheDocument();
    view.unmount();

    // The app was closed: the count of the day comes from the cards.
    await start(/^Continuer \(2 restantes\)$/);
    expect(screen.getByText(/1 \/ 2/)).toBeInTheDocument();
    answer('Su');
    answer('Su');
    // The cards answered before closing count for their fiche.
    expect(fiche('asie').lastReviewedAt).toBe(today);
  });

  it('checks the fiches when the app is hidden, for a phone that closes it, and tells it at the end', async () => {
    await start();
    answer('Su');
    answer('Su');
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(fiche('suites').lastReviewedAt).toBe(today);
    expect(useToastStore.getState().toast).toBeNull();
    visibility.mockReturnValue('visible');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    answer('Su');
    expect(screen.getByRole('status')).toHaveTextContent('2 fiches marquées révisées');
  });

  it('works with the keyboard, French layout included', async () => {
    await start();
    const press = (init: KeyboardEventInit) => {
      wait();
      fireEvent.keyDown(document.activeElement ?? document.body, init);
    };
    // No answer before the answer is shown.
    press({ key: '3', code: 'Digit3' });
    expect(review('a1')).toBeUndefined();
    press({ key: ' ', code: 'Space' });
    expect(screen.getByRole('region', { name: 'Réponse' })).toHaveFocus();
    press({ key: '"', code: 'Digit3' });
    expect(review('a1')).toMatchObject({ step: 1 });
    press({ key: ' ', code: 'Space' });
    press({ key: '&', code: 'Digit1' });
    expect(review('s1')).toMatchObject({ step: 0, lapses: 1 });
    press({ key: ' ', code: 'Space' });
    press({ key: '2' });
    expect(review('a2')).toMatchObject({ step: 0, lapses: 0 });
    press({ key: 'Escape' });
    expect(screen.getByRole('heading', { level: 1, name: 'Focus cours' })).toBeInTheDocument();
  });

  it('takes back the last answer and shows its card again, answer visible', async () => {
    await start();
    expect(screen.getByRole('button', { name: 'Annuler la dernière réponse' })).toBeDisabled();
    answer('Pas su');
    fireEvent.click(screen.getByRole('button', { name: 'Annuler la dernière réponse' }));
    expect(review('a1')).toBeUndefined();
    expect(screen.getByRole('region', { name: 'Réponse' })).toHaveTextContent('Tokyo.');
    wait();
    fireEvent.click(screen.getByRole('button', { name: /^Su/ }));
    expect(review('a1')).toMatchObject({ step: 1, count: 1, lapses: 0 });
    answer('Su');
    answer('Su');
    // The missed answer was taken back: the card does not come back at the end.
    expect(screen.getByRole('heading', { level: 1, name: 'C’est fait pour aujourd’hui' })).toBeInTheDocument();
  });

  it('ignores the second tap of a double tap', async () => {
    await start();
    reveal();
    wait(100);
    fireEvent.click(screen.getByRole('button', { name: /^Moyen/ }));
    expect(review('a1')).toBeUndefined();
    wait(200);
    fireEvent.click(screen.getByRole('button', { name: /^Moyen/ }));
    expect(review('a1')).toMatchObject({ step: 0 });
  });

  it('sets a card aside, shows its fiche and edits its text without touching its progress', async () => {
    resetStore({ subjects, fiches, cards: deck.map((c) => (c.id === 'a1' ? { ...c, review: { step: 2, dueOn: today, lastOn: addDays(today, -7), count: 4, lapses: 1 } } : c)) });
    await start();
    const menu = (item: string) => {
      fireEvent.click(screen.getByRole('button', { name: 'Autres actions' }));
      fireEvent.click(screen.getByRole('menuitem', { name: item }));
    };
    menu('Voir la fiche');
    const source = screen.getByRole('dialog', { name: 'Asie-Pacifique' });
    expect(within(source).getByText('Le cours complet.')).toBeInTheDocument();
    // Échap closes the fiche, not the session; the keys of the answers do nothing behind it.
    fireEvent.keyDown(source, { key: '3', code: 'Digit3' });
    fireEvent.keyDown(source, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(question()).toHaveTextContent('Capitale du Japon ?');

    menu('Modifier la carte');
    const form = screen.getByRole('dialog', { name: 'Modifier la carte' });
    fireEvent.change(within(form).getByLabelText('Question'), { target: { value: '' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Enregistrer' }));
    expect(within(form).getByRole('alert')).toHaveTextContent('La question est vide');
    fireEvent.change(within(form).getByLabelText('Question'), { target: { value: 'Quelle est la capitale du Japon ?' } });
    // Typed text is not lost by pressing Échap.
    fireEvent.keyDown(form, { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(within(form).getByRole('button', { name: 'Enregistrer' }));
    expect(question()).toHaveTextContent('Quelle est la capitale du Japon ?');
    expect(review('a1')).toEqual({ step: 2, dueOn: today, lastOn: addDays(today, -7), count: 4, lapses: 1 });

    menu('Mettre de côté');
    expect(useAppStore.getState().cards.find((c) => c.id === 'a1')?.suspended).toBe(true);
    expect(question()).not.toHaveTextContent('Japon');
    expect(screen.getByText(/1 \/ 2/)).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('status')).getByRole('button', { name: 'Annuler' }));
    expect(useAppStore.getState().cards.find((c) => c.id === 'a1')).not.toHaveProperty('suspended');
    expect(question()).toHaveTextContent('Japon');
  });

  it('measures the time spent, at most a minute per card, without the moments the phone was locked', async () => {
    await start();
    reveal();
    wait(30_000);
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    wait(3_600_000);
    visibility.mockReturnValue('visible');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    wait(4000);
    fireEvent.click(screen.getByRole('button', { name: /^Su/ }));
    expect(JSON.parse(localStorage.getItem('dashboard-cours:card-pace')!)).toEqual({ cards: 1, seconds: 35 });
    reveal();
    wait(3_600_000);
    fireEvent.click(screen.getByRole('button', { name: /^Su/ }));
    expect(JSON.parse(localStorage.getItem('dashboard-cours:card-pace')!)).toEqual({ cards: 2, seconds: 95 });
  });

  it('holds the sending back until its end, then lets it go with the time counted (criterion 9)', async () => {
    const minutesSent: number[] = [];
    const release = vi.fn(() => void minutesSent.push(useAppStore.getState().studySessions.reduce((sum, s) => sum + s.durationMin, 0)));
    const hold = vi.spyOn(getSyncEngine(), 'hold').mockReturnValue(release);
    await start();
    answer('Su');
    answer('Su');
    wait(50_000);
    expect(hold).toHaveBeenCalledTimes(1);
    expect(release).not.toHaveBeenCalled();
    answer('Su');
    // The end of the session, still on screen: everything leaves at once.
    expect(screen.getByRole('button', { name: 'Terminer' })).toBeInTheDocument();
    expect(minutesSent).toEqual([1]);
    fireEvent.click(screen.getByRole('button', { name: 'Terminer' }));
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('never keeps the sending back once it is left, or broken', async () => {
    const release = vi.fn();
    vi.spyOn(getSyncEngine(), 'hold').mockReturnValue(release);
    const view = await start();
    answer('Su');
    fireEvent.click(screen.getByRole('button', { name: 'Quitter la session' }));
    expect(release).toHaveBeenCalledTimes(1);
    view.unmount();

    await start();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => act(() => useAppStore.setState({ subjects: undefined as never }))).toThrow();
    act(() => undefined);
    expect(screen.queryByRole('main')).not.toBeInTheDocument();
    expect(release).toHaveBeenCalledTimes(2);
  });

  it('offers ten more cards beyond the dose of the day', async () => {
    resetStore({ subjects, fiches, cards: Array.from({ length: 28 }, (_, i) => makeCard({ id: `n${i}`, ficheId: 'asie', front: `Question ${i} ?` })) });
    await start();
    expect(screen.getByText(/1 \/ 15/)).toBeInTheDocument();
    for (let i = 0; i < 15; i++) answer('Su');
    wait();
    fireEvent.click(screen.getByRole('button', { name: 'Encore 10' }));
    expect(screen.getByText(/16 \/ 25/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Quitter la session' }));
    // From the home screen as well, once the day is done.
    const card = screen.getByRole('region', { name: 'Flashcards' });
    expect(within(card).getByText('C’est fait pour aujourd’hui')).toBeInTheDocument();
    fireEvent.click(within(card).getByRole('button', { name: 'Encore 10' }));
    expect(await screen.findByText(/1 \/ 10/)).toBeInTheDocument();
  });

  it('explains how to ask for cards when there is none, and says when the next ones come', async () => {
    resetStore({ subjects, fiches });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const first = open('/cours');
    await courseHomeShown();
    const card = () => screen.getByRole('region', { name: 'Flashcards' });
    fireEvent.click(within(card()).getByRole('button', { name: 'Copier la demande' }));
    expect(await within(card()).findByText(/Copié/)).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/^Fais les cartes des chapitres du prochain DS\./));
    first.unmount();

    const later = addDays(today, 5);
    resetStore({ subjects, fiches, cards: [{ ...deck[0]!, review: { step: 2, dueOn: later, lastOn: addDays(today, -2), count: 2, lapses: 0 } }] });
    open('/cours');
    await courseHomeShown();
    expect(within(card()).getByText('Aucune carte à voir aujourd’hui')).toBeInTheDocument();
    expect(within(card()).getByText(/^Prochaines cartes (lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) \d/)).toBeInTheDocument();
    expect(within(card()).queryByRole('button')).not.toBeInTheDocument();
  });

  it('says what waits for tomorrow in one grey line', async () => {
    const due = Array.from({ length: 65 }, (_, i) =>
      makeCard({ id: `d${i}`, ficheId: i % 2 ? 'asie' : 'suites', subjectId: i % 2 ? 'histoire' : 'maths', review: { step: 1, dueOn: addDays(today, -2), lastOn: addDays(today, -5), count: 1, lapses: 0 } }),
    );
    resetStore({ subjects, fiches, cards: due });
    open('/cours');
    await courseHomeShown();
    const card = screen.getByRole('region', { name: 'Flashcards' });
    expect(within(card).getByText('40 cartes, environ 10 min')).toBeInTheDocument();
    expect(within(card).getByText('25 autres attendront demain.')).toHaveClass('text-muted');
  });
});
