import { describe, expect, it } from 'vitest';
import type { Chapter, RevisionTask } from '../../lib/schemas';
import { makeData, makeDeadline, makeSubject } from '../../test/fixtures';
import { buildActivityReport, buildCoachRequest, describePreparation } from './coach';

const TODAY = '2026-11-25';
const chapter = (n: number, overrides: Partial<Chapter> = {}): Chapter => ({
  id: `ch${n}`,
  subjectId: 'maths',
  number: n,
  title: ({ 2: 'Vecteurs', 3: 'Limites', 4: 'Dérivation' } as Record<number, string>)[n] ?? 'Autre',
  contentMd: '',
  status: 'a_revoir',
  ...overrides,
});
const task = (id: string, date: string, overrides: Partial<RevisionTask> = {}): RevisionTask => ({
  id,
  deadlineId: 'ds-2',
  chapterId: 'ch3',
  date,
  start: '18:00',
  end: '18:45',
  pass: 1,
  done: false,
  ...overrides,
});

const data = makeData({
  subjects: [makeSubject({ id: 'maths', name: 'Maths' })],
  chapters: [chapter(3, { lastReviewedAt: '2026-11-24', status: 'maitrise' }), chapter(4), chapter(2, { lastReviewedAt: '2026-10-01' })],
  deadlines: [makeDeadline({ id: 'ds-2', subjectId: 'maths', title: 'DS 2', date: '2026-11-30', chapterIds: ['ch3', 'ch4'] })],
  revisionTasks: [
    task('done', '2026-11-24', { done: true }),
    task('missed', '2026-11-23', { chapterId: 'ch4' }),
    task('next', '2026-11-27', { chapterId: 'ch4', pass: 2 }),
    task('old', '2026-10-01', { done: true }),
  ],
  journal: [
    { id: 'journal-2026-11-24', date: '2026-11-24', text: 'Cours sur les limites,\n  pas tout compris.' },
    { id: 'journal-2026-11-20', date: '2026-11-20', text: '  ' },
  ],
});

describe('activity report for Claude', () => {
  it('sums up the last two weeks, what to catch up, stale chapters, preparation, plan and evening notes', () => {
    expect(buildActivityReport(data, TODAY, '12:00')).toEqual([
      'Mes révisions des 14 derniers jours :',
      '- 1 séance faite (45 min), 1 manquée',
      '- Maths : 1 faite (45 min), 1 manquée',
      '',
      'Séances manquées à rattraper :',
      '- lun. 23 nov. 18:00 : Ch4 – Dérivation (1re passe, pour « DS 2 »)',
      '',
      'Chapitres jamais révisés ou pas depuis 14 jours :',
      '- ch2 : Ch2 – Vecteurs (Maths, à revoir, dernière révision le 2026-10-01)',
      '- ch4 : Ch4 – Dérivation (Maths, à revoir, jamais révisé)',
      '',
      'Préparation des prochaines échéances :',
      '- DS « DS 2 » (Maths), J-5 (2026-11-30) : programme Ch3 – Limites, Ch4 – Dérivation ; 1/2 chapitres maîtrisés ; 2/4 séances faites',
      '',
      'Mon planning des 7 prochains jours :',
      '- ven. 27 nov. : 18:00–18:45 Ch4 – Dérivation',
      '',
      'Mes derniers bilans du soir :',
      '- 2026-11-24 : Cours sur les limites, pas tout compris.',
    ]);
  });

  it('says so when nothing happened', () => {
    expect(buildActivityReport(makeData(), TODAY)).toEqual([
      'Mes révisions des 14 derniers jours :',
      '- aucune séance prévue sur cette période',
      '',
      'Mon planning des 7 prochains jours :',
      '- aucune séance prévue',
    ]);
  });

  it('describes the preparation of a deadline planned with fiches', () => {
    const plain = makeData({ subjects: [makeSubject()], deadlines: [makeDeadline({ date: '2026-11-26' })] });
    expect(describePreparation(plain.deadlines[0], plain, TODAY)).toBe(
      'DS « DS n°2 » (Histoire), demain (2026-11-26) : toutes les fiches de la matière ; 0/0 fiche maîtrisée ; 0/0 séance faite',
    );
  });

  it('builds the whole request: ids, activity, then the question', () => {
    const request = buildCoachRequest('prochain-ds', data, TODAY, '12:00');
    expect(request.startsWith('Contexte de mon Dashboard Cours')).toBe(true);
    expect(request).toContain('Chapitres (chapterId), dans l’ordre de l’année :');
    expect(request).toContain('Séances manquées à rattraper :');
    expect(request.trimEnd().split('\n').slice(-3)[0]).toBe(
      'Aide-moi à préparer « DS 2 » (2026-11-30) : priorités selon mes statuts, points du cours à revoir,',
    );
    expect(buildCoachRequest('ce-soir', data, TODAY)).toContain('dis-moi quoi réviser ce soir');
  });
});
