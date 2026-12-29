import { describe, expect, it } from 'vitest';
import { makeChapter, makeDeadline, makeFiche } from '../../test/fixtures';
import {
  chapterUnit,
  examProgram,
  isReviewedOn,
  masteryRank,
  nextExams,
  planningDeadlines,
  planningExams,
  reviewCount,
  reviewCountLabel,
  reviewDays,
  todayRevisions,
  withReview,
} from './revisions';

const TODAY = '2026-11-30';

describe('reviews of a fiche or a chapter', () => {
  it('counts the days checked, at most once a day', () => {
    expect(reviewCount({})).toBe(0);
    expect(reviewCount({ reviewedOn: ['2026-11-20', '2026-11-20', '2026-11-25'] })).toBe(2);
  });

  it('counts the date of before P2-M17 (lastReviewedAt alone) as one review', () => {
    expect(reviewDays({ lastReviewedAt: '2026-11-20' })).toEqual(['2026-11-20']);
    expect(reviewDays({ lastReviewedAt: '2026-11-20', reviewedOn: ['2026-11-20', '2026-11-25'] })).toEqual(['2026-11-20', '2026-11-25']);
  });

  it('writes « révisée N fois », with the right gender', () => {
    expect(reviewCountLabel({})).toBe('jamais révisée');
    expect(reviewCountLabel({}, false)).toBe('jamais révisé');
    expect(reviewCountLabel({ reviewedOn: ['2026-11-20', '2026-11-25', '2026-11-30'] })).toBe('révisée 3 fois');
    expect(reviewCountLabel({ lastReviewedAt: '2026-11-20' }, false)).toBe('révisé 1 fois');
  });

  it('checks today once and unchecks it cleanly', () => {
    const fiche = makeFiche({ lastReviewedAt: '2026-11-20', reviewedOn: ['2026-11-20'] });
    const checked = withReview(fiche, TODAY, true);
    expect(checked).toMatchObject({ lastReviewedAt: TODAY, reviewedOn: ['2026-11-20', TODAY] });
    expect(isReviewedOn(checked, TODAY)).toBe(true);
    expect(withReview(checked, TODAY, true)).toBe(checked);
    expect(withReview(checked, TODAY, false)).toEqual(fiche);
    expect(withReview(fiche, TODAY, false)).toBe(fiche);
  });

  it('unchecking the only review removes both fields', () => {
    const checked = withReview(makeFiche(), TODAY, true);
    expect(withReview(checked, TODAY, false)).toEqual(makeFiche());
  });

  it('keeps the days in order when a past day is added', () => {
    const fiche = makeFiche({ lastReviewedAt: TODAY, reviewedOn: [TODAY] });
    expect(withReview(fiche, '2026-11-28', true)).toMatchObject({ lastReviewedAt: TODAY, reviewedOn: ['2026-11-28', TODAY] });
  });
});

describe('next DS', () => {
  const ds = (id: string, date: string, extra = {}) => makeDeadline({ id, date, title: id, ...extra });

  it('takes the next two of DS, composition and bac blanc, soonest first', () => {
    const deadlines = [
      ds('ds-c', '2026-12-14'),
      ds('qcm', '2026-12-01', { type: 'autre' }),
      ds('oral', '2026-12-02', { type: 'oral' }),
      ds('comp', '2026-12-07', { type: 'composition' }),
      ds('ds-a', '2026-12-21', { type: 'bac_blanc' }),
    ];
    expect(nextExams(deadlines, TODAY).map((d) => d.id)).toEqual(['comp', 'ds-c']);
  });

  it('leaves evaluations out (P2-M20): a QCM is a deadline, not a DS', () => {
    const deadlines = [ds('eval-1', '2026-12-01', { type: 'evaluation' }), ds('ds-b', '2026-12-07'), ds('eval-2', '2026-12-08', { type: 'evaluation' }), ds('ds-c', '2026-12-14')];
    expect(nextExams(deadlines, TODAY).map((d) => d.id)).toEqual(['ds-b', 'ds-c']);
  });

  it('slides: once a DS is over, the next one comes in; today still counts', () => {
    const deadlines = [ds('a', '2026-11-30'), ds('b', '2026-12-07'), ds('c', '2026-12-14')];
    expect(nextExams(deadlines, '2026-11-30').map((d) => d.id)).toEqual(['a', 'b']);
    expect(nextExams(deadlines, '2026-12-01').map((d) => d.id)).toEqual(['b', 'c']);
    expect(nextExams(deadlines, '2026-12-15')).toEqual([]);
  });

  it('shows fewer when fewer are coming', () => {
    expect(nextExams([ds('a', '2026-12-07')], TODAY)).toHaveLength(1);
    expect(nextExams([], TODAY)).toEqual([]);
  });
});

