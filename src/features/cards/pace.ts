// How long a flashcard takes on this device (P2-M28), to say « environ 8 min » before a session: 15 seconds, then the
// real average once enough answers were measured. Kept on the device only, in its own key: never exported nor synced.
export const CARD_PACE_KEY = 'dashboard-cours:card-pace';

/** Seconds per card before anything is measured, and answers needed before the real average is used. */
export const DEFAULT_SECONDS = 15;
export const MEASURED_FROM = 50;
/** Beyond this many answers, the older ones count half: the average follows the pace of the moment. */
const MEMORY = 400;

/** Cards seen, and the seconds they took in all (the times a missed card came back included). */
export type Pace = { cards: number; seconds: number };

const NO_PACE: Pace = { cards: 0, seconds: 0 };

/** One more answer. A card that came back at the end adds its time, not one more card. */
export function addToPace(pace: Pace, seconds: number, repeated: boolean): Pace {
  const next = { cards: pace.cards + (repeated ? 0 : 1), seconds: pace.seconds + seconds };
  return next.cards > MEMORY ? { cards: Math.round(next.cards / 2), seconds: next.seconds / 2 } : next;
}

export function secondsPerCard(pace: Pace): number {
  return pace.cards >= MEASURED_FROM ? pace.seconds / pace.cards : DEFAULT_SECONDS;
}

/** « environ 8 min » for a number of cards, never 0. */
export function estimatedMinutes(cards: number, pace: Pace): number {
  return Math.max(1, Math.round((cards * secondsPerCard(pace)) / 60));
}

export function readPace(storage: Pick<Storage, 'getItem'> = localStorage): Pace {
  try {
    const value = JSON.parse(storage.getItem(CARD_PACE_KEY) ?? 'null') as Partial<Pace> | null;
    const valid = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;
    return value && valid(value.cards) && valid(value.seconds) ? { cards: value.cards, seconds: value.seconds } : NO_PACE;
  } catch {
    return NO_PACE;
  }
}

/** Remembers the time of one answer. */
export function recordPace(seconds: number, repeated: boolean, storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage): void {
  try {
    const { cards, seconds: total } = addToPace(readPace(storage), seconds, repeated);
    storage.setItem(CARD_PACE_KEY, JSON.stringify({ cards, seconds: Math.round(total * 10) / 10 }));
  } catch {
    // Private mode or full storage: the estimate stays at its default.
  }
}
