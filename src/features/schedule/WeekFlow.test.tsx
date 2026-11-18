import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { addDays, formatWeekRange, startOfWeek, todayLocal } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import { resetStore } from '../../test/store';

function renderWeek() {
  render(
    <MemoryRouter initialEntries={['/semaine']}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('week screen', () => {
  const today = todayLocal();
  const monday = startOfWeek(today);

  beforeEach(() => resetStore());

  const slotsCard = () => screen.getByRole('region', { name: /Créneaux fixes/ });

  it('creates the same slot on several days', () => {
    renderWeek();
    fireEvent.click(screen.getByRole('button', { name: /Ajouter un créneau/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Lundi' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Mercredi' }));
    fireEvent.change(screen.getByLabelText('Début'), { target: { value: '18:15' } });
    fireEvent.change(screen.getByLabelText('Fin'), { target: { value: '20:45' } });
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'sport' } });
    fireEvent.change(screen.getByLabelText('Libellé'), { target: { value: 'Gym' } });
    fireEvent.click(within(slotsCard()).getByRole('button', { name: 'Ajouter' }));

    expect(useAppStore.getState().busySlots).toMatchObject([
      { weekday: 1, start: '18:15', end: '20:45', kind: 'sport', label: 'Gym' },
      { weekday: 3, start: '18:15', end: '20:45', kind: 'sport', label: 'Gym' },
    ]);
    const mondayColumn = screen.getByRole('region', { name: new RegExp(`^Lundi`) });
    expect(within(mondayColumn).getByText('Gym')).toBeInTheDocument();
  });

  it('validates the slot form', () => {
    renderWeek();
    fireEvent.click(screen.getByRole('button', { name: /Ajouter un créneau/ }));
    fireEvent.change(screen.getByLabelText('Début'), { target: { value: '10:00' } });
    fireEvent.click(within(slotsCard()).getByRole('button', { name: 'Ajouter' }));
    const alerts = screen.getAllByRole('alert').map((a) => a.textContent);
    expect(alerts).toContain('Choisis au moins un jour.');
    expect(alerts).toContain('La fin doit être après le début');
    expect(useAppStore.getState().busySlots).toEqual([]);
  });

  it('adds a one-off unavailability shown in the grid', () => {
    renderWeek();
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    fireEvent.change(screen.getByLabelText('Libellé'), { target: { value: 'Dentiste' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Ajouter' }).at(-1)!);

    expect(useAppStore.getState().manualBlocks).toMatchObject([{ date: today, label: 'Dentiste', start: '14:00' }]);
    expect(screen.getAllByText('Dentiste').length).toBeGreaterThanOrEqual(2); // list + grid
  });

  it('navigates between weeks', () => {
    renderWeek();
    expect(screen.getByText(`Semaine ${formatWeekRange(monday)}`)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Semaine suivante' }));
    expect(screen.getByText(`Semaine ${formatWeekRange(addDays(monday, 7))}`)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cette semaine' }));
    expect(screen.getByText(`Semaine ${formatWeekRange(monday)}`)).toBeInTheDocument();
  });
});
