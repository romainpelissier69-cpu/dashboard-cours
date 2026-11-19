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

    const confirm = screen.getByRole('alertdialog', { name: 'Supprimer ce créneau ?' });
    expect(within(confirm).getByRole('button', { name: /seulement$/ })).toHaveFocus();
    fireEvent.click(within(confirm).getByRole('button', { name: 'Toutes les semaines' }));
    expect(useAppStore.getState().busySlots).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(useAppStore.getState().busySlots).toEqual([gym]);
  });

  it('removes a weekly slot for this week only', () => {
    renderWeek();
    fireEvent.contextMenu(within(tuesdayColumn()).getByRole('button', { name: 'Gym, 18:00–20:00' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Supprimer' }));
    fireEvent.click(screen.getByRole('button', { name: /seulement$/ }));

    const tuesday = addDays(startOfWeek(todayLocal()), 1);
    expect(useAppStore.getState().busySlots).toEqual([gym]);
    expect(useAppStore.getState().slotExceptions).toMatchObject([{ slotId: 'gym', date: tuesday, action: 'skip' }]);
    expect(within(tuesdayColumn()).queryByRole('button', { name: /^Gym/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Semaine suivante' }));
    expect(within(tuesdayColumn()).getByRole('button', { name: 'Gym, 18:00–20:00' })).toBeInTheDocument();
  });

  it('moves a slot with the keyboard, this time only', () => {
    renderWeek();
    const item = within(tuesdayColumn()).getByRole('button', { name: 'Gym, 18:00–20:00' });
    fireEvent.keyDown(item, { key: 'ContextMenu' });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Déplacer' }));
    expect(screen.getByText(/Déplacer « Gym »/)).toBeInTheDocument();

    fireEvent.keyDown(document.body, { key: 'ArrowDown' });
    fireEvent.keyDown(document.body, { key: 'ArrowDown' });
    fireEvent.keyDown(document.body, { key: 'ArrowDown', shiftKey: true }); // longer by 15 min
    expect(screen.getByTestId('grid-ghost')).toHaveTextContent('18:30–20:45');
    fireEvent.keyDown(document.body, { key: 'Enter' });

    const dialog = screen.getByRole('alertdialog', { name: 'Déplacer ce créneau ?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cette fois seulement' }));
    const tuesday = addDays(startOfWeek(todayLocal()), 1);
    expect(useAppStore.getState().busySlots).toEqual([gym]);
    expect(useAppStore.getState().slotExceptions).toMatchObject([
      { slotId: 'gym', date: tuesday, action: 'override', start: '18:30', end: '20:45' },
    ]);
    expect(within(tuesdayColumn()).getByRole('button', { name: /^Gym, 18:30–20:45/ })).toBeInTheDocument();
  });

  it('moves a slot to another day for every week', () => {
    renderWeek();
    fireEvent.contextMenu(within(tuesdayColumn()).getByRole('button', { name: 'Gym, 18:00–20:00' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Déplacer' }));
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    fireEvent.keyDown(document.body, { key: 'ArrowUp' });
    fireEvent.keyDown(document.body, { key: 'Enter' });
    fireEvent.click(screen.getByRole('button', { name: 'Toutes les semaines' }));
    expect(useAppStore.getState().busySlots).toMatchObject([{ id: 'gym', weekday: 3, start: '17:45', end: '19:45' }]);
  });

  it('cancels a keyboard move with Escape', () => {
    renderWeek();
    fireEvent.contextMenu(within(tuesdayColumn()).getByRole('button', { name: 'Gym, 18:00–20:00' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Déplacer' }));
    fireEvent.keyDown(document.body, { key: 'ArrowDown' });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByTestId('grid-ghost')).not.toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(useAppStore.getState().busySlots).toEqual([gym]);
  });

  it('moving a revision session pins it', () => {
    const tuesday = addDays(startOfWeek(todayLocal()), 1);
    resetStore({
      subjects: [{ id: 'maths', name: 'Maths', color: '#2563eb', coef: 1 }],
      fiches: [
        { id: 'f1', subjectId: 'maths', title: 'Suites', courseDate: tuesday, contentMd: '', tags: [], status: 'moyen' },
      ],
      deadlines: [
        { id: 'ds', subjectId: 'maths', title: 'DS', type: 'DS', date: addDays(tuesday, 10), weight: 2, ficheIds: [] },
      ],
      revisionTasks: [
        { id: 't1', deadlineId: 'ds', ficheId: 'f1', date: tuesday, start: '17:00', end: '17:30', pass: 1, done: false },
      ],
    });
    renderWeek();
    fireEvent.contextMenu(within(tuesdayColumn()).getByRole('button', { name: /^Suites/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Déplacer' }));
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(useAppStore.getState().revisionTasks[0]).toMatchObject({ date: addDays(tuesday, 1), start: '17:00', pinned: true });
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
    fireEvent.click(within(dialog).getByRole('radio', { name: /Indisponibilité/ }));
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
