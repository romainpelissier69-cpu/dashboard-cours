import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { DEFAULT_SETTINGS } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { resetStore } from '../../test/store';
import { preferencesFromDraft, preferencesToDraft } from './plannerPreferences';

function renderSettings() {
  render(
    <MemoryRouter initialEntries={['/parametres']}>
      <AppRoutes />
    </MemoryRouter>,
  );
  return screen.getByRole('region', { name: 'Planning de révision' });
}

describe('planner preferences form', () => {
  beforeEach(() => resetStore());

  it('saves the preferences, then clears the ones emptied', () => {
    const card = renderSettings();
    fireEvent.change(within(card).getByLabelText('Début de journée le week-end'), { target: { value: '10:00' } });
    fireEvent.change(within(card).getByLabelText('Pause entre deux séances'), { target: { value: '10' } });
    fireEvent.change(within(card).getByLabelText('Délai après le sport'), { target: { value: '30' } });
    fireEvent.change(within(card).getByLabelText('Plage préférée : début'), { target: { value: '17:30' } });
    fireEvent.change(within(card).getByLabelText('Plage préférée : fin'), { target: { value: '20:00' } });
    fireEvent.click(within(card).getByRole('checkbox', { name: /Reproposer les séances manquées/ }));
    fireEvent.click(within(card).getByRole('button', { name: 'Enregistrer' }));

    expect(within(card).getByRole('status')).toHaveTextContent('Réglages enregistrés.');
    expect(useAppStore.getState().settings).toMatchObject({
      dayStartWeekend: '10:00',
      breakMin: 10,
      afterSportMin: 30,
      preferredWindow: { start: '17:30', end: '20:00' },
      replanMissed: true,
    });

    fireEvent.change(within(card).getByLabelText('Pause entre deux séances'), { target: { value: '0' } });
    fireEvent.change(within(card).getByLabelText('Plage préférée : début'), { target: { value: '' } });
    fireEvent.change(within(card).getByLabelText('Plage préférée : fin'), { target: { value: '' } });
    fireEvent.click(within(card).getByRole('button', { name: 'Enregistrer' }));
    const { settings } = useAppStore.getState();
    expect(settings.breakMin).toBeUndefined();
    expect(settings.preferredWindow).toBeUndefined();
    expect(settings.dayStartWeekend).toBe('10:00');
  });

  it('points at the missing end of the preferred window', () => {
    const card = renderSettings();
    fireEvent.change(within(card).getByLabelText('Plage préférée : début'), { target: { value: '17:30' } });
    fireEvent.click(within(card).getByRole('button', { name: 'Enregistrer' }));
    expect(within(card).getByText('Heure attendue au format HH:mm')).toBeInTheDocument();
    expect(useAppStore.getState().settings).toEqual(DEFAULT_SETTINGS);
  });
});

describe('preference drafts', () => {
  it('round-trips the saved preferences', () => {
    const settings = { ...DEFAULT_SETTINGS, dayStartWeekend: '09:30', afterSportMin: 20, preferredWindow: { start: '17:00', end: '19:00' } };
    expect(preferencesFromDraft(preferencesToDraft(settings))).toEqual({
      dayStartWeekend: '09:30',
      breakMin: undefined,
      afterSportMin: 20,
      preferredWindow: { start: '17:00', end: '19:00' },
      replanMissed: undefined,
    });
  });
});
