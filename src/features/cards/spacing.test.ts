import { describe, expect, it } from 'vitest';
import { addDays, daysBetween } from '../../lib/dates';
import type { CardReview, Flashcard } from '../../lib/schemas';
import { makeCard, makeChapter, makeDeadline, makeFiche } from '../../test/fixtures';
import {
  BATCH_SIZE,
  DAILY_LIMIT,
  DAILY_NEW_LIMIT,
  dailyPlan,
  delayLabel,
  EXTRA_COUNT,
  extraCards,
  isKnown,
  mixCards,
  nextBatch,
  nextReview,
  type Answer,
  type CardData,
} from './spacing';

const today = '2026-12-29';
const seen = (patch: Partial<CardReview> = {}): CardReview => ({ step: 2, dueOn: today, lastOn: '2026-12-22', count: 3, lapses: 1, ...patch });
const data = (cards: Flashcard[], patch: Partial<CardData> = {}): CardData => ({ cards, fiches: [], chapters: [], deadlines: [], ...patch });
/** `count` cards of a fiche, never seen. */
const cardsOf = (ficheId: string, count: number, patch: Partial<Flashcard> = {}): Flashcard[] =>
  Array.from({ length: count }, (_, i) => makeCard({ id: `carte-${ficheId}-${String(i + 1).padStart(2, '0')}`, ficheId, ...patch }));
const origins = (cards: readonly Flashcard[]) => cards.map((c) => c.ficheId);
const repeats = (cards: readonly Flashcard[]) => cards.filter((c, i) => i > 0 && c.ficheId === cards[i - 1]!.ficheId).length;

describe('answers', () => {
  it('a card known every time comes back after 3, 7, 14, 30, then 60 days (criterion 1)', () => {
    let review: CardReview | undefined;
    let day = today;
    const delays: number[] = [];
    for (let i = 0; i < 7; i += 1) {
      review = nextReview(review, 'su', day);
      delays.push(daysBetween(day, review.dueOn));
      day = review.dueOn;
    }
    expect(delays).toEqual([3, 7, 14, 30, 60, 60, 60]);
    expect(review).toMatchObject({ step: 6, count: 7, lapses: 0 });
  });

  it.each<[Answer, CardReview | undefined, Partial<CardReview>]>([
    ['su', undefined, { step: 1, dueOn: '2027-01-01', count: 1, lapses: 0 }],
    ['moyen', undefined, { step: 0, dueOn: '2026-12-30', count: 1, lapses: 0 }],
    ['pas_su', undefined, { step: 0, dueOn: '2026-12-30', count: 1, lapses: 1 }],
    ['su', seen(), { step: 3, dueOn: '2027-01-12', count: 4, lapses: 1 }],
    ['moyen', seen(), { step: 2, dueOn: '2027-01-05', count: 4, lapses: 1 }],
    ['pas_su', seen(), { step: 0, dueOn: '2026-12-30', count: 4, lapses: 2 }],
    ['su', seen({ step: 6 }), { step: 6, dueOn: '2027-02-27' }],
    ['pas_su', seen({ step: 6 }), { step: 0, dueOn: '2026-12-30' }],
  ])('« %s » on %o', (answer, review, expected) => {
    expect(nextReview(review, answer, today)).toMatchObject({ ...expected, lastOn: today });
  });

  it('a late card moves one step only, and starts again from the day of the answer', () => {
    expect(nextReview(seen({ step: 1, dueOn: '2026-10-01', lastOn: '2026-09-28' }), 'su', today)).toMatchObject({ step: 2, dueOn: '2027-01-05' });
  });

  it('only the first answer of the day counts', () => {
    const missed = nextReview(seen(), 'pas_su', today);
    expect(nextReview(missed, 'su', today)).toBe(missed);
    expect(nextReview(missed, 'pas_su', today)).toBe(missed);
    const known = nextReview(seen(), 'su', today);
    expect(nextReview(known, 'pas_su', today)).toBe(known);
    // The next day it counts again.
    expect(nextReview(missed, 'su', '2026-12-30')).toMatchObject({ step: 1, count: 5 });
  });

  it('never pushes back a card that is not due yet: only « Pas su » changes it (« Réviser ce DS »)', () => {
    const later = seen({ step: 4, dueOn: '2027-01-20', lastOn: '2026-12-21' });
    expect(nextReview(later, 'su', today, true)).toBe(later);
    expect(nextReview(later, 'moyen', today, true)).toBe(later);
    expect(nextReview(later, 'pas_su', today, true)).toMatchObject({ step: 0, dueOn: '2026-12-30', count: 4, lapses: 2 });
  });

  it('reviewing a DS the evening: known this morning, missed now, back tomorrow; missed twice counts once', () => {
    const known = nextReview(seen(), 'su', today);
    const missed = nextReview(known, 'pas_su', today, true);
    expect(missed).toMatchObject({ step: 0, dueOn: '2026-12-30', count: known.count, lapses: 2 });
    expect(nextReview(missed, 'pas_su', today, true)).toBe(missed);
  });

  it('counts calendar days through the change of hour and the end of the year', () => {
    expect(nextReview(seen({ step: 0 }), 'su', '2027-03-26')).toMatchObject({ dueOn: '2027-03-29' }); // summer time on the 28th
    expect(nextReview(seen(), 'su', '2027-10-25')).toMatchObject({ dueOn: '2027-11-08' }); // winter time on the 31st
    expect(nextReview(undefined, 'pas_su', '2026-12-31')).toMatchObject({ dueOn: '2027-01-01' });
  });

  it('says when the card comes back', () => {
    expect([delayLabel('2026-12-30', today), delayLabel('2027-01-05', today), delayLabel(today, today)]).toEqual(['demain', 'dans 7 jours', 'aujourd’hui']);
  });
});

