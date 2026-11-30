import { describe, expect, it } from 'vitest';
import { makeChapter, makeFiche, makeSession, makeSubject } from '../../test/fixtures';
import {
  decodeTarget,
  encodeTarget,
  formatDuration,
  manualStart,
  minutesBySubject,
  minutesByType,
  minutesOnTarget,
  sessionLine,
  sessionsOn,
  weekMinutes,
  weekSummary,
} from './study';

const sessions = [
  makeSession({ id: 'a', date: '2026-11-23', durationMin: 30, subjectId: 'maths', type: 'exercices' }),
  makeSession({ id: 'b', date: '2026-11-23', durationMin: 45, subjectId: 'histoire', ficheId: 'f1', type: 'fiche' }),
  makeSession({ id: 'c', date: '2026-11-29', durationMin: 20, subjectId: 'maths', chapterId: 'ch-1', type: 'cours' }),
  makeSession({ id: 'd', date: '2026-11-30', durationMin: 60, subjectId: 'maths', type: 'entrainement' }),
  makeSession({ id: 'e', date: '2026-11-18', durationMin: 50, subjectId: 'histoire', type: 'cours' }),
];

describe('study figures', () => {
  it('formats durations', () => {
    expect(formatDuration(0)).toBe('0 min');
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(60)).toBe('1 h');
    expect(formatDuration(80)).toBe('1 h 20');
  });

  it('sums the minutes of each day of the week', () => {
    const week = weekMinutes(sessions, '2026-11-23');
    expect(week).toHaveLength(7);
    expect(week[0]).toEqual({ date: '2026-11-23', minutes: 75 });
    expect(week[6]).toEqual({ date: '2026-11-29', minutes: 20 });
    expect(week.slice(1, 6).every((d) => d.minutes === 0)).toBe(true);
  });

  it('lists the sessions of a day', () => {
    expect(sessionsOn(sessions, '2026-11-23').map((s) => s.id)).toEqual(['a', 'b']);
  });

  it('sums the minutes per subject, the most revised first, and per type', () => {
    expect(minutesBySubject(sessions, '2026-11-23', '2026-11-30')).toEqual([
      { subjectId: 'maths', minutes: 110 },
      { subjectId: 'histoire', minutes: 45 },
    ]);
    expect(minutesByType(sessions.slice(0, 3))).toEqual([
      { type: 'cours', minutes: 20 },
      { type: 'exercices', minutes: 30 },
      { type: 'fiche', minutes: 45 },
    ]);
  });

  it('sums the time on a fiche, and on a chapter with its fiches', () => {
    expect(minutesOnTarget(sessions, { kind: 'fiche', id: 'f1' })).toBe(45);
    expect(minutesOnTarget(sessions, { kind: 'chapter', id: 'ch-1' })).toBe(20);
    expect(minutesOnTarget(sessions, { kind: 'chapter', id: 'ch-1' }, [{ id: 'f1', chapterId: 'ch-1' }])).toBe(65);
  });

  it('summarises the week and compares it with the previous one', () => {
    expect(weekSummary(sessions, '2026-11-23')).toEqual({
      monday: '2026-11-23',
      total: 95,
      activeDays: 2,
      sessions: 3,
      bySubject: [
        { subjectId: 'maths', minutes: 50 },
        { subjectId: 'histoire', minutes: 45 },
      ],
      byType: [
        { type: 'cours', minutes: 20 },
        { type: 'exercices', minutes: 30 },
        { type: 'fiche', minutes: 45 },
      ],
      bestDay: { date: '2026-11-23', minutes: 75 },
      previousTotal: 50,
    });
    expect(weekSummary([], '2026-11-23')).toMatchObject({ total: 0, activeDays: 0, bestDay: null });
  });

  it('describes a session without any time of day', () => {
    const data = {
      subjects: [makeSubject(), makeSubject({ id: 'maths', name: 'Maths' })],
      fiches: [makeFiche({ id: 'f1', title: 'Japon' })],
      chapters: [makeChapter({ id: 'ch-1', number: 1, title: 'Suites' })],
    };
    expect(sessionLine(sessions[1]!, data)).toBe('Histoire · Japon · Fiche · 45 min');
    expect(sessionLine(sessions[2]!, data)).toBe('Maths · Ch1 – Suites · Cours · 20 min');
    expect(sessionLine(sessions[3]!, data)).toBe('Maths · Entraînement · 1 h');
    expect(sessionLine(makeSession({ subjectId: 'x', start: '18:00' }), data)).not.toMatch(/18:00|18 h/);
  });

  it('encodes the optional fiche or chapter of a form', () => {
    expect(encodeTarget({ ficheId: 'f1' })).toBe('fiche:f1');
    expect(encodeTarget({ chapterId: 'ch-1' })).toBe('chapter:ch-1');
    expect(encodeTarget({})).toBe('');
    expect(decodeTarget('fiche:f1')).toEqual({ ficheId: 'f1' });
    expect(decodeTarget('chapter:ch-1')).toEqual({ chapterId: 'ch-1' });
    expect(decodeTarget('')).toEqual({});
  });

  it('stores a neutral start for a session entered by hand', () => {
    expect(manualStart('2026-11-30', '2026-11-30', 30, new Date('2026-11-30T19:00:00'))).toBe('18:30');
    expect(manualStart('2026-11-30', '2026-11-30', 90, new Date('2026-11-30T00:20:00'))).toBe('00:00');
    expect(manualStart('2026-11-28', '2026-11-30', 30)).toBe('12:00');
  });
});
