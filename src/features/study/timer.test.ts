import { describe, expect, it } from 'vitest';
import {
  elapsedMs,
  fitSession,
  formatClock,
  needsConfirmation,
  parseTimer,
  pauseTimer,
  readTimer,
  resumeTimer,
  startTimer,
  TIMER_KEY,
  timerToSession,
  writeTimer,
} from './timer';

const at = (iso: string) => new Date(iso).getTime();
const MIN = 60_000;
const t0 = at('2026-11-30T17:45:00'); // local time

describe('timer', () => {
  it('counts the time from the clock, not from ticks', () => {
    const timer = startTimer({ subjectId: 'maths', type: 'exercices' }, t0);
    expect(elapsedMs(timer, t0 + 25 * MIN)).toBe(25 * MIN);
  });

  it('loses no time with a pause and a resume', () => {
    let timer = startTimer({ subjectId: 'maths', type: 'cours' }, t0);
    timer = pauseTimer(timer, t0 + 10 * MIN);
    expect(elapsedMs(timer, t0 + 60 * MIN)).toBe(10 * MIN);
    timer = resumeTimer(timer, t0 + 60 * MIN);
    expect(elapsedMs(timer, t0 + 75 * MIN)).toBe(25 * MIN);
    // Pausing twice, or resuming a running timer, changes nothing.
    expect(pauseTimer(pauseTimer(timer, t0 + 80 * MIN), t0 + 90 * MIN).elapsedMs).toBe(30 * MIN);
    expect(resumeTimer(timer, t0 + 99 * MIN)).toBe(timer);
  });

  it('never takes time away when the clock goes back', () => {
    const timer = startTimer({ subjectId: 'maths', type: 'cours' }, t0);
    expect(elapsedMs(timer, t0 - 5 * MIN)).toBe(0);
    const paused = { ...pauseTimer(timer, t0 + 10 * MIN) };
    const resumed = resumeTimer(paused, t0 + 20 * MIN);
    expect(elapsedMs(resumed, t0 + 15 * MIN)).toBe(10 * MIN);
  });

  it('becomes a session dated and started at its first start, in whole minutes', () => {
    let timer = startTimer({ subjectId: 'maths', chapterId: 'ch1', type: 'exercices' }, t0);
    timer = pauseTimer(timer, t0 + 20 * MIN + 20_000);
    timer = resumeTimer(timer, t0 + 40 * MIN);
    expect(timerToSession(timer, t0 + 50 * MIN + 10_000, 's1')).toEqual({
      id: 's1',
      date: '2026-11-30',
      start: '17:45',
      durationMin: 31,
      subjectId: 'maths',
      chapterId: 'ch1',
      type: 'exercices',
    });
  });

  it('keeps a session crossing midnight on the day it started', () => {
    const late = at('2026-11-30T23:40:00');
    const session = timerToSession(startTimer({ subjectId: 'maths', ficheId: 'f1', type: 'fiche' }, late), late + 50 * MIN, 's');
    expect(session).toMatchObject({ date: '2026-11-30', start: '23:40', durationMin: 50, ficheId: 'f1' });
  });

  it('saves nothing under a minute, and caps a session at 24 hours', () => {
    const timer = startTimer({ subjectId: 'maths', type: 'cours' }, t0);
    expect(timerToSession(timer, t0 + 20_000, 's')).toBeNull();
    expect(timerToSession(timer, t0 + 30 * 60 * MIN, 's')?.durationMin).toBe(24 * 60);
    expect(timerToSession(timer, t0 + 300 * MIN, 's', 45)?.durationMin).toBe(45);
  });

  it('fits a stopped session to the data: subject deleted meanwhile, fiche or chapter gone', () => {
    const session = { id: 's', date: '2026-11-30', start: '17:45', durationMin: 30, subjectId: 'maths', ficheId: 'f1', type: 'fiche' as const };
    expect(fitSession(session, { subjects: [], fiches: [{ id: 'f1' }], chapters: [] })).toBeNull();
    expect(fitSession(session, { subjects: [{ id: 'maths' }], fiches: [], chapters: [] })).not.toHaveProperty('ficheId');
    expect(fitSession(session, { subjects: [{ id: 'maths' }], fiches: [{ id: 'f1' }], chapters: [] })).toEqual(session);
  });

  it('asks before saving more than 4 hours', () => {
    expect(needsConfirmation(240)).toBe(false);
    expect(needsConfirmation(241)).toBe(true);
  });

  it('keeps a fiche or a chapter, never both', () => {
    expect(startTimer({ subjectId: 'm', ficheId: 'f', chapterId: 'c', type: 'fiche' }, t0)).not.toHaveProperty('chapterId');
  });

  it('formats the clock', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(25 * MIN + 3000)).toBe('25:03');
    expect(formatClock(65 * MIN + 3000)).toBe('1:05:03');
    expect(formatClock(-5)).toBe('00:00');
  });
});

describe('timer storage', () => {
  it('survives a reload through its own key', () => {
    const storage = new Map<string, string>();
    const fake = {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => void storage.set(k, v),
      removeItem: (k: string) => void storage.delete(k),
    };
    const timer = pauseTimer(startTimer({ subjectId: 'maths', ficheId: 'f1', type: 'fiche' }, t0), t0 + 5 * MIN);
    expect(writeTimer(timer, fake)).toBe(true);
    expect([...storage.keys()]).toEqual([TIMER_KEY]);
    expect(readTimer(fake)).toEqual(timer);
    writeTimer(null, fake);
    expect(readTimer(fake)).toBeNull();
  });

  it('ignores anything invalid', () => {
    expect(parseTimer(null)).toBeNull();
    expect(parseTimer('{oops')).toBeNull();
    expect(parseTimer(JSON.stringify({ subjectId: 'm', type: 'sieste', startedAt: 1, runningSince: null, elapsedMs: 0 }))).toBeNull();
    expect(parseTimer(JSON.stringify({ subjectId: '', type: 'cours', startedAt: 1, runningSince: null, elapsedMs: 0 }))).toBeNull();
    expect(parseTimer(JSON.stringify({ subjectId: 'm', type: 'cours', startedAt: 1, runningSince: 'x', elapsedMs: 0 }))).toBeNull();
  });

  it('never throws when the storage is unavailable', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    expect(readTimer(broken)).toBeNull();
    expect(writeTimer(null, broken)).toBe(false);
  });
});
