import { describe, expect, it } from 'vitest';
import type { Chapter, Deadline, Fiche } from '../../lib/schemas';
import { makeChapter, makeDeadline, makeFiche } from '../../test/fixtures';
import { autoProgramRule, chapterDate, deadlineProgram, describeProgram, emptyAutoText, preparationProgram } from './program';

const TODAY = '2026-12-21';
const ch = (n: number, startDate?: string, overrides: Partial<Chapter> = {}) => makeChapter({ id: `ch${n}`, number: n, title: `Chapitre ${n}`, startDate, ...overrides });
const run = (deadline: Deadline, data: { deadlines?: Deadline[]; chapters?: Chapter[]; fiches?: Fiche[] }, today = TODAY) =>
  deadlineProgram(deadline, { deadlines: [], chapters: [], fiches: [], ...data }, today);
const ids = (program: { chapters: Chapter[]; fiches: Fiche[] }) => [...program.chapters, ...program.fiches].map((i) => i.id);

const dated = [ch(1, '2026-09-10'), ch(2, '2026-10-10'), ch(3, '2026-11-10'), ch(4, '2026-12-07'), ch(5, '2026-12-15'), ch(6, '2027-02-20')];
const next = makeDeadline({ id: 'next', date: '2027-01-11' });

describe('deadlineProgram: chosen by hand', () => {
  it('always keeps the choice, chapters before fiches, in the year’s order', () => {
    const program = run({ ...next, chapterIds: ['ch3', 'ch1'], ficheIds: ['f1'] }, { chapters: dated, fiches: [makeFiche({ id: 'f1' })] });
    expect(program).toMatchObject({ source: 'manuel', unit: 'chapitre' });
    expect(program.empty).toBeUndefined();
    expect(ids(program)).toEqual(['ch1', 'ch3']);
  });

  it('keeps fiches chosen in a subject that has chapters', () => {
    const program = run({ ...next, ficheIds: ['f1'] }, { chapters: dated, fiches: [makeFiche({ id: 'f1' }), makeFiche({ id: 'f2' })] });
    expect(program).toMatchObject({ source: 'manuel', unit: 'fiche' });
    expect(ids(program)).toEqual(['f1']);
  });

  it('asks for a program again when everything chosen is gone', () => {
    expect(run({ ...next, chapterIds: ['gone'] }, { chapters: dated })).toMatchObject({ source: 'manuel', empty: 'a_preciser' });
  });
});

