import { describe, expect, it } from 'vitest';
import type { CardReview, Chapter } from '../../lib/schemas';
import { makeCard, makeData, makeDeadline, makeFiche, makeSession, makeSubject } from '../../test/fixtures';
import { buildActivityReport, buildCoachRequest, cardsReport, COACH_QUESTIONS, describePreparation, practiceReport, timedReport, type CoachQuestion } from './coach';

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

const data = makeData({
  subjects: [makeSubject({ id: 'maths', name: 'Maths' })],
  chapters: [
    chapter(3, { lastReviewedAt: '2026-11-24', reviewedOn: ['2026-11-20', '2026-11-24'], status: 'maitrise' }),
    chapter(4),
    chapter(2, { lastReviewedAt: '2026-10-01', reviewedOn: ['2026-10-01'] }),
  ],
  fiches: [makeFiche({ id: 'f1', subjectId: 'maths', title: 'Suites', lastReviewedAt: TODAY, reviewedOn: [TODAY] })],
  deadlines: [makeDeadline({ id: 'ds-2', subjectId: 'maths', title: 'DS 2', date: '2026-11-30', chapterIds: ['ch3', 'ch4'] })],
  studySessions: [
    makeSession({ id: 's1', date: TODAY, start: '17:10', durationMin: 45, subjectId: 'maths', chapterId: 'ch3', type: 'exercices' }),
    makeSession({ id: 's2', date: '2026-11-24', start: '18:00', durationMin: 30, subjectId: 'maths', ficheId: 'f1', type: 'fiche' }),
    makeSession({ id: 's3', date: '2026-11-20', start: '18:00', durationMin: 50, subjectId: 'maths', chapterId: 'ch3', type: 'cours' }),
    // Older than two weeks: left out of the totals.
    makeSession({ id: 's4', date: '2026-11-01', durationMin: 90, subjectId: 'maths', type: 'cours' }),
  ],
  journal: [
    { id: 'journal-2026-11-24', date: '2026-11-24', text: 'Cours sur les limites,\n  pas tout compris.' },
    { id: 'journal-2026-11-20', date: '2026-11-20', text: '  ' },
  ],
});

describe('flashcards in the report for Claude (P2-M28)', () => {
  const card = (id: string, ficheId: string, review?: Partial<CardReview>, suspended?: true) =>
    makeCard({ id, ficheId, ...(review && { review: { step: 1, dueOn: TODAY, lastOn: TODAY, count: 1, lapses: 0, ...review } }), ...(suspended && { suspended }) });
  const fiches = ['Suites', 'Limites', 'Vecteurs', 'Dérivation'].map((title, i) => makeFiche({ id: `f${i + 1}`, title }));

  it('takes two lines: seen and known over the last two weeks, and the fiches missed the most', () => {
    const cards = [
      card('a', 'f1', { step: 3 }),
      card('b', 'f1', { step: 0, lapses: 4 }),
      card('c', 'f2', { step: 1, lapses: 2, lastOn: '2026-11-11' }),
      card('d', 'f3', { step: 2, lapses: 1, lastOn: '2026-11-10' }),
      card('e', 'f3'),
      card('f', 'f4', { step: 0, lapses: 9 }, true),
    ];
    expect(cardsReport({ cards, fiches }, TODAY)).toEqual([
      '- flashcards : 3 cartes vues, dont 2 sues (67 %)',
      '- fiches aux cartes les plus ratées : f1 : Suites (4 fois) ; f2 : Limites (2 fois) ; f3 : Vecteurs (1 fois)',
    ]);
    const report = buildActivityReport(makeData({ ...data, cards }), TODAY);
    expect(report.slice(0, report.indexOf(''))).toContain('- flashcards : 3 cartes vues, dont 2 sues (67 %)');
  });

  it('says so when none was seen, and nothing at all without any card', () => {
    expect(cardsReport({ cards: [card('a', 'f1'), card('b', 'f1')], fiches }, TODAY)).toEqual(['- flashcards : aucune carte vue (2 cartes en tout)']);
    expect(cardsReport({ cards: [card('a', 'f1', { step: 0 })], fiches }, TODAY)).toEqual(['- flashcards : 1 carte vue, dont 0 sue (0 %)']);
    expect(cardsReport({ cards: [], fiches }, TODAY)).toEqual([]);
    expect(buildActivityReport(data, TODAY).join('\n')).not.toMatch(/flashcard|carte/);
  });
});

