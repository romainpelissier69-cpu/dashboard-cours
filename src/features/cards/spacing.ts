// Spaced flashcards (P2-M28, conception §6.6): a fixed scale, easy to explain, no adaptive algorithm. What a card
// becomes after an answer, and which cards a session holds, in which order. Pure and deterministic: the same day
// with the same cards gives the same session, on every device.
import { addDays, daysBetween } from '../../lib/dates';
import { MAX_CARD_STEP, type CardReview, type Chapter, type Deadline, type Fiche, type Flashcard } from '../../lib/schemas';
import { chapterDate } from '../deadlines/program';
import { nextExams } from '../revisions/revisions';

/** Days before a card comes back, by step: tomorrow, then 3, 7, 14, 30 and 60 days. The last step means « acquise ». */
export const STEP_DELAYS: readonly number[] = [1, 3, 7, 14, 30, 60, 60];
/** Cards of one day, new ones included: about ten minutes. The most urgent are kept, the others wait. */
export const DAILY_LIMIT = 40;
/** New cards of one day. Without this limit the first days would prepare an avalanche for the next ones. */
export const DAILY_NEW_LIMIT = 15;
/** Times a missed card comes back at the end of the same session. */
export const MAX_REPEATS = 2;
/** Cards added by « Encore 10 », on top of the day's dose. */
export const EXTRA_COUNT = 10;
/** Cards of one batch of « Réviser ce DS ». */
export const BATCH_SIZE = 20;
/** A card is « sue » from this step: its last answer that counted was not « Pas su ». */
export const KNOWN_STEP = 1;

export type Answer = 'pas_su' | 'moyen' | 'su';

/** In the order of the buttons and of the keys 1, 2, 3. */
export const ANSWERS: readonly Answer[] = ['pas_su', 'moyen', 'su'];

export const ANSWER_LABELS: Record<Answer, string> = { pas_su: 'Pas su', moyen: 'Moyen', su: 'Su' };

export function isNew(card: Pick<Flashcard, 'review'>): boolean {
  return card.review === undefined;
}

export function isDue(card: Pick<Flashcard, 'review'>, today: string): boolean {
  return card.review !== undefined && card.review.dueOn <= today;
}

export function isKnown(card: Pick<Flashcard, 'review'>): boolean {
  return (card.review?.step ?? -1) >= KNOWN_STEP;
}

/**
 * What a card becomes after an answer given on `today`; the same object when the answer changes nothing.
 *
 * - « Su »: next step (a card never seen goes straight to step 1). A late card still moves one step only.
 * - « Moyen »: same step, same delay from today (never seen: step 0).
 * - « Pas su »: back to step 0.
 * - Only the first answer of a day counts: a missed card shown again at the end of the session changes nothing.
 * - A card that is not due yet is never pushed back: only « Pas su » changes it.
 *
 * `free` is a session the user asked for (« Réviser ce DS », « Réviser ces cartes »): there, a card known this
 * morning and missed this evening comes back tomorrow as well.
 */
export function nextReview(review: CardReview | undefined, answer: Answer, today: string, free = false): CardReview {
  const missed = answer === 'pas_su';
  if (review?.lastOn === today) {
    if (!free || !missed || review.step === 0) return review;
    return { ...review, step: 0, dueOn: addDays(today, STEP_DELAYS[0]!), lapses: review.lapses + 1 };
  }
  if (review && review.dueOn > today && !missed) return review;
  const step = missed ? 0 : answer === 'moyen' ? (review?.step ?? 0) : review ? Math.min(review.step + 1, MAX_CARD_STEP) : 1;
  return {
    step,
    dueOn: addDays(today, STEP_DELAYS[step]!),
    lastOn: today,
    count: (review?.count ?? 0) + 1,
    lapses: (review?.lapses ?? 0) + (missed ? 1 : 0),
  };
}

/** « demain », « dans 7 jours »: when a card comes back. */
export function delayLabel(dueOn: string, today: string): string {
  const days = daysBetween(today, dueOn);
  if (days <= 0) return 'aujourd’hui';
  return days === 1 ? 'demain' : `dans ${days} jours`;
}