describe('program of a DS', () => {
  const fiches = [
    makeFiche({ id: 'f2', title: 'Chine', courseDate: '2026-11-20' }),
    makeFiche({ id: 'f1', title: 'Asie', courseDate: '2026-11-10' }),
    makeFiche({ id: 'f3', title: 'Hors programme' }),
  ];
  const chapters = [makeChapter({ id: 'c2', number: 2, title: 'Guerre froide' }), makeChapter({ id: 'c1', number: 1, title: 'Asie' })];

  it('uses the chapters of the program, in the year’s order', () => {
    const program = examProgram(makeDeadline({ chapterIds: ['c2', 'c1'], ficheIds: ['f1'] }), { deadlines: [], fiches, chapters, subjects: [] }, TODAY);
    expect(program).toMatchObject({ unit: 'chapitre', needsProgram: false });
    expect(program.units.map((u) => [u.kind, u.id])).toEqual([
      ['chapter', 'c1'],
      ['chapter', 'c2'],
    ]);
  });

  it('else uses the fiches listed on the deadline, by course date', () => {
    const program = examProgram(makeDeadline({ ficheIds: ['f2', 'f1'] }), { deadlines: [], fiches, chapters, subjects: [] }, TODAY);
    expect(program).toMatchObject({ unit: 'fiche', needsProgram: false });
    expect(program.units.map((u) => u.id)).toEqual(['f1', 'f2']);
  });

  it('computes the program of a DS when none was chosen, and says when it has nothing new', () => {
    const program = examProgram(makeDeadline(), { deadlines: [], fiches, chapters, subjects: [] }, TODAY);
    expect(program).toMatchObject({ unit: 'chapitre', needsProgram: false, program: { source: 'auto' } });
    expect(program.units.map((u) => u.id)).toEqual(['c1', 'c2']);
    const empty = examProgram(makeDeadline({ subjectId: 'maths' }), { deadlines: [], fiches, chapters, subjects: [] }, TODAY);
    expect(empty).toMatchObject({ units: [], needsProgram: false, program: { empty: 'rien_de_nouveau' } });
  });

  it('asks for a program when the chapters of the program were all deleted', () => {
    expect(examProgram(makeDeadline({ chapterIds: ['gone'] }), { deadlines: [], fiches, chapters, subjects: [] }, TODAY).needsProgram).toBe(true);
  });

  it('tells what was checked today and how many times', () => {
    const data = { deadlines: [], fiches: [makeFiche({ id: 'f1', lastReviewedAt: TODAY, reviewedOn: ['2026-11-20', TODAY] })], chapters: [], subjects: [] };
    const [unit] = examProgram(makeDeadline({ ficheIds: ['f1'] }), data, TODAY).units;
    expect(unit).toMatchObject({ count: 2, reviewedToday: true, lastReviewedAt: TODAY, href: '/fiches/f1' });
  });

  it('gives the program of the two next DS only', () => {
    const deadlines = [makeDeadline({ id: 'a', date: '2026-12-01' }), makeDeadline({ id: 'b', date: '2026-12-02' }), makeDeadline({ id: 'c', date: '2026-12-03' })];
    expect(planningExams({ deadlines, fiches, chapters, subjects: [] }, TODAY).map((p) => p.deadline.id)).toEqual(['a', 'b']);
  });
});

