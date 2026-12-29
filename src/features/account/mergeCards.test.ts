// Flashcards on two devices (P2-M28), the riskiest part of the mission: an answer is never a question nor lost,
// a card follows its fiche, and two devices end up with the same content.
import { describe, expect, it } from 'vitest';
import type { CardReview, Flashcard } from '../../lib/schemas';
import { COLLECTION_KEYS, type AppData } from '../../store/data';
import * as ops from '../../store/operations';
import { makeCard, makeChapter, makeData, makeFiche, makeSession, makeSubject } from '../../test/fixtures';
import { applyImport, buildExport, checkReferences, importPayloadSchema } from '../importer/importFormat';
import { dataFingerprint } from './cloudSync';
import { conflictReason, conflictTitle, fieldsToShow } from './conflictView';
import { countDeletions, latestReview, mergeData, nextBase, resolveConflict, type ConflictChoice, type MergeResult } from './merge';

const histoire = makeSubject();
const maths = makeSubject({ id: 'maths', name: 'Maths', color: '#3366CC' });
const seen: CardReview = { step: 2, dueOn: '2026-12-29', lastOn: '2026-12-22', count: 3, lapses: 0 };
const base = makeData({
  subjects: [histoire, maths],
  chapters: [makeChapter({ id: 'ch-1' })],
  fiches: [makeFiche({ id: 'f1', chapterId: 'ch-1' }), makeFiche({ id: 'f2', title: 'Chine' }), makeFiche({ id: 'fm', subjectId: 'maths' })],
  cards: [
    makeCard({ id: 'a', ficheId: 'f1', review: seen }),
    makeCard({ id: 'b', ficheId: 'f1' }),
    makeCard({ id: 'c', ficheId: undefined, chapterId: 'ch-1' }),
    makeCard({ id: 'd', ficheId: 'f2' }),
    makeCard({ id: 'm', ficheId: 'fm', subjectId: 'maths' }),
  ],
});

const editCard = (data: AppData, id: string, patch: Partial<Flashcard>): AppData => ops.upsertCard(data, { ...data.cards.find((c) => c.id === id)!, ...patch });
const answer = (data: AppData, id: string, patch: Partial<CardReview>): AppData => editCard(data, id, { review: { ...(data.cards.find((c) => c.id === id)!.review ?? seen), ...patch } });
const card = (data: AppData, id: string) => data.cards.find((c) => c.id === id);
const ids = (data: AppData) => data.cards.map((c) => c.id).sort();

function valid(data: AppData): void {
  const checked = importPayloadSchema.safeParse(buildExport(data, ''));
  expect(checked.error?.issues ?? []).toEqual([]);
  expect(checkReferences(data)).toEqual([]);
}

function merged(b: AppData | null, local: AppData, remote: AppData): MergeResult {
  const result = mergeData(b, local, remote);
  valid(result.merged);
  valid(result.upload);
  return result;
}

const after = (result: MergeResult, b: AppData | null) => ({ base: nextBase(b, result.upload, result.held, result.conflicts), local: result.merged, remote: result.upload });

it('merges the cards after what they belong to', () => {
  for (const key of ['subjects', 'chapters', 'fiches'] as const) expect(COLLECTION_KEYS.indexOf(key)).toBeLessThan(COLLECTION_KEYS.indexOf('cards'));
});

