// Flashcards in the data (P2-M28): schema 15, deletions, import and export.
import { beforeEach, describe, expect, it } from 'vitest';
import { cardSchema, type CardReview } from '../../lib/schemas';
import { createEmptyData } from '../../store/data';
import { migrate, SCHEMA_VERSION } from '../../store/migrations';
import * as ops from '../../store/operations';
import { pickData, useAppStore } from '../../store/useAppStore';
import { makeCard, makeChapter, makeData, makeFiche, makeSession, makeSubject } from '../../test/fixtures';
import { resetStore } from '../../test/store';
import { applyImport, buildExport, checkReferences, parseImport, previewImport, type ImportPayload } from '../importer/importFormat';

const review: CardReview = { step: 3, dueOn: '2027-01-10', lastOn: '2026-12-27', count: 5, lapses: 1 };
const block = (cards: ImportPayload['cards'], more: Partial<ImportPayload> = {}): ImportPayload => ({ format: 'dashboard-import', version: 1, cards, ...more });

describe('schema 15', () => {
  it('starts without cards and keeps everything else of version 14', () => {
    const v14 = { subjects: [makeSubject()], fiches: [makeFiche({ status: 'maitrise' })], studySessions: [makeSession()] };
    const result = migrate(v14, 14);
    expect(SCHEMA_VERSION).toBe(15);
    expect(result).toMatchObject(v14);
    expect(result.cards).toEqual([]);
    expect(result.studySessions[0]).not.toHaveProperty('auto');
  });

  it('keeps the cards of version 15 data', () => {
    const cards = [makeCard({ review, suspended: true })];
    expect(migrate({ cards }, 15).cards).toEqual(cards);
  });

  it('refuses an empty text, a text too long, and a chapter given with a fiche', () => {
    expect(cardSchema.safeParse(makeCard()).success).toBe(true);
    expect(cardSchema.safeParse(makeCard({ front: '  \n' })).success).toBe(false);
    expect(cardSchema.safeParse(makeCard({ front: 'a'.repeat(601) })).success).toBe(false);
    expect(cardSchema.safeParse(makeCard({ back: 'a'.repeat(1501) })).success).toBe(false);
    expect(cardSchema.safeParse(makeCard({ chapterId: 'ch-1' })).success).toBe(false);
    expect(cardSchema.safeParse(makeCard({ ficheId: undefined, chapterId: 'ch-1' })).success).toBe(true);
    expect(cardSchema.safeParse(makeCard({ review: { ...review, step: 7 } })).success).toBe(false);
  });
});

describe('deletions', () => {
  const data = makeData({
    subjects: [makeSubject(), makeSubject({ id: 'maths', name: 'Maths' })],
    chapters: [makeChapter()],
    fiches: [makeFiche({ chapterId: 'ch-1' }), makeFiche({ id: 'fiche-2' }), makeFiche({ id: 'fiche-m', subjectId: 'maths' })],
    cards: [
      makeCard({ id: 'a' }),
      makeCard({ id: 'b', ficheId: 'fiche-2' }),
      makeCard({ id: 'c', ficheId: undefined, chapterId: 'ch-1' }),
      makeCard({ id: 'm', subjectId: 'maths', ficheId: 'fiche-m' }),
    ],
  });
  const ids = (d: typeof data) => d.cards.map((c) => c.id);
  beforeEach(() => resetStore(data));

  it('a fiche goes with its cards', () => expect(ids(ops.deleteFiche(data, 'fiche-1'))).toEqual(['b', 'c', 'm']));
  it('a subject goes with its cards', () => expect(ids(ops.deleteSubject(data, 'histoire'))).toEqual(['m']));
  it('a chapter keeps the cards of its fiches and drops its own', () => {
    const next = ops.deleteChapter(data, 'ch-1');
    expect(ids(next)).toEqual(['a', 'b', 'm']);
    expect(checkReferences(next)).toEqual([]);
  });

  it('« Annuler » brings the fiche and its cards back at once', () => {
    useAppStore.getState().deleteFiche('fiche-1');
    expect(useAppStore.getState().cards).toHaveLength(3);
    useAppStore.getState().undo();
    expect(pickData(useAppStore.getState())).toEqual(data);
  });
});

