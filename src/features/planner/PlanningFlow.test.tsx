import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { addDays, todayLocal } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import { makeChapter, makeDeadline, makeFiche, makeSubject } from '../../test/fixtures';
import { resetStore } from '../../test/store';

function renderPlanning() {
  render(
    <MemoryRouter initialEntries={['/planning']}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('planning screen', () => {
  const today = todayLocal();

  beforeEach(() => resetStore());

  it('explains the empty state and offers to add a deadline', () => {
    resetStore({ subjects: [makeSubject()] });
    renderPlanning();
    expect(screen.getByText('Pas de DS à venir')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ajouter une échéance/ })).toHaveAttribute('href', '/echeances');
    expect(screen.queryByRole('button', { name: /Générer|Régénérer/ })).not.toBeInTheDocument();
  });

  it('shows only the two next DS (DS, composition, bac blanc), with their fiches and no time', () => {
    resetStore({
      subjects: [makeSubject(), makeSubject({ id: 'maths', name: 'Maths', color: '#3366CC' })],
      fiches: [
        makeFiche({ id: 'chine', title: 'La Chine' }),
        makeFiche({ id: 'japon', title: 'Le Japon' }),
        makeFiche({ id: 'suites', subjectId: 'maths', title: 'Les suites' }),
        makeFiche({ id: 'loin', title: 'Fiche du troisième' }),
      ],
      deadlines: [
        makeDeadline({ id: 'ds-1', title: 'DS Asie', date: addDays(today, 3), ficheIds: ['chine', 'japon'] }),
        makeDeadline({ id: 'ds-2', title: 'Composition de maths', subjectId: 'maths', type: 'composition', date: addDays(today, 9), ficheIds: ['suites'] }),
        makeDeadline({ id: 'ds-3', title: 'DS plus tard', date: addDays(today, 16), ficheIds: ['loin'] }),
        makeDeadline({ id: 'qcm', title: 'QCM de chimie', type: 'autre', date: addDays(today, 1), ficheIds: ['loin'] }),
      ],
    });
    renderPlanning();

    const first = screen.getByRole('region', { name: 'DS Asie' });
    expect(within(first).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      expect.stringContaining('La Chine'),
      expect.stringContaining('Le Japon'),
    ]);
    expect(within(first).getByText('J-3')).toBeInTheDocument();
    const second = screen.getByRole('region', { name: 'Composition de maths' });
    expect(within(second).getByText('Les suites')).toBeInTheDocument();
    expect(screen.queryByText('DS plus tard')).not.toBeInTheDocument();
    expect(screen.queryByText('QCM de chimie')).not.toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\d{1,2}:\d{2}|prévues|Surcharge|1re passe|Générer le planning/);
  });

  it('lets me check a fiche: date, count, and uncheck', () => {
    resetStore({
      subjects: [makeSubject()],
      fiches: [makeFiche({ id: 'chine', title: 'La Chine', lastReviewedAt: '2026-11-01', reviewedOn: ['2026-11-01'] })],
      deadlines: [makeDeadline({ date: addDays(today, 3), ficheIds: ['chine'] })],
    });
    renderPlanning();
    expect(screen.getByText('révisée 1 fois')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'La Chine : révisée aujourd’hui' }));
    expect(useAppStore.getState().fiches[0]).toMatchObject({ lastReviewedAt: today, reviewedOn: ['2026-11-01', today] });
    expect(screen.getByText('révisée 2 fois')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'La Chine : révisée aujourd’hui' }));
    expect(useAppStore.getState().fiches[0]).toMatchObject({ lastReviewedAt: '2026-11-01', reviewedOn: ['2026-11-01'] });
    expect(screen.getByText('révisée 1 fois')).toBeInTheDocument();
  });

  it('shows the chapters of the program and lets me check one', () => {
    resetStore({
      subjects: [makeSubject()],
      chapters: [makeChapter({ id: 'c2', number: 2, title: 'Guerre froide' }), makeChapter({ id: 'c1', number: 1, title: 'Asie' })],
      fiches: [makeFiche({ id: 'chine' })],
      deadlines: [makeDeadline({ date: addDays(today, 3), chapterIds: ['c2', 'c1'], ficheIds: ['chine'] })],
    });
    renderPlanning();
    const rows = screen.getAllByRole('listitem').filter((row) => !row.closest('nav'));
    expect(rows[0]).toHaveTextContent('Ch1 – Asie');
    expect(rows[1]).toHaveTextContent('Ch2 – Guerre froide');
    expect(screen.getByText(/2 chapitres au programme/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Ch2 – Guerre froide : révisé aujourd’hui' }));
    expect(useAppStore.getState().chapters.find((c) => c.id === 'c2')).toMatchObject({ lastReviewedAt: today, reviewedOn: [today] });
  });

  it('fills the program of a DS by itself, with a way to correct it, and says when nothing is new', () => {
    resetStore({
      subjects: [makeSubject(), makeSubject({ id: 'maths', name: 'Maths' })],
      chapters: [
        makeChapter({ id: 'c1', number: 1, title: 'Asie', startDate: addDays(today, -40) }),
        makeChapter({ id: 'c2', number: 2, title: 'Guerre froide', startDate: addDays(today, -10) }),
      ],
      deadlines: [
        makeDeadline({ id: 'vieux', title: 'Vieux DS', date: addDays(today, -20) }),
        makeDeadline({ id: 'auto', title: 'DS auto', date: addDays(today, 4) }),
        makeDeadline({ id: 'vide', subjectId: 'maths', title: 'DS vide', date: addDays(today, 5) }),
      ],
    });
    renderPlanning();
    const auto = screen.getByRole('region', { name: 'DS auto' });
    expect(within(auto).getByText(/Programme automatique : chapitres depuis le DS du/)).toBeInTheDocument();
    expect(within(auto).getAllByRole('checkbox')).toHaveLength(1);
    expect(within(auto).getByRole('link', { name: 'Ch2 – Guerre froide' })).toBeInTheDocument();
    expect(within(auto).getByRole('link', { name: 'Corriger le programme de DS auto' })).toHaveAttribute('href', '/echeances?programme=auto');
    const empty = screen.getByRole('region', { name: 'DS vide' });
    expect(within(empty).getByText('Pas encore de fiche pour ce DS. Il se remplira tout seul.')).toBeInTheDocument();
  });

  it('says « programme à préciser » when everything chosen is gone, with a way to fill it in', () => {
    resetStore({ subjects: [makeSubject()], fiches: [makeFiche()], deadlines: [makeDeadline({ title: 'DS sans programme', date: addDays(today, 4), ficheIds: ['gone'] })] });
    renderPlanning();
    const card = screen.getByRole('region', { name: 'DS sans programme' });
    expect(within(card).getByText('Programme à préciser')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: /Préciser le programme/ })).toHaveAttribute('href', '/echeances?programme=ds-1');
    expect(within(card).queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('adds the compositions about five weeks before, with their own tint, and waits before that', () => {
    resetStore({
      subjects: [makeSubject()],
      fiches: [makeFiche({ id: 'chine', title: 'La Chine' })],
      deadlines: [
        makeDeadline({ id: 'ds-a', title: 'DS A', date: addDays(today, 3), ficheIds: ['chine'] }),
        makeDeadline({ id: 'ds-b', title: 'DS B', date: addDays(today, 10), ficheIds: ['chine'] }),
        makeDeadline({ id: 'compo', title: 'Composition du trimestre', type: 'composition', date: addDays(today, 28), ficheIds: ['chine'] }),
        makeDeadline({ id: 'compo-3', title: 'Composition du trimestre 3', type: 'composition', date: addDays(today, 140), ficheIds: ['chine'] }),
      ],
    });
    renderPlanning();
    const compo = screen.getByRole('region', { name: 'Composition du trimestre' });
    expect(compo).toHaveClass('bg-accent/60');
    expect(screen.getByRole('region', { name: 'DS A' })).not.toHaveClass('bg-accent/60');
    expect(within(compo).getByRole('checkbox', { name: 'La Chine : révisée aujourd’hui' })).toBeInTheDocument();
    expect(screen.queryByText('Composition du trimestre 3')).not.toBeInTheDocument();
  });

  it('slides to the next DS once one has passed', () => {
    resetStore({
      subjects: [makeSubject()],
      fiches: [makeFiche()],
      deadlines: [
        makeDeadline({ id: 'passe', title: 'DS passé', date: addDays(today, -1), ficheIds: ['fiche-1'] }),
        makeDeadline({ id: 'a', title: 'DS A', date: addDays(today, 2), ficheIds: ['fiche-1'] }),
      ],
    });
    renderPlanning();
    expect(screen.queryByRole('region', { name: 'DS passé' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'DS A' })).toBeInTheDocument();
  });
});