describe('answers on two devices', () => {
  it('the same card answered on both: one answer kept, no question, no card lost', () => {
    const pc = answer(base, 'a', { step: 3, lastOn: '2026-12-29', dueOn: '2027-01-12', count: 4 });
    const phone = answer(base, 'a', { step: 0, lastOn: '2026-12-30', dueOn: '2026-12-31', count: 4, lapses: 1 });
    for (const [local, remote] of [[pc, phone], [phone, pc]] as const) {
      const result = merged(base, local, remote);
      expect(result.conflicts).toEqual([]);
      expect(card(result.merged, 'a')!.review).toEqual({ step: 0, lastOn: '2026-12-30', dueOn: '2026-12-31', count: 4, lapses: 1 });
      expect(ids(result.merged)).toEqual(ids(base));
      expect(dataFingerprint(result.upload)).toBe(dataFingerprint(result.merged));
    }
  });

  it('takes the state as a whole: latest day, then most answers, then least known', () => {
    const a: CardReview = { step: 4, dueOn: '2027-01-28', lastOn: '2026-12-29', count: 9, lapses: 0 };
    expect(latestReview(a, { ...a, lastOn: '2026-12-30', count: 1 })!.count).toBe(1);
    expect(latestReview(a, { ...a, count: 10, step: 6 })!.step).toBe(6);
    expect(latestReview(a, { ...a, step: 1 })!.step).toBe(1);
    expect(latestReview(undefined, a)).toBe(a);
    // The same choice whichever side is asked first.
    const b = { ...a, dueOn: '2027-01-05', lapses: 2 };
    expect(latestReview(a, b)).toEqual(latestReview(b, a));
  });

  it('a text rewritten on one side and an answer on the other are both kept', () => {
    const rewritten = editCard(base, 'a', { front: 'Mieux ?', back: 'Oui.' });
    const answered = answer(base, 'a', { step: 3, lastOn: '2026-12-29', count: 4 });
    for (const [local, remote] of [[rewritten, answered], [answered, rewritten]] as const) {
      const result = merged(base, local, remote);
      expect(result.conflicts).toEqual([]);
      expect(card(result.merged, 'a')).toMatchObject({ front: 'Mieux ?', back: 'Oui.', review: { step: 3, count: 4 } });
    }
  });

  it('a card set aside on one side stays so, whatever happens on the other', () => {
    const aside = editCard(base, 'a', { suspended: true });
    const answered = answer(base, 'a', { step: 3, lastOn: '2026-12-29' });
    expect(card(merged(base, aside, answered).merged, 'a')).toMatchObject({ suspended: true, review: { step: 3 } });
    // Taken back here (field removed) and untouched there: it comes back.
    const asideBase = editCard(base, 'a', { suspended: true });
    const { suspended: _s, ...back } = card(asideBase, 'a')!;
    void _s;
    expect(card(merged(asideBase, ops.upsertCard(asideBase, back), asideBase).merged, 'a')).not.toHaveProperty('suspended');
  });

  it('an answer taken back on one device reaches the other', () => {
    const answered = answer(base, 'b', { lastOn: '2026-12-29' });
    const { review: _r, ...never } = card(answered, 'b')!;
    void _r;
    expect(card(merged(answered, ops.upsertCard(answered, never), answered).merged, 'b')).not.toHaveProperty('review');
  });

  it('works without a base too (first exchange): never a question about an answer', () => {
    const result = merged(null, answer(base, 'a', { lastOn: '2026-12-29' }), answer(base, 'a', { lastOn: '2026-12-28', count: 8 }));
    expect(result.conflicts).toEqual([]);
    expect(card(result.merged, 'a')!.review!.lastOn).toBe('2026-12-29');
  });
});

