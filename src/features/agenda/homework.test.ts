import { describe, expect, it } from 'vitest';
import type { BusySlot, CalendarEvent, Subject } from '../../lib/schemas';
import { findDueDate, homeworkDue, parseHomeworkLines } from './homework';

// Thursday 19 November 2026.
const TODAY = '2026-11-19';

const subjects: Subject[] = [
  { id: 'maths', name: 'Maths', color: '#2563eb', coef: 7 },
  { id: 'maths-expertes', name: 'Maths expertes', color: '#1d4ed8', coef: 3 },
  { id: 'physique-chimie', name: 'Physique-chimie', color: '#7c3aed', coef: 7 },
  { id: 'philosophie', name: 'Philosophie', color: '#0f766e', coef: 8 },
  { id: 'histoire-geo', name: 'Histoire-géo', color: '#b45309', coef: 3 },
  { id: 'anglais', name: 'Anglais', color: '#be123c', coef: 3 },
  { id: 'espagnol', name: 'Espagnol', color: '#ca8a04', coef: 3 },
];

const slots: BusySlot[] = [
  { id: 'maths-lun', weekday: 1, start: '08:00', end: '10:00', kind: 'cours', label: 'Maths', subjectId: 'maths' },
  { id: 'anglais-mar', weekday: 2, start: '10:00', end: '11:00', kind: 'cours', label: 'Anglais', subjectId: 'anglais' },
];
const ctx = { busySlots: slots };

const parse = (text: string) => parseHomeworkLines(text, TODAY, subjects, ctx);

describe('parseHomeworkLines', () => {
  it('reads « Maths : exercices 12 p. 84 pour jeudi » as maths homework for next Thursday', () => {
    expect(parse('Maths : exercices 12 p. 84 pour jeudi')).toEqual([
      {
        line: 'Maths : exercices 12 p. 84 pour jeudi',
        title: 'Exercices 12 p. 84',
        subjectId: 'maths',
        date: '2026-11-26',
        source: 'texte',
      },
    ]);
  });

  it('understands the usual ways to say the due date', () => {
    const lines = [
      'Anglais : vocabulaire pour demain',
      'Philo : dissertation pour le 12/12',
      'Espagnol : texte dans 3 jours',
      'PC : TP à finir pour lundi',
      'Histoire : fiche sur la guerre froide pour le 3 décembre',
      'Maths : DM après-demain',
      'Philo : lire le chapitre dans deux semaines',
    ];
    expect(parse(lines.join('\n')).map((d) => [d.subjectId, d.date, d.title])).toEqual([
      ['anglais', '2026-11-20', 'Vocabulaire'],
      ['philosophie', '2026-12-12', 'Dissertation'],
      ['espagnol', '2026-11-22', 'Texte'],
      ['physique-chimie', '2026-11-23', 'TP à finir'],
      ['histoire-geo', '2026-12-03', 'Fiche sur la guerre froide'],
      ['maths', '2026-11-21', 'DM'],
      ['philosophie', '2026-12-03', 'Lire le chapitre'],
    ]);
  });

  it('copes with capitals, missing accents, « avant le » and « pour dans »', () => {
    const lines = [
      'ANGLAIS : vocabulaire POUR DEMAIN',
      'Philo pour le 3 decembre',
      'Philo : dissertation avant le 3 décembre',
      'PC : TP pour dans 2 semaines',
      'math exercice 5 pour lundi',
    ];
    expect(parse(lines.join('\n')).map((d) => [d.subjectId, d.date, d.title])).toEqual([
      ['anglais', '2026-11-20', 'Vocabulaire'],
      ['philosophie', '2026-12-03', 'Devoir'],
      ['philosophie', '2026-12-03', 'Dissertation'],
      ['physique-chimie', '2026-12-03', 'TP'],
      ['maths', '2026-11-23', 'Exercice 5'],
    ]);
  });

  it('keeps an unknown subject in the title, with French spacing', () => {
    expect(parse('SES : lire le chapitre pour mardi')[0]).toMatchObject({ title: 'SES : lire le chapitre', date: '2026-11-24' });
    expect(parse('SES : lire le chapitre pour mardi')[0]).not.toHaveProperty('subjectId');
  });

  it('prefers the longest subject name', () => {
    expect(parse('Maths expertes : exercice 4 pour mardi')[0]).toMatchObject({ subjectId: 'maths-expertes', date: '2026-11-24' });
  });

  it('without a date, uses the next lesson of the subject, otherwise tomorrow', () => {
    expect(parse('Maths : finir la fiche')[0]).toMatchObject({ date: '2026-11-23', source: 'prochain-cours', title: 'Finir la fiche' });
    expect(parse('Anglais - apprendre la leçon')[0]).toMatchObject({ date: '2026-11-24', source: 'prochain-cours' });
    expect(parse('Philo : relire le cours')[0]).toMatchObject({ date: '2026-11-20', source: 'demain' });
    expect(parse('Ranger le classeur')[0]).toMatchObject({ date: '2026-11-20', source: 'demain', title: 'Ranger le classeur' });
    expect(parse('Ranger le classeur')[0]).not.toHaveProperty('subjectId');
  });

  it('ignores empty lines and list markers', () => {
    expect(parse('\n- Maths : ex 3 pour demain\n\n2. Anglais : oral pour lundi\n').map((d) => d.title)).toEqual(['Ex 3', 'Oral']);
  });

  it('does not read a page or exercise range as a date', () => {
    expect(findDueDate('exercices 3/4 p. 52', TODAY)).toBeNull();
    expect(findDueDate('pour le 3/4', TODAY)?.date).toBe('2027-04-03');
  });
});

describe('homeworkDue', () => {
  const hw = (overrides: Partial<CalendarEvent>): CalendarEvent => ({
    id: 'h',
    title: 'Devoir',
    date: TODAY,
    category: 'devoir',
    blocksRevision: false,
    done: false,
    ...overrides,
  });

  it('splits homework due today and late homework still to do', () => {
    const events = [
      hw({ id: 'today' }),
      hw({ id: 'late', date: '2026-11-17' }),
      hw({ id: 'late-done', date: '2026-11-17', done: true }),
      hw({ id: 'later', date: '2026-11-25' }),
      hw({ id: 'perso', category: 'perso' }),
    ];
    const { due, late } = homeworkDue(events, TODAY);
    expect(due.map((e) => e.id)).toEqual(['today']);
    expect(late.map((e) => e.id)).toEqual(['late']);
  });
});
