// The night in two taps (P2-M30, §3), with every case of a tired evening; then screen, training and mood by taps.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { useDevicePrefs } from '../../lib/devicePrefs';
import { DEFAULT_SETTINGS } from '../../lib/schemas';
import type { AppData } from '../../store/data';
import { useAppStore } from '../../store/useAppStore';
import { makeScreenTime, makeSleepLog, makeSubject, makeTraining } from '../../test/fixtures';
import { resetStore } from '../../test/store';
import { useNightScreen } from './nightActions';

const state = () => useAppStore.getState();
const night = () => state().sleepLogs.find((log) => log.date === '2027-01-15');
const startedAt = (time: string) => ({ settings: { ...DEFAULT_SETTINGS, nightStartedAt: time } });
const lastNights = ['12', '13', '14'].map((day) => makeSleepLog({ date: `2027-01-${day}`, bedtime: '22:45', wakeTime: '07:00' }));

/** Opens the app at a time of January 2027. */
function open(day: number, hour: number, minute = 0, data: Partial<AppData> = {}) {
  vi.useFakeTimers({ now: new Date(2027, 0, day, hour, minute), shouldAdvanceTime: true });
  resetStore({ subjects: [makeSubject()], ...data });
  useDevicePrefs.setState({ noName: true, leftEmpty: null, opening: false });
  useNightScreen.setState({ goodNight: false, woken: null });
  render(
    <MemoryRouter>
      <AppRoutes />
    </MemoryRouter>,
  );
}
const sleepCard = () => screen.getByRole('region', { name: 'Sommeil' });
const press = (name: string | RegExp) => fireEvent.click(within(sleepCard()).getByRole('button', { name }));
const pass = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
/** The minute of the page follows the clock. */
const at = (day: number, hour: number, minute: number) => {
  vi.setSystemTime(new Date(2027, 0, day, hour, minute));
  act(() => void window.dispatchEvent(new Event('focus')));
};

afterEach(() => {
  act(() => useNightScreen.setState({ goodNight: false, woken: null }));
  vi.useRealTimers();
});

