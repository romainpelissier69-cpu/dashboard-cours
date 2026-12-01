import { describe, expect, it } from 'vitest';
import { makeChapter, makeFiche, makeSession } from '../../test/fixtures';
import {
  allFichesMastered,
  chapterLevel,
  effectiveLevel,
  KIND_LABELS,
  levelBadge,
  levelShort,
  levelText,
  levelTextOf,
  offersPracticeRating,
  practiceSummary,
  practicesOfChapter,
  proposedChapterLevel,
  suggestKind,
  withLevel,
  withRating,
} from './mastery';

const mastered = (id: string, chapterId?: string) => makeFiche({ id, status: 'maitrise', ...(chapterId ? { chapterId } : {}) });

describe('wording of the levels', () => {
  it('uses the words of Romain for scientific subjects', () => {
    expect([0, 1, 2, 3, 4].map((n) => levelText('scientifique', n as never))).toEqual([
      'Niveau 0 – Pas encore appris',
      'Niveau 1 – Cours appris',
      'Niveau 2 – Exercices de base faits ou commencés',
      'Niveau 3 – Approfondissement',
      'Niveau 4 – Niveau bac et sujets difficiles',
    ]);
  });

  it('uses the words of Romain for literary subjects', () => {
    expect([0, 1, 2, 3, 4].map((n) => levelText('litteraire', n as never))).toEqual([
      'Niveau 0 – Sujet et connaissances non appris',
      'Niveau 1 – Peu maîtrisé',
      'Niveau 2 – Moyen',
      'Niveau 3 – Bien (forme bien, contenu bien à moyen)',
      'Niveau 4 – Excellent (forme et contenu excellents)',
    ]);
  });

  it('gives short wordings for the buttons, and only the number when the kind is not chosen', () => {
    expect(levelShort('litteraire', 3)).toBe('Bien');
    expect(levelShort('scientifique', 3)).toBe('Approfondi');
    expect(levelShort(undefined, 3)).toBe('Niveau 3');
    expect(levelText(undefined, 3)).toBe('Niveau 3');
    expect(levelBadge(2)).toBe('Niv. 2');
    expect(KIND_LABELS).toEqual({ scientifique: 'Scientifique', litteraire: 'Littéraire' });
  });

  it('words a stored value only when it is a level', () => {
    expect(levelTextOf('scientifique', 3)).toBe('Niveau 3 – Approfondissement');
    expect(levelTextOf('scientifique', 7)).toBeUndefined();
    expect(levelTextOf('scientifique', 'x')).toBeUndefined();
    expect(levelTextOf('scientifique', undefined)).toBeUndefined();
  });
});

