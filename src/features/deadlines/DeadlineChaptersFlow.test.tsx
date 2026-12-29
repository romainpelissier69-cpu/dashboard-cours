import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { addDays, todayLocal } from '../../lib/dates';
import type { Chapter } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { makeDeadline, makeFiche, makeSubject } from '../../test/fixtures';
import { resetStore } from '../../test/store';

const chapter = (n: number, title: string): Chapter => ({ id: `ch${n}`, subjectId: 'maths', number: n, title, contentMd: '', status: 'a_revoir' });

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('deadline program by chapters', () => {
  const today = todayLocal();

  beforeEach(() =>
    resetStore({
      subjects: [makeSubject({ id: 'maths', name: 'Maths' })],
      chapters: [chapter(1, 'Récurrence'), chapter(2, 'Vecteurs'), chapter(3, 'Limites'), chapter(4, 'Dérivation')],
      deadlines: [makeDeadline({ id: 'ds-old', subjectId: 'maths', title: 'DS 1', date: addDays(today, -20), chapterIds: ['ch1', 'ch2'] })],
    }),
  );

  it('is automatic by default: the computed list is shown and nothing is stored', () => {
    renderAt('/echeances');
    fireEvent.click(screen.getAllByRole('button', { name: /Nouvelle échéance/ })[0]);
    expect(screen.getByRole('radio', { name: 'Automatique' })).toBeChecked();
    const list = screen.getByRole('list', { name: 'Programme automatique' });
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Ch3 – Limites', 'Ch4 – Dérivation']);
    expect(within(list).queryByRole('checkbox')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Titre'), { target: { value: 'DS 2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter l’échéance' }));
    const saved = useAppStore.getState().deadlines.find((d) => d.title === 'DS 2')!;
    expect(saved.ficheIds).toEqual([]);
    expect(saved.chapterIds).toBeUndefined();
    const card = screen.getByRole('article', { name: /DS 2/ });
    expect(within(card).getByText('Programme : Ch3, Ch4 (2 chapitres)')).toBeInTheDocument();
    expect(within(card).getByText(/^Programme automatique : chapitres depuis le DS du/)).toBeInTheDocument();
  });

  it('« Corriger » opens the form on the program; choosing starts from the list, going back empties it', () => {
    const auto = makeDeadline({ id: 'auto', subjectId: 'maths', title: 'DS auto', date: addDays(today, 5) });
    resetStore({ ...useAppStore.getState(), deadlines: [...useAppStore.getState().deadlines, auto] });
    const stored = () => useAppStore.getState().deadlines.find((d) => d.id === 'auto')!;
    renderAt('/echeances');
    fireEvent.click(screen.getByRole('button', { name: 'Corriger le programme de DS auto' }));
    expect(screen.getByRole('radio', { name: 'Automatique' })).toHaveFocus();
    // Saved without touching the program: still automatic, not a single field changed.
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(stored()).toEqual(auto);

    fireEvent.click(screen.getByRole('button', { name: 'Corriger le programme de DS auto' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Je choisis' }));
    expect(screen.getByRole('checkbox', { name: 'Ch3 – Limites' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Ch2 – Vecteurs' })).not.toBeChecked();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Ch4 – Dérivation' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(stored().chapterIds).toEqual(['ch3']);
    expect(screen.queryByRole('button', { name: 'Corriger le programme de DS auto' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Modifier DS auto' }));
    expect(screen.getByRole('radio', { name: 'Je choisis' })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: 'Automatique' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(stored()).toMatchObject({ chapterIds: [], ficheIds: [] });
  });

  it('opens the form from the Planning link, and keeps a program made of fiches', () => {
    const byFiches = makeDeadline({ id: 'fi', subjectId: 'maths', title: 'DS fiches', date: addDays(today, 5), ficheIds: ['f1'] });
    resetStore({ ...useAppStore.getState(), fiches: [makeFiche({ id: 'f1', subjectId: 'maths', title: 'Suites' })], deadlines: [byFiches] });
    renderAt('/echeances?programme=fi');
    expect(screen.getByRole('radio', { name: 'Je choisis' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Suites/ })).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(useAppStore.getState().deadlines).toEqual([byFiches]);
  });

  it('starts « Je choisis » from the computed list, records the program and the levels in one step', () => {
    renderAt('/echeances');
    fireEvent.click(screen.getAllByRole('button', { name: /Nouvelle échéance/ })[0]);
    fireEvent.click(screen.getByRole('radio', { name: 'Je choisis' }));
    const program = screen.getByRole('group', { name: 'Programme à réviser' });
    const box = (name: string) => within(program).getByRole('checkbox', { name });
    expect(box('Ch1 – Récurrence')).not.toBeChecked();
    expect(box('Ch2 – Vecteurs')).not.toBeChecked();
    expect(box('Ch3 – Limites')).toBeChecked();
    expect(box('Ch4 – Dérivation')).toBeChecked();

    fireEvent.click(within(within(program).getByRole('group', { name: 'Niveau de Ch3 – Limites' })).getByRole('button', { name: 'Niveau 3' }));
    fireEvent.change(screen.getByLabelText('Titre'), { target: { value: 'DS 2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter l’échéance' }));

    const state = useAppStore.getState();
    expect(state.deadlines.find((d) => d.title === 'DS 2')).toMatchObject({ ficheIds: [], chapterIds: ['ch3', 'ch4'] });
    expect(state.chapters.find((c) => c.id === 'ch3')).toMatchObject({ level: 3, status: 'a_revoir' });
    const card = screen.getByRole('article', { name: /DS 2/ });
    expect(within(card).getByText('Programme : Ch3, Ch4 (2 chapitres)')).toBeInTheDocument();
    expect(within(card).getByText('1 chapitre sur 2 au niveau 3 ou plus')).toBeInTheDocument();

    useAppStore.getState().undo();
    expect(useAppStore.getState().deadlines.map((d) => d.id)).toEqual(['ds-old']);
    expect(useAppStore.getState().chapters.find((c) => c.id === 'ch3')).not.toHaveProperty('level');
  });

  it('asks for at least one chapter', () => {
    renderAt('/echeances');
    fireEvent.click(screen.getAllByRole('button', { name: /Nouvelle échéance/ })[0]);
    fireEvent.click(screen.getByRole('radio', { name: 'Je choisis' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tout décocher' }));
    fireEvent.change(screen.getByLabelText('Titre'), { target: { value: 'DS 2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter l’échéance' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Coche au moins un chapitre au programme, ou choisis « Automatique ».');
    expect(useAppStore.getState().deadlines).toHaveLength(1);
  });

  it('shows the chapters on the program in the Planning, ready to be checked', () => {
    resetStore({
      ...useAppStore.getState(),
      deadlines: [makeDeadline({ id: 'ds-2', subjectId: 'maths', title: 'DS 2', date: addDays(today, 12), chapterIds: ['ch3', 'ch4'] })],
    });
    renderAt('/planning');
    expect(screen.getByRole('region', { name: 'DS 2' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ch3 – Limites' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ch4 – Dérivation' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Ch1 – Récurrence' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Ch3 – Limites : révisé aujourd’hui' }));
    expect(useAppStore.getState().chapters.find((c) => c.id === 'ch3')?.lastReviewedAt).toBe(today);
    expect(useAppStore.getState().revisionTasks).toEqual([]);
  });
});