describe('deadlineProgram: automatic DS', () => {
  it('takes every chapter seen before the date when there is no previous test', () => {
    const program = run(next, { chapters: dated });
    expect(program).toMatchObject({ source: 'auto', unit: 'chapitre' });
    expect(ids(program)).toEqual(['ch1', 'ch2', 'ch3', 'ch4', 'ch5']);
    expect(autoProgramRule(program, TODAY)).toBe('tous les chapitres vus');
  });

  it('starts at the previous DS, composition or bac blanc, not at an evaluation, an oral or an « autre »', () => {
    const small = (['evaluation', 'oral', 'autre'] as const).map((type) => makeDeadline({ id: type, type, date: '2026-12-18' }));
    for (const type of ['DS', 'composition', 'bac_blanc'] as const) {
      const previous = makeDeadline({ id: 'prev', type, date: '2026-11-01' });
      const program = run(next, { chapters: dated, deadlines: [previous, next, ...small] });
      expect(ids(program)).toEqual(['ch3', 'ch4', 'ch5']);
      expect(program.since?.id).toBe('prev');
    }
    expect(ids(run(next, { chapters: dated, deadlines: small }))).toHaveLength(5);
  });

  it('ignores the tests of another subject', () => {
    expect(ids(run(next, { chapters: dated, deadlines: [makeDeadline({ id: 'm', subjectId: 'maths', date: '2026-12-10' })] }))).toHaveLength(5);
  });

  it('gives a chapter started on the day of a test to the next one only', () => {
    const previous = makeDeadline({ id: 'prev', date: '2026-12-07' });
    expect(ids(run(next, { chapters: dated, deadlines: [previous] }))).toEqual(['ch4', 'ch5']);
    expect(ids(run(previous, { chapters: dated, deadlines: [next] }))).toEqual(['ch1', 'ch2', 'ch3']);
  });

  it('after a chosen program: the following numbers, completed by what started since', () => {
    const chapters = [ch(1), ch(2), ch(3), ch(4), ch(2.5, '2026-12-10', { id: 'late', number: 1 })];
    const previous = makeDeadline({ id: 'prev', date: '2026-12-07', chapterIds: ['ch1', 'ch2'] });
    // ch3 was started before the test but left out of it: it is for the next one.
    expect(ids(run(next, { chapters, deadlines: [previous] }))).toEqual(['late', 'ch3', 'ch4']);
    const all = makeDeadline({ id: 'prev', date: '2026-12-07', chapterIds: ['ch3', 'ch4'] });
    expect(run(next, { chapters: [ch(1), ch(2), ch(3), ch(4)], deadlines: [all] })).toMatchObject({ chapters: [], empty: 'rien_de_nouveau' });
  });

  it('dates a chapter by its oldest fiche when it has no start date', () => {
    const fiches = [makeFiche({ id: 'a', chapterId: 'x', courseDate: '2026-12-12' }), makeFiche({ id: 'b', chapterId: 'x', courseDate: '2026-12-01' })];
    const x = makeChapter({ id: 'x', number: undefined });
    expect(chapterDate(x, fiches)).toBe('2026-12-01');
    expect(chapterDate({ ...x, startDate: '2026-11-30' }, fiches)).toBe('2026-11-30');
    expect(chapterDate(x, [])).toBeUndefined();
    const previous = makeDeadline({ id: 'prev', date: '2026-12-07' });
    expect(run(next, { chapters: [x], fiches, deadlines: [previous] }).empty).toBe('rien_de_nouveau');
    expect(ids(run(next, { chapters: [x], fiches, deadlines: [makeDeadline({ id: 'p', date: '2026-11-20' })] }))).toEqual(['x']);
  });

  it('lets a chapter without a date in when it follows the chapters seen before the last test', () => {
    const chapters = [ch(1, '2026-09-10'), ch(2), ch(3, '2026-11-10'), ch(4), makeChapter({ id: 'free', number: undefined, title: 'Sans numéro' })];
    const previous = makeDeadline({ id: 'prev', date: '2026-12-07' });
    expect(ids(run(next, { chapters, deadlines: [previous] }))).toEqual(['ch4', 'free']);
  });

  it('gives a chapter without a date to the closest test to come, not to the one after', () => {
    const later = makeDeadline({ id: 'later', date: '2027-03-22' });
    const data = { chapters: [ch(1), ch(2)], deadlines: [next, later] };
    expect(ids(run(next, data))).toEqual(['ch1', 'ch2']);
    expect(run(later, data)).toMatchObject({ chapters: [], empty: 'rien_de_nouveau', since: next });
  });

  it('takes a chapter added later without any change to the deadline', () => {
    const previous = makeDeadline({ id: 'prev', date: '2026-12-07' });
    const before = run(next, { chapters: dated.slice(0, 4), deadlines: [previous] });
    const after = run(next, { chapters: dated.slice(0, 5), deadlines: [previous] });
    expect(ids(before)).toEqual(['ch4']);
    expect(ids(after)).toEqual(['ch4', 'ch5']);
  });
});

