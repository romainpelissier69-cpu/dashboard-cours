// Screen time of « Cycle et suivi » (P2-M10, acceptance criterion 2): one entry per day, corrected without a
// duplicate; hours and minutes checked; where to read the number is explained. Fictitious data only.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyData } from '../../store/data';
import { useAppStore } from '../../store/useAppStore';
import { DEFAULT_SETTINGS } from '../../lib/schemas';
import { addDays, todayLocal } from '../../lib/dates';
import { readScreenInput } from './tracking';
import { TrackingPage } from './TrackingPage';

function renderScreen() {
  return render(
    <MemoryRouter initialEntries={['/suivi?onglet=ecran']}>
      <TrackingPage />
    </MemoryRouter>,
  );
}

describe('screen time', () => {
  beforeEach(() => {
    localStorage.clear();
    useAppStore.setState({ ...createEmptyData(), settings: { ...DEFAULT_SETTINGS, cycleTracking: true }, past: [] });
  });

  it('reads hours and minutes, and refuses what is not a day', () => {
    expect(readScreenInput('2', '35')).toEqual({ ok: true, minutes: 155 });
    expect(readScreenInput('', '45')).toEqual({ ok: true, minutes: 45 });
    expect(readScreenInput('', '')).toMatchObject({ ok: false });
    expect(readScreenInput('2', '75')).toEqual({ ok: false, error: 'Les minutes vont de 0 à 59.' });
    expect(readScreenInput('25', '0')).toMatchObject({ ok: false });
    expect(readScreenInput('2,5', '')).toMatchObject({ ok: false });
  });

  it('explains where to read the number on the iPhone', () => {
    renderScreen();
    expect(screen.getByText('Où lire le chiffre sur l’iPhone ?')).toBeInTheDocument();
    expect(screen.getByText(/Réglages › Temps d’écran/, { selector: 'strong' })).toBeInTheDocument();
  });

  it('enters yesterday, then corrects it: still one entry for that day', async () => {
    const yesterday = addDays(todayLocal(), -1);
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: 'Saisir hier' }));
    let dialog = screen.getByRole('alertdialog', { name: 'Saisir le temps d’écran' });
    fireEvent.change(within(dialog).getByLabelText('Heures'), { target: { value: '3' } });
    fireEvent.change(within(dialog).getByLabelText('Minutes'), { target: { value: '12' } });
    fireEvent.change(within(dialog).getByLabelText('Appli la plus utilisée (facultatif)'), { target: { value: 'Appli de vidéos' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(useAppStore.getState().screenTimeLogs).toEqual([{ id: `ecran-${yesterday}`, date: yesterday, minutes: 192, topApp: 'Appli de vidéos' }]);

    fireEvent.click(screen.getByRole('button', { name: 'Corriger hier' }));
    dialog = screen.getByRole('alertdialog', { name: 'Corriger le temps d’écran' });
    fireEvent.change(within(dialog).getByLabelText('Minutes'), { target: { value: '2' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(useAppStore.getState().screenTimeLogs).toEqual([{ id: `ecran-${yesterday}`, date: yesterday, minutes: 182, topApp: 'Appli de vidéos' }]);
  });

  it('turns a new entry for a day already saved into a correction', async () => {
    const yesterday = addDays(todayLocal(), -1);
    useAppStore.getState().setScreenTime({ date: yesterday, minutes: 100 });
    renderScreen();
    fireEvent.click(screen.getByRole('button', { name: 'Saisir un autre jour' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Saisir le temps d’écran' });
    fireEvent.change(within(dialog).getByLabelText('Jour'), { target: { value: yesterday } });
    expect(within(dialog).getByText(/Ce jour est déjà saisi/)).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText('Heures'), { target: { value: '1' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(useAppStore.getState().screenTimeLogs).toEqual([{ id: `ecran-${yesterday}`, date: yesterday, minutes: 60 }]);
  });
});
