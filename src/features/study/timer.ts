// The running timer (P2-M18), pure. It lives in its own localStorage key, outside the data store, the
// exports and the synchronisation, like the theme: it belongs to one device and is not a STORAGE_KEY change.
// Time always comes from the clock (start time in milliseconds + time already spent before a pause), never
// from an interval counter, which iOS freezes while the app is in the background.
import { currentTimeLocal, todayLocal } from '../../lib/dates';
import { STUDY_TYPES, type StudySession, type StudyType } from '../../lib/schemas';

export const TIMER_KEY = 'dashboard-cours:timer';

/** Above this duration, stopping asks to confirm or correct (a timer forgotten while running). */
export const LONG_SESSION_MIN = 4 * 60;

/** The longest session a single entry can hold (schema limit). */
export const MAX_SESSION_MIN = 24 * 60;

export type TimerTarget = { subjectId: string; ficheId?: string; chapterId?: string; type: StudyType };

export type TimerState = TimerTarget & {
  /** First start (milliseconds since 1970): the session's date and start time. */
  startedAt: number;
  /** Start of the current run, or null while paused. */
  runningSince: number | null;
  /** Time spent before the current run (milliseconds). */
  elapsedMs: number;
};

export function startTimer(target: TimerTarget, now: number): TimerState {
  return retargetTimer({ subjectId: target.subjectId, type: target.type, startedAt: now, runningSince: now, elapsedMs: 0 }, target);
}

/** The same timer for something else (P2-M28): the time already spent goes with it. */
export function retargetTimer({ startedAt, runningSince, elapsedMs: spent }: TimerState, target: TimerTarget): TimerState {
  const state: TimerState = { subjectId: target.subjectId, type: target.type, startedAt, runningSince, elapsedMs: spent };
  if (target.ficheId) state.ficheId = target.ficheId;
  else if (target.chapterId) state.chapterId = target.chapterId;
  return state;
}

/** Milliseconds spent so far. A clock that went back never takes time away. */
export function elapsedMs(state: TimerState, now: number): number {
  const running = state.runningSince === null ? 0 : Math.max(0, now - state.runningSince);
  return Math.max(0, state.elapsedMs) + running;
}

export function isRunning(state: TimerState): boolean {
  return state.runningSince !== null;
}

export function pauseTimer(state: TimerState, now: number): TimerState {
  if (state.runningSince === null) return state;
  return { ...state, elapsedMs: elapsedMs(state, now), runningSince: null };
}

export function resumeTimer(state: TimerState, now: number): TimerState {
  if (state.runningSince !== null) return state;
  return { ...state, runningSince: now };
}

/** Whole minutes of a duration (nearest minute). */
export function toMinutesSpent(ms: number): number {
  return Math.round(Math.max(0, ms) / 60_000);
}

/**
 * The session made when the timer is stopped: date and start time of the first start (local, §7.3), whole
 * minutes, capped at 24 h. A session crossing midnight stays on the day it started. Null under one minute.
 */
export function timerToSession(state: TimerState, now: number, id: string, durationMin = toMinutesSpent(elapsedMs(state, now))): StudySession | null {
  const minutes = Math.min(MAX_SESSION_MIN, Math.round(durationMin));
  if (minutes < 1) return null;
  const started = new Date(state.startedAt);
  const session: StudySession = {
    id,
    date: todayLocal(started),
    start: currentTimeLocal(started),
    durationMin: minutes,
    subjectId: state.subjectId,
    type: state.type,
  };
  if (state.ficheId) session.ficheId = state.ficheId;
  else if (state.chapterId) session.chapterId = state.chapterId;
  return session;
}

/**
 * A session made from the timer, checked against the current data: no session when its subject was deleted
 * meanwhile (as a deletion drops its sessions), and no link to a fiche or chapter that is gone.
 */
export function fitSession(
  session: StudySession,
  data: { subjects: readonly { id: string }[]; fiches: readonly { id: string }[]; chapters: readonly { id: string }[] },
): StudySession | null {
  if (!data.subjects.some((s) => s.id === session.subjectId)) return null;
  const next = { ...session };
  if (next.ficheId && !data.fiches.some((f) => f.id === next.ficheId)) delete next.ficheId;
  if (next.chapterId && !data.chapters.some((c) => c.id === next.chapterId)) delete next.chapterId;
  return next;
}

/** True when the duration is long enough to ask before saving it. */
export function needsConfirmation(durationMin: number): boolean {
  return durationMin > LONG_SESSION_MIN;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const isId = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0 && value.length <= 160;
const isTime = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** The stored timer, or null when nothing valid is stored. */
export function parseTimer(raw: string | null | undefined): TimerState | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(value)) return null;
  const { subjectId, ficheId, chapterId, type, startedAt, runningSince, elapsedMs: spent } = value;
  if (!isId(subjectId) || !(STUDY_TYPES as readonly unknown[]).includes(type) || !isTime(startedAt) || !isTime(spent)) return null;
  if (runningSince !== null && !isTime(runningSince)) return null;
  if ((ficheId !== undefined && !isId(ficheId)) || (chapterId !== undefined && !isId(chapterId))) return null;
  const state: TimerState = { subjectId, type: type as StudyType, startedAt, runningSince, elapsedMs: Math.max(0, spent) };
  if (ficheId) state.ficheId = ficheId as string;
  else if (chapterId) state.chapterId = chapterId as string;
  return state;
}

type TimerStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): TimerStorage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

export function readTimer(storage: Pick<Storage, 'getItem'> | undefined = defaultStorage()): TimerState | null {
  try {
    return parseTimer(storage?.getItem(TIMER_KEY));
  } catch {
    return null;
  }
}

/** Saves the timer, or removes it (null). Never throws (private mode, full storage). */
export function writeTimer(state: TimerState | null, storage: TimerStorage | undefined = defaultStorage()): boolean {
  try {
    if (state === null) storage?.removeItem(TIMER_KEY);
    else storage?.setItem(TIMER_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/** « 25:03 » under an hour, « 1:05:03 » above. */
export function formatClock(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}