describe('the night in two taps', () => {
  it('« Je vais dormir », then « Je suis réveillé »: a right night, its quality, and nothing left open', () => {
    open(14, 23, 10);
    press('Je vais dormir');
    expect(screen.getByTestId('good-night')).toHaveTextContent('Bonne nuit.');
    pass(1300);
    expect(screen.queryByTestId('good-night')).toBeNull();
    expect(sleepCard()).toHaveTextContent('Couché à 23 h 10');
    // Back on the app twenty minutes later: nothing happens, the night stays open.
    at(14, 23, 30);
    expect(sleepCard()).toHaveTextContent('Couché à 23 h 10');
    expect(state().sleepLogs).toEqual([]);

    at(15, 7, 0);
    press('Je suis réveillé');
    expect(night()).toEqual({ id: 'sommeil-2027-01-15', date: '2027-01-15', bedtime: '23:10', wakeTime: '07:00' });
    expect(state().settings.nightStartedAt).toBeUndefined();
    const panel = screen.getByRole('region', { name: 'Ta nuit' });
    expect(panel).toHaveTextContent('7 h 50 de sommeil');
    fireEvent.click(within(panel).getByRole('button', { name: '4 sur 5 : Bonne' }));
    expect(night()!.quality).toBe(4);
    pass(700);
    expect(screen.queryByRole('region', { name: 'Ta nuit' })).toBeNull();
  });

  it('leaves the question alone after 8 seconds', () => {
    open(15, 7, 0, startedAt('2027-01-14T23:10'));
    press('Je suis réveillé');
    pass(7900);
    expect(screen.getByRole('region', { name: 'Ta nuit' })).toBeInTheDocument();
    pass(200);
    expect(screen.queryByRole('region', { name: 'Ta nuit' })).toBeNull();
  });

  it('corrects the wake-up by taps, never after the tap, and takes it all back', () => {
    const lessons = { busySlots: [{ id: 'c', weekday: 5 as const, start: '13:00', end: '15:00', kind: 'cours' as const, label: 'Maths' }] };
    open(15, 10, 5, { ...startedAt('2027-01-14T23:10'), ...lessons });
    press('Je suis réveillé');
    // After 10:00 on a school day, the buttons are there at once.
    const panel = screen.getByRole('region', { name: 'Ta nuit' });
    fireEvent.click(within(panel).getByRole('button', { name: 'Plus 5 minutes' }));
    expect(night()!.wakeTime).toBe('10:05');
    fireEvent.click(within(panel).getByRole('button', { name: 'Moins 15 minutes' }));
    fireEvent.click(within(panel).getByRole('button', { name: 'Plus 5 minutes' }));
    expect(night()!.wakeTime).toBe('09:55');
    fireEvent.click(within(panel).getByRole('button', { name: 'Annuler' }));
    expect(night()).toBeUndefined();
    expect(state().settings.nightStartedAt).toBe('2027-01-14T23:10');
  });

  it('pressed after midnight, or twice: the second press replaces the first', () => {
    open(14, 23, 0);
    press('Je vais dormir');
    pass(1300);
    at(15, 0, 20);
    fireEvent.click(within(screen.getByRole('region', { name: 'À remplir aujourd’hui' })).queryByRole('button', { name: 'Je vais dormir' }) ?? document.body);
    press('Annuler');
    press('Je vais dormir');
    pass(1300);
    expect(state().settings.nightStartedAt).toBe('2027-01-15T00:20');
    at(15, 8, 0);
    press('Je suis réveillé');
    expect(night()).toMatchObject({ bedtime: '00:20', wakeTime: '08:00' });
  });

  it('does not exist for an afternoon nap', () => {
    open(14, 15);
    expect(within(sleepCard()).queryByRole('button', { name: 'Je vais dormir' })).toBeNull();
  });

  it('corrects the bedtime, but not into the future', async () => {
    open(14, 23, 10, startedAt('2027-01-14T23:05'));
    press('Modifier l’heure');
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.change(within(dialog).getByLabelText('Heure du coucher'), { target: { value: '23:40' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('pas encore passée');
    fireEvent.change(within(dialog).getByLabelText('Heure du coucher'), { target: { value: '22:30' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(state().settings.nightStartedAt).toBe('2027-01-14T22:30');
  });

  it('asks the bedtime when it was forgotten: three proposals', async () => {
    open(15, 7, 0, { sleepLogs: lastNights });
    press('Je suis réveillé');
    const dialog = await screen.findByRole('alertdialog', { name: 'À quelle heure tu t’es couché ?' });
    fireEvent.click(within(dialog).getByRole('button', { name: '22 h 45' }));
    expect(night()).toMatchObject({ bedtime: '22:45', wakeTime: '07:00' });
    expect(night()).not.toHaveProperty('estimated');
  });

  it('« Je ne sais plus » gives an estimated night, which says so and checks nothing', async () => {
    open(15, 7, 0, { sleepLogs: lastNights });
    press('Je suis réveillé');
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Je ne sais plus' }));
    expect(night()).toMatchObject({ bedtime: '22:45', estimated: true });
    expect(sleepCard()).toHaveTextContent('estimé');
  });

  it('asks the wake-up time of a night open for more than 16 hours, and saves nothing by itself', async () => {
    open(15, 16, 0, { ...startedAt('2027-01-14T23:10'), sleepLogs: lastNights });
    expect(night()).toBeUndefined();
    fireEvent.click(screen.getByRole('button', { name: 'Heure du lever' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'À quelle heure tu t’es levé ?' });
    fireEvent.click(within(dialog).getByRole('button', { name: '7 h' }));
    expect(night()).toMatchObject({ bedtime: '23:10', wakeTime: '07:00' });
    expect(state().settings.nightStartedAt).toBeUndefined();
  });

  it('a night typed by hand closes the open one: never two nights', async () => {
    open(15, 7, 0, startedAt('2027-01-14T23:10'));
    press(/^Sommeil, à saisir/);
    const dialog = await screen.findByRole('alertdialog', { name: 'Saisir une nuit' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(state().sleepLogs).toHaveLength(1);
    expect(state().settings.nightStartedAt).toBeUndefined();
    expect(within(sleepCard()).queryByRole('button', { name: 'Je suis réveillé' })).toBeNull();
  });
});

describe('screen, training and mood without the keyboard', () => {
  it('saves a screen time in one tap of a shortcut, or step by step', async () => {
    open(14, 21, 0, { screenTimeLogs: ['11', '12', '13'].map((day) => makeScreenTime({ date: `2027-01-${day}`, minutes: 150 })) });
    fireEvent.click(screen.getByRole('button', { name: 'Écran, à saisir' }));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: '2 h' }));
    expect(state().screenTimeLogs.at(-1)).toEqual({ id: 'ecran-2027-01-14', date: '2027-01-14', minutes: 120 });
    fireEvent.click(screen.getByRole('button', { name: /^Écran, 2 h aujourd’hui, corriger/ }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Corriger le temps d’écran' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Minutes : moins' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Heures : plus' }));
    expect(within(dialog).getByLabelText('Heures')).toHaveValue('2');
    expect(within(dialog).getByLabelText('Minutes')).toHaveValue('55');
    // Held, it goes on.
    fireEvent.pointerDown(within(dialog).getByRole('button', { name: 'Minutes : plus' }));
    for (const ms of [450, 110, 110]) pass(ms);
    fireEvent.pointerUp(within(dialog).getByRole('button', { name: 'Minutes : plus' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Minutes : plus' }));
    expect(within(dialog).getByLabelText('Heures')).toHaveValue('3');
    expect(within(dialog).getByLabelText('Minutes')).toHaveValue('10');
  });

  it('saves a training in one tap; the last duration is shown, and saved only if tapped', async () => {
    open(14, 21, 0, {
      trainingLogs: [makeTraining({ id: 'sport-2027-01-10-salle', date: '2027-01-10', kind: 'salle', durationMin: 90, intensity: 4 })],
      busySlots: [{ id: 's', weekday: 4, start: '18:00', end: '19:00', kind: 'sport', label: 'Salle' }],
    });
    fireEvent.click(screen.getByRole('button', { name: /^Sport, à faire/ }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Entraînement' });
    fireEvent.click(within(dialog).getByRole('button', { name: /^Salle.*Prévu/ }));
    const log = () => state().trainingLogs.find((l) => l.date === '2027-01-14');
    expect(log()).toEqual({ id: 'sport-2027-01-14-salle', date: '2027-01-14', kind: 'salle' });
    fireEvent.click(within(dialog).getByRole('button', { name: '1 h 30, comme la dernière fois' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Dur, comme la dernière fois' }));
    expect(log()).toMatchObject({ durationMin: 90, intensity: 4 });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Un deuxième' }));
    fireEvent.click(within(dialog).getByRole('button', { name: /^Salle/ }));
    expect(state().trainingLogs.map((l) => l.id)).toContain('sport-2027-01-14-salle-2');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer cet entraînement' }));
    expect(state().trainingLogs).toHaveLength(2);
    expect(screen.getByRole('region', { name: 'Sport' })).toHaveTextContent('Fait Salle · 1 h 30');
  });

  it('closes the mood by itself after the second answer, without a comment', async () => {
    open(14, 21);
    fireEvent.click(screen.getByRole('button', { name: 'Ressenti' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Comment tu te sens ?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Physique : bien' }));
    pass(1000);
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Mental : bas' }));
    pass(700);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(state().moodLogs).toEqual([{ id: 'ressenti-2027-01-14', date: '2027-01-14', body: 4, mind: 2 }]);
  });
});
