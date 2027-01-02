// A day of habits on the screens (P2-M30): created in one tap, checked, taken back, set aside, caught up, managed.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { addDays } from '../../lib/dates';
import { useDevicePrefs } from '../../lib/devicePrefs';
import { DEFAULT_SETTINGS, type Habit } from '../../lib/schemas';
import type { AppData } from '../../store/data';
import { useAppStore } from '../../store/useAppStore';
import { makeHabitDay, makeScreenTime, makeSleepLog, makeSubject, makeTraining } from '../../test/fixtures';
import { resetStore } from '../../test/store';
import { goalName } from './habitActions';
import { starterHabits } from './starter';

// Thursday evening.
const DAY = '2027-01-14';
const HAND = ['habitude-lit', 'habitude-petit-dejeuner', 'habitude-dents-matin', 'habitude-gouter', 'habitude-devoirs', 'habitude-dents-soir'];
const state = () => useAppStore.getState();
const card = () => screen.getByRole('region', { name: 'Habitudes' });
const tile = (name: RegExp) => within(card()).getByRole('button', { name });

function setup(data: Partial<AppData> = {}, hour = 20) {
  vi.useRealTimers();
  vi.useFakeTimers({ now: new Date(2027, 0, 14, hour), shouldAdvanceTime: true });
  resetStore({ subjects: [makeSubject()], habits: starterHabits('2026-12-01'), ...data });
  useDevicePrefs.setState({ noName: true, leftEmpty: null, opening: false });
}
const renderAt = (path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );

beforeEach(() => setup());
afterEach(() => vi.useRealTimers());