/** Ids in reading order: « carte-asie-2 » before « carte-asie-10 ». */
const byId = new Intl.Collator('en', { numeric: true });
function compareIds(a: Pick<Flashcard, 'id'>, b: Pick<Flashcard, 'id'>): number {
  return byId.compare(a.id, b.id) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/** What a card is about: two cards of the same fiche (or of the same chapter) in a row give each other away. */
function originOf(card: Flashcard): string {
  return card.ficheId ?? card.chapterId ?? card.subjectId;
}

/**
 * The same cards, as close as possible to the given order, but going from one subject to another, and without two
 * cards of the same fiche in a row whenever that is possible (`previous` is the card shown just before).
 */
export function mixCards(cards: readonly Flashcard[], previous?: Flashcard): Flashcard[] {
  const left = [...cards];
  const counts = new Map<string, number>();
  for (const card of left) counts.set(originOf(card), (counts.get(originOf(card)) ?? 0) + 1);
  const mixed: Flashcard[] = [];
  let last = previous;
  while (left.length > 0) {
    const rest = left.length - 1;
    const other = (card: Flashcard) => !last || originOf(card) !== originOf(last);
    // Taking this card must leave an order without repetition: no fiche may hold more than half of what remains.
    const leavesRoom = (card: Flashcard) =>
      [...counts].every(([origin, count]) => (origin === originOf(card) ? count - 1 <= Math.floor(rest / 2) : count <= Math.ceil(rest / 2)));
    const largest = Math.max(...counts.values());
    const wishes: ((card: Flashcard) => boolean)[] = [
      (card) => other(card) && card.subjectId !== last?.subjectId && leavesRoom(card),
      (card) => other(card) && leavesRoom(card),
      // One fiche is too large to be spread out: it is used as often as possible.
      (card) => other(card) && counts.get(originOf(card)) === largest,
      other,
    ];
    let index = -1;
    for (const wish of wishes) {
      index = left.findIndex(wish);
      if (index >= 0) break;
    }
    const [card] = left.splice(Math.max(index, 0), 1);
    counts.set(originOf(card!), counts.get(originOf(card!))! - 1);
    mixed.push(card!);
    last = card;
  }
  return mixed;
}

/** What the composition of a session looks at. */
export type CardData = { cards: readonly Flashcard[]; fiches: readonly Fiche[]; chapters: readonly Chapter[]; deadlines: readonly Deadline[] };

/** Due cards, the most urgent first: largest delay compared with their own interval, then the most missed. */
function sortDue(cards: readonly Flashcard[], today: string): Flashcard[] {
  const late = (card: Flashcard) => daysBetween(card.review!.dueOn, today) / STEP_DELAYS[card.review!.step]!;
  return [...cards].sort((a, b) => late(b) - late(a) || b.review!.lapses - a.review!.lapses || compareIds(a, b));
}

/** New cards: the subject of the next DS first (then of the following ones), then the most recent course. */
function sortNew(cards: readonly Flashcard[], data: CardData, today: string): Flashcard[] {
  const rank = new Map<string, number>();
  for (const exam of nextExams(data.deadlines, today, Infinity)) if (!rank.has(exam.subjectId)) rank.set(exam.subjectId, rank.size);
  const ficheDates = new Map(data.fiches.map((f) => [f.id, f.courseDate]));
  const chapterDates = new Map(data.chapters.map((c) => [c.id, chapterDate(c, data.fiches)]));
  const dateOf = (card: Flashcard) => (card.ficheId !== undefined ? ficheDates.get(card.ficheId) : chapterDates.get(card.chapterId ?? '')) ?? '';
  const rankOf = (card: Flashcard) => rank.get(card.subjectId) ?? rank.size;
  return [...cards].sort((a, b) => rankOf(a) - rankOf(b) || dateOf(b).localeCompare(dateOf(a)) || compareIds(a, b));
}

export type DailyPlan = {
  /** Cards still to see today, in order. */
  queue: Flashcard[];
  /** Cards already answered today: the dose is counted from them, so it survives closing the app and holds on every device. */
  done: number;
  /** Due cards that do not fit in today's dose: « 25 autres attendront demain ». */
  postponed: number;
  /** Day of the next cards once today's are done; undefined when nothing is planned. */
  nextOn: string | undefined;
};

/** Today's session: due cards, then new ones, within the dose of the day. Cards set aside are never shown. */
export function dailyPlan(data: CardData, today: string): DailyPlan {
  const answered = data.cards.filter((card) => card.review?.lastOn === today);
  const startedToday = answered.filter((card) => card.review!.count === 1).length;
  const active = data.cards.filter((card) => !card.suspended && card.review?.lastOn !== today);
  const due = sortDue(active.filter((card) => isDue(card, today)), today);
  const fresh = sortNew(active.filter(isNew), data, today);
  const room = Math.max(DAILY_LIMIT - answered.length, 0);
  const dueToday = mixCards(due.slice(0, room));
  const newToday = fresh.slice(0, Math.max(Math.min(room - dueToday.length, DAILY_NEW_LIMIT - startedToday), 0));
  const later = data.cards.filter((card) => !card.suspended && card.review && card.review.dueOn > today).map((card) => card.review!.dueOn);
  const waiting = due.length > dueToday.length || fresh.length > newToday.length;
  return {
    queue: [...dueToday, ...mixCards(newToday, dueToday[dueToday.length - 1])],
    done: answered.length,
    postponed: due.length - dueToday.length,
    nextOn: waiting ? addDays(today, 1) : later.sort()[0],
  };
}

/** « Encore 10 »: what waits for tomorrow, then new cards, beyond the dose. Empty when nothing is left. */
export function extraCards(data: CardData, today: string, previous?: Flashcard): Flashcard[] {
  const active = data.cards.filter((card) => !card.suspended && card.review?.lastOn !== today);
  const due = sortDue(active.filter((card) => isDue(card, today)), today);
  return mixCards([...due, ...sortNew(active.filter(isNew), data, today)].slice(0, EXTRA_COUNT), previous);
}

/**
 * A batch of « Réviser ce DS »: the least known cards first (never seen, then the lowest steps, then the most missed),
 * without the ones already shown in this sitting. Outside the dose of the day.
 */
export function nextBatch(cards: readonly Flashcard[], shown: ReadonlySet<string> = new Set(), size = BATCH_SIZE, previous?: Flashcard): Flashcard[] {
  const step = (card: Flashcard) => card.review?.step ?? -1;
  const waiting = cards
    .filter((card) => !card.suspended && !shown.has(card.id))
    .sort((a, b) => step(a) - step(b) || (b.review?.lapses ?? 0) - (a.review?.lapses ?? 0) || compareIds(a, b));
  return mixCards(waiting.slice(0, size), previous);
}
