import { describe, expect, it } from 'vitest';
import { makeDeadline, makeFiche } from '../test/fixtures';
import { deadlineReadiness, greetingFor, homeStats, statusBreakdown } from './stats';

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

describe('deadlineReadiness', () => {
  const today = '2026-11-24';
  const fiches = [
    makeFiche({ id: 'f1', subjectId: 's1', status: 'maitrise' }),
    makeFiche({ id: 'f2', subjectId: 's1', status: 'moyen' }),
    makeFiche({ id: 'f3', subjectId: 's1', status: 'maitrise' }),
    makeFiche({ id: 'f4', subjectId: 's2', status: 'maitrise' }),
  ];
  const data = { deadlines: [], fiches, chapters: [] };

  it('counts the mastered fiches of an explicit scope', () => {
    expect(deadlineReadiness(makeDeadline({ subjectId: 's1', ficheIds: ['f1', 'f2'] }), data, today)).toEqual({ mastered: 1, total: 2, ratio: 0.5, unit: 'fiche' });
  });

  it('uses every fiche of the subject for an evaluation without program', () => {
    expect(deadlineReadiness(makeDeadline({ type: 'evaluation', subjectId: 's1', ficheIds: [] }), data, today)).toMatchObject({ mastered: 2, total: 3 });
  });

  it('counts the mastered chapters of a program', () => {
    const chapters = [
      { id: 'ch3', subjectId: 's1', title: 'Suites', contentMd: '', status: 'maitrise' as const },
      { id: 'ch4', subjectId: 's1', title: 'Dérivation', contentMd: '', status: 'moyen' as const },
      { id: 'ch5', subjectId: 's1', title: 'Hors programme', contentMd: '', status: 'maitrise' as const },
    ];
    expect(deadlineReadiness(makeDeadline({ subjectId: 's1', chapterIds: ['ch3', 'ch4'] }), { ...data, chapters }, today)).toEqual({
      mastered: 1,
      total: 2,
      ratio: 0.5,
      unit: 'chapitre',
    });
  });

  it('is zero without any fiche', () => {
    expect(deadlineReadiness(makeDeadline({ subjectId: 's9', ficheIds: [] }), data, today)).toEqual({ mastered: 0, total: 0, ratio: 0, unit: 'fiche' });
  });
});

describe('statusBreakdown', () => {
  it('counts fiches by status', () => {
    expect(
      statusBreakdown([makeFiche({ id: 'a', status: 'a_revoir' }), makeFiche({ id: 'b', status: 'a_revoir' }), makeFiche({ id: 'c', status: 'maitrise' })]),
    ).toEqual({ a_revoir: 2, moyen: 0, maitrise: 1, total: 3 });
  });
});
