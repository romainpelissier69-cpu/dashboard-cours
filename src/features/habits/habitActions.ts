// Actions of daily life (P2-M30): each one goes through the store (so it can be undone). A single check says nothing
// (a second tap takes it back); what touches several things at once has a message with « Annuler ».
import { lifeDay } from '../../lib/lifeDay';
import type { Habit, MoodLog, Rating, TrainingLog } from '../../lib/schemas';
import * as life from '../../store/lifeOperations';
import { useAppStore } from '../../store/useAppStore';
import { showToast } from '../../ui/toast';
import { clockLabel } from '../../lib/words';
import { formatMinutes } from '../../lib/time';
import { starterHabits } from './starter';

export const undoAction = { label: 'Annuler', run: () => useAppStore.getState().undo() };
const update = (transition: Parameters<ReturnType<typeof useAppStore.getState>['update']>[0]) => useAppStore.getState().update(transition);

export const markHabit = (date: string, id: string, mark: life.HabitMark) => update((data) => life.markHabits(data, date, [id], mark));

export function checkAll(date: string, ids: string[]): void {
  if (ids.length === 0) return;
  update((data) => life.markHabits(data, date, ids, 'done'));
  showToast(ids.length > 1 ? `${ids.length} habitudes cochées` : 'Habitude cochée', undoAction);
}

export function startHabits(today = lifeDay(new Date())): void {
  update((data) => life.addHabits(data, starterHabits(today)));
  showToast('Tes dix habitudes sont prêtes', undoAction);
}

/** « Moins de 3 h d’écran », « Au lit avant 23 h 30 ». */
export const goalName = (auto: 'ecran' | 'coucher', target: number | string) =>
  auto === 'ecran' ? `Moins de ${formatMinutes(Number(target))} d’écran` : `Au lit avant ${clockLabel(String(target))}`;

/** Changes the goal of a habit from today. Its name follows when it is the one that says the goal. */
export function setGoal(habit: Habit, target: number | string): void {
  if (habit.target === target || (habit.auto !== 'ecran' && habit.auto !== 'coucher')) return;
  const { auto } = habit;
  const today = lifeDay(new Date());
  update((data) => {
    const changed = life.changeHabitTarget(data, habit.id, target, today);
    if (habit.target === undefined || habit.name !== goalName(auto, habit.target)) return changed;
    const id = habit.from >= today ? habit.id : `${life.habitRoot(habit.id)}-${today}`;
    return life.updateHabit(changed, id, { name: goalName(auto, target) });
  });
  showToast('Objectif changé. Les jours passés gardent l’ancien.', undoAction);
}

export type HabitEdit = Pick<Habit, 'name' | 'icon' | 'moment' | 'weekdays' | 'bonus'>;

export function createHabit(edit: HabitEdit): void {
  const from = lifeDay(new Date());
  const { weekdays, bonus, ...rest } = edit;
  update((data) =>
    life.addHabits(data, [
      { id: `habitude-${crypto.randomUUID()}`, ...rest, order: life.nextOrder(data, edit.moment), from, ...(weekdays ? { weekdays } : {}), ...(bonus ? { bonus } : {}) },
    ]),
  );
  showToast(`Ajoutée : « ${edit.name} »`, undoAction);
}

export function saveHabit(id: string, edit: HabitEdit): void {
  update((data) => life.editHabit(data, id, edit, lifeDay(new Date())));
  showToast(`Modifiée : « ${edit.name} »`, undoAction);
}

export function stopHabit(habit: Habit): void {
  update((data) => life.stopHabit(data, habit.id, lifeDay(new Date())));
  showToast(`Arrêtée : « ${habit.name} »`, undoAction);
}

export function resumeHabit(habit: Habit): void {
  update((data) => life.resumeHabit(data, habit.id, lifeDay(new Date())));
  showToast(`Reprise : « ${habit.name} »`, undoAction);
}

export function removeHabit(habit: Habit): void {
  update((data) => life.deleteHabit(data, habit.id));
  showToast(`Supprimée : « ${habit.name} »`, undoAction);
}

export const reorderHabits = (ids: readonly string[]) => update((data) => life.orderHabits(data, ids));

export function saveTraining(log: TrainingLog): void {
  update((data) => life.upsertTraining(data, log));
}

export function removeTraining(id: string): void {
  update((data) => life.deleteTraining(data, id));
  showToast('Entraînement supprimé', undoAction);
}

export const saveMood = (date: string, patch: Partial<Pick<MoodLog, 'body' | 'mind'>> & { body?: Rating; mind?: Rating }) =>
  update((data) => life.setMood(data, date, patch));
