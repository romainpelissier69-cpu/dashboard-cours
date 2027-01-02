// « Bilan du soir » read by Claude (P2-M25): today's lessons with the week parity and the holidays, homework for
// the next school day and late, DS and evaluations of the next 7 days, revisions of the day, time and journal.
import { describe, expect, it } from 'vitest';
import type { BusySlot, CalendarEvent } from '../../lib/schemas';
import { makeChapter, makeData, makeDeadline, makeFiche, makeSession, makeSubject } from '../../test/fixtures';
import type { AppData } from '../../store/data';
import { nextSchoolDay } from '../schedule/schoolDays';
import { eveningReview, planWrite } from './connectorData';

const WEDNESDAY = '2026-12-02';
const FRIDAY = '2026-12-04';

const slot = (overrides: Partial<BusySlot> & Pick<BusySlot, 'id' | 'weekday'>): BusySlot => ({
  start: '08:00',
  end: '10:00',
  kind: 'cours',
  label: '',
  ...overrides,
});

const homework = (overrides: Partial<CalendarEvent> & Pick<CalendarEvent, 'id' | 'title' | 'date'>): CalendarEvent => ({
  category: 'devoir',
  blocksRevision: false,
  done: false,
  ...overrides,
});

function base(overrides: Partial<AppData> = {}): AppData {
  const data = makeData({
    subjects: [makeSubject(), makeSubject({ id: 'maths', name: 'Maths', coef: 16 })],
    busySlots: [
      slot({ id: 'maths-mer', weekday: 3, subjectId: 'maths' }),
      slot({ id: 'histoire-paire', weekday: 3, start: '10:00', end: '12:00', subjectId: 'histoire', weeks: 'paire' }),
      slot({ id: 'histoire-impaire', weekday: 3, start: '14:00', end: '15:00', subjectId: 'histoire', weeks: 'impaire' }),
      slot({ id: 'maths-lun', weekday: 1, subjectId: 'maths' }),
      slot({ id: 'sport-mer', weekday: 3, start: '17:00', end: '18:00', kind: 'sport', label: 'Foot' }),
    ],
    ...overrides,
  });
  // The week of 2026-11-30 is even.
  return { ...data, settings: { ...data.settings, referenceEvenWeek: '2026-11-30' } };
}

const text = (data: AppData, today = WEDNESDAY) => eveningReview(data, today).join('\n');