describe('import and export', () => {
  const data = makeData({ subjects: [makeSubject()], fiches: [makeFiche()], cards: [makeCard({ review, suspended: true })] });

  it('a rewritten card keeps its progress (« Garder mes statuts »)', () => {
    const next = applyImport(data, block([makeCard({ front: 'Mieux ?', back: 'Oui.' })]), { keepProgress: true });
    expect(next.cards).toEqual([makeCard({ front: 'Mieux ?', back: 'Oui.', review, suspended: true })]);
    // Even when the block brings another state.
    const forced = applyImport(data, block([makeCard({ review: { ...review, step: 0, count: 9 } })]), { keepProgress: true });
    expect(forced.cards[0]!.review).toEqual(review);
  });

  it('restoring a backup without keeping the progress takes the states of the file', () => {
    const saved = { ...review, step: 1, count: 2 };
    const next = applyImport(data, block([makeCard({ review: saved })]));
    expect(next.cards).toEqual([makeCard({ review: saved })]);
  });

  it('a full export restores the cards and their progress into an empty app', () => {
    const parsed = parseImport(JSON.stringify(buildExport(data, '2026-12-29')));
    if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
    const restored = applyImport(createEmptyData(), parsed.payload, { keepProgress: true });
    expect(restored).toEqual(data);
    expect(previewImport(restored, parsed.payload, { keepProgress: true })).toMatchObject({ nothingToDo: true, progressConflicts: 0 });
  });

  it('an export of version 14 (no cards) still imports, and touches no card', () => {
    const { cards: _cards, ...old } = buildExport(data, '2026-12-20');
    void _cards;
    const parsed = parseImport(JSON.stringify(old));
    if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
    expect(applyImport(createEmptyData(), parsed.payload).cards).toEqual([]);
    expect(applyImport(data, parsed.payload).cards).toEqual(data.cards);
  });

  it('flags a card whose subject, fiche or chapter is unknown, or that belongs to neither', () => {
    const cards = [makeCard({ id: 'a', subjectId: 'x', ficheId: undefined }), makeCard({ id: 'b', ficheId: 'nope' }), makeCard({ id: 'c', ficheId: undefined, chapterId: 'nope' })];
    expect(previewImport(data, block(cards)).errors).toEqual([
      'Carte « Question ? » : matière « x » introuvable',
      'Carte « Question ? » : donne sa fiche (ficheId) ou son chapitre (chapterId)',
      'Carte « Question ? » : fiche « nope » introuvable',
      'Carte « Question ? » : chapitre « nope » introuvable',
    ]);
  });

  it('a card always has the subject of its fiche', () => {
    const maths = makeSubject({ id: 'maths', name: 'Maths' });
    const moved = applyImport(data, block(undefined, { subjects: [maths], fiches: [makeFiche({ subjectId: 'maths' })] }), { keepProgress: true });
    expect(moved.cards[0]).toMatchObject({ subjectId: 'maths', review });
  });

  it('warns about a broken formula, even at the very start of the card, and counts the kept progress', () => {
    const parsed = parseImport(String.raw`{"format":"dashboard-import","version":1,"cards":[{"id":"carte-1","subjectId":"histoire","ficheId":"fiche-1","front":"\frac{1}{2} ?","back":"ok"}]}`);
    if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
    const preview = previewImport(data, parsed.payload, { keepProgress: true });
    expect(preview.warnings[0]).toMatch(/formule probablement abîmée/);
    expect(preview.progressConflicts).toBe(1);
  });

  it('names a refused card by its question', () => {
    const parsed = parseImport(JSON.stringify(block([makeCard({ back: '' })])));
    expect(!parsed.ok && parsed.errors).toEqual(['Carte n°1 « Question ? » › réponse : La réponse est vide (cards[0].back)']);
  });
});
