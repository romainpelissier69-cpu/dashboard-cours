// The flashcards outside the session of the day (P2-M28): « Réviser ce DS », the « Cartes » section of a fiche, the
// chapter and the subject, the search, and « À rafraîchir ».
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { courseHomeShown } from '../../test/courseHome';
import { addDays, todayLocal } from '../../lib/dates';
import type { Flashcard } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { makeCard, makeChapter, makeData, makeDeadline, makeFiche, makeSubject } from '../../test/fixtures';
import { resetStore } from '../../test/store';
import { useToastStore } from '../../ui/toast';

const today = todayLocal();
let now = 1_000_000;
const wait = (ms = 1000) => {
  now += ms;
};
const known = { step: 2, dueOn: addDays(today, 5), lastOn: addDays(today, -2), count: 3, lapses: 0 };

const subjects = [makeSubject({ id: 'maths', name: 'Maths' }), makeSubject({ id: 'anglais', name: 'Anglais' })];
const chapters = [
  makeChapter({ id: 'ch1', subjectId: 'maths', number: 1, title: 'Limites', startDate: addDays(today, -20) }),
  makeChapter({ id: 'ch2', subjectId: 'maths', number: 2, title: 'Suites', startDate: addDays(today, -10) }),
];
const fiches = [
  makeFiche({ id: 'formes', subjectId: 'maths', chapterId: 'ch1', title: 'Formes indéterminées', courseDate: addDays(today, -20), contentMd: 'Le texte de la fiche.' }),
  makeFiche({ id: 'vocab', subjectId: 'anglais', title: 'Work', courseDate: addDays(today, -4) }),
];
const cards: Flashcard[] = [
  ...Array.from({ length: 22 }, (_, i) => makeCard({ id: `m${i + 1}`, subjectId: 'maths', ficheId: 'formes', front: `Limite n° ${i + 1} ?`, back: `Réponse ${i + 1}.`, review: known })),
  makeCard({ id: 'cours', subjectId: 'maths', ficheId: undefined, chapterId: 'ch2', front: 'Suite **bornée** ?', back: 'Majorée et minorée.' }),
  makeCard({ id: 'hire', subjectId: 'anglais', ficheId: 'vocab', front: 'to hire', back: 'embaucher' }),
];
const data = makeData({ subjects, chapters, fiches, cards, deadlines: [makeDeadline({ id: 'ds', subjectId: 'maths', title: 'DS de maths', date: addDays(today, 4) })] });

const card = (id: string) => useAppStore.getState().cards.find((c) => c.id === id);
const ids = () => useAppStore.getState().cards.map((c) => c.id);