describe('texts and additions', () => {
  it('a text rewritten differently on both sides is a question; the answers still flow', () => {
    const local = answer(editCard(base, 'a', { front: 'PC ?' }), 'a', { lastOn: '2026-12-29', count: 4 });
    const remote = editCard(base, 'a', { front: 'Téléphone ?' });
    const result = merged(base, local, remote);
    expect(result.conflicts).toMatchObject([{ key: 'cards/a', reason: 'both-changed', fields: ['front'] }]);
    expect(conflictTitle(result.conflicts[0]!)).toBe('Carte « PC ? »');
    expect(card(result.upload, 'a')).toMatchObject({ front: 'Téléphone ?', review: { count: 4 } });
    // Answered again here before choosing the other version: the text changes, not the newer answer.
    const state = after(result, base);
    const newer = answer(state.local, 'a', { lastOn: '2026-12-31', count: 5 });
    const settled = resolveConflict(newer, state.base, result.conflicts[0]!, 'remote', () => 'x');
    expect(card(settled.local, 'a')).toMatchObject({ front: 'Téléphone ?', review: { count: 5 } });
    const final = merged(settled.base, settled.local, state.remote);
    expect(final.conflicts).toEqual([]);
    expect(card(final.upload, 'a')).toMatchObject({ front: 'Téléphone ?', review: { count: 5 } });
  });

  it('keeps the cards added on both sides', () => {
    const result = merged(base, ops.upsertCard(base, makeCard({ id: 'pc', ficheId: 'f1' })), ops.upsertCard(base, makeCard({ id: 'tel', ficheId: 'f2' })));
    expect(result.conflicts).toEqual([]);
    expect(ids(result.merged)).toEqual(['a', 'b', 'c', 'd', 'm', 'pc', 'tel']);
  });

  it('never mixes the fiche of one side with the chapter of the other', () => {
    const toChapter = ops.upsertCard(base, { id: 'a', subjectId: 'histoire', chapterId: 'ch-1', front: 'Question ?', back: 'Réponse.', review: seen });
    const toFiche = editCard(base, 'a', { ficheId: 'f2' });
    const result = merged(base, toChapter, toFiche);
    expect(result.conflicts.map((c) => c.key)).toEqual(['cards/a']);
    expect(card(merged(base, toChapter, answer(base, 'a', { lastOn: '2026-12-29' })).merged, 'a')).toMatchObject({ chapterId: 'ch-1', review: { lastOn: '2026-12-29' } });
    // Same protection for a study session corrected on two devices.
    const timed = ops.upsertStudySession(base, makeSession({ id: 's', ficheId: 'f1' }));
    const both = merged(timed, ops.upsertStudySession(timed, makeSession({ id: 's', chapterId: 'ch-1' })), ops.upsertStudySession(timed, makeSession({ id: 's', ficheId: 'f2' })));
    expect(both.conflicts.map((c) => c.key)).toEqual(['studySessions/s']);
  });

  it('a card follows its fiche to another subject, without a question', () => {
    const move = (data: AppData, subjectId: string) =>
      applyImport(data, { format: 'dashboard-import', version: 1, fiches: [{ ...data.fiches.find((f) => f.id === 'f1')!, subjectId }] }, { keepProgress: true });
    const result = merged(base, ops.upsertCard(base, makeCard({ id: 'new', ficheId: 'f1' })), move(base, 'maths'));
    expect(result.conflicts).toEqual([]);
    expect(result.merged.cards.filter((c) => c.ficheId === 'f1').map((c) => c.subjectId)).toEqual(['maths', 'maths', 'maths']);
  });
});