describe('mastery levels in the report for Claude (P2-M19)', () => {
  const rated = makeData({
    subjects: [makeSubject({ id: 'maths', name: 'Maths', kind: 'scientifique' }), makeSubject({ id: 'histoire', name: 'Histoire-Géo', kind: 'litteraire' })],
    chapters: [
      chapter(3, { level: 3, status: 'moyen', reviewedOn: ['2026-11-24'], lastReviewedAt: '2026-11-24' }),
      chapter(4, { lastReviewedAt: '2026-11-24', reviewedOn: ['2026-11-24'] }),
      { id: 'h1', subjectId: 'histoire', number: 1, title: 'Guerre froide', contentMd: '', status: 'a_revoir', level: 2, lastReviewedAt: '2026-11-24', reviewedOn: ['2026-11-24'] },
    ],
    fiches: [makeFiche({ id: 'f4', subjectId: 'maths', chapterId: 'ch4', status: 'maitrise' })],
    deadlines: [makeDeadline({ id: 'ds-2', subjectId: 'maths', title: 'DS 2', date: '2026-11-30', chapterIds: ['ch3', 'ch4'] })],
    studySessions: [
      makeSession({ id: 'p1', date: '2026-11-20', start: '18:45', durationMin: 90, subjectId: 'histoire', chapterId: 'h1', type: 'entrainement', level: 3, note: 'Forme bien (plan net),\n  contenu moyen.' }),
      makeSession({ id: 'p2', date: '2026-11-24', start: '17:10', durationMin: 120, subjectId: 'histoire', chapterId: 'h1', type: 'entrainement' }),
      makeSession({ id: 'p3', date: '2026-11-26', start: '17:10', durationMin: 60, subjectId: 'histoire', type: 'entrainement', level: 4 }),
      makeSession({ id: 'c1', date: '2026-11-24', start: '09:00', durationMin: 30, subjectId: 'maths', chapterId: 'ch3', type: 'cours' }),
    ],
  });

  it('words the level alone (P2-M27: no status) of each chapter of the program, with the derived level 1 marked automatic', () => {
    const lines = buildActivityReport(rated, TODAY);
    const start = lines.indexOf('Programme des prochains DS :');
    expect(lines.slice(start, start + 4)).toEqual([
      'Programme des prochains DS :',
      '- DS « DS 2 » (Maths), J-5 (2026-11-30) :',
      '  - ch3 : Ch3 – Limites (niveau 3 – Approfondissement, révisé 1 fois, dernière révision le 2026-11-24)',
      '  - ch4 : Ch4 – Dérivation (niveau 1 – Cours appris (automatique), révisé 1 fois, dernière révision le 2026-11-24)',
    ]);
  });

  it('lists the latest practice exams with level and note, a deleted target left out, never a time of day', () => {
    const lines = buildActivityReport(rated, TODAY);
    const start = lines.indexOf('Mes derniers entraînements (sujets faits) :');
    expect(lines.slice(start, lines.indexOf('', start))).toEqual([
      'Mes derniers entraînements (sujets faits) :',
      '- 2026-11-24 : Histoire-Géo (Ch1 – Guerre froide), 2 h, pas noté',
      '- 2026-11-20 : Histoire-Géo (Ch1 – Guerre froide), 1 h 30, niveau 3 – Bien (forme bien, contenu bien à moyen), note : « Forme bien (plan net), contenu moyen. »',
    ]);
    expect(lines.join('\n')).not.toMatch(/18:45|17:10|09:00/);
  });

  it('shortens a long note, keeps only the five latest exams and says nothing without any', () => {
    const long = makeData({
      subjects: [makeSubject({ kind: 'litteraire' })],
      studySessions: Array.from({ length: 7 }, (_, n) =>
        makeSession({ id: `e${n}`, date: `2026-11-${String(10 + n).padStart(2, '0')}`, type: 'entrainement', level: 2, note: n === 6 ? 'x'.repeat(500) : undefined }),
      ),
    });
    const lines = practiceReport(long, TODAY);
    expect(lines).toHaveLength(6);
    expect(lines[1]).toContain(`note : « ${'x'.repeat(299)}… »`);
    expect(lines[5]).toContain('2026-11-12');
    expect(practiceReport(makeData(), TODAY)).toEqual([]);
    expect(buildActivityReport(makeData(), TODAY).join('\n')).not.toContain('entraînements');
  });
});