describe('habits on Aujourd’hui', () => {
  it('creates the ten in one tap, in the order of the day, and takes them back', () => {
    setup({ habits: [] });
    renderAt();
    fireEvent.click(within(card()).getByRole('button', { name: 'Commencer' }));
    expect(state().habits).toHaveLength(10);
    expect(state().habits.every((habit) => habit.from === DAY)).toBe(true);
    const names = [...card().querySelectorAll('[data-habit]')].map((el) => el.getAttribute('data-habit'));
    expect(names).toEqual(starterHabits(DAY).map((habit) => habit.id));
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(state().habits).toHaveLength(0);
  });

  it('checks and unchecks with a tap, says it, and counts it in the banner', () => {
    renderAt();
    const bed = tile(/^Faire mon lit, au réveil, habitude, à faire$/);
    expect(bed).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(bed);
    expect(state().habitDays).toEqual([{ id: `habitudes-${DAY}`, date: DAY, done: ['habitude-lit'] }]);
    expect(tile(/^Faire mon lit, au réveil, habitude, cochée$/)).toHaveAttribute('aria-pressed', 'true');
    expect(card().querySelector('[aria-live]')).toHaveTextContent('1 sur 7');
    expect(screen.queryByText('Habitude cochée')).toBeNull();
    fireEvent.click(tile(/^Faire mon lit/));
    expect(state().habitDays).toEqual([]);
  });

  it('opens what an automatic habit is computed from, and never writes it in the checks', async () => {
    renderAt();
    fireEvent.click(tile(/^Entraînement, .*bonus, se coche seule/));
    const dialog = await screen.findByRole('alertdialog', { name: 'Entraînement' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Gym' }));
    expect(state().trainingLogs).toEqual([{ id: `sport-${DAY}-gym`, date: DAY, kind: 'gym' }]);
    expect(state().habitDays).toEqual([]);
    expect(tile(/^Entraînement, .*cochée$/)).toBeInTheDocument();
  });

  it('sets a habit aside with a long press or « … »', () => {
    renderAt();
    // A right click, and what Android sends for a long press; the touch timer itself is tested with the gestures.
    fireEvent.contextMenu(tile(/^Un petit goûter/));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Pas aujourd’hui' }));
    expect(state().habitDays[0]).toMatchObject({ done: [], skipped: ['habitude-gouter'] });
    expect(tile(/^Un petit goûter.*pas aujourd’hui$/)).toBeInTheDocument();
    fireEvent.click(within(card()).getByRole('button', { name: /^Options de Un petit goûter/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Remettre aujourd’hui' }));
    expect(state().habitDays).toEqual([]);
  });

  it('shows « 10 sur 9 » and a complete day, the bar at its end', () => {
    setup({
      habitDays: [makeHabitDay(DAY, HAND)],
      busySlots: [{ id: 'c', weekday: 4, start: '08:00', end: '12:00', kind: 'cours', label: 'Maths' }],
      events: [{ id: 'd', title: 'Exercices', date: addDays(DAY, 1), category: 'devoir', done: false }] as never,
      journal: [{ id: 'j', date: DAY, text: 'Bien.' }],
      screenTimeLogs: [makeScreenTime({ date: DAY, minutes: 100 })],
      trainingLogs: [makeTraining({ date: DAY })],
      settings: { ...DEFAULT_SETTINGS, nightStartedAt: `${DAY}T19:30` },
    });
    renderAt();
    expect(card()).toHaveTextContent('10 sur 9');
    expect(screen.getByText('Journée complète.')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Ta journée' })).toHaveAttribute('aria-valuenow', '100');
  });

  it('keeps its height beyond ten habits: what is left first, then « Tout voir »', () => {
    const more: Habit[] = [1, 2, 3, 4].map((n) => ({ id: `habitude-x${n}`, name: `Autre ${n}`, icon: 'heart', moment: 'soir', order: 10 + n, from: '2026-12-01' }));
    setup({ habits: [...starterHabits('2026-12-01'), ...more], habitDays: [makeHabitDay(DAY, HAND.slice(0, 4))] });
    renderAt();
    expect(card().querySelectorAll('[data-habit]')).toHaveLength(9);
    expect(within(card()).getByRole('link', { name: 'Tout voir (14)' })).toHaveAttribute('href', '/habitudes');
    expect(within(card()).getByRole('button', { name: /^Autre 4/ })).toBeInTheDocument();
  });

  it('changes day at 4 in the morning while it is open', () => {
    setup({ habitDays: [makeHabitDay(DAY, HAND.slice(0, 2))] });
    vi.setSystemTime(new Date(2027, 0, 15, 3, 59, 30));
    renderAt();
    expect(screen.getByText('Jeudi 14 janvier')).toBeInTheDocument();
    expect(tile(/^Faire mon lit/)).toHaveAttribute('aria-pressed', 'true');
    act(() => void vi.advanceTimersByTime(60_000));
    expect(screen.getByText('Vendredi 15 janvier')).toBeInTheDocument();
    expect(tile(/^Faire mon lit/)).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('Habitudes tab', () => {
  const day = () => screen.getByRole('region', { name: /janvier$/ });

  it('fills in a past day, but never one to come', async () => {
    renderAt('/habitudes');
    await screen.findByRole('heading', { level: 1, name: 'Habitudes' });
    expect(screen.getByRole('button', { name: 'Jour suivant' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Jour précédent' }));
    expect(within(day()).getByRole('heading', { level: 2 })).toHaveTextContent('Mercredi 13 janvier');
    fireEvent.click(within(day()).getByRole('button', { name: 'Tout cocher, au réveil' }));
    expect(state().habitDays).toEqual([{ id: 'habitudes-2027-01-13', date: '2027-01-13', done: HAND.slice(0, 3) }]);
    expect(screen.getByText('3 habitudes cochées')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Revenir à aujourd’hui' }));
    expect(within(day()).getByRole('heading', { level: 2 })).toHaveTextContent('Jeudi 14 janvier');
  });

  it('ignores a day to come or a wrong day in the address', async () => {
    renderAt('/habitudes?jour=2027-02-01');
    expect(await screen.findByRole('heading', { level: 2, name: 'Jeudi 14 janvier' })).toBeInTheDocument();
  });

  it('puts an average on « Je ne sais plus », marked and checking nothing; a real value replaces it', async () => {
    setup({ screenTimeLogs: [1, 2, 3].map((n) => makeScreenTime({ date: addDays('2027-01-13', -n), minutes: 100 })), sleepLogs: [makeSleepLog({ date: '2027-01-12' })] });
    renderAt('/habitudes?jour=2027-01-13');
    await screen.findByRole('heading', { level: 1 });
    // Only one night is known: nothing honest to propose.
    expect(screen.queryByRole('button', { name: /^Je ne sais plus, nuit/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Je ne sais plus, temps d’écran' }));
    expect(state().screenTimeLogs.find((log) => log.date === '2027-01-13')).toEqual({ id: 'ecran-2027-01-13', date: '2027-01-13', minutes: 100, estimated: true });
    expect(screen.getByText('1 h 40 · estimé')).toBeInTheDocument();
    expect(within(day()).getByRole('button', { name: /^Moins de 3 h.*à faire$/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Temps d’écran/ }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Corriger le temps d’écran' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
    expect(state().screenTimeLogs.find((log) => log.date === '2027-01-13')).not.toHaveProperty('estimated');
  });

  it('leaves yesterday empty for good', async () => {
    setup({ screenTimeLogs: [makeScreenTime({ date: '2027-01-12' })] });
    renderAt('/habitudes?jour=2027-01-13');
    fireEvent.click(await screen.findByRole('button', { name: 'Laisser vide' }));
    expect(useDevicePrefs.getState().leftEmpty).toBe('2027-01-13');
    expect(screen.queryByRole('button', { name: 'Laisser vide' })).toBeNull();
  });

  it('adds, changes, orders, stops, takes up again and deletes a habit', async () => {
    setup({ habitDays: [makeHabitDay('2027-01-10', ['habitude-lit'])] });
    renderAt('/habitudes');
    fireEvent.click(await screen.findByRole('button', { name: 'Ajouter' }));
    let form = await screen.findByRole('alertdialog', { name: 'Nouvelle habitude' });
    fireEvent.click(within(form).getByRole('button', { name: 'Ajouter' }));
    expect(within(form).getByRole('alert')).toHaveTextContent('Donne-lui un nom.');
    fireEvent.change(within(form).getByLabelText('Nom'), { target: { value: ' Lire  dix pages ' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Le soir' }));
    fireEvent.click(within(form).getByRole('button', { name: 'Livre' }));
    fireEvent.click(within(form).getByRole('button', { name: 'Dimanche' }));
    fireEvent.click(within(form).getByRole('button', { name: 'Ajouter' }));
    const added = state().habits.at(-1)!;
    expect(added).toMatchObject({ name: 'Lire dix pages', moment: 'soir', icon: 'book', order: 4, from: DAY, weekdays: [1, 2, 3, 4, 5, 6] });

    const manage = screen.getByRole('region', { name: 'Gérer' });
    fireEvent.click(within(manage).getByRole('button', { name: 'Monter Lire dix pages' }));
    expect(state().habits.find((habit) => habit.id === added.id)!.order).toBe(3);

    fireEvent.click(within(manage).getByRole('button', { name: 'Modifier Faire mon lit' }));
    form = await screen.findByRole('alertdialog', { name: 'Modifier l’habitude' });
    fireEvent.change(within(form).getByLabelText('Nom'), { target: { value: 'Lit fait' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Enregistrer' }));
    expect(state().habits.find((habit) => habit.id === 'habitude-lit')!.name).toBe('Lit fait');

    fireEvent.click(within(manage).getByRole('button', { name: 'Arrêter Lit fait' }));
    expect(state().habits.find((habit) => habit.id === 'habitude-lit')!.until).toBe('2027-01-13');
    fireEvent.click(within(manage).getByRole('button', { name: 'Reprendre Lit fait' }));
    expect(state().habits.find((habit) => habit.id === 'habitude-lit')!.until).toBeUndefined();
    fireEvent.click(within(manage).getByRole('button', { name: 'Arrêter Lit fait' }));
    fireEvent.click(within(manage).getByRole('button', { name: 'Supprimer Lit fait' }));
    const confirm = screen.getByRole('alertdialog');
    expect(confirm).toHaveTextContent('1 jour coché sera perdu');
    fireEvent.click(within(confirm).getByRole('button', { name: 'Supprimer' }));
    expect(state().habits.some((habit) => habit.id === 'habitude-lit')).toBe(false);
    expect(state().habitDays).toEqual([]);
  });

  it('changes a goal from today only, and its name follows', async () => {
    renderAt('/habitudes');
    fireEvent.change(await screen.findByLabelText('Temps d’écran : moins de'), { target: { value: '150' } });
    const versions = state().habits.filter((habit) => habit.auto === 'ecran');
    expect(versions).toMatchObject([
      { name: 'Moins de 3 h d’écran', target: 180, until: '2027-01-13' },
      { id: `habitude-ecran-${DAY}`, name: 'Moins de 2 h 30 d’écran', target: 150, from: DAY },
    ]);
    const bedtime = screen.getByLabelText('Au lit avant');
    fireEvent.change(bedtime, { target: { value: '09:00' } });
    fireEvent.blur(bedtime);
    expect(screen.getByRole('alert')).toHaveTextContent('Choisis une heure du soir');
    fireEvent.change(bedtime, { target: { value: '23:00' } });
    fireEvent.blur(bedtime);
    expect(state().habits.find((habit) => habit.id === `habitude-coucher-${DAY}`)).toMatchObject({ name: 'Au lit avant 23 h', target: '23:00' });
    const [screenGoal, bedGoal] = starterHabits(DAY).slice(-2);
    expect([goalName('ecran', 180), goalName('coucher', '23:30')]).toEqual([screenGoal!.name, bedGoal!.name]);
  });

  it('moves in the grid with the arrows, and opens the day', async () => {
    renderAt('/habitudes');
    const grid = await screen.findByRole('group', { name: /dernières semaines, jour par jour/ });
    const cells = within(grid).getAllByRole('button');
    expect(cells.filter((cell) => cell.tabIndex === 0)).toHaveLength(1);
    act(() => cells.at(-1)!.focus());
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    expect(document.activeElement).toHaveAttribute('data-date', '2027-01-07');
    fireEvent.click(document.activeElement!);
    expect(screen.getByRole('heading', { level: 2, name: 'Jeudi 7 janvier' })).toBeInTheDocument();
  });
});
