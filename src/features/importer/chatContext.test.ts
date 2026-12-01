import { describe, expect, it } from 'vitest';
import { makeChapter, makeData, makeDeadline, makeFiche, makeSubject, makeTeacher } from '../../test/fixtures';
import { buildChatContext, CONTEXT_FICHE_LIMIT } from './chatContext';

describe('buildChatContext — mastery levels (P2-M19)', () => {
  it('gives the kind of each subject and the level of each chapter next to its status, line by line', () => {
    const data = makeData({
      subjects: [makeSubject({ id: 'maths', name: 'Maths', coef: 16, kind: 'scientifique' }), makeSubject({ kind: 'litteraire' }), makeSubject({ id: 'eps', name: 'EPS', coef: 2 })],
      chapters: [
        makeChapter({ id: 'm1', subjectId: 'maths', number: 1, title: 'Suites', status: 'maitrise' }),
        makeChapter({ id: 'm2', subjectId: 'maths', number: 2, title: 'Limites', level: 3, status: 'moyen', contentMd: 'Cours' }),
        makeChapter({ id: 'h1', subjectId: 'histoire', number: 1, title: 'Guerre froide', level: 4 }),
        makeChapter({ id: 'e1', subjectId: 'eps', number: 1, title: 'Endurance', level: 2 }),
        makeChapter({ id: 'm3', subjectId: 'maths', number: 3, title: 'Dérivation' }),
      ],
      fiches: [makeFiche({ id: 'f1', subjectId: 'maths', chapterId: 'm1', status: 'maitrise' })],
    });
    const lines = buildChatContext(data, '2026-12-01').split('\n');
    expect(lines.filter((line) => /^- (histoire|maths|eps) :/.test(line))).toEqual([
      '- eps : EPS (coef. 2)',
      '- histoire : Histoire (coef. 3, littéraire)',
      '- maths : Maths (coef. 16, scientifique)',
    ]);
    const start = lines.indexOf('Chapitres (chapterId), dans l’ordre de l’année :');
    expect(lines.slice(start + 1, lines.indexOf('', start))).toEqual([
      '- e1 : Ch1 – Endurance (eps, à revoir, niveau 2, cours à rédiger, 0 fiche)',
      '- h1 : Ch1 – Guerre froide (histoire, à revoir, niveau 4 – Excellent (forme et contenu excellents), cours à rédiger, 0 fiche)',
      '- m1 : Ch1 – Suites (maths, maîtrisée, niveau 1 – Cours appris (automatique), cours à rédiger, 1 fiche)',
      '- m2 : Ch2 – Limites (maths, moyen, niveau 3 – Approfondissement, cours rédigé, 0 fiche)',
      '- m3 : Ch3 – Dérivation (maths, à revoir, niveau non évalué, cours à rédiger, 0 fiche)',
    ]);
  });
});

describe('buildChatContext', () => {
  it('lists the ids Claude must reuse', () => {
    const data = makeData({
      subjects: [makeSubject({ teacherId: 'prof-histoire' }), makeSubject({ id: 'maths', name: 'Maths', coef: 16 })],
      teachers: [makeTeacher()],
      fiches: [makeFiche({ courseDate: '2026-11-10' }), makeFiche({ id: 'fiche-2', title: 'Chine', status: 'maitrise' })],
      deadlines: [
        makeDeadline({ id: 'passe', date: '2026-11-01' }),
        makeDeadline({ date: '2026-12-05', ficheIds: ['fiche-1'] }),
        makeDeadline({ id: 'compo', subjectId: 'maths', title: 'Compo', date: '2027-02-01', type: 'evaluation' }),
      ],
    });
    expect(buildChatContext(data, '2026-11-18').split('\n')).toEqual([
      'Contexte de mon Dashboard Cours (format "dashboard-import", version 1) au 2026-11-18.',
      'Réutilise exactement ces identifiants ("id") pour mettre à jour un élément existant ou pour y faire référence.',
      '',
      'Matières (subjectId) :',
      '- histoire : Histoire (coef. 3), prof : prof-histoire',
      '- maths : Maths (coef. 16)',
      '',
      'Profils de profs :',
      '- prof-histoire : M. Martin (Histoire, mis à jour le 2026-11-17)',
      '',
      'Fiches (les plus récentes d’abord) :',
      '- fiche-2 : Chine (histoire, cours du 2026-11-17, maîtrisée)',
      '- fiche-1 : Asie-Pacifique (histoire, cours du 2026-11-10, à revoir)',
      '',
      'Échéances à venir :',
      '- ds-1 : DS n°2 (DS, histoire, 2026-12-05, fiches : fiche-1)',
      '- compo : Compo (Évaluation, maths, 2027-02-01, toutes les fiches de la matière)',
    ]);
  });

  it('says when there is nothing yet and limits the number of fiches', () => {
    expect(buildChatContext(makeData(), '2026-11-18')).toContain('Matières (subjectId) :\n- (aucune)');
    const many = makeData({
      fiches: Array.from({ length: CONTEXT_FICHE_LIMIT + 5 }, (_, i) => makeFiche({ id: `f${i}` })),
    });
    expect(buildChatContext(many, '2026-11-18')).toContain('- … et 5 fiches plus anciennes');
  });
});