describe('effectiveLevel', () => {
  const chapter = makeChapter({ id: 'ch-1' });

  it('derives the level 1 of a scientific chapter whose fiches are all mastered', () => {
    expect(effectiveLevel(chapter, 'scientifique', [mastered('a', 'ch-1'), mastered('b', 'ch-1')])).toEqual({ level: 1, auto: true });
  });

  it('goes back down when a fiche is no longer mastered (nothing typed)', () => {
    const fiches = [mastered('a', 'ch-1'), makeFiche({ id: 'b', chapterId: 'ch-1', status: 'moyen' })];
    expect(effectiveLevel(chapter, 'scientifique', fiches)).toEqual({ level: undefined, auto: false });
  });

  it('keeps a level typed above 1 whatever the fiches', () => {
    expect(effectiveLevel({ ...chapter, level: 3 }, 'scientifique', [mastered('a', 'ch-1')])).toEqual({ level: 3, auto: false });
    expect(effectiveLevel({ ...chapter, level: 3 }, 'scientifique', [makeFiche({ chapterId: 'ch-1' })])).toEqual({ level: 3, auto: false });
  });

  it('lifts a typed level 0 to the derived level 1, and keeps a typed level 1 as typed', () => {
    expect(effectiveLevel({ ...chapter, level: 0 }, 'scientifique', [mastered('a', 'ch-1')])).toEqual({ level: 1, auto: true });
    expect(effectiveLevel({ ...chapter, level: 1 }, 'scientifique', [mastered('a', 'ch-1')])).toEqual({ level: 1, auto: false });
    expect(effectiveLevel({ ...chapter, level: 0 }, 'scientifique', [])).toEqual({ level: 0, auto: false });
  });

  it('derives nothing for a chapter without fiche', () => {
    expect(effectiveLevel(chapter, 'scientifique', [])).toEqual({ level: undefined, auto: false });
    expect(allFichesMastered('ch-1', [])).toBe(false);
  });

  it('derives nothing for a literary subject, or while the kind is not chosen', () => {
    const fiches = [mastered('a', 'ch-1')];
    expect(effectiveLevel(chapter, 'litteraire', fiches)).toEqual({ level: undefined, auto: false });
    expect(effectiveLevel(chapter, undefined, fiches)).toEqual({ level: undefined, auto: false });
    expect(effectiveLevel({ ...chapter, level: 2 }, undefined, fiches)).toEqual({ level: 2, auto: false });
  });

  it('only looks at the fiches of this chapter: a fiche moved to another chapter is followed by both', () => {
    const other = makeChapter({ id: 'ch-2' });
    const before = [mastered('a', 'ch-1'), mastered('b', 'ch-1'), makeFiche({ id: 'c', chapterId: 'ch-2', status: 'a_revoir' })];
    expect(effectiveLevel(chapter, 'scientifique', before).level).toBe(1);
    expect(effectiveLevel(other, 'scientifique', before).level).toBeUndefined();
    // « b » is moved to chapter 2: chapter 1 keeps « a » (still all mastered), chapter 2 now has an unmastered and a mastered fiche.
    const after = [mastered('a', 'ch-1'), mastered('b', 'ch-2'), makeFiche({ id: 'c', chapterId: 'ch-2', status: 'a_revoir' })];
    expect(effectiveLevel(chapter, 'scientifique', after).level).toBe(1);
    expect(effectiveLevel(other, 'scientifique', after).level).toBeUndefined();
    // « a » leaves chapter 1 for chapter 2: chapter 1 has no fiche left (nothing derived).
    const moved = [mastered('a', 'ch-2'), mastered('b', 'ch-2'), makeFiche({ id: 'c', chapterId: 'ch-2', status: 'maitrise' })];
    expect(effectiveLevel(chapter, 'scientifique', moved).level).toBeUndefined();
    expect(effectiveLevel(other, 'scientifique', moved)).toEqual({ level: 1, auto: true });
  });

  it('keeps the typed levels when the subject changes type: only the words change', () => {
    const typed = { ...chapter, level: 2 as const };
    expect(effectiveLevel(typed, 'scientifique', []).level).toBe(2);
    expect(effectiveLevel(typed, 'litteraire', []).level).toBe(2);
    expect(levelText('scientifique', 2)).not.toBe(levelText('litteraire', 2));
  });

  it('is looked up from the subjects of the data', () => {
    const subjects = [{ id: 'histoire', kind: 'scientifique' as const }];
    expect(chapterLevel(makeChapter({ id: 'ch-1' }), subjects, [mastered('a', 'ch-1')]).level).toBe(1);
    expect(chapterLevel(makeChapter({ id: 'ch-1', subjectId: 'inconnue' }), subjects, [mastered('a', 'ch-1')]).level).toBeUndefined();
  });
});

describe('suggestKind', () => {
  it('suggests scientific for the sciences', () => {
    for (const name of ['Maths', 'Mathématiques', 'Spé Maths', 'Physique-Chimie', 'SVT', 'NSI', 'Numérique et sciences informatiques']) {
      expect(suggestKind(name), name).toBe('scientifique');
    }
  });

  it('suggests literary for the letters, history-geography and the languages', () => {
    for (const name of ['Philosophie', 'Philo', 'Français', 'Histoire-Géo', 'Histoire-Géographie (exemple)', 'Anglais LV1', 'Espagnol LV2', 'HLP', 'Humanités, littérature et philosophie']) {
      expect(suggestKind(name), name).toBe('litteraire');
    }
  });

  it('suggests nothing when the name says nothing clear, SES included', () => {
    for (const name of ['EPS', 'SES', 'Sciences économiques et sociales', 'Orientation', '']) {
      expect(suggestKind(name), name).toBeUndefined();
    }
  });
});