describe('order of a session', () => {
  it('never shows two cards of the same fiche in a row when it can be avoided', () => {
    const sizes: [number[], number][] = [[[5, 5], 0], [[10, 4, 5], 0], [[10, 3, 6], 0], [[1, 1, 1], 0], [[6, 5], 0], [[8, 2, 1], 4], [[4], 3]];
    for (const [counts, expected] of sizes) {
      const cards = counts.flatMap((count, i) => cardsOf(`f${i}`, count));
      const mixed = mixCards(cards);
      expect(repeats(mixed), counts.join('+')).toBe(expected);
      expect(mixed.map((c) => c.id).sort()).toEqual(cards.map((c) => c.id).sort());
    }
  });

  it('changes of subject from a card to the next, and keeps the order inside a fiche', () => {
    const mixed = mixCards([...cardsOf('h', 4), ...cardsOf('m', 4, { subjectId: 'maths' })]);
    expect(mixed.map((c) => c.subjectId)).toEqual(['histoire', 'maths', 'histoire', 'maths', 'histoire', 'maths', 'histoire', 'maths']);
    expect(mixed.filter((c) => c.ficheId === 'h').map((c) => c.id)).toEqual(cardsOf('h', 4).map((c) => c.id));
  });

  it('takes the card shown just before into account', () => {
    const [first, ...others] = cardsOf('a', 3);
    expect(origins(mixCards([...others, ...cardsOf('b', 2)], first))).toEqual(['b', 'a', 'b', 'a']);
  });

  it('starts with the largest delay compared with the interval, then the most missed', () => {
    const cards = [
      makeCard({ id: 'late-long', ficheId: 'a', review: seen({ step: 5, dueOn: '2026-12-19' }) }), // 10 days late of 60
      makeCard({ id: 'late-short', ficheId: 'b', review: seen({ step: 0, dueOn: '2026-12-27' }) }), // 2 days late of 1
      makeCard({ id: 'today-hard', ficheId: 'c', review: seen({ lapses: 5 }) }),
      makeCard({ id: 'today-easy', ficheId: 'd', review: seen({ lapses: 0 }) }),
    ];
    expect(dailyPlan(data(cards), today).queue.map((c) => c.id)).toEqual(['late-short', 'late-long', 'today-hard', 'today-easy']);
  });
});

