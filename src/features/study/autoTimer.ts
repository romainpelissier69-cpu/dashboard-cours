// Time counted by itself while reading a fiche or a course, or answering flashcards (P2-M28, conception §6.6). Pure:
// the clock, the storage and the data are given; `autoTime.ts` wires it to the page. The time being counted lives in
// its own localStorage key, outside the data store, the exports and the synchronisation: nothing is lost when the
// phone closes the app, and the data only changes at the end of a reading.
import { z } from 'zod';
import { currentTimeLocal, todayLocal } from '../../lib/dates';
import { dateSchema, idSchema, timeSchema, type StudySession } from '../../lib/schemas';
import type { AppData } from '../../store/data';
import { fitSession, MAX_SESSION_MIN } from './timer';

export const AUTO_TIMER_KEY = 'dashboard-cours:auto-timer';

/** Without a gesture (touch, scroll, keyboard, mouse) for this long, the counting stops until the next one. */
export const IDLE_MS = 3 * 60_000;
/** A reading shorter than this over the day is not recorded: opening a fiche is not revising it. */
export const MIN_READING_MS = 2 * 60_000;
/**
 * Full-screen reading counts too, otherwise the time would stop when enlarging a fiche. The only place to change to
 * leave it out.
 */
export const COUNT_FULL_SCREEN = true;

const MINUTE = 60_000;
const AUTO_TYPES = ['fiche', 'cours', 'cartes'] as const;

/** What the time is spent on: a fiche, the course of a chapter, or the cards of a subject. */
export type AutoTarget = { subjectId: string; type: (typeof AUTO_TYPES)[number]; ficheId?: string; chapterId?: string };

/** Time of one day on one target, on this device. */
export type AutoCount = AutoTarget & {
  date: string;
  /** Local time of the first moment: kept with the session, never shown. */
  start: string;
  /** All the time of the day, in milliseconds: rounding never eats any. */
  ms: number;
  /** Minutes of it already added to the data. */
  recorded: number;
  /** The session they were added to. */
  sessionId?: string;
};

export type AutoTimerState = {
  /** « Compter le temps tout seul » turned off on this device. */
  off?: boolean;
  /** The tab with the last gesture, and since when: only one tab counts at a time. */
  owner?: { tab: string; since: number };
  counts: AutoCount[];
};

const countSchema = z.object({
  subjectId: idSchema,
  type: z.enum(AUTO_TYPES),
  ficheId: idSchema.optional(),
  chapterId: idSchema.optional(),
  date: dateSchema,
  start: timeSchema,
  ms: z.number().min(0),
  recorded: z.number().int().min(0),
  sessionId: idSchema.optional(),
});

const stateSchema = z.object({
  off: z.boolean().optional().catch(undefined),
  owner: z.object({ tab: z.string(), since: z.number() }).optional().catch(undefined),
  counts: z.array(countSchema).catch([]),
});

/** What is stored, or an empty state when nothing valid is. */
export function parseAutoTimer(raw: string | null | undefined): AutoTimerState {
  try {
    const parsed = stateSchema.safeParse(JSON.parse(raw ?? 'null'));
    return parsed.success ? parsed.data : { counts: [] };
  } catch {
    return { counts: [] };
  }
}

type ReadableStorage = Pick<Storage, 'getItem'>;
type WritableStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function readAutoTimer(storage: ReadableStorage): AutoTimerState {
  try {
    return parseAutoTimer(storage.getItem(AUTO_TIMER_KEY));
  } catch {
    return { counts: [] };
  }
}

function writeAutoTimer(state: AutoTimerState, storage: WritableStorage): void {
  try {
    storage.setItem(AUTO_TIMER_KEY, JSON.stringify(state));
  } catch {
    // Private mode or full storage: this time is not counted.
  }
}

/** « Compter le temps tout seul »: what was already counted stays, and is still recorded. */
export function switchAutoTimer(on: boolean, storage: WritableStorage): void {
  const { off: _off, ...state } = readAutoTimer(storage);
  void _off;
  writeAutoTimer(on ? state : { ...state, off: true }, storage);
}

const sameTarget = (a: Partial<AutoTarget>, b: Partial<AutoTarget>) =>
  a.subjectId === b.subjectId && a.type === b.type && a.ficheId === b.ficheId && a.chapterId === b.chapterId;

/** Adds the time between two moments to its target; a reading over midnight is split between its two days. */
export function addTime(counts: readonly AutoCount[], target: AutoTarget, from: number, to: number): AutoCount[] {
  const next = [...counts];
  for (let start = from; start < to; ) {
    const moment = new Date(start);
    const midnight = new Date(moment.getFullYear(), moment.getMonth(), moment.getDate() + 1).getTime();
    const end = Math.min(to, midnight);
    const date = todayLocal(moment);
    const index = next.findIndex((count) => count.date === date && sameTarget(count, target));
    if (index >= 0) next[index] = { ...next[index]!, ms: next[index]!.ms + end - start };
    else next.push({ ...target, date, start: currentTimeLocal(moment), ms: end - start, recorded: 0 });
    start = end;
  }
  return next;
}

/** Minutes to add to the data: nearest minute of the whole day, minus those already there. */
export function minutesDue(count: AutoCount): number {
  if (count.type !== 'cartes' && count.ms < MIN_READING_MS) return 0;
  return Math.max(0, Math.round(count.ms / MINUTE) - count.recorded);
}

/** Minutes for one session of the data. */
export type AutoEntry = AutoTarget & { date: string; start: string; minutes: number; id: string };

