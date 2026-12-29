import { describe, expect, it } from 'vitest';
import { makeDeadline, makeFiche } from '../test/fixtures';
import { deadlineReadiness, greetingFor, homeStats, readinessText, statusBreakdown } from './stats';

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
  const data = { deadlines: [], fiches, chapters: [], subjects: [{ id: 's1', kind: 'scientifique' as const }] };

  it('counts the mastered fiches of an explicit scope', () => {
    expect(deadlineReadiness(makeDeadline({ subjectId: 's1', ficheIds: ['f1', 'f2'] }), data, today)).toEqual({ ready: 1, total: 2, ratio: 0.5, unit: 'fiche' });
  });

  it('uses every fiche of the subject for an evaluation without program', () => {
    expect(deadlineReadiness(makeDeadline({ type: 'evaluation', subjectId: 's1', ficheIds: [] }), data, today)).toMatchObject({ ready: 2, total: 3 });
  });

  it('counts the chapters of a program from level 3, whatever their old status', () => {
    const base = { subjectId: 's1', contentMd: '', status: 'maitrise' as const };
    const chapters = [
      { ...base, id: 'ch1', title: 'Récurrence', level: 4 as const },
      { ...base, id: 'ch2', title: 'Suites', level: 3 as const, status: 'a_revoir' as const },
      { ...base, id: 'ch3', title: 'Limites', level: 2 as const },
      { ...base, id: 'ch4', title: 'Dérivation' },
      { ...base, id: 'ch5', title: 'Hors programme', level: 4 as const },
    ];
    const readiness = deadlineReadiness(makeDeadline({ subjectId: 's1', chapterIds: ['ch1', 'ch2', 'ch3', 'ch4'] }), { ...data, chapters }, today);
    expect(readinessText(readiness)).toBe('2 chapitres sur 4 au niveau 3 ou plus');
    expect(readiness).toEqual({
      ready: 2,
      total: 4,
      ratio: 0.5,
      unit: 'chapitre',
    });
  });

  it('words the preparation', () => {
    expect(readinessText({ ready: 1, total: 7, ratio: 1 / 7, unit: 'chapitre' })).toBe('1 chapitre sur 7 au niveau 3 ou plus');
    expect(readinessText({ ready: 0, total: 3, ratio: 0, unit: 'fiche' })).toBe('0 fiche sur 3 maîtrisée');
    expect(readinessText({ ready: 2, total: 3, ratio: 2 / 3, unit: 'fiche' })).toBe('2 fiches sur 3 maîtrisées');
  });

  it('is zero without any fiche', () => {
    expect(deadlineReadiness(makeDeadline({ subjectId: 's9', ficheIds: [] }), data, today)).toEqual({ ready: 0, total: 0, ratio: 0, unit: 'fiche' });
  });
});

describe('statusBreakdown', () => {
  it('counts fiches by status', () => {
    expect(
      statusBreakdown([makeFiche({ id: 'a', status: 'a_revoir' }), makeFiche({ id: 'b', status: 'a_revoir' }), makeFiche({ id: 'c', status: 'maitrise' })]),
    ).toEqual({ a_revoir: 2, moyen: 0, maitrise: 1, total: 3 });
  });
});
