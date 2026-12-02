// Sleep of « Cycle et suivi » (P2-M10, acceptance criterion 2): a night of the same day is corrected without
// a duplicate, a night that crosses midnight is measured, a wrong time is refused. Fictitious data only.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyData } from '../../store/data';
import { useAppStore } from '../../store/useAppStore';
import { DEFAULT_SETTINGS } from '../../lib/schemas';
import { todayLocal } from '../../lib/dates';
import { nightWindow } from './tracking';
import { TrackingPage } from './TrackingPage';

function renderSleep() {
  return render(
    <MemoryRouter initialEntries={['/suivi?onglet=sommeil']}>
      <TrackingPage />
    </MemoryRouter>,
  );
}

describe('sleep', () => {
  beforeEach(() => {
    localStorage.clear();
    useAppStore.setState({ ...createEmptyData(), settings: { ...DEFAULT_SETTINGS, cycleTracking: true }, past: [] });
  });

  it('enters last night across midnight, then corrects it: still one night', async () => {
    renderSleep();
    fireEvent.click(screen.getByRole('button', { name: 'Saisir la nuit dernière' }));
    let dialog = screen.getByRole('alertdialog', { name: 'Saisir une nuit' });
    fireEvent.change(within(dialog).getByLabelText('Coucher'), { target: { value: '23:40' } });
    fireEvent.change(within(dialog).getByLabelText('Lever'), { target: { value: '07:10' } });
    expect(within(dialog).getByText('7 h 30')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: '4 sur 5 : Bonne' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    const today = todayLocal();
    expect(useAppStore.getState().sleepLogs).toEqual([{ id: `sommeil-${today}`, date: today, bedtime: '23:40', wakeTime: '07:10', quality: 4 }]);

    fireEvent.click(screen.getByRole('button', { name: 'Corriger la nuit dernière' }));
    dialog = screen.getByRole('alertdialog', { name: 'Corriger la nuit' });
    fireEvent.change(within(dialog).getByLabelText('Coucher'), { target: { value: '00:30' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(useAppStore.getState().sleepLogs).toEqual([{ id: `sommeil-${today}`, date: today, bedtime: '00:30', wakeTime: '07:10', quality: 4 }]);
  });

  it('says a new entry for a day already saved corrects it, and refuses a night of more than 16 hours', () => {
    const today = todayLocal();
    useAppStore.getState().setSleepLog({ date: today, bedtime: '23:00', wakeTime: '07:00' });
    renderSleep();
    fireEvent.click(screen.getAllByRole('button', { name: /Corriger :/ })[0]!);
    const dialog = screen.getByRole('alertdialog', { name: 'Corriger la nuit' });
    fireEvent.change(within(dialog).getByLabelText('Coucher'), { target: { value: '08:00' } });
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Nuit de plus de 16 heures');
    expect(within(dialog).getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
  });

  it('places a night on the 20 h → 13 h axis of the regularity chart', () => {
    expect(nightWindow({ bedtime: '23:00', wakeTime: '07:00' })).toEqual({ start: 180, end: 660 });
    expect(nightWindow({ bedtime: '01:30', wakeTime: '11:00' })).toEqual({ start: 330, end: 900 });
    expect(nightWindow({ bedtime: '14:00', wakeTime: '15:00' })).toEqual({ start: 0, end: 60 });
  });
});