describe('session of the day', () => {
  it('shows the due cards, then 15 new ones at most, 40 in all', () => {
    const due = cardsOf('due', 30, { review: seen() });
    const plan = dailyPlan(data([...cardsOf('new', 50, { subjectId: 'maths' }), ...due]), today);
    expect(plan.queue).toHaveLength(DAILY_LIMIT);
    expect(plan.queue.slice(0, 30).every((c) => c.review)).toBe(true);
    expect(plan.queue.slice(30).every((c) => !c.review)).toBe(true);
    expect(plan).toMatchObject({ done: 0, postponed: 0, nextOn: '2026-12-30' });
  });

  it('puts off what is beyond the dose', () => {
    const plan = dailyPlan(data([...cardsOf('due', 65, { review: seen() }), ...cardsOf('new', 5)]), today);
    expect(plan.queue).toHaveLength(DAILY_LIMIT);
    expect(plan.queue.every((c) => c.review)).toBe(true);
    expect(plan.postponed).toBe(25);
  });

  it('counts the dose from today’s answers: closing and coming back gives exactly the rest', () => {
    const cards = [...cardsOf('due', 20, { review: seen() }), ...cardsOf('new', 40, { subjectId: 'maths' })];
    const first = dailyPlan(data(cards), today);
    expect(first.queue).toHaveLength(35);
    // 25 answers (20 due cards, 5 new ones, one of them missed), then the app is closed.
    const answers = new Map(first.queue.slice(0, 25).map((card, i) => [card.id, nextReview(card.review, i === 22 ? 'pas_su' : 'su', today)]));
    const after = cards.map((card) => (answers.has(card.id) ? { ...card, review: answers.get(card.id)! } : card));
    const second = dailyPlan(data(after), today);
    expect(second.done).toBe(25);
    expect(second.queue.map((c) => c.id).sort()).toEqual(first.queue.slice(25).map((c) => c.id).sort());
  });

  it('is over once the dose is done, with the day of the next cards', () => {
    const done = cardsOf('due', 3, { review: seen({ dueOn: '2027-01-12', lastOn: today }) });
    const later = makeCard({ id: 'later', review: seen({ dueOn: '2027-01-04' }) });
    expect(dailyPlan(data([...done, later]), today)).toEqual({ queue: [], done: 3, postponed: 0, nextOn: '2027-01-04' });
    // Cards are waiting: tomorrow.
    expect(dailyPlan(data(cardsOf('new', 30).map((c, i) => (i < DAILY_NEW_LIMIT ? { ...c, review: nextReview(undefined, 'su', today) } : c))), today)).toMatchObject({ queue: [], nextOn: '2026-12-30' });
    expect(dailyPlan(data([]), today)).toEqual({ queue: [], done: 0, postponed: 0, nextOn: undefined });
  });

  it('never shows a card set aside', () => {
    const plan = dailyPlan(data([makeCard({ id: 'a', suspended: true }), makeCard({ id: 'b', suspended: true, review: seen() }), makeCard({ id: 'c' })]), today);
    expect(plan.queue.map((c) => c.id)).toEqual(['c']);
  });

  it('starts with the new cards of the next DS, then of the most recent course', () => {
    const cards = [...cardsOf('old', 10), ...cardsOf('recent', 10), ...cardsOf('m', 6, { subjectId: 'maths' })];
    const fiches = [makeFiche({ id: 'old', courseDate: '2026-09-10' }), makeFiche({ id: 'recent', courseDate: '2026-12-10' }), makeFiche({ id: 'm', subjectId: 'maths', courseDate: '2026-10-01' })];
    const deadlines = [makeDeadline({ id: 'past', date: '2026-12-01' }), makeDeadline({ id: 'next', subjectId: 'maths', date: '2027-01-08' })];
    const plan = dailyPlan(data(cards, { fiches, deadlines }), today);
    const count = (id: string) => plan.queue.filter((c) => c.ficheId === id).length;
    expect([count('m'), count('recent'), count('old')]).toEqual([6, 9, 0]);
    // A card written for a chapter follows the date of its chapter.
    const chapters = [makeChapter({ id: 'ch', startDate: '2026-12-20' })];
    const own = Array.from({ length: 15 }, (_, i) => makeCard({ id: `ch-${i}`, ficheId: undefined, chapterId: 'ch' }));
    expect(dailyPlan(data([...cardsOf('recent', 5), ...own], { fiches, chapters }), today).queue.every((c) => c.chapterId === 'ch')).toBe(true);
  });

  it('is the same on every device: the order of the list does not matter', () => {
    const cards = [...cardsOf('a', 9, { review: seen() }), ...cardsOf('b', 9, { subjectId: 'maths' }), ...cardsOf('c', 9, { review: seen({ step: 1, dueOn: '2026-12-20' }) })];
    const shuffled = [...cards].sort((a, b) => a.id.split('').reverse().join('').localeCompare(b.id.split('').reverse().join('')));
    expect(dailyPlan(data(shuffled), today)).toEqual(dailyPlan(data(cards), today));
  });
});

