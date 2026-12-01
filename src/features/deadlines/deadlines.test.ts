import { describe, expect, it } from 'vitest';
import { addDays } from '../../lib/dates';
import { makeDeadline, makeFiche } from '../../test/fixtures';
import { countdown, DEADLINE_TYPE_LABELS, defaultWeight, describeScope, formatTimeAndDuration, scopeFiches, splitDeadlines } from './deadlines';

const today = '2026-11-18';

describe('countdown', () => {
  it('labels the remaining days with an urgency tone', () => {
    expect(countdown('2026-11-18', today)).toEqual({ days: 0, label: "Aujourd’hui", tone: 'danger' });
    expect(countdown('2026-11-19', today)).toEqual({ days: 1, label: 'Demain', tone: 'danger' });
    expect(countdown('2026-11-21', today)).toMatchObject({ label: 'J-3', tone: 'danger' });
    expect(countdown('2026-11-25', today)).toMatchObject({ label: 'J-7', tone: 'warning' });
    expect(countdown('2026-12-05', today)).toMatchObject({ days: 17, label: 'J-17', tone: 'primary' });
    expect(countdown('2026-11-10', today)).toMatchObject({ days: -8, label: 'Passée', tone: 'neutral' });
  });

  it('counts calendar days across the DST change', () => {
    expect(countdown('2027-03-29', '2027-03-27').days).toBe(2);
  });
});

describe('splitDeadlines', () => {
  it('sorts upcoming soonest first and past most recent first', () => {
    const deadlines = [
      makeDeadline({ id: 'late', date: '2026-12-10' }),
      makeDeadline({ id: 'old', date: '2026-10-01' }),
      makeDeadline({ id: 'today', date: today }),
      makeDeadline({ id: 'recent', date: '2026-11-17' }),
      makeDeadline({ id: 'soon-pm', date: '2026-11-20', startTime: '14:00' }),
      makeDeadline({ id: 'soon-am', date: '2026-11-20', startTime: '08:00' }),
    ];
    const { upcoming, past } = splitDeadlines(deadlines, today);
    expect(upcoming.map((d) => d.id)).toEqual(['today', 'soon-am', 'soon-pm', 'late']);
    expect(past.map((d) => d.id)).toEqual(['recent', 'old']);
  });

  it('puts the most important first on the same day and time', () => {
    const { upcoming } = splitDeadlines(
      [makeDeadline({ id: 'a', weight: 1 }), makeDeadline({ id: 'b', weight: 3 })],
      today,
    );
    expect(upcoming.map((d) => d.id)).toEqual(['b', 'a']);
  });
});

describe('scope', () => {
  const fiches = [
    makeFiche({ id: 'f1' }),
    makeFiche({ id: 'f2' }),
    makeFiche({ id: 'f3' }),
    makeFiche({ id: 'm1', subjectId: 'maths' }),
  ];

  it('covers every fiche of the subject when the list is empty', () => {
    expect(scopeFiches(makeDeadline(), fiches).map((f) => f.id)).toEqual(['f1', 'f2', 'f3']);
    expect(describeScope(makeDeadline(), fiches)).toBe('Toutes les fiches (3)');
  });

  it('covers only the listed fiches otherwise', () => {
    const deadline = makeDeadline({ ficheIds: ['f1', 'f3'] });
    expect(scopeFiches(deadline, fiches).map((f) => f.id)).toEqual(['f1', 'f3']);
    expect(describeScope(deadline, fiches)).toBe('2 fiches sur 3');
  });
});

describe('formatTimeAndDuration', () => {
  it('formats start time and duration', () => {
    expect(formatTimeAndDuration({ startTime: '08:00', durationMin: 120 })).toBe('08:00 · 2 h');
    expect(formatTimeAndDuration({ durationMin: 90 })).toBe('1 h 30');
    expect(formatTimeAndDuration({ durationMin: 45 })).toBe('45 min');
    expect(formatTimeAndDuration({})).toBe('');
  });
});

describe('addDays', () => {
  it('shifts local dates', () => {
    expect(addDays('2026-11-28', 7)).toBe('2026-12-05');
    expect(addDays('2027-03-27', 2)).toBe('2027-03-29');
  });
});

describe('evaluation type (P2-M20)', () => {
  it('is labelled « Évaluation » and suggests a « Normale » importance', () => {
    expect(DEADLINE_TYPE_LABELS.evaluation).toBe('Évaluation');
    expect(defaultWeight('evaluation')).toBe(1);
    expect(defaultWeight('DS')).toBe(2);
    expect(defaultWeight('autre')).toBe(2);
  });
});