describe('« Révisions du jour »', () => {
  const deadlines = [
    makeDeadline({ id: 'near', date: '2026-12-01', ficheIds: ['f-ok', 'f-moy', 'f-rev', 'shared'] }),
    makeDeadline({ id: 'far', date: '2026-12-07', ficheIds: ['shared', 'f-far-rev'] }),
    makeDeadline({ id: 'third', date: '2026-12-14', ficheIds: ['f-third'] }),
    makeDeadline({ id: 'qcm', date: '2026-12-02', type: 'autre', ficheIds: ['f-qcm'] }),
  ];
  const fiches = [
    makeFiche({ id: 'f-ok', title: 'A', status: 'maitrise' }),
    makeFiche({ id: 'f-moy', title: 'B', status: 'moyen' }),
    makeFiche({ id: 'f-rev', title: 'C', status: 'a_revoir' }),
    makeFiche({ id: 'shared', title: 'D', status: 'a_revoir' }),
    makeFiche({ id: 'f-far-rev', title: 'E', status: 'a_revoir' }),
    makeFiche({ id: 'f-third', title: 'F' }),
    makeFiche({ id: 'f-qcm', title: 'G' }),
  ];
  const data = { deadlines, fiches, chapters: [], subjects: [] };

  it('puts the least mastered first, then the closest DS, and keeps a shared fiche once', () => {
    const list = todayRevisions(data, TODAY);
    expect(list.items.map((i) => i.unit.id)).toEqual(['f-rev', 'shared', 'f-far-rev', 'f-moy', 'f-ok']);
    expect(list.items.find((i) => i.unit.id === 'shared')?.deadline.id).toBe('near');
    expect(list).toMatchObject({ todo: 5, done: 0 });
  });

  it('leaves out the third DS and the small evaluations', () => {
    const ids = todayRevisions(data, TODAY).items.map((i) => i.unit.id);
    expect(ids).not.toContain('f-third');
    expect(ids).not.toContain('f-qcm');
  });

  it('keeps a checked fiche where it was, ticked, and counts it as done', () => {
    const checked = { ...data, fiches: data.fiches.map((f) => (f.id === 'f-rev' ? withReview(f, TODAY, true) : f)) };
    const list = todayRevisions(checked, TODAY);
    expect(list.items.map((i) => i.unit.id)).toEqual(['f-rev', 'shared', 'f-far-rev', 'f-moy', 'f-ok']);
    expect(list.items[0]!.unit.reviewedToday).toBe(true);
    expect(list).toMatchObject({ todo: 4, done: 1 });
  });

  it('shows at most `limit` units to do, and a checked one makes room for the next', () => {
    const many = Array.from({ length: 14 }, (_, i) => makeFiche({ id: `m${String(i).padStart(2, '0')}`, title: `Fiche ${String(i).padStart(2, '0')}` }));
    const big = { deadlines: [makeDeadline({ id: 'big', date: '2026-12-01', ficheIds: many.map((f) => f.id) })], fiches: many, chapters: [], subjects: [] };
    const first = todayRevisions(big, TODAY);
    expect(first.items).toHaveLength(10);
    expect(first).toMatchObject({ todo: 14, done: 0 });
    const after = todayRevisions({ ...big, fiches: big.fiches.map((f) => (f.id === 'm00' ? withReview(f, TODAY, true) : f)) }, TODAY);
    expect(after.items.map((i) => i.unit.id).slice(0, 3)).toEqual(['m00', 'm01', 'm02']);
    expect(after.items).toHaveLength(11);
    expect(after).toMatchObject({ todo: 13, done: 1 });
  });

  it('works with chapters, and mixes them with fiches of another DS', () => {
    const withChapters = {
      deadlines: [makeDeadline({ id: 'a', date: '2026-12-01', chapterIds: ['c1'] }), makeDeadline({ id: 'b', date: '2026-12-02', ficheIds: ['f1'] })],
      fiches: [makeFiche({ id: 'f1', status: 'moyen' })],
      chapters: [makeChapter({ id: 'c1', status: 'maitrise' })],
      subjects: [],
    };
    expect(todayRevisions(withChapters, TODAY).items.map((i) => `${i.unit.kind}:${i.unit.id}`)).toEqual(['chapter:c1', 'fiche:f1']);
  });

  it('sorts chapters and fiches on one scale: not rated or 0, then 1 to 4; the old status of a chapter counts for nothing', () => {
    const level = (id: string, n: number, value?: 0 | 1 | 2 | 3 | 4) => makeChapter({ id, number: n, status: 'maitrise', ...(value === undefined ? {} : { level: value }) });
    const mixed = {
      subjects: [],
      deadlines: [
        makeDeadline({ id: 'a', date: '2026-12-01', chapterIds: ['l4', 'l3', 'l2', 'l1', 'l0', 'none'] }),
        makeDeadline({ id: 'b', date: '2026-12-02', ficheIds: ['ok', 'moy', 'rev'] }),
      ],
      chapters: [level('l4', 1, 4), level('l3', 2, 3), level('l2', 3, 2), level('l1', 4, 1), level('l0', 5, 0), level('none', 6)],
      fiches: [
        makeFiche({ id: 'ok', title: 'A', status: 'maitrise' }),
        makeFiche({ id: 'moy', title: 'B', status: 'moyen' }),
        makeFiche({ id: 'rev', title: 'C', status: 'a_revoir' }),
      ],
    };
    expect(todayRevisions(mixed, TODAY).items.map((i) => i.unit.id)).toEqual(['l0', 'none', 'l1', 'rev', 'l2', 'moy', 'l3', 'l4', 'ok']);
  });

  it('uses the automatic level 1 of a scientific chapter', () => {
    const chapter = makeChapter({ id: 'c1' });
    const own = [makeFiche({ id: 'f1', chapterId: 'c1', status: 'maitrise' })];
    const unitOf = (subjects: { id: string; kind?: 'scientifique' | 'litteraire' }[]) => chapterUnit(chapter, TODAY, { subjects, fiches: own });
    expect(unitOf([{ id: 'histoire', kind: 'scientifique' }]).level).toBe(1);
    expect(unitOf([{ id: 'histoire', kind: 'litteraire' }]).level).toBeUndefined();
    expect(unitOf([])).not.toHaveProperty('status');
    expect(masteryRank(unitOf([]))).toBe(0);
  });

  it('is empty without a DS or without a program', () => {
    expect(todayRevisions({ deadlines: [], fiches, chapters: [], subjects: [] }, TODAY)).toEqual({ items: [], todo: 0, done: 0 });
    expect(todayRevisions({ deadlines: [makeDeadline({ type: 'oral' })], fiches, chapters: [], subjects: [] }, TODAY)).toEqual({ items: [], todo: 0, done: 0 });
  });

  it('takes automatic programs like chosen ones; a DS with nothing new does not hide the other', () => {
    const list = todayRevisions(
      {
        deadlines: [makeDeadline({ id: 'vide', subjectId: 'maths', date: '2026-12-01' }), makeDeadline({ id: 'auto', date: '2026-12-02' })],
        fiches: [],
        chapters: [makeChapter({ id: 'c1' })],
        subjects: [],
      },
      TODAY,
    );
    expect(list.items.map((i) => [i.unit.id, i.deadline.id])).toEqual([['c1', 'auto']]);
  });
});