describe('eveningReview (P2-M25)', () => {
  it('lists the lessons of the day with the week parity, without other slots', () => {
    const even = text(base());
    expect(even).toContain('Bilan du soir du mercredi 2 décembre 2026 (2026-12-02).');
    expect(even).toContain('Cours du jour (semaine paire) :\n- 08:00–10:00 Maths (maths)\n- 10:00–12:00 Histoire (histoire)\n');
    expect(even).not.toContain('Foot');
    expect(even).not.toContain('14:00');
    const odd = text(base(), '2026-12-09');
    expect(odd).toContain('Cours du jour (semaine impaire) :\n- 08:00–10:00 Maths (maths)\n- 14:00–15:00 Histoire (histoire)\n');
  });

  it('says there is nothing to do during the holidays, with no question', () => {
    const data = base({ holidays: [{ id: 'noel', label: 'Vacances de Noël', start: '2026-12-19', end: '2027-01-03' }] });
    const lines = eveningReview(data, '2026-12-21');
    expect(lines).toEqual([
      'Bilan du soir du lundi 21 décembre 2026 (2026-12-21).',
      'Vacances : « Vacances de Noël » (du 2026-12-19 au 2027-01-03). Pas de cours aujourd’hui : rien à faire ce soir.',
      '',
      'Questions à poser à Romain : aucune. Dis-lui seulement « Vacances : rien à faire ce soir. » et n’écris rien.',
    ]);
  });

  it('handles a day without lessons: no question about lessons or homework given', () => {
    const result = text(base(), '2026-12-03');
    expect(result).toContain('Cours du jour (semaine paire) : aucun dans l’emploi du temps.');
    expect(result).not.toContain('Quels devoirs as-tu eus');
    expect(result).toContain('1. Comment s’est passée ta journée ? (je l’écris dans ton bilan du soir)');
  });

  it('gives the homework of the next school day (Monday on a Friday) and the late ones', () => {
    const data = base({
      events: [
        homework({ id: 'dm-maths', title: 'DM 3', date: '2026-12-07', subjectId: 'maths' }),
        homework({ id: 'lecture', title: 'Lire le chapitre', date: '2026-12-05', done: true }),
        homework({ id: 'retard', title: 'Exercice 12', date: '2026-12-03', subjectId: 'histoire' }),
        homework({ id: 'trop-loin', title: 'Exposé', date: '2026-12-10' }),
        { id: 'anniv', title: 'Anniversaire', date: '2026-12-07', category: 'anniversaire', blocksRevision: false },
      ],
    });
    expect(nextSchoolDay(FRIDAY, { busySlots: data.busySlots })).toBe('2026-12-07');
    // Without a timetable: the next weekday, outside the holidays.
    expect(nextSchoolDay(FRIDAY, { busySlots: [] })).toBe('2026-12-07');
    expect(nextSchoolDay(FRIDAY, { busySlots: [], holidays: [{ id: 'h', label: 'Pont', start: '2026-12-07', end: '2026-12-07' }] })).toBe('2026-12-08');
    expect(nextSchoolDay(WEDNESDAY, { busySlots: [] })).toBe('2026-12-03');
    const result = text(data, FRIDAY);
    expect(result).toContain(
      'Devoirs pour le prochain jour de cours, lundi 7 décembre 2026 (2026-12-07) :\n' +
        '- lecture : « Lire le chapitre », pour le 2026-12-05, fait\n' +
        '- dm-maths : « DM 3 » (Maths), pour le 2026-12-07, à faire\n',
    );
    expect(result).toContain('Devoirs d’aujourd’hui ou en retard, pas cochés « fait » :\n- retard : « Exercice 12 » (Histoire), pour le 2026-12-03, à faire');
    expect(result).not.toContain('Exposé');
    expect(result).not.toContain('Anniversaire');
    expect(result).toContain('« Exercice 12 » (Histoire), pour le 2026-12-03, en retard : c’est fait ?');
    expect(result).toContain('« DM 3 » (Maths), pour le 2026-12-07 : c’est fait ?');
    expect(result).not.toContain('« Lire le chapitre »,  pour');
  });

  it('lists the DS and evaluations of the next 7 days with their program, and asks about them', () => {
    const data = base({
      chapters: [makeChapter({ id: 'ch-suites', subjectId: 'maths', number: 1, title: 'Suites', status: 'a_revoir' })],
      fiches: [makeFiche({ id: 'japon', title: 'Japon', status: 'moyen', reviewedOn: [WEDNESDAY], lastReviewedAt: WEDNESDAY })],
      deadlines: [
        makeDeadline({ id: 'ds-maths', subjectId: 'maths', title: 'DS suites', date: '2026-12-08', chapterIds: ['ch-suites'] }),
        makeDeadline({ id: 'qcm', type: 'evaluation', title: 'QCM Japon', date: '2026-12-02', ficheIds: ['japon'] }),
        makeDeadline({ id: 'oral', type: 'oral', title: 'Oral', date: '2026-12-04' }),
        makeDeadline({ id: 'ds-loin', title: 'DS lointain', date: '2026-12-10' }),
      ],
    });
    const result = text(data);
    expect(result).toContain('DS et évaluations des 7 prochains jours :\n- qcm : Évaluation « QCM Japon » (Histoire), aujourd\'hui (2026-12-02)');
    expect(result).toContain('  - japon : Japon (moyen, révisée 1 fois, dernière révision le 2026-12-02, cochée aujourd’hui)');
    expect(result).toContain('- ds-maths : DS « DS suites » (Maths), J-6 (2026-12-08)');
    expect(result).toContain('  - ch-suites : Ch1 – Suites (niveau non évalué, jamais révisé)');
    expect(result).not.toContain('« Oral »');
    expect(result).not.toContain('DS lointain »');
    expect(result).toContain('Comment s’est passé « QCM Japon » (Histoire) aujourd’hui ?');
    expect(result).toContain('« DS suites » (Maths, J-6) : qu’est-ce qui te pose encore problème ?');
  });

  it('separates what was checked today from the revisions of the day still to check', () => {
    const data = base({
      chapters: [makeChapter({ id: 'ch-suites', subjectId: 'maths', number: 1, title: 'Suites', status: 'a_revoir' })],
      fiches: [makeFiche({ id: 'japon', title: 'Japon', reviewedOn: [WEDNESDAY], lastReviewedAt: WEDNESDAY })],
      deadlines: [makeDeadline({ id: 'ds-maths', subjectId: 'maths', title: 'DS suites', date: '2026-12-20', chapterIds: ['ch-suites'] })],
    });
    const result = text(data);
    expect(result).toContain('Fiches et chapitres cochés « révisé » aujourd’hui :\n- fiche japon : Japon (Histoire)');
    expect(result).toContain('- chapitre ch-suites : Ch1 – Suites (Maths, niveau non évalué, jamais révisé) pour « DS suites » (J-18)');
    expect(result).toContain('(par exemple : Ch1 – Suites) ? Je les coche.');
  });

  it('sums the time measured today and says whether the journal is written', () => {
    const data = base({
      studySessions: [
        makeSession({ id: 's1', subjectId: 'maths', date: WEDNESDAY, durationMin: 30, type: 'exercices' }),
        makeSession({ id: 's2', subjectId: 'histoire', date: WEDNESDAY, durationMin: 50 }),
        makeSession({ id: 's-hier', subjectId: 'maths', date: '2026-12-01', durationMin: 90 }),
      ],
      journal: [{ id: 'journal-2026-12-02', date: WEDNESDAY, text: 'Bonne journée, contrôle rendu.' }],
    });
    const result = text(data);
    expect(result).toContain('Temps chronométré aujourd’hui : 1 h 20 (2 sessions) :\n- s1 : Maths · Exercices · 30 min');
    expect(result).toContain('Bilan du soir (journal) d’aujourd’hui : déjà écrit (id journal-2026-12-02) : « Bonne journée, contrôle rendu. »');
    expect(result).toContain('1. Ton bilan du soir est déjà écrit : veux-tu y ajouter quelque chose ?');
    expect(result).not.toContain('sans le chronomètre');

    const empty = text(base());
    expect(empty).toContain('Temps chronométré aujourd’hui : aucun.');
    expect(empty).toContain('pas encore écrit (id à utiliser : journal-2026-12-02)');
    expect(empty).toContain('As-tu révisé sans le chronomètre ?');
    expect(empty).toContain('2. Quels devoirs as-tu eus aujourd’hui ? Pour chacun : la matière et pour quand.');
    expect(empty).toContain('3. Qu’avez-vous vu en cours (Maths, Histoire) ?');
  });
});