describe('activity report for Claude', () => {
  it('sums up the checks of the last two weeks, the program of the next DS, stale chapters, preparation and evening notes', () => {
    expect(buildActivityReport(data, TODAY)).toEqual([
      'Mes révisions des 14 derniers jours :',
      '- 3 coches sur 2 éléments (1 fiche, 1 chapitre)',
      '- Maths : 3 coches (1 fiche, 1 chapitre)',
      '- cochées aujourd’hui : Suites',
      '',
      'Mon temps chronométré des 14 derniers jours :',
      '- 2 h 05 sur 3 jours (3 sessions)',
      '- par matière : Maths 2 h 05',
      '- par type : cours 50 min, exercices 45 min, fiche 30 min',
      '- cette semaine : 1 h 15 (semaine dernière : 50 min)',
      '- aujourd’hui : 45 min',
      '- fiches et chapitres les plus travaillés : ch3 : Ch3 – Limites (1 h 35) ; f1 : Suites (30 min)',
      '',
      'Programme des prochains DS :',
      '- DS « DS 2 » (Maths), J-5 (2026-11-30) :',
      '  - ch3 : Ch3 – Limites (niveau non évalué, révisé 2 fois, dernière révision le 2026-11-24)',
      '  - ch4 : Ch4 – Dérivation (niveau non évalué, jamais révisé)',
      '',
      'Chapitres jamais révisés ou pas depuis 14 jours :',
      '- ch2 : Ch2 – Vecteurs (Maths, niveau non évalué, dernière révision le 2026-10-01)',
      '- ch4 : Ch4 – Dérivation (Maths, niveau non évalué, jamais révisé)',
      '',
      'Préparation des prochaines échéances :',
      '- DS « DS 2 » (Maths), J-5 (2026-11-30) : programme Ch3 – Limites, Ch4 – Dérivation ; 0/2 chapitres au niveau 3 ou plus ; 1/2 chapitres révisés au moins une fois',
      '',
      'Mes derniers bilans du soir :',
      '- 2026-11-24 : Cours sur les limites, pas tout compris.',
    ]);
  });

  it('says so when nothing was checked', () => {
    expect(buildActivityReport(makeData(), TODAY)).toEqual([
      'Mes révisions des 14 derniers jours :',
      '- aucune fiche ni aucun chapitre coché sur cette période',
      '',
      'Mon temps chronométré des 14 derniers jours :',
      '- aucun temps chronométré sur cette période',
    ]);
  });

  it('sums the timed work per subject, leaves out the future and names a deleted fiche by nothing', () => {
    const timed = makeData({
      subjects: [makeSubject({ id: 'maths', name: 'Maths' }), makeSubject()],
      studySessions: [
        makeSession({ id: 'a', date: TODAY, durationMin: 20, subjectId: 'histoire', ficheId: 'gone', type: 'entrainement' }),
        makeSession({ id: 'b', date: '2026-11-23', durationMin: 70, subjectId: 'maths', type: 'exercices' }),
        makeSession({ id: 'c', date: '2026-11-26', durationMin: 30, subjectId: 'maths', type: 'cours' }),
      ],
    });
    expect(timedReport(timed, TODAY)).toEqual([
      'Mon temps chronométré des 14 derniers jours :',
      '- 1 h 30 sur 2 jours (2 sessions)',
      '- par matière : Maths 1 h 10, Histoire 20 min',
      '- par type : exercices 1 h 10, entraînement 20 min',
      '- cette semaine : 1 h 30 (semaine dernière : 0 min)',
      '- aujourd’hui : 20 min',
    ]);
  });

  it('counts a check once per day, per subject, and ignores the days older than two weeks', () => {
    const many = makeData({
      subjects: [makeSubject({ id: 'maths', name: 'Maths' }), makeSubject({ id: 'histoire', name: 'Histoire' })],
      fiches: [
        makeFiche({ id: 'a', subjectId: 'maths', reviewedOn: ['2026-11-01', '2026-11-12', '2026-11-25'], lastReviewedAt: '2026-11-25' }),
        makeFiche({ id: 'b', subjectId: 'histoire', title: 'Chine', reviewedOn: ['2026-11-24'], lastReviewedAt: '2026-11-24' }),
        // A date from before P2-M17 (no list) counts as one check.
        makeFiche({ id: 'c', subjectId: 'histoire', title: 'Japon', lastReviewedAt: '2026-11-20' }),
      ],
    });
    expect(buildActivityReport(many, TODAY).slice(0, 4)).toEqual([
      'Mes révisions des 14 derniers jours :',
      '- 4 coches sur 3 éléments (3 fiches, 0 chapitre)',
      '- Histoire : 2 coches (2 fiches, 0 chapitre)',
      '- Maths : 2 coches (1 fiche, 0 chapitre)',
    ]);
  });

  it('says what the automatic program of a DS holds or that nothing is new, and leaves small evaluations out of the program', () => {
    const lines = buildActivityReport(
      makeData({
        subjects: [makeSubject()],
        deadlines: [
          makeDeadline({ id: 'ds', title: 'DS libre', date: '2026-11-27' }),
          makeDeadline({ id: 'qcm', title: 'QCM', type: 'autre', date: '2026-11-26', ficheIds: ['x'] }),
        ],
      }),
      TODAY,
    );
    const start = lines.indexOf('Programme des prochains DS :');
    const section = lines.slice(start, lines.indexOf('', start));
    expect(section).toEqual(['Programme des prochains DS :', '- DS « DS libre » (Histoire), J-2 (2026-11-27) : pas encore de fiche pour ce DS. Il se remplira tout seul.']);
  });

  it('describes the preparation of a deadline planned with fiches', () => {
    const plain = makeData({ subjects: [makeSubject()], deadlines: [makeDeadline({ type: 'evaluation', date: '2026-11-26' })] });
    expect(describePreparation(plain.deadlines[0], plain, TODAY)).toBe(
      'Évaluation « DS n°2 » (Histoire), demain (2026-11-26) : toutes les fiches de la matière ; 0/0 fiche maîtrisée ; 0/0 fiche révisée au moins une fois',
    );
    const listed = makeData({
      subjects: [makeSubject()],
      fiches: [makeFiche({ id: 'a', status: 'maitrise', reviewedOn: ['2026-11-20'] }), makeFiche({ id: 'b' }), makeFiche({ id: 'c' })],
      deadlines: [makeDeadline({ date: '2026-11-25', ficheIds: ['a', 'b'] })],
    });
    expect(describePreparation(listed.deadlines[0], listed, TODAY)).toBe(
      "DS « DS n°2 » (Histoire), aujourd'hui (2026-11-25) : 2 fiches au programme ; 1/2 fiches maîtrisées ; 1/2 fiches révisées au moins une fois",
    );
  });

  it('describes the preparation of an automatic program with its rule', () => {
    const auto = makeData({
      subjects: [makeSubject({ id: 'maths', name: 'Maths' })],
      chapters: [chapter(2, { startDate: '2026-10-01' }), chapter(3, { startDate: '2026-11-20', status: 'maitrise' })],
      deadlines: [
        makeDeadline({ id: 'old', subjectId: 'maths', date: '2026-11-10' }),
        makeDeadline({ id: 'ds', subjectId: 'maths', date: '2026-11-30' }),
        makeDeadline({ id: 'later', subjectId: 'maths', date: '2026-12-20' }),
      ],
    });
    expect(describePreparation(auto.deadlines[1], auto, TODAY)).toBe(
      'DS « DS n°2 » (Maths), J-5 (2026-11-30) : programme automatique (chapitres depuis le DS du 10 novembre) : Ch3 – Limites ; 0/1 chapitre au niveau 3 ou plus ; 0/1 chapitre révisé au moins une fois',
    );
    expect(describePreparation(auto.deadlines[2], auto, TODAY)).toBe(
      'DS « DS n°2 » (Maths), J-25 (2026-12-20) : programme automatique (chapitres depuis le DS du 30 novembre) : pas encore de nouveau chapitre pour ce DS. Il se remplira tout seul.',
    );
  });

  it('builds the whole request: ids, activity, then the question', () => {
    const request = buildCoachRequest('prochain-ds', data, TODAY);
    expect(request.startsWith('Contexte de mon Dashboard Cours')).toBe(true);
    expect(request).toContain('Chapitres (chapterId), dans l’ordre de l’année :');
    expect(request).toContain('Programme des prochains DS :');
    expect(request.trimEnd().split('\n').slice(-3)[0]).toBe(
      'Aide-moi à préparer « DS 2 » (2026-11-30) : priorités selon mes niveaux et mes statuts de fiches, points du cours à revoir,',
    );
    expect(buildCoachRequest('ce-soir', data, TODAY)).toContain('dis-moi quelles fiches ou quels chapitres cocher ce soir');
  });

  it('writes the three questions line by line, without sessions, hours or planning', () => {
    const lastLines = (kind: CoachQuestion) => buildCoachRequest(kind, data, TODAY).trimEnd().split('\n').slice(-3);
    expect(lastLines('ce-soir')).toEqual([
      'Avec ce contexte, dis-moi quelles fiches ou quels chapitres cocher ce soir et dans quel ordre, sans horaires,',
      'en tenant compte du programme de mes prochains DS et de ce que j’ai déjà révisé. Donne-moi 3 questions ou exercices courts pour vérifier.',
      'Si le statut d’une fiche sans cartes devrait changer, propose-le à la fin dans un bloc json d’import ; sinon, pas de bloc. Le niveau d’un chapitre, c’est moi qui le règle dans l’app.',
    ]);
    expect(lastLines('semaine')).toEqual([
      'Fais le bilan de ma semaine de révision : ce qui va, ce qui coince (fiches pas cochées, chapitres jamais revus avant',
      'une échéance, matières délaissées, temps chronométré mal réparti) et 3 conseils concrets pour la semaine prochaine.',
      'Termine par un bloc json d’import seulement si des changements sont utiles (statut d’une fiche sans cartes, programme d’une échéance).',
    ]);
    expect(lastLines('prochain-ds')).toEqual([
      'Aide-moi à préparer « DS 2 » (2026-11-30) : priorités selon mes niveaux et mes statuts de fiches, points du cours à revoir,',
      'exercices types corrigés, et l’ordre dans lequel cocher mes fiches jusqu’à l’échéance (sans horaires fixes).',
      'Si le programme ou le statut d’une fiche sans cartes doit changer, donne à la fin un bloc json d’import ; sinon, pas de bloc.',
    ]);
    for (const kind of Object.keys(COACH_QUESTIONS) as CoachQuestion[]) {
      const report = [...buildActivityReport(data, TODAY), ...lastLines(kind)].join('\n');
      expect(report).not.toMatch(/séance|manqu|planning|passe|\d{1,2}:\d{2}/i);
    }
  });
});