describe('60 days with 300 new cards (criterion 2)', () => {
  /** Small deterministic generator (mulberry32), so a failure can be replayed. */
  function rng(seed: number) {
    let a = seed;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const subjects = ['maths', 'physique', 'histoire', 'philo', 'anglais', 'espagnol'];
  const library = subjects.flatMap((subjectId) => Array.from({ length: 5 }, (_, i) => cardsOf(`${subjectId}-${i}`, 10, { subjectId })).flat());

  it.each([
    ['always known', 1, 0],
    ['a good student', 0.8, 0.1],
    ['a hard start', 0.45, 0.2],
    ['nothing known', 0, 0],
  ])('%s: 15 new cards on the first day, never more than 40 a day', (_name, known, halfway) => {
    const random = rng(28);
    let cards = library;
    // From mid-March to mid-May: the change of hour is in the middle.
    for (let i = 0, day = '2027-03-10'; i < 60; i += 1, day = addDays(day, 1)) {
      const { queue } = dailyPlan(data(cards), day);
      if (i === 0) expect(queue).toHaveLength(DAILY_NEW_LIMIT);
      expect(queue.length, day).toBeLessThanOrEqual(DAILY_LIMIT);
      expect(queue.filter((c) => !c.review).length, day).toBeLessThanOrEqual(DAILY_NEW_LIMIT);
      expect(new Set(queue.map((c) => c.id)).size).toBe(queue.length);
      const answers = new Map(
        queue.map((card) => {
          const roll = random();
          return [card.id, nextReview(card.review, roll < known ? 'su' : roll < known + halfway ? 'moyen' : 'pas_su', day)];
        }),
      );
      cards = cards.map((card) => (answers.has(card.id) ? { ...card, review: answers.get(card.id)! } : card));
      // The dose of the day is used up: opening the app again proposes nothing more.
      expect(dailyPlan(data(cards), day).queue.length, day).toBe(0);
    }
    if (known === 1) expect(cards.every((c) => c.review)).toBe(true);
  });
});

describe('beyond the dose', () => {
  it('« Encore 10 » takes what waits for tomorrow, then new cards, never one seen today', () => {
    const waiting = cardsOf('w', 6, { review: seen() });
    const cards = [...cardsOf('done', 40, { review: seen({ lastOn: today, dueOn: '2027-01-12' }) }), ...waiting, ...cardsOf('new', 20, { subjectId: 'maths' })];
    const extra = extraCards(data(cards), today);
    expect(extra).toHaveLength(EXTRA_COUNT);
    expect(extra.filter((c) => c.ficheId === 'w')).toHaveLength(6);
    expect(extraCards(data(cards.slice(0, 40)), today)).toEqual([]);
  });

  it('reviews a DS by batches, the least known cards first', () => {
    const cards = [...cardsOf('known', 15, { review: seen({ step: 4 }) }), ...cardsOf('new', 12), ...cardsOf('weak', 13, { review: seen({ step: 0 }) }), makeCard({ id: 'aside', suspended: true })];
    const first = nextBatch(cards);
    expect(first).toHaveLength(BATCH_SIZE);
    expect(first.filter((c) => c.ficheId === 'new')).toHaveLength(12);
    expect(first.filter((c) => c.ficheId === 'weak')).toHaveLength(8);
    const second = nextBatch(cards, new Set(first.map((c) => c.id)));
    expect(second).toHaveLength(20);
    expect(nextBatch(cards, new Set([...first, ...second].map((c) => c.id)))).toEqual([]);
  });

  it('reviewing a DS twice the day before never pushes back a card that is not due yet (criterion 3)', () => {
    let cards = [
      ...cardsOf('later', 20, { review: seen({ step: 3, dueOn: '2027-01-06' }) }),
      ...cardsOf('due', 10, { review: seen() }),
      ...cardsOf('new', 10),
    ];
    const before = new Map(cards.map((c) => [c.id, c.review?.dueOn]));
    for (let sitting = 0; sitting < 2; sitting += 1) {
      const shown = new Set<string>();
      for (let batch = nextBatch(cards, shown); batch.length > 0; batch = nextBatch(cards, shown)) {
        for (const { id } of batch) {
          shown.add(id);
          cards = cards.map((c) => (c.id === id ? { ...c, review: nextReview(c.review, 'su', today, true) } : c));
        }
      }
      expect(shown.size).toBe(40);
    }
    for (const card of cards.filter((c) => c.ficheId === 'later')) expect(card.review!.dueOn).toBe(before.get(card.id));
    for (const card of cards.filter((c) => c.ficheId === 'due')) expect(card.review).toMatchObject({ step: 3, dueOn: '2027-01-12' });
    for (const card of cards.filter((c) => c.ficheId === 'new')) expect(card.review).toMatchObject({ step: 1, dueOn: '2027-01-01' });
    expect(cards.every(isKnown)).toBe(true);
  });
});
