// The running timer as React state, shared by every tab: it is read from its own key
// (`dashboard-cours:timer`) and other tabs see each change through the `storage` event.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { parseTimer, TIMER_KEY, writeTimer, type TimerState } from './timer';

const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedState: TimerState | null = null;

function readRaw(): string | null {
  try {
    return localStorage.getItem(TIMER_KEY);
  } catch {
    return null;
  }
}

function snapshot(): TimerState | null {
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedState = parseTimer(raw);
  }
  return cachedState;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === TIMER_KEY || event.key === null) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** Saves (or removes) the timer and tells this tab; other tabs learn it from the `storage` event. */
export function setStudyTimer(state: TimerState | null): void {
  writeTimer(state);
  for (const listener of listeners) listener();
}

export function getStudyTimer(): TimerState | null {
  return snapshot();
}

/** The timer of this device, or null. */
export function useStudyTimer(): TimerState | null {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}

/**
 * The current time, refreshed every second while `active` and when the app comes back to the foreground.
 * Only the display is refreshed this way: the time spent always comes from the clock.
 */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, [active]);
  return now;
}