describe('deadlineProgram: composition and bac blanc', () => {
  const composition = makeDeadline({ id: 'compo-2', type: 'composition', date: '2027-02-05' });
  const first = makeDeadline({ id: 'compo-1', type: 'composition', date: '2026-11-01' });
  const between = makeDeadline({ id: 'ds', date: '2026-12-10', chapterIds: ['ch3', 'ch4'] });

  it('goes back to the previous composition, over the DS in between', () => {
    const program = run(composition, { chapters: dated, deadlines: [first, between] });
    expect(ids(program)).toEqual(['ch3', 'ch4', 'ch5']);
    expect(autoProgramRule(program, TODAY)).toBe('chapitres depuis la composition du 1er novembre');
    expect(ids(run(composition, { chapters: dated, deadlines: [between] }))).toHaveLength(5);
  });

  it('takes everything seen for a bac blanc', () => {
    expect(ids(run(makeDeadline({ type: 'bac_blanc', date: '2027-01-11' }), { chapters: dated, deadlines: [first, between] }))).toHaveLength(5);
  });
});

describe('deadlineProgram: subject without chapters', () => {
  const fiches = ['2026-10-01', '2026-11-20', '2026-11-30', '2026-12-10', '2027-01-20'].map((courseDate, i) => makeFiche({ id: `f${i + 1}`, title: `Fiche ${i + 1}`, courseDate }));

  it('applies the rule to the fiches', () => {
    expect(ids(run(next, { fiches }))).toEqual(['f1', 'f2', 'f3', 'f4']);
    const program = run(next, { fiches, deadlines: [makeDeadline({ id: 'prev', date: '2026-11-30' })] });
    expect(program).toMatchObject({ unit: 'fiche', source: 'auto' });
    expect(ids(program)).toEqual(['f3', 'f4']);
    expect(autoProgramRule(program, TODAY)).toBe('fiches depuis le DS du 30 novembre');
  });

  it('leaves out the fiches chosen for the previous test and takes the ones after them', () => {
    const previous = makeDeadline({ id: 'prev', date: '2026-12-01', ficheIds: ['f1'] });
    expect(ids(run(next, { fiches, deadlines: [previous] }))).toEqual(['f2', 'f3', 'f4']);
  });
});

describe('evaluation, oral, autre', () => {
  it('never gets an automatic program; its preparation still counts every fiche of the subject', () => {
    const fiches = [makeFiche({ id: 'a' }), makeFiche({ id: 'b', subjectId: 'maths' })];
    for (const type of ['evaluation', 'oral', 'autre'] as const) {
      const deadline = makeDeadline({ type, date: '2027-01-11' });
      expect(run(deadline, { chapters: dated, fiches })).toMatchObject({ source: 'manuel', chapters: [], fiches: [], empty: 'a_preciser' });
      expect(ids(preparationProgram(deadline, { deadlines: [], chapters: dated, fiches }, TODAY))).toEqual(['a']);
    }
  });
});

describe('wording', () => {
  it('names the rule with its test, and the year only when it is far', () => {
    expect(autoProgramRule({ unit: 'chapitre', since: makeDeadline({ date: '2026-12-07' }) }, TODAY)).toBe('chapitres depuis le DS du 7 décembre');
    expect(autoProgramRule({ unit: 'chapitre', since: makeDeadline({ date: '2026-02-01', type: 'bac_blanc' }) }, TODAY)).toBe('chapitres depuis le bac blanc du 1er février 2026');
    expect(autoProgramRule({ unit: 'fiche' }, TODAY)).toBe('toutes les fiches vues');
  });

  it('says that an empty program fills itself', () => {
    const since = makeDeadline();
    expect(emptyAutoText({ type: 'DS' }, { unit: 'chapitre', since })).toBe('Pas encore de nouveau chapitre pour ce DS. Il se remplira tout seul.');
    expect(emptyAutoText({ type: 'composition' }, { unit: 'fiche', since })).toBe('Pas encore de nouvelle fiche pour cette composition. Elle se remplira toute seule.');
    expect(emptyAutoText({ type: 'DS' }, { unit: 'fiche' }, '« DS 2 »')).toBe('Pas encore de fiche pour « DS 2 ». Le programme se remplira tout seul.');
  });

  it('describes a program in one line', () => {
    expect(describeProgram(run(next, { chapters: dated.slice(0, 2) }))).toBe('Ch1, Ch2 (2 chapitres)');
    expect(describeProgram(run(next, { fiches: [makeFiche()] }))).toBe('1 fiche');
  });
});
