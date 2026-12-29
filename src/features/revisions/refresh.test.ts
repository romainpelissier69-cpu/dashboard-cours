import { describe, expect, it } from 'vitest';
import { addDays } from '../../lib/dates';
import { makeCard, makeChapter, makeData, makeFiche, makeSubject } from '../../test/fixtures';
import { REFRESH_LIMIT, toRefresh } from './refresh';
import { withReview } from './revisions';

const TODAY = '2026-12-29';
const ago = (days: number) => addDays(TODAY, -days);
const NONE: ReadonlySet<string> = new Set();

const fiche = (id: string, courseDate: string, patch = {}) => makeFiche({ id, title: id, courseDate, status: 'maitrise', ...patch });
const chapter = (id: string, patch = {}) => makeChapter({ id, title: id, number: undefined, level: 3, ...patch });
const ids = (data: Parameters<typeof toRefresh>[0], listed = NONE) => toRefresh(data, TODAY, listed).map(({ unit }) => `${unit.kind}:${unit.id}`);

describe('« À rafraîchir »', () => {
  it('offers the two mastered fiches seen the longest ago, from thirty days', () => {
    const fiches = [fiche('a', ago(30)), fiche('b', ago(29)), fiche('c', ago(90)), fiche('d', ago(60))];
    expect(ids(makeData({ fiches }))).toEqual(['fiche:c', 'fiche:d']);
    expect(REFRESH_LIMIT).toBe(2);
    expect(ids(makeData({ fiches: fiches.slice(0, 2) }))).toEqual(['fiche:a']);
  });

  it('counts from the last revision, else from the day of the course', () => {
    const reviewed = withReview(fiche('a', ago(200)), ago(10), true);
    const old = withReview(fiche('b', ago(200)), ago(40), true);
    const never = fiche('c', ago(35));
    expect(toRefresh(makeData({ fiches: [never, reviewed, old] }), TODAY, NONE)).toMatchObject([
      { unit: { id: 'b' }, since: ago(40), revised: true },
      { unit: { id: 'c' }, since: ago(35), revised: false },
    ]);
  });

  it('leaves out what is not mastered, what has flashcards and what is in « Révisions du jour »', () => {
    const fiches = [fiche('moyen', ago(90), { status: 'moyen' }), fiche('cartes', ago(80)), fiche('ds', ago(70)), fiche('cote', ago(60))];
    const cards = [makeCard({ id: 'c1', ficheId: 'cartes' }), makeCard({ id: 'c2', ficheId: 'cote', suspended: true })];
    // Cards set aside bring nothing back: the fiche is offered like one without cards.
    expect(ids(makeData({ fiches, cards }), new Set(['fiche:ds']))).toEqual(['fiche:cote']);
  });

  it('offers a chapter at level 3 or 4 in place of its fiches, as long as none of them has a card', () => {
    const subjects = [makeSubject()];
    const chapters = [chapter('su', { startDate: ago(100) }), chapter('faible', { level: 2, startDate: ago(100) }), chapter('cartes', { level: 4, startDate: ago(100) })];
    const fiches = [fiche('du-su', ago(95), { chapterId: 'su' }), fiche('avec', ago(94), { chapterId: 'cartes' }), fiche('sans', ago(93), { chapterId: 'cartes' })];
    const data = makeData({ subjects, chapters, fiches, cards: [makeCard({ ficheId: 'avec' })] });
    expect(ids(data)).toEqual(['chapter:su', 'fiche:sans']);
    // A chapter already in the program of the next DS: neither it nor its fiches.
    expect(ids(data, new Set(['chapter:su', 'chapter:cartes']))).toEqual([]);
  });

  it('sees a chapter again when one of its fiches was revised, and puts the ones without any date last', () => {
    const chapters = [chapter('vu', { startDate: ago(100) }), chapter('sans-date'), chapter('vieux', { startDate: ago(40) })];
    const fiches = [withReview(fiche('f', ago(100), { chapterId: 'vu' }), ago(3), true)];
    expect(ids(makeData({ subjects: [makeSubject()], chapters, fiches }))).toEqual(['chapter:vieux', 'chapter:sans-date']);
  });

  it('keeps a line where it is once ticked, then forgets it the next day', () => {
    const fiches = [fiche('a', ago(90)), fiche('b', ago(80)), fiche('c', ago(70))];
    const ticked = makeData({ fiches: [withReview(fiches[0]!, TODAY, true), fiches[1]!, fiches[2]!] });
    expect(ids(ticked)).toEqual(['fiche:a', 'fiche:b']);
    expect(toRefresh(ticked, TODAY, NONE)[0]!.unit.reviewedToday).toBe(true);
    expect(toRefresh(ticked, addDays(TODAY, 1), NONE).map(({ unit }) => unit.id)).toEqual(['b', 'c']);
  });
});