function open(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}
const inSession = () => screen.findByRole('button', { name: 'Quitter la session' });
/** « Annuler » of the message at the bottom of the screen. */
const undo = (message: string) => fireEvent.click(within(screen.getByText(message).closest<HTMLElement>('[role="status"]')!).getByRole('button', { name: 'Annuler' }));
function answer(name: 'Pas su' | 'Moyen' | 'Su') {
  wait();
  fireEvent.click(screen.getByRole('button', { name: /Voir la réponse/ }));
  wait(5000);
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}`) }));
}

describe('flashcards in the other screens', () => {
  beforeEach(() => {
    now = 1_000_000;
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    window.scrollTo = vi.fn();
    useToastStore.setState({ toast: null });
    resetStore(data);
  });
  afterEach(() => vi.restoreAllMocks());

  it('revises a DS by batches of 20, least known first, without pushing back a card that is not due', async () => {
    open('/planning');
    const exam = screen.getByRole('region', { name: 'DS de maths' });
    expect(within(exam).getByText('22 cartes sues sur 23')).toBeInTheDocument();
    fireEvent.click(within(exam).getByRole('button', { name: 'Réviser ce DS : DS de maths' }));
    await inSession();

    // The card never seen is in the first batch, between two cards of the fiche.
    expect(screen.getByText(/1 \/ 20/)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Question' })).toHaveTextContent('Limite n° 1 ?');

    // Not due: « Su » and « Moyen » say the date it already has, and change nothing.
    wait();
    fireEvent.click(screen.getByRole('button', { name: /Voir la réponse/ }));
    expect(screen.getByRole('button', { name: /^Su/ })).toHaveTextContent('dans 5 jours');
    expect(screen.getByRole('button', { name: /^Moyen/ })).toHaveTextContent('dans 5 jours');
    expect(screen.getByRole('button', { name: /^Pas su/ })).toHaveTextContent('demain');
    wait();
    fireEvent.click(screen.getByRole('button', { name: /^Su/ }));
    expect(card('m1')!.review).toEqual(known);
    expect(screen.getByRole('region', { name: 'Question' })).toHaveTextContent('Suite bornée ?');
    answer('Su');
    expect(card('cours')!.review).toMatchObject({ step: 1, dueOn: addDays(today, 3), lastOn: today });
    answer('Moyen');
    expect(card('m2')!.review).toEqual(known);
    answer('Pas su');
    expect(card('m3')!.review).toEqual({ step: 0, dueOn: addDays(today, 1), lastOn: today, count: 4, lapses: 1 });
    // 16 others, then the missed one again.
    for (let i = 0; i < 17; i++) answer('Su');

    expect(screen.getByRole('heading', { level: 1, name: 'Lot terminé' })).toBeInTheDocument();
    expect(screen.getByText('En tout : 22 cartes sues sur 23')).toBeInTheDocument();
    expect(screen.getByText('DS de maths')).toBeInTheDocument();
    wait();
    fireEvent.click(screen.getByRole('button', { name: '3 suivantes' }));
    for (let i = 0; i < 3; i++) answer('Su');
    expect(screen.getByRole('heading', { level: 1, name: 'Tu as vu toutes les cartes' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /suivante/ })).not.toBeInTheDocument();

    wait();
    fireEvent.click(screen.getByRole('button', { name: 'Terminer' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Planning' })).toBeInTheDocument();
    // Back on the button that opened the session.
    expect(screen.getByRole('button', { name: 'Réviser ce DS : DS de maths' })).toHaveFocus();
  });

  it('offers it in the Échéances too, for the big tests whose program has cards', () => {
    resetStore({
      ...data,
      deadlines: [
        ...data.deadlines,
        makeDeadline({ id: 'compo', subjectId: 'anglais', title: 'Compo d’anglais', type: 'composition', date: addDays(today, 8) }),
        makeDeadline({ id: 'oral', subjectId: 'anglais', title: 'Oral', type: 'oral', date: addDays(today, 9), ficheIds: ['vocab'] }),
        makeDeadline({ id: 'vide', subjectId: 'maths', title: 'DS sans carte', date: addDays(today, 30), chapterIds: ['aucun'] }),
      ],
    });
    open('/echeances');
    expect(within(screen.getByRole('article', { name: /DS de maths/ })).getByRole('button', { name: /Réviser ce DS/ })).toBeInTheDocument();
    expect(within(screen.getByRole('article', { name: /Compo d’anglais/ })).getByText('0 carte sue sur 1')).toBeInTheDocument();
    expect(within(screen.getByRole('article', { name: /Compo d’anglais/ })).getByRole('button', { name: /Réviser cette composition/ })).toBeInTheDocument();
    for (const name of [/^Oral/, /DS sans carte/]) expect(within(screen.getByRole('article', { name })).queryByRole('button', { name: /^Réviser/ })).not.toBeInTheDocument();
  });

  it('lists the cards of a fiche, folded; adds, changes, sets aside and deletes them', () => {
    open('/fiches/vocab');
    const section = screen.getByRole('region', { name: 'Cartes' });
    const title = within(section).getByRole('button', { name: 'Cartes (1)' });
    expect(title).toHaveAttribute('aria-expanded', 'false');
    expect(within(section).getByText('0 carte sue sur 1')).toBeInTheDocument();
    expect(within(section).queryByText('to hire')).not.toBeInTheDocument();
    fireEvent.click(title);
    const row = within(section).getByRole('button', { name: /to hire/ });
    expect(row).toHaveTextContent('jamais vue');
    fireEvent.click(row);
    expect(within(section).getByText('embaucher')).toBeInTheDocument();

    fireEvent.click(within(section).getByRole('button', { name: 'Ajouter une carte' }));
    const form = screen.getByRole('dialog', { name: 'Nouvelle carte' });
    fireEvent.click(within(form).getByRole('button', { name: 'Enregistrer' }));
    expect(within(form).getByText(/question/i, { selector: '[role="alert"], .text-danger' })).toBeInTheDocument();
    fireEvent.change(within(form).getByLabelText('Question'), { target: { value: 'to dismiss' } });
    fireEvent.change(within(form).getByLabelText('Réponse'), { target: { value: 'licencier' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Enregistrer' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(useAppStore.getState().cards.at(-1)).toMatchObject({ subjectId: 'anglais', ficheId: 'vocab', front: 'to dismiss', back: 'licencier' });
    expect(within(section).getByRole('button', { name: 'Cartes (2)' })).toBeInTheDocument();

    fireEvent.click(within(section).getByRole('button', { name: 'Modifier' }));
    fireEvent.change(screen.getByLabelText('Réponse'), { target: { value: 'embaucher, recruter' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(card('hire')).toMatchObject({ back: 'embaucher, recruter' });

    fireEvent.click(within(section).getByRole('button', { name: 'Mettre de côté' }));
    expect(card('hire')!.suspended).toBe(true);
    expect(row).toHaveTextContent('Mise de côté');
    expect(within(section).getByText('0 carte sue sur 1')).toBeInTheDocument();
    fireEvent.click(within(section).getByRole('button', { name: 'Remettre' }));
    expect(card('hire')).not.toHaveProperty('suspended');

    const before = ids();
    fireEvent.click(within(section).getByRole('button', { name: 'Supprimer' }));
    expect(card('hire')).toBeUndefined();
    // Something else changes meanwhile: « Annuler » only puts the card back, at its place.
    useAppStore.getState().setReviewed('fiche', 'vocab', true);
    undo('Carte supprimée');
    expect(ids()).toEqual(before);
    expect(useAppStore.getState().fiches.find((f) => f.id === 'vocab')!.lastReviewedAt).toBe(today);
  });

  it('gives the number and the same button on a chapter and a subject', async () => {
    const chapter = open('/chapitres/ch2');
    expect(screen.getByText('0 carte sue sur 1')).toBeInTheDocument();
    // Attached to the chapter itself: it can be changed here.
    fireEvent.click(screen.getByRole('button', { name: 'Cartes sans fiche (1)' }));
    expect(screen.getByRole('button', { name: /Suite bornée/ })).toBeInTheDocument();
    chapter.unmount();

    open('/matieres/maths');
    expect(screen.getByText('22 cartes sues sur 23')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Réviser ces cartes' }));
    await inSession();
    expect(screen.getByText(/1 \/ 20/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Quitter la session' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Maths' })).toBeInTheDocument();
  });

  it('shows nothing about cards where there is none, but lets one be added on a fiche', () => {
    resetStore({ ...data, cards: [] });
    const subject = open('/matieres/maths');
    expect(screen.queryByRole('button', { name: /Réviser/ })).not.toBeInTheDocument();
    subject.unmount();
    const planning = open('/planning');
    expect(screen.queryByRole('button', { name: /Réviser/ })).not.toBeInTheDocument();
    planning.unmount();
    open('/fiches/formes');
    fireEvent.click(screen.getByRole('button', { name: 'Cartes (0)' }));
    expect(screen.getByText(/Fais les cartes de cette fiche/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ajouter une carte' })).toBeInTheDocument();
  });

  it('is found by the search, last, and opens its fiche with the card unfolded', async () => {
    open('/cours');
    await courseHomeShown();
    fireEvent.click(screen.getAllByRole('button', { name: 'Rechercher' }).find((b) => b.title === 'Rechercher')!);
    fireEvent.change(screen.getByRole('combobox', { name: 'Rechercher' }), { target: { value: 'embaucher' } });
    const list = await screen.findByRole('listbox', { name: 'Résultats' });
    expect(within(list).getByRole('group', { name: 'Cartes (1)' })).toHaveTextContent('to hireAnglaisWorkembaucher');
    fireEvent.click(within(list).getByRole('option', { name: /to hire/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Work' })).toBeInTheDocument();
    const row = await screen.findByRole('button', { name: /to hire/ });
    expect(row).toHaveAttribute('aria-expanded', 'true');
    await waitFor(() => expect(row).toHaveFocus());
  });

  it('deletes a fiche with its cards, said beforehand, and « Annuler » brings everything back at once', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    open('/fiches/formes');
    fireEvent.click(screen.getAllByRole('button', { name: 'Supprimer' })[0]!);
    expect(confirm.mock.calls[0]![0]).toContain('« Formes indéterminées » et ses 22 cartes');
    expect(ids()).toEqual(['cours', 'hire']);
    undo('Fiche supprimée');
    expect(ids()).toHaveLength(24);
    expect(useAppStore.getState().fiches).toHaveLength(2);
  });

  it('offers two old mastered things on the home screen, and leaves them there once ticked', async () => {
    const old = (id: string, days: number) => makeFiche({ id, subjectId: 'anglais', title: `Ancienne ${id}`, status: 'maitrise', courseDate: addDays(today, -days) });
    resetStore({ ...data, fiches: [...fiches, old('a', 50), old('b', 90), old('c', 70)] });
    open('/cours');
    await courseHomeShown();
    const section = screen.getByRole('region', { name: 'À rafraîchir' });
    const titles = () => within(section).getAllByRole('link').map((link) => link.textContent);
    expect(titles()).toEqual(['Ancienne b', 'Ancienne c']);
    fireEvent.click(within(section).getByRole('checkbox', { name: /Ancienne b/ }));
    expect(useAppStore.getState().fiches.find((f) => f.id === 'b')!.lastReviewedAt).toBe(today);
    expect(titles()).toEqual(['Ancienne b', 'Ancienne c']);
    expect(within(section).getByRole('checkbox', { name: /Ancienne b/ })).toBeChecked();
  });
});
