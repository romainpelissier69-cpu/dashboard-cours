import { useNavigate } from 'react-router';
import { addDays } from '../../lib/dates';
import { lifeDay } from '../../lib/lifeDay';
import { showToast } from '../../ui/toast';
import { useAppStore } from '../../store/useAppStore';
import { goToBed } from '../tracking/nightActions';
import { markHabit } from './habitActions';
import { canGoToBed, openNight, type HabitItem } from './habits';
import type { LifeDialog } from './LifeDialogs';

/** What a tap on a habit of a day does, the same on Aujourd'hui and in the Habitudes tab. */
export function useHabitActions(date: string, open: (dialog: LifeDialog) => void) {
  const navigate = useNavigate();

  /** A habit computed from something else opens it instead of being checked. */
  function opens(item: HabitItem): boolean {
    const { auto, id } = item.habit;
    if (auto === 'cours') return item.done && !useAppStore.getState().habitDays.some((day) => day.date === date && day.done.includes(id));
    return auto !== undefined;
  }

  function press(item: HabitItem): void {
    const { habit, done } = item;
    if (!opens(item)) return markHabit(date, habit.id, done ? null : 'done');
    if (habit.auto === 'cours') return void navigate(`/agenda?vue=jour&date=${date}#bilan-du-soir`);
    if (habit.auto === 'ecran') return open({ kind: 'screen', date });
    if (habit.auto === 'sport') return open({ kind: 'training', date });
    // In bed in time: the night that starts on this evening.
    const now = new Date();
    if (date !== lifeDay(now)) return open({ kind: 'sleep', date: addDays(date, 1) });
    if (openNight(useAppStore.getState(), now)?.wakeDay === addDays(date, 1)) return open({ kind: 'night', question: 'move' });
    if (canGoToBed(now)) return goToBed(now);
    showToast('Elle se coche seule, ce soir, avec « Je vais dormir ».');
  }

  const skip = (item: HabitItem) => markHabit(date, item.habit.id, item.skipped ? null : 'skipped');
  return { opens, press, skip };
}
