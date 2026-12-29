import { describe, expect, it } from 'vitest';
import { makeCard, makeChapter, makeData, makeDeadline, makeFiche, makeSubject } from '../../test/fixtures';
import { countKnown, readScope, scopeCards, scopePath, type CardScope } from './cardScope';

const TODAY = '2026-12-29';
const review = (step: number) => ({ step, dueOn: '2027-01-10', lastOn: '2026-12-20', count: 1, lapses: 0 });

const chapters = [
  makeChapter({ id: 'ch1', number: 1, startDate: '2026-10-01' }),
  makeChapter({ id: 'ch2', number: 2, startDate: '2026-11-10' }),
  makeChapter({ id: 'ch3', number: 3, startDate: '2026-12-10' }),
];
const fiches = [makeFiche({ id: 'f1', chapterId: 'ch1' }), makeFiche({ id: 'f2', chapterId: 'ch2' }), makeFiche({ id: 'f3', chapterId: 'ch3' }), makeFiche({ id: 'seule' })];
const cards = [
  makeCard({ id: 'c1', ficheId: 'f1' }),
  makeCard({ id: 'c2', ficheId: 'f2' }),
  makeCard({ id: 'c3', ficheId: 'f3' }),
  makeCard({ id: 'cours', ficheId: undefined, chapterId: 'ch3' }),
  makeCard({ id: 'c4', ficheId: 'seule' }),
  makeCard({ id: 'vocab', subjectId: 'anglais', ficheId: 'mots' }),
];
const deadlines = [
  makeDeadline({ id: 'passe', date: '2026-11-05' }),
  makeDeadline({ id: 'auto', date: '2027-01-08' }),
  makeDeadline({ id: 'main', date: '2027-01-20', chapterIds: ['ch1'] }),
  makeDeadline({ id: 'mots', subjectId: 'anglais', date: '2027-01-08' }),
];
const data = makeData({
  subjects: [makeSubject(), makeSubject({ id: 'anglais' })],
  chapters,
  fiches: [...fiches, makeFiche({ id: 'mots', subjectId: 'anglais' })],
  cards,
  deadlines,
});
const ids = (scope: CardScope) => scopeCards(scope, data, TODAY).map((card) => card.id);

describe('cards asked for', () => {
  it('goes through the address and back', () => {
    const scope = { kind: 'ds', id: 'ds maths & co' } as const;
    expect(scopePath(scope)).toBe('/cartes?ds=ds%20maths%20%26%20co');
    expect(readScope(scopePath(scope).slice('/cartes'.length))).toEqual(scope);
    expect(readScope('')).toBeNull();
    expect(readScope('?ds=')).toBeNull();
  });

  it('takes all the cards of the program of a DS: computed, chosen by hand, or made of fiches', () => {
    // Computed: the chapters seen since the test of 5 November, their fiches and their own cards.
    expect(ids({ kind: 'ds', id: 'auto' })).toEqual(['c2', 'c3', 'cours']);
    expect(ids({ kind: 'ds', id: 'main' })).toEqual(['c1']);
    expect(ids({ kind: 'ds', id: 'mots' })).toEqual(['vocab']);
    expect(ids({ kind: 'ds', id: 'inconnu' })).toEqual([]);
  });

  it('takes the cards of a fiche, of a chapter with its fiches, of a subject', () => {
    expect(ids({ kind: 'fiche', id: 'f3' })).toEqual(['c3']);
    expect(ids({ kind: 'chapitre', id: 'ch3' })).toEqual(['c3', 'cours']);
    expect(ids({ kind: 'matiere', id: 'histoire' })).toEqual(['c1', 'c2', 'c3', 'cours', 'c4']);
  });

  it('counts the cards known, without the ones set aside', () => {
    const list = [makeCard({ review: review(3) }), makeCard({ review: review(1) }), makeCard({ review: review(0) }), makeCard(), makeCard({ review: review(4), suspended: true })];
    expect(countKnown(list)).toEqual({ known: 2, total: 4 });
    expect(countKnown([])).toEqual({ known: 0, total: 0 });
  });
});
