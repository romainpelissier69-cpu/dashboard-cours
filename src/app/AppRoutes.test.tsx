import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { addDays, todayLocal } from '../lib/dates';
import { useAppStore } from '../store/useAppStore';
import { makeSubject } from '../test/fixtures';
import { resetStore } from '../test/store';
import { AppRoutes } from './AppRoutes';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

const title = (name: string | RegExp) => screen.findByRole('heading', { level: 1, name });

describe('AppRoutes', () => {
  beforeEach(() => resetStore());

  it('renders the settings page', () => {
    renderAt('/parametres');
    expect(screen.getByRole('heading', { level: 1, name: 'Paramètres' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Exporter/ })).toBeInTheDocument();
  });

  it.each([
    ['/cours', 'Focus cours'],
    ['/cours/agenda', 'Agenda des cours'],
    ['/agenda', 'Agenda'],
    ['/planning', 'Planning'],
    ['/echeances', 'Échéances'],
    ['/matieres', 'Matières'],
    ['/sport', 'Sport'],
    ['/sante', 'Santé'],
    ['/soin-de-soi', 'Soin de soi'],
    ['/habitudes', 'Habitudes'],
    ['/objectifs', 'Objectifs'],
    ['/journal', 'Journal'],
    ['/argent', 'Argent'],
    ['/maison', 'Maison'],
    ['/import', /import/i],
  ])('%s has its own title', async (path, name) => {
    renderAt(path);
    const heading = await title(name);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(document.title).toBe(`${heading.textContent} · Dashboard Cours`);
  });

  it('says what a tab to come will be for, with the way back', async () => {
    renderAt('/sante');
    const card = await screen.findByRole('region', { name: 'Santé, bientôt' });
    expect(within(card).getByText(/Ton poids, tes pas/)).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: /Revenir à Aujourd’hui/ })).toHaveAttribute('href', '/');
  });

  it('never shows a backup banner, even with data that was never exported (Romain, V3.1.1)', () => {
    useAppStore.getState().upsertSubject(makeSubject());
    renderAt('/');
    expect(screen.queryByText(/Pense à sauvegarder/)).not.toBeInTheDocument();
  });

  it('lets keyboard users jump to the content', () => {
    renderAt('/');
    fireEvent.click(screen.getByRole('button', { name: 'Aller au contenu' }));
    expect(screen.getByRole('main')).toHaveFocus();
  });
});

describe('agenda of the courses (V4)', () => {
  const today = todayLocal();
  beforeEach(() =>
    resetStore({
      subjects: [makeSubject()],
      busySlots: [1, 2, 3, 4, 5, 6, 7].flatMap((weekday) => [
        { id: `cours-${weekday}`, weekday: weekday as 1, start: '08:00', end: '10:00', kind: 'cours' as const, label: 'Cours de test' },
        { id: `sport-${weekday}`, weekday: weekday as 1, start: '18:00', end: '19:00', kind: 'sport' as const, label: 'Piscine' },
      ]),
      manualBlocks: [{ id: 'bloc', date: today, start: '14:00', end: '15:00', label: 'Coiffeur' }],
      events: [
        { id: 'dm', title: 'DM 3', date: today, category: 'devoir', blocksRevision: false, done: false },
        { id: 'fete', title: 'Anniversaire', date: today, category: 'anniversaire', blocksRevision: false },
      ],
    }),
  );

  it('keeps the classes, the homework and the deadlines, and their two filters', () => {
    renderAt('/cours/agenda?vue=jour');
    expect(screen.getAllByText('Cours de test').length).toBeGreaterThan(0);
    expect(screen.getAllByText('DM 3').length).toBeGreaterThan(0);
    for (const hidden of ['Piscine', 'Coiffeur', 'Anniversaire']) expect(screen.queryByText(hidden), hidden).not.toBeInTheDocument();
    const filters = within(screen.getByRole('group', { name: 'Afficher' })).getAllByRole('button');
    expect(filters.map((button) => button.textContent)).toEqual(['Échéances', 'Devoirs']);
  });

  it('understands « vue » and « date », and leaves the other agenda alone', () => {
    const view = renderAt(`/cours/agenda?vue=liste&date=${addDays(today, -1)}`);
    expect(screen.getByRole('button', { name: 'Liste' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByText('DM 3').length).toBeGreaterThan(0);
    view.unmount();
    renderAt('/agenda?vue=jour');
    for (const shown of ['Cours de test', 'Piscine', 'Coiffeur', 'DM 3']) expect(screen.getAllByText(shown).length, shown).toBeGreaterThan(0);
  });
});