describe('deletions', () => {
  it('a deleted card does not come back because it was answered elsewhere', () => {
    for (const [local, remote] of [
      [ops.deleteCard(base, 'a'), answer(base, 'a', { lastOn: '2026-12-29' })],
      [answer(base, 'a', { lastOn: '2026-12-29' }), ops.deleteCard(base, 'a')],
    ] as const) {
      const result = merged(base, local, remote);
      expect(result.conflicts).toEqual([]);
      expect(ids(result.merged)).toEqual(['b', 'c', 'd', 'm']);
      expect(ids(result.upload)).toEqual(['b', 'c', 'd', 'm']);
    }
  });

  it('a deleted card rewritten elsewhere is a question', () => {
    const result = merged(base, ops.deleteCard(base, 'a'), editCard(base, 'a', { back: 'Autre réponse.' }));
    expect(result.conflicts).toMatchObject([{ key: 'cards/a', reason: 'deleted-here' }]);
    expect(fieldsToShow(result.conflicts[0]!)).toEqual(['front', 'back']);
  });

  it('a fiche deleted on one side goes with its cards, even answered on the other: no question', () => {
    const result = merged(base, ops.deleteFiche(base, 'f1'), answer(answer(base, 'a', { lastOn: '2026-12-29' }), 'b', { lastOn: '2026-12-29' }));
    expect(result.conflicts).toEqual([]);
    expect(ids(result.merged)).toEqual(['c', 'd', 'm']);
    expect(ids(result.upload)).toEqual(['c', 'd', 'm']);
  });

  it('a subject deleted on one side goes with its cards answered on the other', () => {
    const result = merged(base, answer(base, 'm', { lastOn: '2026-12-29' }), ops.deleteSubject(base, 'maths'));
    expect(result.conflicts).toEqual([]);
    expect(result.merged.subjects.map((s) => s.id)).toEqual(['histoire']);
    expect(ids(result.merged)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('a chapter deleted on one side keeps the cards of its fiches', () => {
    const result = merged(base, ops.deleteChapter(base, 'ch-1'), answer(base, 'a', { lastOn: '2026-12-29' }));
    expect(ids(result.merged)).toEqual(['a', 'b', 'd', 'm']);
    expect(card(result.merged, 'a')!.review!.lastOn).toBe('2026-12-29');
  });

  it('counts a fiche deleted with its cards as one deletion', () => {
    const many = { ...base, cards: Array.from({ length: 20 }, (_, i) => makeCard({ id: `k${i}`, ficheId: 'f1' })) };
    expect(countDeletions(many, ops.deleteFiche(many, 'f1'))).toBe(1);
    expect(countDeletions(many, { ...many, cards: [] })).toBe(20);
  });
});

describe('a fiche deleted here while cards were written for it elsewhere', () => {
  const withNew = answer(ops.upsertCard(base, makeCard({ id: 'new', ficheId: 'f1' })), 'a', { lastOn: '2026-12-29', count: 4 });
  const deleted = ops.deleteFiche(base, 'f1');

  it('asks once, about the fiche, and each side keeps its cards until the choice', () => {
    const result = merged(base, deleted, withNew);
    expect(result.conflicts.map((c) => [c.key, c.reason])).toEqual([['fiches/f1', 'deleted-here']]);
    expect(conflictReason(result.conflicts[0]!)).toMatch(/Ses 3 cartes suivent ton choix\.$/);
    expect(ids(result.merged)).toEqual(['c', 'd', 'm']);
    expect(ids(result.upload)).toEqual(['a', 'b', 'c', 'd', 'm', 'new']);
    // The same question at the next synchronisation, and nothing sent meanwhile.
    const state = after(result, base);
    const again = merged(state.base, state.local, state.remote);
    expect(again.conflicts.map((c) => c.key)).toEqual(['fiches/f1']);
    expect([again.pushed, again.pulled]).toEqual([0, 0]);
  });

  it('« Restaurer » brings the fiche back with all its cards and their latest answers', () => {
    const result = merged(base, deleted, withNew);
    const state = after(result, base);
    const settled = resolveConflict(state.local, state.base, result.conflicts[0]!, 'remote', () => 'x');
    expect(card(settled.local, 'a')!.review!.count).toBe(4);
    const final = merged(settled.base, settled.local, state.remote);
    expect(final.conflicts).toEqual([]);
    expect(final.pushed).toBe(0);
    expect(ids(final.merged)).toEqual(['a', 'b', 'c', 'd', 'm', 'new']);
  });

  it('« Confirmer la suppression » removes the fiche and its cards everywhere, without asking again', () => {
    const result = merged(base, deleted, withNew);
    const state = after(result, base);
    const settled = resolveConflict(state.local, state.base, result.conflicts[0]!, 'local', () => 'x');
    const final = merged(settled.base, settled.local, state.remote);
    expect(final.conflicts).toEqual([]);
    expect(ids(final.upload)).toEqual(['c', 'd', 'm']);
    expect(final.upload.fiches.map((f) => f.id)).toEqual(['f2', 'fm']);
  });

  it('the other way round (deleted on the account), both choices', () => {
    const result = merged(base, withNew, deleted);
    expect(result.conflicts.map((c) => [c.key, c.reason])).toEqual([['fiches/f1', 'deleted-there']]);
    const state = after(result, base);
    const kept = resolveConflict(state.local, state.base, result.conflicts[0]!, 'local', () => 'x');
    const sent = merged(kept.base, kept.local, state.remote);
    expect(sent.conflicts).toEqual([]);
    expect(ids(sent.upload)).toEqual(['a', 'b', 'c', 'd', 'm', 'new']);
    expect(card(sent.upload, 'a')!.review!.count).toBe(4);
    const dropped = resolveConflict(state.local, state.base, result.conflicts[0]!, 'remote', () => 'x');
    valid(dropped.local);
    const gone = merged(dropped.base, dropped.local, state.remote);
    expect(gone.conflicts).toEqual([]);
    expect(ids(gone.merged)).toEqual(['c', 'd', 'm']);
  });

  it('undoing the deletion takes the account’s newer cards, not the old ones', () => {
    const result = merged(base, deleted, withNew);
    const state = after(result, base);
    const undone = { ...state.local, fiches: base.fiches, cards: base.cards };
    const final = merged(state.base, undone, state.remote);
    expect(final.conflicts).toEqual([]);
    expect(card(final.merged, 'a')!.review!.count).toBe(4);
    expect(ids(final.merged)).toContain('new');
  });

  it('never doubles a card moved to the deleted fiche', () => {
    const moved = editCard(base, 'd', { ficheId: 'f1' });
    const result = merged(base, moved, deleted);
    expect(result.conflicts.map((c) => c.key)).toEqual(['fiches/f1']);
    const state = after(result, base);
    for (const choice of ['local', 'remote'] as const) {
      const settled = resolveConflict(state.local, state.base, result.conflicts[0]!, choice, () => 'x');
      for (const data of [settled.local, settled.base]) expect(ids(data)).toEqual([...new Set(ids(data))]);
      const final = merged(settled.base, settled.local, state.remote);
      expect(final.conflicts).toEqual([]);
      expect(card(final.merged, 'd')!.ficheId).toBe(choice === 'local' ? 'f1' : 'f2');
    }
  });

  it('does the same for a chapter and its own cards', () => {
    const result = merged(base, ops.deleteChapter(base, 'ch-1'), ops.upsertCard(base, makeCard({ id: 'c2', ficheId: undefined, chapterId: 'ch-1' })));
    expect(result.conflicts.map((c) => c.key)).toEqual(['chapters/ch-1']);
    const state = after(result, base);
    const settled = resolveConflict(state.local, state.base, result.conflicts[0]!, 'remote', () => 'x');
    expect(ids(merged(settled.base, settled.local, state.remote).merged)).toEqual(['a', 'b', 'c', 'c2', 'd', 'm']);
  });
});

describe('time counted by itself', () => {
  const timed = ops.upsertStudySession(base, makeSession({ id: 'auto-pc', auto: true, type: 'cartes', durationMin: 20 }));
  const minutes = (data: AppData, durationMin: number) => ops.upsertStudySession(data, { ...data.studySessions[0]!, durationMin });

  it('extended here and corrected elsewhere: the correction wins, no question', () => {
    for (const [local, remote] of [[minutes(timed, 25), minutes(timed, 10)], [minutes(timed, 10), minutes(timed, 25)]] as const) {
      const result = merged(timed, local, remote);
      expect(result.conflicts).toEqual([]);
      expect(result.merged.studySessions[0]!.durationMin).toBe(10);
    }
    expect(merged(null, minutes(timed, 25), timed).merged.studySessions[0]!.durationMin).toBe(25);
  });

  it('deleted elsewhere: the deletion wins, no question', () => {
    const result = merged(timed, minutes(timed, 25), ops.deleteStudySession(timed, 'auto-pc'));
    expect(result.conflicts).toEqual([]);
    expect(result.merged.studySessions).toEqual([]);
  });

  it('does not bring back a deleted subject', () => {
    const local = ops.upsertStudySession(base, makeSession({ id: 'auto-m', auto: true, subjectId: 'maths' }));
    expect(merged(base, local, ops.deleteSubject(base, 'maths')).merged.subjects.map((s) => s.id)).toEqual(['histoire']);
  });

  it('a session timed by hand keeps the general rule', () => {
    const manual = ops.upsertStudySession(base, makeSession({ id: 's', durationMin: 20 }));
    expect(merged(manual, minutes(manual, 25), minutes(manual, 10)).conflicts.map((c) => c.key)).toEqual(['studySessions/s']);
  });
});

/** Small deterministic generator (mulberry32), so a failure can be replayed. */
function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomEdits(data: AppData, next: () => number, tag: string, steps: number): AppData {
  let result = data;
  const pick = <T,>(list: readonly T[]): T | undefined => list[Math.floor(next() * list.length)];
  for (let step = 0; step < steps; step += 1) {
    const roll = next();
    const target = pick(result.cards);
    const fiche = pick(result.fiches);
    const chapter = pick(result.chapters);
    if (roll < 0.35 && target) {
      const day = 20 + Math.floor(next() * 9);
      result = answer(result, target.id, { step: Math.floor(next() * 7), lastOn: `2026-12-${day}`, dueOn: '2027-01-15', count: (target.review?.count ?? 0) + 1 });
    } else if (roll < 0.45 && target) result = editCard(result, target.id, next() < 0.5 ? { front: `${target.front} ${tag}` } : { back: `${target.back} ${tag}` });
    else if (roll < 0.5 && target) result = editCard(result, target.id, { suspended: !target.suspended });
    else if (roll < 0.62) {
      const id = `${tag}-${step}-${Math.floor(next() * 1000)}`;
      if (fiche && next() < 0.75) result = ops.upsertCard(result, makeCard({ id, ficheId: fiche.id, subjectId: fiche.subjectId }));
      else if (chapter) result = ops.upsertCard(result, makeCard({ id, ficheId: undefined, chapterId: chapter.id, subjectId: chapter.subjectId }));
    } else if (roll < 0.68 && target) result = ops.deleteCard(result, target.id);
    else if (roll < 0.74 && fiche) result = ops.deleteFiche(result, fiche.id);
    else if (roll < 0.78 && chapter) result = ops.deleteChapter(result, chapter.id);
    else if (roll < 0.8 && result.subjects.length > 1) result = ops.deleteSubject(result, pick(result.subjects)!.id);
    else if (roll < 0.88) result = ops.upsertFiche(result, makeFiche({ id: `${tag}-f${step}-${Math.floor(next() * 1000)}`, subjectId: pick(result.subjects)?.id ?? 'histoire' }));
    else if (roll < 0.94 && fiche) result = ops.setReviewed(result, { kind: 'fiche', id: fiche.id }, true, `2026-12-${20 + Math.floor(next() * 9)}`);
    else if (result.subjects[0]) {
      const own = result.studySessions.find((s) => s.id.startsWith(`auto-${tag}`));
      result = own ? ops.upsertStudySession(result, { ...own, durationMin: own.durationMin + 3 }) : ops.upsertStudySession(result, makeSession({ id: `auto-${tag}`, auto: true, type: 'cartes', subjectId: result.subjects[0].id }));
    }
  }
  return result;
}

describe('random edits on two devices', () => {
  it('always gives valid data, asks only about rewritten texts and deleted fiches, and settles for good', () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const next = rng(seed);
      const local = randomEdits(base, next, 'pc', 6);
      const remote = randomEdits(base, next, 'tel', 6);
      const result = merged(base, local, remote);
      for (const conflict of result.conflicts) {
        if (conflict.scope === 'cards') expect(conflict.fields.every((f) => f === 'front' || f === 'back'), `seed ${seed}`).toBe(true);
        expect(conflict.scope, `seed ${seed}`).not.toBe('studySessions');
      }
      const state = after(result, base);
      const again = merged(state.base, state.local, state.remote);
      expect(again.merged, `seed ${seed}`).toEqual(state.local);
      expect(again.pushed, `seed ${seed}`).toBe(0);
      expect(again.conflicts.map((c) => c.key), `seed ${seed}`).toEqual(result.conflicts.map((c) => c.key));
      let settled = { local: again.merged, base: state.base };
      for (const conflict of again.conflicts) {
        const choice: ConflictChoice = next() < 0.5 ? 'local' : 'remote';
        settled = resolveConflict(settled.local, settled.base, conflict, choice, (label) => label);
      }
      const final = merged(settled.base, settled.local, state.remote);
      expect(final.conflicts.map((c) => c.key), `seed ${seed}`).toEqual([]);
      expect(dataFingerprint(final.upload), `seed ${seed}`).toBe(dataFingerprint(final.merged));

      // No card lost: one that is missing was deleted on one side, or went with its fiche, its chapter or its subject.
      const left = new Set(final.merged.cards.map((c) => c.id));
      const alive = new Set([...final.merged.fiches, ...final.merged.chapters].map((item) => item.id));
      for (const item of [...local.cards, ...remote.cards]) {
        const deletedSomewhere = base.cards.some((c) => c.id === item.id) && (!card(local, item.id) || !card(remote, item.id));
        if (!deletedSomewhere && alive.has(item.ficheId ?? item.chapterId ?? '')) expect(left.has(item.id), `seed ${seed}: ${item.id}`).toBe(true);
      }
      // Each answer: the latest of the two devices.
      for (const item of final.merged.cards) {
        const reviews = [card(local, item.id)?.review, card(remote, item.id)?.review].filter((r) => r !== undefined).map((r) => r.lastOn);
        if (item.review && card(local, item.id) && card(remote, item.id)) expect(reviews, `seed ${seed}`).toContain(item.review.lastOn);
      }
    }
  }, 30_000);

  it('three devices taking turns end up equal, with few sendings (never a loop)', () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      const next = rng(seed * 7919);
      let account: AppData = base;
      let sent = 0;
      const devices = ['pc', 'tel', 'tablette'].map((tag) => ({ tag, data: base as AppData, base: base as AppData | null }));
      const sync = (device: (typeof devices)[number], choose: boolean) => {
        for (let guard = 0; guard < 10; guard += 1) {
          const result = merged(device.base, device.data, account);
          device.data = result.merged;
          device.base = nextBase(device.base, account, result.held, result.conflicts);
          if (dataFingerprint(result.upload) !== dataFingerprint(account)) {
            account = result.upload;
            device.base = nextBase(device.base, account, result.held, result.conflicts);
            sent += 1;
          }
          if (!choose || !result.conflicts.length) return;
          const settled = resolveConflict(device.data, device.base, result.conflicts[0]!, next() < 0.5 ? 'local' : 'remote', (label) => label);
          device.data = settled.local;
          device.base = settled.base;
        }
        throw new Error(`seed ${seed}: conflicts never settle`);
      };
      for (let round = 0; round < 5; round += 1) {
        for (const device of devices) {
          device.data = randomEdits(device.data, next, `${device.tag}${round}`, 2);
          if (next() < 0.7) sync(device, next() < 0.5);
        }
      }
      for (let round = 0; round < 3; round += 1) for (const device of devices) sync(device, true);
      const before = sent;
      for (let round = 0; round < 3; round += 1) for (const device of devices) sync(device, true);
      expect(sent, `seed ${seed}`).toBe(before);
      for (const device of devices) expect(dataFingerprint(device.data), `seed ${seed} ${device.tag}`).toBe(dataFingerprint(account));
    }
  }, 30_000);
});
