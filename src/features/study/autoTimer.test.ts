import { beforeEach, describe, expect, it } from 'vitest';
import type { AppData } from '../../store/data';
import * as ops from '../../store/operations';
import { makeChapter, makeData, makeFiche, makeSubject } from '../../test/fixtures';
import { AUTO_TIMER_KEY, createAutoTimer, parseAutoTimer, readAutoTimer, switchAutoTimer, type AutoTarget, type AutoTimer } from './autoTimer';

const SECOND = 1000;
const MIN = 60 * SECOND;
const fiche: AutoTarget = { subjectId: 'maths', type: 'fiche', ficheId: 'limites' };
const course: AutoTarget = { subjectId: 'maths', type: 'cours', chapterId: 'ch' };

const start = makeData({
  subjects: [makeSubject({ id: 'maths', name: 'Maths' }), makeSubject({ id: 'anglais', name: 'Anglais' })],
  chapters: [makeChapter({ id: 'ch', subjectId: 'maths' })],
  fiches: [makeFiche({ id: 'limites', subjectId: 'maths' })],
});

let clock: number;
let items: Map<string, string>;
let data: AppData;
let ids: number;

const storage = { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value) };

/** A tab of the app: they all share the key and the data. */
function openTab(tab = 'a'): AutoTimer {
  return createAutoTimer({
    now: () => clock,
    storage,
    tab,
    newId: () => `auto-${++ids}`,
    getData: () => data,
    change: (transition) => {
      data = transition(data);
    },
  });
}

/** Lets time pass as in the app: a check every 15 seconds, and a gesture at the end of each `gestureEvery`. */
function pass(timer: AutoTimer, ms: number, gestureEvery = Infinity) {
  const end = clock + ms;
  let nextGesture = clock + gestureEvery;
  while (clock < end) {
    clock = Math.min(end, clock + 15 * SECOND);
    if (clock >= nextGesture) {
      timer.gesture();
      nextGesture = clock + gestureEvery;
    }
    timer.tick();
  }
}

const sessions = () => data.studySessions.map(({ date, subjectId, ficheId, chapterId, type, durationMin }) => ({ date, subjectId, target: ficheId ?? chapterId, type, durationMin }));
const minutes = () => data.studySessions.reduce((sum, s) => sum + s.durationMin, 0);

beforeEach(() => {
  clock = new Date(2026, 11, 7, 18, 0).getTime();
  items = new Map();
  data = start;
  ids = 0;
});

