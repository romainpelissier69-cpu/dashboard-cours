import { describe, expect, it } from 'vitest';
import { makeData, makeDeadline, makeSession, makeSubject } from '../../test/fixtures';
import { lastWorked, lastWorkOf, startingSubject } from './quickStart';

// A Monday.
const today = '2026-12-07';
const subjects = [makeSubject({ id: 'maths', name: 'Maths' }), makeSubject({ id: 'anglais', name: 'Anglais' }), makeSubject({ id: 'philo', name: 'Philosophie' })];
const lesson = (id: string, subjectId: string | undefined, start: string, end: string) => ({ id, weekday: 1 as const, start, end, kind: 'cours' as const, label: '', ...(subjectId && { subjectId }) });
const busySlots = [lesson('a', 'philo', '14:00', '15:00'), lesson('b', 'maths', '09:00', '10:00'), lesson('c', undefined, '16:00', '17:00')];

describe('« Je bosse »: the subject proposed (P2-M28)', () => {
  it('takes the last subject worked on, whatever was read or answered since', () => {
    const studySessions = [
      makeSession({ id: '1', subjectId: 'philo', date: '2026-12-05', start: '18:00' }),
      makeSession({ id: '2', subjectId: 'maths', date: '2026-12-04', start: '20:00' }),
      makeSession({ id: '3', subjectId: 'anglais', date: today, start: '08:00', auto: true, type: 'cartes' }),
    ];
    const data = makeData({ subjects, studySessions, busySlots });
    expect(lastWorked(studySessions)?.id).toBe('1');
    expect(startingSubject(data, today, '12:00')).toBe('philo');
  });

  it('then the lesson of the day, the next test, and the first subject of the list', () => {
    const deadlines = [
      makeDeadline({ id: 'far', subjectId: 'maths', type: 'DS', date: '2027-01-20' }),
      makeDeadline({ id: 'near', subjectId: 'philo', type: 'DS', date: '2026-12-15' }),
      makeDeadline({ id: 'homework', subjectId: 'anglais', type: 'autre', date: '2026-12-09' }),
    ];
    const data = makeData({ subjects, busySlots, deadlines });
    expect(startingSubject(data, today, '07:30')).toBe('maths');
    expect(startingSubject(data, today, '13:59')).toBe('maths');
    expect(startingSubject(data, today, '18:00')).toBe('philo');
    // Holidays, or no lesson: the next test.
    expect(startingSubject({ ...data, holidays: [{ id: 'h', label: 'Vacances', start: today, end: today }] }, today, '18:00')).toBe('philo');
    expect(startingSubject({ ...data, busySlots: [], deadlines: [deadlines[0]!] }, today, '18:00')).toBe('maths');
    expect(startingSubject({ ...data, busySlots: [], deadlines: [] }, today, '18:00')).toBe('anglais');
    expect(startingSubject(makeData(), today, '18:00')).toBeUndefined();
  });

  it('shows the last work of the day, even when it started before midnight', () => {
    const night = makeSession({ id: 'n', date: '2026-12-06', start: '23:30', durationMin: 45 });
    expect(lastWorkOf(today, [night])).toBe(night);
    expect(lastWorkOf(today, [{ ...night, durationMin: 20 }])).toBeUndefined();
    expect(lastWorkOf(today, [{ ...night, date: today, start: '18:00' }])).toBeDefined();
    expect(lastWorkOf(today, [])).toBeUndefined();
  });
});
