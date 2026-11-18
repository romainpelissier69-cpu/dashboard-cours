import { describe, expect, it } from 'vitest';
import { makeData, makeDeadline, makeFiche, makeSubject, makeTeacher } from '../../test/fixtures';
import { buildChatContext, CONTEXT_FICHE_LIMIT } from './chatContext';

describe('buildChatContext', () => {
  it('lists the ids Claude must reuse', () => {
    const data = makeData({
      subjects: [makeSubject({ teacherId: 'prof-histoire' }), makeSubject({ id: 'maths', name: 'Maths', coef: 16 })],
      teachers: [makeTeacher()],
      fiches: [makeFiche({ courseDate: '2026-11-10' }), makeFiche({ id: 'fiche-2', title: 'Chine', status: 'maitrise' })],
      deadlines: [
        makeDeadline({ id: 'passe', date: '2026-11-01' }),
        makeDeadline({ date: '2026-12-05', ficheIds: ['fiche-1'] }),
        makeDeadline({ id: 'compo', subjectId: 'maths', title: 'Compo', date: '2027-02-01' }),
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
      '- ds-1 : DS n°2 (histoire, 2026-12-05, fiches : fiche-1)',
      '- compo : Compo (maths, 2027-02-01, toutes les fiches de la matière)',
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
