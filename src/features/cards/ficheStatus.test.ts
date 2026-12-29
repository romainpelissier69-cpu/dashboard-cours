import { describe, expect, it } from 'vitest';
import type { Flashcard } from '../../lib/schemas';
import { makeCard, makeFiche } from '../../test/fixtures';
import { ficheStatus, statusSource, withFicheStatus, withStatuses } from './ficheStatus';

/** Cards of a fiche from their steps; null = never seen. */
const cards = (steps: (number | null)[], patch: Partial<Flashcard> = {}): Flashcard[] =>
  steps.map((step, i) =>
    makeCard({ id: `c${i}`, ficheId: 'f1', ...(step === null ? {} : { review: { step, dueOn: '2027-01-05', lastOn: '2026-12-29', count: 1, lapses: 0 } }), ...patch }),
  );
const fiche = makeFiche({ id: 'f1', status: 'maitrise' });

describe('status of a fiche', () => {
  it('is the stored one without cards, or while less than half of them were seen (criterion 4)', () => {
    expect(ficheStatus(fiche, [])).toBe('maitrise');
    expect(ficheStatus(fiche, cards(Array(12).fill(null)))).toBe('maitrise');
    expect(ficheStatus(fiche, cards([...Array(5).fill(0), ...Array(7).fill(null)]))).toBe('maitrise');
    expect(ficheStatus(fiche, cards([...Array(6).fill(0), ...Array(6).fill(null)]))).toBe('a_revoir');
  });

  it.each([
    ['maitrise', [3, 3, 3, 4, 5, 6, 3, 3, 0, 0]], // 80 %
    ['moyen', [3, 3, 3, 4, 5, 6, 3, 0, 0, 0]], // 70 %
    ['moyen', [2, 2, 2, 2, 2, 0, 0, 1, 1, null]], // 50 % at step 2
    ['a_revoir', [2, 2, 2, 2, 1, 1, 1, 1, 1, 1]], // 40 %
    ['a_revoir', [1, 1, 1]],
    ['maitrise', [3]],
    ['moyen', [2, null]],
  ] as const)('%s from the steps %o', (expected, steps) => {
    expect(ficheStatus({ id: 'f1', status: 'moyen' }, cards([...steps]))).toBe(expected);
  });

  it('ignores the cards set aside and those of the other fiches', () => {
    expect(ficheStatus(fiche, cards([0, 0, 0], { suspended: true }))).toBe('maitrise');
    expect(ficheStatus(fiche, cards([0, 0, 0], { ficheId: 'f2' }))).toBe('maitrise');
  });

  it('says where the status comes from', () => {
    expect(statusSource('f1', cards([0], { suspended: true }))).toBe('manual');
    expect(statusSource('f1', cards([0, null, null]))).toBe('waiting');
    expect(statusSource('f1', cards([0, null]))).toBe('cards');
  });

  it('computes a whole list without touching the stored fiches', () => {
    const fiches = [fiche, makeFiche({ id: 'f2', status: 'moyen' })];
    const all = cards([0, 1]);
    const computed = withFicheStatus(fiches, all);
    expect(computed.map((f) => f.status)).toEqual(['a_revoir', 'moyen']);
    expect(fiches[0]!.status).toBe('maitrise');
    expect(computed[1]).toBe(fiches[1]);
    // Same data, same array: the screens that read it are not drawn again.
    expect(withFicheStatus(fiches, all)).toBe(computed);
    expect(withFicheStatus(fiches, [])).toBe(fiches);
    // Computing twice changes nothing: a function may receive data already computed.
    expect(withStatuses({ fiches: computed, cards: all }).fiches).toBe(computed);
  });
});