describe('planWrite with progress (P2-M25)', () => {
  const data = makeData({
    subjects: [makeSubject()],
    chapters: [makeChapter({ id: 'ch-asie', title: 'Asie', status: 'moyen', level: 2, reviewedOn: ['2026-11-30'], lastReviewedAt: '2026-11-30' })],
    fiches: [makeFiche({ id: 'japon', title: 'Japon', status: 'a_revoir', reviewedOn: ['2026-11-20'], lastReviewedAt: '2026-11-20' })],
  });

  it('keeps the progress without the option (P2-M24 rule)', () => {
    const plan = planWrite(data, { fiches: [{ ...data.fiches[0]!, status: 'maitrise', reviewedOn: [WEDNESDAY] }] });
    expect(plan.ok && plan.changed).toBe(false);
  });

  it('applies the status sent and adds the checked day, never removing one, keeping the level', () => {
    const plan = planWrite(
      data,
      {
        fiches: [{ ...data.fiches[0]!, status: 'maitrise', reviewedOn: [WEDNESDAY], lastReviewedAt: WEDNESDAY }],
        chapters: [{ ...data.chapters[0]!, status: 'a_revoir', level: 4, reviewedOn: [WEDNESDAY] }],
      },
      { progress: true },
    );
    if (!plan.ok) throw new Error(plan.errors.join('\n'));
    expect(plan.summary).toBe('1 chapitre mis à jour, 1 fiche mise à jour');
    const fiche = plan.data.fiches[0]!;
    expect(fiche.status).toBe('maitrise');
    expect(fiche.reviewedOn).toEqual(['2026-11-20', WEDNESDAY]);
    expect(fiche.lastReviewedAt).toBe(WEDNESDAY);
    const chapter = plan.data.chapters[0]!;
    expect(chapter.level).toBe(2);
    // The status of a chapter is technical (P2-M27): never changed by an update.
    expect(chapter.status).toBe('moyen');
    expect(chapter.reviewedOn).toEqual(['2026-11-30', WEDNESDAY]);
  });

  it('cannot uncheck: an empty list of days changes nothing', () => {
    const plan = planWrite(data, { fiches: [{ ...data.fiches[0]!, reviewedOn: [] }] }, { progress: true });
    expect(plan.ok && plan.changed).toBe(false);
  });
});
