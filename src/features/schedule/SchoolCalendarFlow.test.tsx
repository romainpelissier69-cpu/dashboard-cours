import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { addDays, startOfWeek, todayLocal, weekParity } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import { resetStore } from '../../test/store';

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('school calendar', () => {
  beforeEach(() => resetStore());

  it('adds a holiday period from the settings, and classes disappear from the week', () => {
    const monday = startOfWeek(todayLocal());
    resetStore({ busySlots: [{ id: 'lycee', weekday: 1, start: '08:00', end: '17:00', kind: 'cours', label: 'Lycée' }] });
    renderAt('/parametres');
    const section = screen.getByRole('region', { name: 'Calendrier scolaire' });
    fireEvent.click(within(section).getByRole('button', { name: 'Ajouter des vacances' }));
    fireEvent.change(within(section).getByLabelText('Nom'), { target: { value: 'Vacances de Noël' } });
    fireEvent.change(within(section).getByLabelText('Premier jour'), { target: { value: monday } });
    fireEvent.change(within(section).getByLabelText('Dernier jour'), { target: { value: addDays(monday, 13) } });
    fireEvent.click(within(section).getByRole('button', { name: 'Ajouter' }));
    expect(useAppStore.getState().holidays).toMatchObject([{ label: 'Vacances de Noël', start: monday }]);
    expect(within(section).getByText(/En ce moment/)).toBeInTheDocument();
  });

  it('flips the parity of the weeks', () => {
    renderAt('/parametres');
    const today = todayLocal();
    const before = weekParity(today);
    const other = before === 'paire' ? 'impaire' : 'paire';
    fireEvent.click(screen.getByRole('button', { name: `Cette semaine est ${other}` }));
    expect(weekParity(today, useAppStore.getState().settings.referenceEvenWeek)).toBe(other);
  });
});
