import { describe, expect, it } from 'vitest';
import { makeDeadline, makeFiche } from '../test/fixtures';
import type { RevisionTask } from './schemas';
import { deadlineReadiness, greetingFor, homeStats, statusBreakdown, weekLoad } from './stats';

function makeTask(overrides: Partial<RevisionTask> = {}): RevisionTask {
  return { id: 't', deadlineId: 'd', ficheId: 'f', date: '2026-11-24', start: '17:00', end: '17:30', pass: 1, done: false, ...overrides };
}

describe('greetingFor', () => {
  it('follows the time of day', () => {
    expect(greetingFor(2)).toBe('Bonne nuit');
    expect(greetingFor(7)).toBe('Bonjour');
    expect(greetingFor(14)).toBe('Bon après-midi');
    expect(greetingFor(19)).toBe('Bonsoir');
  });
});

describe('homeStats', () => {
  const today = '2026-11-24';

  it('counts what was checked today, the next deadline and the fiches to review', () => {
    const stats = homeStats(
      {
        deadlines: [makeDeadline({ id: 'd1', date: '2026-11-30' }), makeDeadline({ id: 'd2', date: '2026-11-20' })],
        fiches: [
          makeFiche({ id: 'f1', status: 'a_revoir', lastReviewedAt: today, reviewedOn: [today] }),
          makeFiche({ id: 'f2', status: 'maitrise', lastReviewedAt: '2026-11-20', reviewedOn: ['2026-11-20'] }),
        ],
        chapters: [{ id: 'c1', subjectId: 'histoire', title: 'Asie', contentMd: '', status: 'moyen', lastReviewedAt: today }],
      },
      today,
    );
    expect(stats).toMatchObject({ reviewedToday: 2, nextDeadlineDays: 6, fichesToReview: 1 });
    expect(stats.nextDeadline?.id).toBe('d1');
  });

  it('has no next deadline when none is coming', () => {
    expect(homeStats({ deadlines: [], fiches: [] }, today).nextDeadlineDays).toBeNull();
  });
});

describe('weekLoad', () => {
  it('sums the planned and done minutes of each day of the week', () => {
    const load = weekLoad(
      [
        makeTask({ id: 'a', date: '2026-11-23', start: '17:00', end: '17:45', done: true }),
        makeTask({ id: 'b', date: '2026-11-23', start: '18:00', end: '18:30' }),
        makeTask({ id: 'c', date: '2026-11-29', start: '10:00', end: '11:00' }),
        makeTask({ id: 'd', date: '2026-11-30', start: '10:00', end: '11:00' }),
      ],
      '2026-11-23',
    );
    expect(load).toHaveLength(7);
    expect(load[0]).toEqual({ date: '2026-11-23', minutes: 75, doneMinutes: 45, sessions: 2, doneSessions: 1 });
    expect(load[6].minutes).toBe(60);
    expect(load.slice(1, 6).every((day) => day.minutes === 0)).toBe(true);
  });
});

describe('deadlineReadiness', () => {
  const fiches = [
    makeFiche({ id: 'f1', subjectId: 's1', status: 'maitrise' }),
    makeFiche({ id: 'f2', subjectId: 's1', status: 'moyen' }),
    makeFiche({ id: 'f3', subjectId: 's1', status: 'maitrise' }),
    makeFiche({ id: 'f4', subjectId: 's2', status: 'maitrise' }),
  ];

  it('counts the mastered fiches of an explicit scope', () => {
    expect(deadlineReadiness(makeDeadline({ subjectId: 's1', ficheIds: ['f1', 'f2'] }), fiches)).toEqual({ mastered: 1, total: 2, ratio: 0.5, unit: 'fiche' });
  });

  it('uses every fiche of the subject when the scope is empty', () => {
    expect(deadlineReadiness(makeDeadline({ subjectId: 's1', ficheIds: [] }), fiches)).toMatchObject({ mastered: 2, total: 3 });
  });

  it('counts the mastered chapters of a program', () => {
    const chapters = [
      { id: 'ch3', subjectId: 's1', title: 'Suites', contentMd: '', status: 'maitrise' as const },
      { id: 'ch4', subjectId: 's1', title: 'Dérivation', contentMd: '', status: 'moyen' as const },
      { id: 'ch5', subjectId: 's1', title: 'Hors programme', contentMd: '', status: 'maitrise' as const },
    ];
    expect(deadlineReadiness(makeDeadline({ subjectId: 's1', chapterIds: ['ch3', 'ch4'] }), fiches, chapters)).toEqual({
      mastered: 1,
      total: 2,
      ratio: 0.5,
      unit: 'chapitre',
    });
  });

  it('is zero without any fiche', () => {
    expect(deadlineReadiness(makeDeadline({ subjectId: 's9', ficheIds: [] }), fiches)).toEqual({ mastered: 0, total: 0, ratio: 0, unit: 'fiche' });
  });
});

describe('statusBreakdown', () => {
  it('counts fiches by status', () => {
    expect(
      statusBreakdown([makeFiche({ id: 'a', status: 'a_revoir' }), makeFiche({ id: 'b', status: 'a_revoir' }), makeFiche({ id: 'c', status: 'maitrise' })]),
    ).toEqual({ a_revoir: 2, moyen: 0, maitrise: 1, total: 3 });
  });
});
