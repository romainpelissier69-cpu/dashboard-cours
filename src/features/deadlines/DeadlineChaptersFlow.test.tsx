import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { addDays, todayLocal } from '../../lib/dates';
import type { Chapter } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { makeDeadline, makeSubject } from '../../test/fixtures';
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

  it('suggests the chapters since the last test, records the program and the mastery in one step', () => {
    renderAt('/echeances');
    fireEvent.click(screen.getAllByRole('button', { name: /Nouvelle échéance/ })[0]);
    const program = screen.getByRole('group', { name: 'Programme : chapitres à revoir' });
    const box = (name: string) => within(program).getByRole('checkbox', { name });
    expect(box('Ch1 – Récurrence')).not.toBeChecked();
    expect(box('Ch2 – Vecteurs')).not.toBeChecked();
    expect(box('Ch3 – Limites')).toBeChecked();
    expect(box('Ch4 – Dérivation')).toBeChecked();

    fireEvent.click(within(within(program).getByRole('group', { name: 'Maîtrise de Ch3 – Limites' })).getByRole('button', { name: 'Maîtrisée' }));
    fireEvent.change(screen.getByLabelText('Titre'), { target: { value: 'DS 2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter l’échéance' }));

    const state = useAppStore.getState();
    expect(state.deadlines.find((d) => d.title === 'DS 2')).toMatchObject({ ficheIds: [], chapterIds: ['ch3', 'ch4'] });
    expect(state.chapters.find((c) => c.id === 'ch3')?.status).toBe('maitrise');
    const card = screen.getByRole('article', { name: /DS 2/ });
    expect(within(card).getByText('Programme : Ch3, Ch4 (2 chapitres)')).toBeInTheDocument();
    expect(within(card).getByText(/1\/2 maîtrisé$/)).toBeInTheDocument();

    useAppStore.getState().undo();
    expect(useAppStore.getState().deadlines.map((d) => d.id)).toEqual(['ds-old']);
    expect(useAppStore.getState().chapters.find((c) => c.id === 'ch3')?.status).toBe('a_revoir');
  });

  it('asks for at least one chapter', () => {
    renderAt('/echeances');
    fireEvent.click(screen.getAllByRole('button', { name: /Nouvelle échéance/ })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Tout décocher' }));
    fireEvent.change(screen.getByLabelText('Titre'), { target: { value: 'DS 2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter l’échéance' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Coche au moins un chapitre au programme.');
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