describe('week of compositions in the Planning', () => {
  // 2026-11-30 is a Monday; the week of compositions starts on Monday 2027-01-04, exactly five weeks later.
  const today = '2026-11-30';
  const comp = (id: string, date: string) => makeDeadline({ id, date, title: id, type: 'composition' });
  const ds = (id: string, date: string) => makeDeadline({ id, date, title: id });
  const ids = (list: { id: string }[]) => list.map((d) => d.id);

  it('adds every composition of the week five weeks before, one per subject', () => {
    const deadlines = [ds('ds-a', '2026-12-07'), ds('ds-b', '2026-12-14'), comp('c-lun', '2027-01-04'), comp('c-mer', '2027-01-06'), comp('c-ven', '2027-01-08')];
    expect(ids(planningDeadlines(deadlines, today))).toEqual(['ds-a', 'ds-b', 'c-lun', 'c-mer', 'c-ven']);
  });

  it('shows the whole week at once, even the days that are more than five weeks away', () => {
    expect(ids(planningDeadlines([comp('c-ven', '2027-01-08')], today))).toEqual(['c-ven']);
    expect(ids(planningDeadlines([comp('c-sam', '2027-01-09')], today))).toEqual(['c-sam']);
  });

  it('waits until the week is five weeks away', () => {
    const deadlines = [ds('ds-a', '2026-12-07'), ds('ds-b', '2026-12-14'), comp('c-later', '2027-01-11')];
    expect(ids(planningDeadlines(deadlines, today))).toEqual(['ds-a', 'ds-b']);
    expect(ids(planningDeadlines(deadlines, '2026-12-07'))).toEqual(['ds-a', 'ds-b', 'c-later']);
  });

  it('does not show a composition twice when it is already among the next two DS', () => {
    const deadlines = [ds('ds-a', '2026-12-07'), comp('c-near', '2026-12-10'), comp('c-next', '2026-12-11')];
    expect(ids(planningDeadlines(deadlines, today))).toEqual(['ds-a', 'c-near', 'c-next']);
  });

  it('leaves out the compositions that are over and the orals (a mock exam still counts as a DS)', () => {
    const deadlines = [comp('c-past', '2026-11-27'), makeDeadline({ id: 'oral', date: '2026-12-20', type: 'oral' }), makeDeadline({ id: 'bb', date: '2027-01-05', type: 'bac_blanc' })];
    expect(ids(planningDeadlines(deadlines, today))).toEqual(['bb']);
  });

  it('only changes the Planning: « Aujourd’hui » still follows the next two DS', () => {
    const data = { deadlines: [ds('ds-a', '2026-12-07'), comp('c-lun', '2027-01-04')], fiches: [], chapters: [], subjects: [] };
    expect(planningExams(data, today).map((p) => p.deadline.id)).toEqual(['ds-a', 'c-lun']);
  });
});
