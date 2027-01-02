// The night in two taps (P2-M30, §3): « Je vais dormir », then « Je suis réveillé ».
import { create } from 'zustand';
import { currentTimeLocal, todayLocal } from '../../lib/dates';
import { lifeDay, localDateTime } from '../../lib/lifeDay';
import { sleepMinutes, type SleepLog, type SleepQuality } from '../../lib/schemas';
import { fromMinutes, toMinutes } from '../../lib/time';
import { clearNight, saveNight, startNight } from '../../store/lifeOperations';
import { deleteSleepLog } from '../../store/operations';
import { useAppStore } from '../../store/useAppStore';
import { showToast } from '../../ui/toast';
import { canGoToBed, openNight } from '../habits/habits';
import { sleepMinutesOk } from './tracking';

const undoAction = { label: 'Annuler', run: () => useAppStore.getState().undo() };

/** A night just saved by « Je suis réveillé », and what gives back the state before. */
export type JustWoken = { date: string; wokeAt: string; before: { log?: SleepLog; startedAt?: string } };

type NightScreen = {
  /** « Bonne nuit. » is on the screen. */
  goodNight: boolean;
  woken: JustWoken | null;
};
export const useNightScreen = create<NightScreen>(() => ({ goodNight: false, woken: null }));

/** « Je vais dormir »: a second press replaces the first. */
export function goToBed(now = new Date()): void {
  if (!canGoToBed(now)) return;
  const state = useAppStore.getState();
  const again = openNight(state, now) !== null;
  state.update((data) => startNight(data, localDateTime(now)));
  useNightScreen.setState({ goodNight: true, woken: null });
  if (again) showToast('Heure du coucher remplacée', undoAction);
}

export function cancelNight(): void {
  useAppStore.getState().update(clearNight);
  showToast('Coucher annulé', undoAction);
}

/** Corrects the bedtime of the open night. Returns what is wrong with it, if anything. */
export function moveBedtime(time: string, now = new Date()): string | null {
  const state = useAppStore.getState();
  const night = openNight(state, now);
  if (!night || !time) return 'Indique une heure.';
  const evening = time >= '12:00';
  const wake = new Date(`${night.wakeDay}T12:00`);
  if (evening) wake.setDate(wake.getDate() - 1);
  const startedAt = `${todayLocal(wake)}T${time}`;
  if (startedAt > localDateTime(now)) return 'Cette heure n’est pas encore passée.';
  state.update((data) => startNight(data, startedAt));
  showToast('Heure du coucher corrigée', undoAction);
  return null;
}

/** Saves the night that ends at `wakeTime` and shows its length. */
export function recordNight(log: Omit<SleepLog, 'id'>, now = new Date()): void {
  const state = useAppStore.getState();
  const before = { log: state.sleepLogs.find((l) => l.date === log.date), startedAt: state.settings.nightStartedAt };
  state.update((data) => saveNight(data, log));
  useNightScreen.setState({ goodNight: false, woken: { date: log.date, wokeAt: log.date === todayLocal(now) ? currentTimeLocal(now) : log.wakeTime, before } });
}

/** « Je suis réveillé »: saves the open night, or says what has to be asked first. */
export function wakeUp(now = new Date()): 'saved' | 'too-soon' | 'ask-bedtime' | 'ask-wake' | 'correct' {
  const state = useAppStore.getState();
  const night = openNight(state, now);
  if (!night) return state.sleepLogs.some((log) => log.date === lifeDay(now)) ? 'correct' : 'ask-bedtime';
  if (night.forgotten) return 'ask-wake';
  const log = { date: night.wakeDay, bedtime: night.bedtime, wakeTime: currentTimeLocal(now) };
  if (!sleepMinutesOk(log)) {
    showToast('Tu viens juste de te coucher.');
    return 'too-soon';
  }
  recordNight(log, now);
  return 'saved';
}

/** − 15, − 5, + 5 minutes on the wake-up time just saved: never before the bedtime, never after the tap. */
export function shiftWakeTime(date: string, minutes: number, latest: string): void {
  useAppStore.getState().update((data) => {
    const log = data.sleepLogs.find((l) => l.date === date);
    if (!log) return data;
    const wakeTime = fromMinutes((toMinutes(log.wakeTime) + minutes + 24 * 60) % (24 * 60));
    if (sleepMinutes(log.bedtime, wakeTime) > sleepMinutes(log.bedtime, latest) || !sleepMinutesOk({ bedtime: log.bedtime, wakeTime })) return data;
    return saveNight(data, { ...log, wakeTime });
  });
}

/** Undoes « Je suis réveillé », with what was added since (quality, corrected time). */
export function forgetWoken({ date, before }: JustWoken): void {
  useAppStore.getState().update((data) => {
    const cleared = before.log ? saveNight(data, before.log) : deleteSleepLog(data, date);
    return before.startedAt ? startNight(cleared, before.startedAt) : cleared;
  });
  useNightScreen.setState({ woken: null });
}

export function rateNight(date: string, quality: SleepQuality): void {
  useAppStore.getState().update((data) => {
    const log = data.sleepLogs.find((l) => l.date === date);
    return log ? saveNight(data, { ...log, quality }) : data;
  });
}
