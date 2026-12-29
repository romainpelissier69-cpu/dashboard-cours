// The time counted by itself (P2-M28), wired to the page: gestures, hidden page, other tabs. One counter per tab.
// Discreet: no message, no bar. The time shows up in « Cette semaine » and on the fiche.
import { useEffect, useSyncExternalStore } from 'react';
import { newId } from '../../lib/ids';
import { useAppStore } from '../../store/useAppStore';
import { quietly } from '../account/autoSync';
import { AUTO_TIMER_KEY, createAutoTimer, readAutoTimer, switchAutoTimer, type AutoTarget, type AutoTimer } from './autoTimer';
import { getStudyTimer, useStudyTimer } from './useStudyTimer';

/** What is read is written this often, in case the app is closed without a warning. */
const TICK_MS = 15_000;
const GESTURES = ['pointerdown', 'pointermove', 'touchmove', 'wheel', 'scroll', 'keydown'] as const;

/** `localStorage` can throw when it is only read (blocked storage): never before it is used. */
const storage = {
  getItem: (key: string) => localStorage.getItem(key),
  setItem: (key: string, value: string) => localStorage.setItem(key, value),
};

let counter: AutoTimer | null = null;

function autoTimer(): AutoTimer {
  counter ??= createAutoTimer({
    now: () => Date.now(),
    storage,
    tab: newId(),
    newId: () => newId('auto'),
    getData: () => useAppStore.getState(),
    change: (transition) => quietly(() => useAppStore.getState().amend(transition)),
  });
  return counter;
}

/** At launch: records what the last visit left, under its true day. */
export function startAutoTime(): void {
  autoTimer().save();
}

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === AUTO_TIMER_KEY || event.key === null) listener();
  };
  listeners.add(listener);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

const isOn = () => readAutoTimer(storage).off !== true;

/** « Compter le temps tout seul » on this device. */
export function useAutoTimeOn(): boolean {
  return useSyncExternalStore(subscribe, isOn, () => true);
}

export function setAutoTimeOn(on: boolean): void {
  switchAutoTimer(on, storage);
  for (const listener of listeners) listener();
}

function startReading(target: AutoTarget): () => void {
  const timer = autoTimer();
  const isHidden = () => document.visibilityState === 'hidden';
  const onGesture = () => {
    if (!isHidden()) timer.gesture();
  };
  const onVisibility = () => (isHidden() ? timer.pause() : timer.resume());
  const onStorage = (event: StorageEvent) => {
    if (event.key === AUTO_TIMER_KEY) timer.refresh();
  };
  timer.open(target);
  if (isHidden()) timer.pause();
  for (const name of GESTURES) window.addEventListener(name, onGesture, { capture: true, passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', timer.pause);
  window.addEventListener('storage', onStorage);
  const interval = window.setInterval(timer.tick, TICK_MS);
  return () => {
    for (const name of GESTURES) window.removeEventListener(name, onGesture, { capture: true });
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', timer.pause);
    window.removeEventListener('storage', onStorage);
    window.clearInterval(interval);
    timer.close();
  };
}

/** Counts the reading while its page is open; `null` when there is nothing to read (page being edited, empty course). */
export function useReadingTime(target: AutoTarget | null): void {
  const { subjectId, type, ficheId, chapterId } = target ?? {};
  const on = useAutoTimeOn();
  // The timer started by hand comes first, even paused.
  const manual = useStudyTimer() !== null;
  useEffect(() => {
    if (!subjectId || !type || !on || manual) return;
    return startReading({ subjectId, type, ...(ficheId ? { ficheId } : {}), ...(chapterId ? { chapterId } : {}) });
  }, [subjectId, type, ficheId, chapterId, on, manual]);
}

/** Time of one answer in a card session. */
export function countCardTime(subjectId: string, ms: number): void {
  if (isOn() && !getStudyTimer()) autoTimer().card(subjectId, ms);
}

/** The time of a card session goes to the data at its end, when leaving, and when the page is hidden. */
export function useCardTime(running: boolean): void {
  useEffect(() => {
    if (!running) return;
    const timer = autoTimer();
    // A page being read in another tab stops counting.
    timer.claim();
    const onVisibility = () => (document.visibilityState === 'hidden' ? timer.save() : timer.claim());
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', timer.save);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', timer.save);
      timer.save();
    };
  }, [running]);
}
