import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { startOfWeek, todayLocal, weekdayOf, addDays } from '../../lib/dates';
import type { BusySlot } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { resetStore } from '../../test/store';

const gym: BusySlot = { id: 'gym', weekday: 2, start: '18:00', end: '20:00', kind: 'sport', label: 'Gym' };

function renderWeek() {
  render(
    <MemoryRouter initialEntries={['/semaine']}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

const tuesdayColumn = () => screen.getByRole('region', { name: /^Mardi/ });

describe('interactive week grid', () => {
  beforeEach(() => resetStore({ busySlots: [gym] }));

  it('opens an editing window when an item is clicked', () => {
    renderWeek();
    fireEvent.click(within(tuesdayColumn()).getByRole('button', { name: 'Gym, 18:00–20:00' }));
    const dialog = screen.getByRole('dialog', { name: 'Gym' });
    fireEvent.change(within(dialog).getByLabelText('Fin'), { target: { value: '20:30' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(useAppStore.getState().busySlots[0].end).toBe('20:30');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('deletes from the right-click menu after confirmation, and undoes it', () => {
    renderWeek();
    fireEvent.contextMenu(within(tuesdayColumn()).getByRole('button', { name: 'Gym, 18:00–20:00' }));
    const menu = screen.getByRole('menu', { name: 'Actions pour Gym' });
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Supprimer' }));

    const confirm = screen.getByRole('alertdialog');
    expect(within(confirm).getByRole('button', { name: 'Annuler' })).toHaveFocus();
    fireEvent.click(within(confirm).getByRole('button', { name: 'Supprimer' }));
    expect(useAppStore.getState().busySlots).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(useAppStore.getState().busySlots).toEqual([gym]);
  });

  it('opens the menu with the keyboard and closes it with Escape', () => {
    renderWeek();
    const item = within(tuesdayColumn()).getByRole('button', { name: 'Gym, 18:00–20:00' });
    fireEvent.keyDown(item, { key: 'ContextMenu' });
    const menu = screen.getByRole('menu');
    expect(within(menu).getAllByRole('menuitem')[0]).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('duplicates a slot on the next day', () => {
    renderWeek();
    fireEvent.contextMenu(within(tuesdayColumn()).getByRole('button', { name: 'Gym, 18:00–20:00' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Dupliquer sur le jour suivant' }));
    expect(useAppStore.getState().busySlots.map((s) => s.weekday)).toEqual([2, 3]);
  });

  it('creates an unavailability pre-filled with the clicked day and time', () => {
    renderWeek();
    // jsdom gives the column a top of 0 ; the grid starts at 07:00 with 0.8 px per minute.
    fireEvent.click(tuesdayColumn(), { clientY: 480 }); // 600 min after 07:00 = 17:00
    const dialog = screen.getByRole('dialog', { name: /^Ajouter le mardi/ });
    expect(within(dialog).getByLabelText('De')).toHaveValue('17:00');
    expect(within(dialog).getByLabelText('À')).toHaveValue('18:00');
    fireEvent.change(within(dialog).getByLabelText('Libellé'), { target: { value: 'Dentiste' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Ajouter' }));

    const tuesday = addDays(startOfWeek(todayLocal()), 1);
    expect(weekdayOf(tuesday)).toBe(2);
    expect(useAppStore.getState().manualBlocks).toMatchObject([{ date: tuesday, start: '17:00', end: '18:00', label: 'Dentiste' }]);
  });

  it('can also create a weekly slot from the day header', () => {
    renderWeek();
    fireEvent.click(screen.getByRole('button', { name: /^Ajouter le mercredi/ }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('radio', { name: /Créneau fixe/ }));
    fireEvent.change(within(dialog).getByLabelText('Libellé'), { target: { value: 'Piano' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Ajouter' }));
    expect(useAppStore.getState().busySlots.find((s) => s.label === 'Piano')).toMatchObject({ weekday: 3, start: '18:00', end: '19:00' });
  });
});
