import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { addDays, todayLocal } from '../../lib/dates';
import type { RevisionTask } from '../../lib/schemas';
import { planFingerprint } from '../../features/planner/planner';
import { useAppStore, pickData } from '../../store/useAppStore';
import { makeDeadline, makeFiche, makeSubject } from '../../test/fixtures';
import { resetStore } from '../../test/store';
import { AppRoutes } from '../AppRoutes';

function renderHome() {
  render(
    <MemoryRouter initialEntries={['/']}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('today screen', () => {
  const today = todayLocal();
  const session = (overrides: Partial<RevisionTask>): RevisionTask => ({
    id: 's',
    deadlineId: 'ds-1',
    ficheId: 'fiche-1',
    date: today,
    start: '18:00',
    end: '18:45',
    pass: 1,
    done: false,
    ...overrides,
  });

  beforeEach(() => resetStore());

  it('guides a first launch, until a subject exists', () => {
    renderHome();
    const steps = screen.getByRole('region', { name: 'Premiers pas' });
    expect(within(steps).getAllByRole('listitem')).toHaveLength(4);
    expect(within(steps).getByRole('link', { name: /Importer/ })).toHaveAttribute('href', '/import');
    expect(screen.getByText('Aucune échéance à venir.')).toBeInTheDocument();
  });

  it('hides the first steps once there is a subject', () => {
    resetStore({ subjects: [makeSubject()] });
    renderHome();
    expect(screen.queryByRole('region', { name: 'Premiers pas' })).not.toBeInTheDocument();
  });

  it('invites to generate the plan, then shows it', () => {
    resetStore({
      subjects: [makeSubject()],
      fiches: [makeFiche({ title: 'La Chine' })],
      deadlines: [makeDeadline({ title: 'DS Asie', date: addDays(today, 10) })],
    });
    renderHome();
    expect(screen.getByText('Pas encore de planning de révision.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Générer le planning/ }));
    expect(useAppStore.getState().planMeta).not.toBeNull();
    expect(screen.getByText("Rien de prévu aujourd’hui.")).toBeInTheDocument();
    expect(screen.getByText(/Prochaine séance :/)).toBeInTheDocument();
  });

  it('lists the sessions of the day and tracks the done minutes', () => {
    resetStore({
      subjects: [makeSubject()],
      fiches: [makeFiche({ title: 'La Chine' }), makeFiche({ id: 'fiche-2', title: 'Le Japon' })],
      deadlines: [makeDeadline({ title: 'DS Asie', date: addDays(today, 2) })],
      revisionTasks: [
        session({ id: 'a' }),
        session({ id: 'b', ficheId: 'fiche-2', start: '19:00', end: '19:20' }),
        session({ id: 'tomorrow', date: addDays(today, 1) }),
      ],
    });
    useAppStore.setState({
      planMeta: { generatedAt: new Date().toISOString(), alerts: [], fingerprint: planFingerprint(pickData(useAppStore.getState())) },
    });
    renderHome();

    expect(screen.getByText('1 h 05 prévues · 0 min faites')).toBeInTheDocument();
    expect(screen.queryByText(/ont changé/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'La Chine, 18:00–18:45 : faite' }));

    expect(screen.getByText('1 h 05 prévues · 45 min faites')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '69');
    expect(useAppStore.getState().revisionTasks.find((t) => t.id === 'a')?.done).toBe(true);

    fireEvent.click(screen.getByRole('checkbox', { name: 'Le Japon, 19:00–19:20 : faite' }));
    expect(screen.getByText(/Tout est fait pour aujourd’hui/)).toBeInTheDocument();
  });

  it('shows the 5 next deadlines with their countdown', () => {
    resetStore({
      subjects: [makeSubject()],
      deadlines: [1, 2, 3, 5, 8, 13, 21].map((days) =>
        makeDeadline({ id: `d${days}`, title: `Échéance ${days}`, date: addDays(today, days) }),
      ),
    });
    renderHome();

    const list = within(screen.getByRole('region', { name: 'Prochaines échéances' })).getAllByRole('listitem');
    expect(list.map((item) => item.getAttribute('aria-label'))).toEqual([
      'Échéance 1, Demain',
      'Échéance 2, J-2',
      'Échéance 3, J-3',
      'Échéance 5, J-5',
      'Échéance 8, J-8',
    ]);
    expect(screen.getByText(/\+ 2 autres échéances à venir/)).toBeInTheDocument();
  });

  it('warns about overload and a stale plan', () => {
    resetStore({
      subjects: [makeSubject()],
      fiches: [makeFiche()],
      deadlines: [makeDeadline({ title: 'DS Asie', date: addDays(today, 3) })],
    });
    useAppStore.setState({
      planMeta: { generatedAt: new Date().toISOString(), alerts: [{ deadlineId: 'ds-1', missingMin: 90 }], fingerprint: 'old' },
    });
    renderHome();

    expect(screen.getByRole('alert')).toHaveTextContent('Surcharge : il manque 1 h 30 de révision avant « DS Asie »');
    fireEvent.click(screen.getByRole('button', { name: 'Régénérer maintenant' }));
    expect(screen.queryByText(/ont changé/)).not.toBeInTheDocument();
    expect(useAppStore.getState().planMeta?.fingerprint).not.toBe('old');
  });
});
