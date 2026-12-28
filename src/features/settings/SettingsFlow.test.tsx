import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { DEFAULT_SETTINGS } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { resetStore } from '../../test/store';

const PLANNER = { dayStartWeekend: '10:00', breakMin: 10, afterSportMin: 30, preferredWindow: { start: '17:30', end: '20:00' }, replanMissed: true };

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('settings after the tidy-up (P2-M27)', () => {
  beforeEach(() => resetStore({ settings: { ...DEFAULT_SETTINGS, ...PLANNER } }));

  it('changes the hours of the agenda and keeps the former planner settings', () => {
    renderAt('/parametres');
    expect(screen.queryByRole('region', { name: 'Planning de révision' })).not.toBeInTheDocument();
    const card = screen.getByRole('region', { name: 'Heures affichées dans l’agenda' });
    fireEvent.change(within(card).getByLabelText('Début de journée'), { target: { value: '08:00' } });
    fireEvent.click(within(card).getByRole('button', { name: 'Enregistrer' }));
    expect(within(card).getByRole('status')).toHaveTextContent('Heures enregistrées.');
    expect(useAppStore.getState().settings).toEqual({ ...DEFAULT_SETTINGS, ...PLANNER, dayStart: '08:00' });
  });

  it('refuses an end that would make the settings invalid, even because of a hidden one', () => {
    renderAt('/parametres');
    const card = screen.getByRole('region', { name: 'Heures affichées dans l’agenda' });
    fireEvent.change(within(card).getByLabelText('Fin de journée'), { target: { value: '09:00' } });
    fireEvent.click(within(card).getByRole('button', { name: 'Enregistrer' }));
    expect(within(card).getByText('Le début du week-end doit être avant la fin de journée')).toBeInTheDocument();
    expect(useAppStore.getState().settings.dayEnd).toBe(DEFAULT_SETTINGS.dayEnd);
  });

  it('gathers the backup and the import, with a way back', () => {
    renderAt('/parametres');
    const card = screen.getByRole('region', { name: 'Sauvegarde et import' });
    expect(within(card).getByRole('button', { name: /Exporter/ })).toBeInTheDocument();
    fireEvent.click(within(card).getByRole('link', { name: /Restaurer ou importer/ }));
    expect(screen.getByRole('heading', { level: 1, name: 'Importer' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Copier le contexte/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Bilan de la semaine/ })).toBeInTheDocument();
    const nav = screen.getAllByRole('navigation', { name: 'Navigation principale' })[0];
    expect(within(nav).queryByRole('link', { name: 'Importer' })).not.toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Paramètres' })).toHaveAttribute('aria-current', 'page');
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Paramètres' })).toHaveAttribute('href', '/parametres');
  });
});
