import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { addDays, todayLocal } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import { makeChapter, makeDeadline, makeFiche, makeSubject } from '../../test/fixtures';
import { courseHomeShown } from '../../test/courseHome';
import { resetStore } from '../../test/store';
import { AppRoutes } from '../../app/AppRoutes';

function renderHome() {
  render(
    <MemoryRouter initialEntries={['/cours']}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('today screen', () => {
  const today = todayLocal();
  const withProgram = () =>
    resetStore({
      subjects: [makeSubject()],
      fiches: [
        makeFiche({ id: 'chine', title: 'La Chine', status: 'a_revoir' }),
        makeFiche({ id: 'japon', title: 'Le Japon', status: 'moyen' }),
        makeFiche({ id: 'hors', title: 'Hors programme' }),
      ],
      deadlines: [makeDeadline({ title: 'DS Asie', date: addDays(today, 2), ficheIds: ['chine', 'japon'] })],
    });

  beforeEach(() => resetStore());

  it('guides a first launch, until a subject exists', async () => {
    renderHome();
    await courseHomeShown();
    const steps = screen.getByRole('region', { name: 'Premiers pas' });
    expect(within(steps).getAllByRole('listitem')).toHaveLength(4);
    expect(within(steps).getByRole('link', { name: 'Sauvegarde et import' })).toHaveAttribute('href', '/import');
    expect(screen.getByText('Aucune échéance à venir.')).toBeInTheDocument();
  });

  it('hides the first steps once there is a subject', async () => {
    resetStore({ subjects: [makeSubject()] });
    renderHome();
    await courseHomeShown();
    expect(screen.queryByRole('region', { name: 'Premiers pas' })).not.toBeInTheDocument();
  });

  it('asks for a DS when none is coming', async () => {
    resetStore({ subjects: [makeSubject()] });
    renderHome();
    await courseHomeShown();
    const card = screen.getByRole('region', { name: 'Révisions du jour' });
    expect(within(card).getByText('Pas de DS à venir.')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: /Ajouter une échéance/ })).toHaveAttribute('href', '/echeances');
  });

  it('lists the automatic program of a DS, and names the DS that has nothing new', async () => {
    const deadlines = [
      makeDeadline({ id: 'maths', subjectId: 'maths', title: 'DS de maths', date: addDays(today, 2) }),
      makeDeadline({ id: 'asie', title: 'DS Asie', date: addDays(today, 3) }),
    ];
    resetStore({ subjects: [makeSubject(), makeSubject({ id: 'maths', name: 'Maths' })], chapters: [makeChapter({ title: 'Asie' })], deadlines });
    const { unmount } = render(
      <MemoryRouter initialEntries={['/cours']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    await courseHomeShown();
    expect(within(screen.getByRole('region', { name: 'Révisions du jour' })).getByRole('checkbox', { name: /Ch1 – Asie/ })).toBeInTheDocument();
    unmount();
    resetStore({ subjects: [makeSubject(), makeSubject({ id: 'maths', name: 'Maths' })], deadlines });
    renderHome();
    await courseHomeShown();
    const card = screen.getByRole('region', { name: 'Révisions du jour' });
    expect(within(card).getByText('Pas encore de fiche pour « DS de maths ». Le programme se remplira tout seul.')).toBeInTheDocument();
    expect(within(card).getByText(/pour « DS Asie »/)).toBeInTheDocument();
    expect(within(card).queryByText(/préciser/)).not.toBeInTheDocument();
  });

  it('asks for the program of a DS whose chosen fiches are gone', async () => {
    resetStore({ subjects: [makeSubject()], fiches: [makeFiche()], deadlines: [makeDeadline({ title: 'DS Asie', date: addDays(today, 3), ficheIds: ['gone'] })] });
    renderHome();
    await courseHomeShown();
    const card = screen.getByRole('region', { name: 'Révisions du jour' });
    expect(within(card).getByText('Programme à préciser.')).toBeInTheDocument();
    expect(within(card).getByText(/« DS Asie »/)).toBeInTheDocument();
  });

  it('lists the fiches of the program to check, least mastered first, without any time', async () => {
    withProgram();
    renderHome();
    await courseHomeShown();
    const card = screen.getByRole('region', { name: 'Révisions du jour' });
    const rows = within(card).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('La Chine');
    expect(rows[0]).toHaveTextContent('À revoir');
    expect(rows[0]).toHaveTextContent('jamais révisée');
    expect(rows[0]).toHaveTextContent('pour « DS Asie » · J-2');
    expect(rows[1]).toHaveTextContent('Le Japon');
    expect(screen.queryByText('Hors programme')).not.toBeInTheDocument();
    expect(card.textContent).not.toMatch(/\d{1,2}:\d{2}|prévues|Surcharge|1re|2e passe|Générer/);
    expect(within(card).getByRole('link', { name: /Voir tout/ })).toHaveAttribute('href', '/planning');
    expect(screen.getByRole('progressbar', { name: 'Révisions cochées aujourd’hui' })).toHaveAttribute('aria-valuenow', '0');
  });

  it('checks a fiche as revised today, counts it, and unchecks it cleanly', async () => {
    withProgram();
    renderHome();
    await courseHomeShown();
    fireEvent.click(screen.getByRole('checkbox', { name: 'La Chine : révisée aujourd’hui' }));

    const fiche = useAppStore.getState().fiches.find((f) => f.id === 'chine');
    expect(fiche).toMatchObject({ lastReviewedAt: today, reviewedOn: [today] });
    expect(screen.getByRole('checkbox', { name: 'La Chine : révisée aujourd’hui' })).toBeChecked();
    expect(screen.getByText('révisée 1 fois')).toBeInTheDocument();
    expect(screen.getByText('1 sur 2 cochées aujourd’hui')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Révisions cochées aujourd’hui' })).toHaveAttribute('aria-valuenow', '50');
    // The line stays where it was.
    expect(within(screen.getByRole('region', { name: 'Révisions du jour' })).getAllByRole('listitem')[0]).toHaveTextContent('La Chine');

    fireEvent.click(screen.getByRole('checkbox', { name: 'Le Japon : révisée aujourd’hui' }));
    expect(screen.getByText(/Tout est coché pour aujourd’hui/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox', { name: 'La Chine : révisée aujourd’hui' }));
    expect(useAppStore.getState().fiches.find((f) => f.id === 'chine')).toEqual(makeFiche({ id: 'chine', title: 'La Chine', status: 'a_revoir' }));
    expect(screen.queryByText(/Tout est coché/)).not.toBeInTheDocument();
  });

  it('counts the days already revised, and a chapter of the program too', async () => {
    resetStore({
      subjects: [makeSubject()],
      chapters: [makeChapter({ id: 'ch-asie', title: 'Asie', lastReviewedAt: '2026-11-01', reviewedOn: ['2026-11-01', '2026-11-10'] })],
      deadlines: [makeDeadline({ title: 'DS Asie', date: addDays(today, 5), chapterIds: ['ch-asie'] })],
    });
    renderHome();
    await courseHomeShown();
    expect(screen.getByText('révisé 2 fois')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Ch1 – Asie : révisé aujourd’hui' }));
    expect(useAppStore.getState().chapters[0]).toMatchObject({ lastReviewedAt: today, reviewedOn: ['2026-11-01', '2026-11-10', today] });
    expect(screen.getByText('révisé 3 fois')).toBeInTheDocument();
  });

  it('shows how many fiches were checked today in the banner', async () => {
    withProgram();
    renderHome();
    await courseHomeShown();
    expect(screen.getByText('aucune aujourd’hui')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'La Chine : révisée aujourd’hui' }));
    expect(screen.getByText('Révisées').parentElement).toHaveTextContent('1');
    expect(screen.getByText('Révisées').parentElement).toHaveTextContent('aujourd’hui');
  });

  it('shows no planner leftovers even when old sessions and plan data exist', async () => {
    withProgram();
    useAppStore.setState({
      revisionTasks: [{ id: 's', deadlineId: 'ds-1', ficheId: 'chine', date: today, start: '18:00', end: '18:45', pass: 1, done: false }],
      planMeta: { generatedAt: new Date().toISOString(), alerts: [{ deadlineId: 'ds-1', missingMin: 90 }], fingerprint: 'old' },
    });
    renderHome();
    await courseHomeShown();
    expect(screen.queryByText(/Surcharge/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Régénérer/)).not.toBeInTheDocument();
    expect(screen.queryByText(/prévues/)).not.toBeInTheDocument();
    expect(screen.queryByText(/18:00/)).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the 5 next deadlines with their countdown', async () => {
    resetStore({
      subjects: [makeSubject()],
      deadlines: [1, 2, 3, 5, 8, 13, 21].map((days) =>
        makeDeadline({ id: `d${days}`, title: `Échéance ${days}`, date: addDays(today, days) }),
      ),
    });
    renderHome();
    await courseHomeShown();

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
});
