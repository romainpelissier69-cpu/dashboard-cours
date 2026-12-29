import { describe, expect, it } from 'vitest';
import { makeCard, makeChapter, makeCopy, makeData, makeDeadline, makeFiche, makeStudentProfile, makeSubject, makeTeacher } from '../../test/fixtures';
import { buildChatContext, CONTEXT_FICHE_LIMIT } from './chatContext';

describe('buildChatContext — mastery levels (P2-M19)', () => {
  it('gives the kind of each subject and the level alone of each chapter (P2-M27: no status), line by line', () => {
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
      '- e1 : Ch1 – Endurance (eps, niveau 2, cours à rédiger, 0 fiche)',
      '- h1 : Ch1 – Guerre froide (histoire, niveau 4 – Excellent (forme et contenu excellents), cours à rédiger, 0 fiche)',
      '- m1 : Ch1 – Suites (maths, niveau 1 – Cours appris (automatique), cours à rédiger, 1 fiche)',
      '- m2 : Ch2 – Limites (maths, niveau 3 – Approfondissement, cours rédigé, 0 fiche)',
      '- m3 : Ch3 – Dérivation (maths, niveau non évalué, cours à rédiger, 0 fiche)',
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

  it('gives how many flashcards each fiche has, never the cards themselves (P2-M28)', () => {
    const cards = [
      ...Array.from({ length: 12 }, (_, i) => makeCard({ id: `c${i}`, ficheId: 'japon', front: 'Question secrète', suspended: i === 0 })),
      makeCard({ id: 'seule', ficheId: 'chine' }),
      makeCard({ id: 'du-chapitre', ficheId: undefined, chapterId: 'ch1' }),
    ];
    const data = makeData({
      subjects: [makeSubject()],
      chapters: [makeChapter({ id: 'ch1' })],
      fiches: [makeFiche({ id: 'japon', title: 'Japon', chapterId: 'ch1' }), makeFiche({ id: 'chine', title: 'Chine' }), makeFiche({ id: 'inde', title: 'Inde' })],
      cards,
    });
    const context = buildChatContext(data, '2026-11-18');
    expect(context.split('\n').filter((line) => /^- (japon|chine|inde) :/.test(line))).toEqual([
      '- chine : Chine (histoire, cours du 2026-11-17, à revoir, 1 carte)',
      '- inde : Inde (histoire, cours du 2026-11-17, à revoir)',
      '- japon : Japon (histoire, cours du 2026-11-17, à revoir, chapitre : ch1, 12 cartes)',
    ]);
    expect(context).not.toContain('Question secrète');
    // Short whatever their number: 14 cards take a few words.
    expect(context.length - buildChatContext({ ...data, cards: [] }, '2026-11-18').length).toBeLessThan(30);
  });

  it('says when there is nothing yet and limits the number of fiches', () => {
    expect(buildChatContext(makeData(), '2026-11-18')).toContain('Matières (subjectId) :\n- (aucune)');
    const many = makeData({
      fiches: Array.from({ length: CONTEXT_FICHE_LIMIT + 5 }, (_, i) => makeFiche({ id: `f${i}` })),
    });
    expect(buildChatContext(many, '2026-11-18')).toContain('- … et 5 fiches plus anciennes');
  });
});

describe('buildChatContext — profile and copies (P2-M23)', () => {
  it('gives the profile and each copy as text, never a file name or path', () => {
    const data = makeData({
      subjects: [makeSubject()],
      studentProfiles: [makeStudentProfile({ strengths: ['Introduction', 'Dates'], weaknesses: [] })],
      copies: [
        makeCopy({
          grade: { value: 13.5, outOf: 20 },
          coef: 2,
          deadlineId: 'ds-1',
          analysisMd: '## Croquis\n- légende en vrac',
          files: [{ path: 'c-1/p1.jpg', name: 'IMG_0001.jpg', type: 'image/jpeg', size: 400_000 }],
        }),
        makeCopy({ id: 'ref', kind: 'reference', title: 'Copie à 19', date: '2026-11-20' }),
      ],
    });
    const text = buildChatContext(data, '2026-12-01');
    expect(text).not.toContain('IMG_0001');
    expect(text).not.toContain('c-1/p1.jpg');
    const lines = text.split('\n');
    const start = lines.indexOf('Mon profil par matière (studentProfiles, un seul par matière) :');
    expect(lines.slice(start, start + 11)).toEqual([
      'Mon profil par matière (studentProfiles, un seul par matière) :',
      '- profil-histoire (Histoire, mis à jour le 2026-12-01)',
      '  points forts : Introduction ; Dates',
      '  points faibles : (aucun)',
      '',
      'Copies (copies ; les fichiers restent dans l’app, tu ne les vois pas), les plus récentes d’abord :',
      '- copie-1 : DS n°2 (Copie, histoire, 2026-11-24, note 13,5/20, coef. 2, échéance : ds-1, 1 fichier)',
      '  analyse : ## Croquis - légende en vrac',
      '- ref : Copie à 19 (Copie de référence, histoire, 2026-11-20, pas de note, 0 fichier)',
      '  analyse : (à écrire)',
      '',
    ]);
  });
});