describe('time counted by itself (P2-M28)', () => {
  it('adds 6 minutes for 6 minutes of reading, without anything to start (criterion 7)', () => {
    const timer = openTab();
    timer.open(fiche);
    pass(timer, 6 * MIN, MIN);
    timer.close();
    expect(data.studySessions).toEqual([{ id: 'auto-1', date: '2026-12-07', start: '18:00', durationMin: 6, subjectId: 'maths', ficheId: 'limites', type: 'fiche', auto: true }]);
  });

  it('stops 3 minutes after the last gesture, and goes on at the next one', () => {
    const timer = openTab();
    timer.open(course);
    pass(timer, 2 * MIN, MIN);
    // Left open for an hour, on the desk.
    pass(timer, 60 * MIN);
    expect(Math.round(readAutoTimer(storage).counts[0]!.ms / MIN)).toBe(5);
    timer.gesture();
    pass(timer, 2 * MIN);
    timer.close();
    expect(sessions()).toEqual([{ date: '2026-12-07', subjectId: 'maths', target: 'ch', type: 'cours', durationMin: 7 }]);
  });

  it('counts nothing while the page is hidden or the phone locked, even when its checks are frozen', () => {
    const timer = openTab();
    timer.open(fiche);
    pass(timer, 2 * MIN);
    timer.pause();
    expect(minutes()).toBe(2);
    clock += 45 * MIN;
    timer.gesture();
    timer.pause();
    timer.resume();
    pass(timer, MIN);
    timer.close();
    expect(minutes()).toBe(3);
    // Put to sleep while the page was visible: nothing said so.
    timer.open(fiche);
    clock += 8 * 60 * MIN;
    timer.tick();
    timer.close();
    expect(minutes()).toBe(6);
  });

  it('records nothing under 2 minutes in all, then the whole time', () => {
    const timer = openTab();
    timer.open(fiche);
    pass(timer, 70 * SECOND);
    timer.close();
    expect(data).toBe(start);
    timer.open(course);
    pass(timer, 110 * SECOND);
    timer.close();
    expect(data).toBe(start);
    clock += 3 * 60 * MIN;
    timer.open(fiche);
    pass(timer, 50 * SECOND);
    timer.close();
    expect(sessions()).toEqual([{ date: '2026-12-07', subjectId: 'maths', target: 'limites', type: 'fiche', durationMin: 2 }]);
  });

  it('makes one session a day and per target longer, without losing the seconds left', () => {
    const timer = openTab();
    for (let i = 0; i < 6; i++) {
      timer.open(fiche);
      pass(timer, 140 * SECOND);
      timer.close();
    }
    expect(sessions()).toEqual([{ date: '2026-12-07', subjectId: 'maths', target: 'limites', type: 'fiche', durationMin: 14 }]);
    clock += 24 * 60 * MIN;
    timer.open(fiche);
    pass(timer, 3 * MIN);
    timer.close();
    expect(sessions()[1]).toEqual({ date: '2026-12-08', subjectId: 'maths', target: 'limites', type: 'fiche', durationMin: 3 });
    // The days before are no longer needed.
    expect(readAutoTimer(storage).counts.map((count) => count.date)).toEqual(['2026-12-08']);
  });

  it('goes on from a session corrected by hand, and starts again after a deletion', () => {
    const timer = openTab();
    const read = (ms: number) => {
      timer.open(fiche);
      pass(timer, ms, MIN);
      timer.close();
    };
    read(6 * MIN);
    data = ops.upsertStudySession(data, { ...data.studySessions[0]!, durationMin: 10 });
    read(3 * MIN);
    expect(sessions().map((s) => s.durationMin)).toEqual([13]);
    data = ops.deleteStudySession(data, data.studySessions[0]!.id);
    read(2 * MIN);
    expect(sessions().map((s) => s.durationMin)).toEqual([2]);
    // Moved to another type by hand: it is no longer the one to make longer.
    data = ops.upsertStudySession(data, { ...data.studySessions[0]!, type: 'cours' });
    read(4 * MIN);
    expect(sessions().map((s) => [s.type, s.durationMin])).toEqual([
      ['cours', 2],
      ['fiche', 4],
    ]);
  });

  it('splits a reading over midnight between its two days', () => {
    clock = new Date(2026, 11, 7, 23, 57).getTime();
    const timer = openTab();
    timer.open(fiche);
    pass(timer, 7 * MIN, MIN);
    timer.close();
    expect(sessions().map((s) => [s.date, s.durationMin])).toEqual([
      ['2026-12-07', 3],
      ['2026-12-08', 4],
    ]);
  });

  it('counts the real time through the change to summer time', () => {
    clock = new Date(2027, 2, 28, 1, 58).getTime();
    const timer = openTab();
    timer.open(fiche);
    pass(timer, 5 * MIN, MIN);
    timer.close();
    expect(sessions().map((s) => [s.date, s.durationMin])).toEqual([['2027-03-28', 5]]);
  });

  it('records at the next launch what the closed app left, under its true day', () => {
    const closed = openTab();
    closed.open(fiche);
    pass(closed, 5 * MIN, MIN);
    closed.card('anglais', 40 * SECOND);
    expect(data).toBe(start);
    clock += 14 * 60 * MIN;
    openTab('b').save();
    expect(sessions()).toEqual([
      { date: '2026-12-07', subjectId: 'maths', target: 'limites', type: 'fiche', durationMin: 5 },
      { date: '2026-12-07', subjectId: 'anglais', target: undefined, type: 'cartes', durationMin: 1 },
    ]);
    expect(readAutoTimer(storage).counts).toEqual([]);
    openTab('c').save();
    expect(minutes()).toBe(6);
  });

  it('never counts the same moment in two tabs', () => {
    const a = openTab('a');
    const b = openTab('b');
    const both = (ms: number) => {
      for (const end = clock + ms; clock < end; ) {
        clock += 15 * SECOND;
        a.tick();
        b.tick();
      }
    };
    a.open(fiche);
    both(2 * MIN);
    b.open(course);
    a.refresh();
    both(2 * MIN);
    a.gesture();
    b.refresh();
    both(MIN);
    a.close();
    b.close();
    expect(sessions()).toEqual([
      { date: '2026-12-07', subjectId: 'maths', target: 'limites', type: 'fiche', durationMin: 3 },
      { date: '2026-12-07', subjectId: 'maths', target: 'ch', type: 'cours', durationMin: 2 },
    ]);
    // A card session in one tab stops the reading in the other.
    a.open(fiche);
    b.claim();
    a.refresh();
    clock += 2 * MIN;
    b.card('anglais', MIN);
    b.card('anglais', MIN);
    b.save();
    a.close();
    expect(minutes()).toBe(7);
  });

  it('counts the cards per subject, without a target', () => {
    const timer = openTab();
    for (const [subjectId, seconds] of [['maths', 25], ['anglais', 12], ['maths', 60], ['maths', 40], ['anglais', 10]] as const) {
      clock += seconds * SECOND;
      timer.card(subjectId, seconds * SECOND);
    }
    timer.save();
    // 22 seconds of English: kept for later in the day.
    expect(sessions()).toEqual([{ date: '2026-12-07', subjectId: 'maths', target: undefined, type: 'cartes', durationMin: 2 }]);
    timer.card('anglais', 10 * SECOND);
    timer.save();
    expect(sessions()).toHaveLength(2);
  });

  it('keeps the time of a fiche deleted meanwhile, but not of a deleted subject', () => {
    const timer = openTab();
    timer.open(fiche);
    pass(timer, 4 * MIN, MIN);
    data = ops.deleteFiche(data, 'limites');
    timer.close();
    expect(sessions()).toEqual([{ date: '2026-12-07', subjectId: 'maths', target: undefined, type: 'fiche', durationMin: 4 }]);
    timer.card('anglais', MIN);
    data = ops.deleteSubject(data, 'anglais');
    timer.save();
    expect(sessions()).toHaveLength(1);
  });

  it('keeps the switch of this device, and survives an unreadable key', () => {
    items.set(AUTO_TIMER_KEY, '{oops');
    const timer = openTab();
    timer.open(fiche);
    pass(timer, 3 * MIN);
    switchAutoTimer(false, storage);
    timer.close();
    expect(readAutoTimer(storage).off).toBe(true);
    expect(minutes()).toBe(3);
    switchAutoTimer(true, storage);
    expect(readAutoTimer(storage).off).toBeUndefined();
    expect(parseAutoTimer('{"off":true,"counts":[{"date":"hier"}],"owner":4}')).toEqual({ off: true, counts: [] });
  });
});