const toSession = ({ minutes, ...entry }: AutoEntry): StudySession => ({ ...entry, durationMin: Math.min(MAX_SESSION_MIN, minutes), auto: true });

/**
 * The session these minutes extend: the one this device made for the same day and target. None once it was deleted or
 * changed by hand: the next minutes then start a new one.
 */
export function sessionToExtend(count: AutoCount, data: AppData): string | undefined {
  const { sessionId, date, start, ficheId, chapterId, subjectId, type } = count;
  const made = sessionId && fitSession(toSession({ id: sessionId, date, start, minutes: 1, subjectId, type, ficheId, chapterId }), data);
  if (!made) return undefined;
  return data.studySessions.some((s) => s.id === sessionId && s.auto && s.date === date && sameTarget(s as AutoTarget, made as AutoTarget)) ? sessionId : undefined;
}

/** The data with these minutes: added to their session, or in a new one (nothing when the subject is gone). */
export function withAutoTime(data: AppData, entries: readonly AutoEntry[]): AppData {
  let sessions = data.studySessions;
  for (const entry of entries) {
    const made = fitSession(toSession(entry), data);
    if (!made) continue;
    sessions = sessions.some((s) => s.id === entry.id)
      ? sessions.map((s) => (s.id === entry.id ? { ...s, durationMin: Math.min(MAX_SESSION_MIN, s.durationMin + entry.minutes) } : s))
      : [...sessions, made];
  }
  return sessions === data.studySessions ? data : { ...data, studySessions: sessions };
}

export type AutoTimerDeps = {
  /** Milliseconds since 1970. */
  now: () => number;
  storage: WritableStorage;
  /** Random id of this tab. */
  tab: string;
  newId: () => string;
  getData: () => AppData;
  /** Changes the data, outside the undo history. */
  change: (transition: (data: AppData) => AppData) => void;
};

/** Counts the time of one tab. At any moment, `storage` holds everything but the last seconds. */
export function createAutoTimer({ now, storage, tab, newId, getData, change }: AutoTimerDeps) {
  /** What is on the screen, and what of it is still to count; `reading` is null while the page is hidden. */
  let target: AutoTarget | null = null;
  let reading: { from: number; gestureAt: number } | null = null;
  /** The last gesture was in this tab. */
  let mine = false;

  const read = () => readAutoTimer(storage);
  const write = (state: AutoTimerState) => writeAutoTimer(state, storage);

  /** This tab counts from now on; the others stop there. */
  function claim() {
    const state = read();
    if (state.owner?.tab !== tab) write({ ...state, owner: { tab, since: now() } });
    mine = true;
  }

  /** Puts aside the time since the last call: until now, or until it stopped counting. */
  function settle() {
    if (!target || !reading) return;
    const at = now();
    const state = read();
    mine = state.owner?.tab === tab;
    const taken = !mine && state.owner ? state.owner.since : Infinity;
    const to = Math.min(at, reading.gestureAt + IDLE_MS, taken);
    if (to > reading.from) write({ ...state, counts: addTime(state.counts, target, reading.from, to) });
    reading = { ...reading, from: at };
  }

  function begin() {
    settle();
    claim();
    reading = { from: now(), gestureAt: now() };
  }

  /** Adds the whole minutes to the data, those of a former day under their true day. */
  function save() {
    const state = read();
    const today = todayLocal(new Date(now()));
    const entries: AutoEntry[] = [];
    const counts: AutoCount[] = [];
    for (const count of state.counts) {
      const minutes = minutesDue(count);
      let kept = count;
      if (minutes > 0) {
        const { subjectId, type, ficheId, chapterId, date, start } = count;
        const id = sessionToExtend(count, getData()) ?? newId();
        entries.push({ id, date, start, minutes, subjectId, type, ...(ficheId && { ficheId }), ...(chapterId && { chapterId }) });
        kept = { ...count, recorded: count.recorded + minutes, sessionId: id };
      }
      if (count.date >= today) counts.push(kept);
    }
    // First here, then in the data: cut between the two, it would lose a few minutes rather than count them twice.
    if (entries.length > 0 || counts.length < state.counts.length) write({ ...state, counts });
    if (entries.length > 0) change((data) => withAutoTime(data, entries));
  }

  return {
    /** A page to read is open: opening it is a gesture. */
    open(next: AutoTarget) {
      settle();
      target = next;
      reading = null;
      begin();
    },
    gesture() {
      if (!target) return;
      if (!reading || !mine || now() - reading.gestureAt > IDLE_MS) begin();
      else reading.gestureAt = now();
    },
    /** Regularly: what was read is no longer only in memory. */
    tick: settle,
    /** The page is hidden or the phone locked. */
    pause() {
      settle();
      reading = null;
      save();
    },
    /** The page is back: someone brought it back. */
    resume() {
      if (target && !reading) begin();
    },
    close() {
      settle();
      target = null;
      reading = null;
      save();
    },
    /** One answer: the time its card was on the screen, until now. */
    card(subjectId: string, ms: number) {
      if (!(ms > 0)) return;
      claim();
      const state = read();
      write({ ...state, counts: addTime(state.counts, { subjectId, type: 'cartes' }, now() - ms, now()) });
    },
    claim,
    save,
    /** Another tab changed the key. */
    refresh() {
      mine = read().owner?.tab === tab;
    },
  };
}

export type AutoTimer = ReturnType<typeof createAutoTimer>;