describe('practice exams', () => {
  const sessions = [
    makeSession({ id: 'a', type: 'entrainement', chapterId: 'ch-1', date: '2026-11-20', level: 2, note: 'Forme moyenne', durationMin: 90 }),
    makeSession({ id: 'b', type: 'entrainement', chapterId: 'ch-1', date: '2026-11-28', level: 3, durationMin: 60 }),
    makeSession({ id: 'c', type: 'entrainement', chapterId: 'ch-1', date: '2026-11-29', durationMin: 30 }),
    makeSession({ id: 'd', type: 'cours', chapterId: 'ch-1', date: '2026-11-30' }),
    makeSession({ id: 'e', type: 'entrainement', chapterId: 'ch-2', date: '2026-11-30', level: 4 }),
    makeSession({ id: 'f', type: 'entrainement', ficheId: 'fiche-1', date: '2026-11-30', level: 1 }),
  ];

  it('lists the practice exams of a chapter, most recent first, and nothing else', () => {
    expect(practicesOfChapter(sessions, 'ch-1').map((s) => s.id)).toEqual(['c', 'b', 'a']);
    expect(practicesOfChapter(sessions, 'ch-9')).toEqual([]);
  });

  it('sums them up: count, rated, last level, minutes', () => {
    expect(practiceSummary(practicesOfChapter(sessions, 'ch-1'))).toEqual({ count: 3, rated: 2, lastLevel: 3, totalMinutes: 180 });
    expect(practiceSummary([])).toEqual({ count: 0, rated: 0, lastLevel: undefined, totalMinutes: 0 });
  });

  it('offers « Mettre le chapitre au niveau N » only for a rated practice exam of another level', () => {
    const chapter = makeChapter({ level: 2 });
    expect(proposedChapterLevel(sessions[1]!, chapter)).toBe(3);
    expect(proposedChapterLevel(sessions[0]!, chapter)).toBeUndefined();
    expect(proposedChapterLevel(sessions[2]!, chapter)).toBeUndefined();
    expect(proposedChapterLevel(sessions[3]!, chapter)).toBeUndefined();
    expect(proposedChapterLevel(sessions[5]!, chapter)).toBeUndefined();
    expect(proposedChapterLevel(sessions[1]!, undefined)).toBeUndefined();
    expect(proposedChapterLevel(sessions[1]!, makeChapter())).toBe(3);
  });

  it('keeps a rating only on a practice exam and drops an empty note', () => {
    const exam = makeSession({ type: 'entrainement' });
    expect(withRating(exam, { level: 3, note: '  Contenu bien  ' })).toEqual({ ...exam, level: 3, note: 'Contenu bien' });
    expect(withRating(exam, { note: '   ' })).toEqual(exam);
    expect(withRating(exam, {})).toEqual(exam);
    const course = makeSession({ type: 'cours' });
    expect(withRating({ ...course, level: 2 } as never, { level: 3, note: 'x' })).toEqual(course);
    expect(withRating({ ...exam, level: 4, note: 'ancienne' }, {})).toEqual(exam);
  });

  it('offers the rating for literary subjects only', () => {
    expect(offersPracticeRating('litteraire')).toBe(true);
    expect(offersPracticeRating('scientifique')).toBe(false);
    expect(offersPracticeRating(undefined)).toBe(false);
  });
});

describe('withLevel', () => {
  it('sets, replaces and removes the typed level', () => {
    const chapter = makeChapter();
    expect(withLevel(chapter, 3)).toEqual({ ...chapter, level: 3 });
    expect(withLevel({ ...chapter, level: 3 }, 0)).toEqual({ ...chapter, level: 0 });
    expect(withLevel({ ...chapter, level: 3 }, undefined)).toEqual(chapter);
    expect('level' in withLevel({ ...chapter, level: 3 }, undefined)).toBe(false);
  });
});
