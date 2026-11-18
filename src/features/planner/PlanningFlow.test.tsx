import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { addDays, todayLocal } from '../../lib/dates';
import { DEFAULT_SETTINGS } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { makeDeadline, makeFiche, makeSubject } from '../../test/fixtures';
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

  it('generates the plan, then lets me check a session', () => {
    resetStore({
      subjects: [makeSubject()],
      fiches: [makeFiche({ id: 'chine', title: 'La Chine' }), makeFiche({ id: 'japon', title: 'Le Japon' })],
      deadlines: [makeDeadline({ title: 'DS Asie', date: addDays(today, 10) })],
    });
    renderPlanning();
    expect(screen.getByText('Pas encore de planning')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Générer le planning/ })[0]);

    // 2 fiches x 3 passes, all on future days with a free schedule.
    expect(useAppStore.getState().revisionTasks).toHaveLength(6);
    expect(useAppStore.getState().planMeta).not.toBeNull();
    expect(screen.getAllByRole('link', { name: 'La Chine' })).toHaveLength(3);
    expect(screen.getByRole('button', { name: /Régénérer le planning/ })).toBeInTheDocument();

    const first = useAppStore.getState().revisionTasks[0];
    const fiche = useAppStore.getState().fiches.find((f) => f.id === first.ficheId)!;
    fireEvent.click(screen.getByRole('checkbox', { name: `${fiche.title}, ${first.start}–${first.end} : faite` }));
    expect(useAppStore.getState().revisionTasks[0].done).toBe(true);
    expect(useAppStore.getState().fiches.find((f) => f.id === fiche.id)?.lastReviewedAt).toBe(today);
  });

  it('warns when the data changed since the last generation', () => {
    resetStore({ subjects: [makeSubject()], fiches: [makeFiche()], deadlines: [makeDeadline({ date: addDays(today, 10) })] });
    renderPlanning();
    fireEvent.click(screen.getAllByRole('button', { name: /Générer le planning/ })[0]);
    expect(screen.queryByText(/ont changé/)).not.toBeInTheDocument();

    act(() => useAppStore.getState().upsertFiche(makeFiche({ id: 'nouvelle', title: 'Nouvelle fiche' })));
    expect(screen.getByText(/ont changé/)).toBeInTheDocument();
  });

  it('shows the missing time and the deadlines without fiches', () => {
    resetStore({
      settings: { ...DEFAULT_SETTINGS, maxMinutesPerDayWeek: 45, maxMinutesPerDayWeekend: 45 },
      subjects: [makeSubject(), makeSubject({ id: 'maths', name: 'Maths' })],
      fiches: ['a', 'b', 'c', 'd'].map((id) => makeFiche({ id, title: `Fiche ${id}` })),
      deadlines: [
        makeDeadline({ title: 'DS trop proche', date: addDays(today, 2) }),
        makeDeadline({ id: 'maths-ds', subjectId: 'maths', title: 'DS de maths', date: addDays(today, 5) }),
      ],
    });
    renderPlanning();
    fireEvent.click(screen.getAllByRole('button', { name: /Générer le planning/ })[0]);

    expect(screen.getByRole('heading', { name: /Pas assez de temps/ })).toBeInTheDocument();
    expect(screen.getByText(/avant « DS trop proche »/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Rien à réviser/ })).toBeInTheDocument();
    expect(screen.getByText(/DS de maths/)).toBeInTheDocument();
  });
});
