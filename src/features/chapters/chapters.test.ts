import { describe, expect, it } from 'vitest';
import type { Chapter, RevisionTask } from '../../lib/schemas';
import { DEFAULT_SETTINGS } from '../../lib/schemas';
import { applyImport, checkReferences, parseImport, previewImport } from '../importer/importFormat';
import { deleteChapter, deleteSubject, setChapterStatuses, setTaskDone } from '../../store/operations';
import { makeData, makeDeadline, makeFiche, makeSubject } from '../../test/fixtures';
import { buildPlanInput, chapterTaskId, CHAPTER_FACTOR, generatePlan, passDuration, planFingerprint, taskId } from '../planner/planner';
import {
  chapterLabel,
  createChapter,
  fichesOfChapter,
  nextChapterNumber,
  revisionTarget,
  revisionUnitKey,
  scopeChapters,
  sortChapters,
  suggestedChapters,
} from './chapters';

const chapter = (overrides: Partial<Chapter> = {}): Chapter => ({
  id: 'ch4',
  subjectId: 'histoire',
  number: 4,
  title: 'Dérivation',
  contentMd: '## Cours',
  status: 'a_revoir',
  ...overrides,
});

const task = (overrides: Partial<RevisionTask> = {}): RevisionTask => ({
  id: 't',
  deadlineId: 'ds-1',
  ficheId: 'fiche-1',
  date: '2026-11-30',
  start: '18:00',
  end: '18:45',
  pass: 1,
  done: false,
  ...overrides,
});

describe('chapters', () => {
  it('sorts by number, then start date and title', () => {
    const list = [chapter({ id: 'b', number: 2 }), chapter({ id: 'none', number: undefined }), chapter({ id: 'a', number: 1 })];
    expect(sortChapters(list).map((c) => c.id)).toEqual(['a', 'b', 'none']);
  });

  it('labels a chapter with its number, without repeating it', () => {
    expect(chapterLabel({ number: 4, title: 'Dérivation' })).toBe('Ch4 – Dérivation');
    expect(chapterLabel({ number: 5, title: 'Ch5 – Combinatoire' })).toBe('Ch5 – Combinatoire');
    expect(chapterLabel({ title: 'Sans numéro' })).toBe('Sans numéro');
  });

  it('proposes the next number of the subject', () => {
    expect(nextChapterNumber([chapter({ number: 4 }), chapter({ id: 'x', number: 9, subjectId: 'maths' })], 'histoire')).toBe(5);
    expect(nextChapterNumber([], 'histoire')).toBe(1);
  });

  it('creates an empty chapter to revise', () => {
    expect(createChapter({ id: 'c', subjectId: 's', title: 'T', number: 2 })).toEqual({
      id: 'c',
      subjectId: 's',
      title: 'T',
      number: 2,
      contentMd: '',
      status: 'a_revoir',
    });
  });

  it('lists the fiches of a chapter', () => {
    const fiches = [makeFiche({ id: 'a', chapterId: 'ch4' }), makeFiche({ id: 'b' }), makeFiche({ id: 'c', chapterId: 'ch4', courseDate: '2026-11-20' })];
    expect(fichesOfChapter(fiches, 'ch4').map((f) => f.id)).toEqual(['c', 'a']);
  });

  it('reads the program of a deadline', () => {
    const list = [chapter({ id: 'ch5', number: 5 }), chapter({ id: 'ch4' })];
    expect(scopeChapters({ chapterIds: ['ch5', 'ch4'] }, list).map((c) => c.id)).toEqual(['ch4', 'ch5']);
    expect(scopeChapters({}, list)).toEqual([]);
  });

  it('suggests the chapters since the previous test of the subject', () => {
    const list = [1, 2, 3, 4, 5].map((n) => chapter({ id: `ch${n}`, number: n }));
    const first = makeDeadline({ id: 'ds1', date: '2026-10-05', chapterIds: ['ch1', 'ch2'] });
    expect(suggestedChapters(list, [first], 'histoire', '2026-12-07').map((c) => c.id)).toEqual(['ch3', 'ch4', 'ch5']);
    expect(suggestedChapters(list, [], 'histoire', '2026-12-07')).toHaveLength(5);
    const starts = ['2026-09-10', '2026-10-10', '2026-11-10', '2026-11-24', '2026-12-15'];
    const dated = list.map((c, i) => ({ ...c, startDate: starts[i] }));
    const noProgram = makeDeadline({ id: 'ds0', date: '2026-11-01' });
    // Nothing new since a test that covered the last chapters: the user chooses.
    const latest = makeDeadline({ id: 'ds2', date: '2026-11-27', chapterIds: ['ch4', 'ch5'] });
    expect(suggestedChapters(list, [first, latest], 'histoire', '2026-12-14')).toEqual([]);
    // Ch3 and Ch4 started since the previous test; Ch5 starts after this one.
    expect(suggestedChapters(dated, [noProgram], 'histoire', '2026-12-07').map((c) => c.id)).toEqual(['ch3', 'ch4']);
  });

  it('tells what a session revises', () => {
    const fiches = new Map([['fiche-1', makeFiche()]]);
    const chapters = new Map([['ch4', chapter()]]);
    expect(revisionTarget(task(), fiches, chapters)).toMatchObject({ kind: 'fiche', title: 'Asie-Pacifique', href: '/fiches/fiche-1' });
    expect(revisionTarget(task({ ficheId: undefined, chapterId: 'ch4' }), fiches, chapters)).toMatchObject({
      kind: 'chapter',
      title: 'Ch4 – Dérivation',
      href: '/chapitres/ch4',
    });
    expect(revisionTarget(task({ ficheId: 'gone' }), fiches, chapters)).toBeUndefined();
    expect(revisionUnitKey(task())).toBe('fiche-1');
    expect(revisionUnitKey(task({ ficheId: undefined, chapterId: 'ch4' }))).toBe('chapter:ch4');
  });
});

describe('chapter operations', () => {
  const data = makeData({
    subjects: [makeSubject()],
    chapters: [chapter()],
    fiches: [makeFiche({ chapterId: 'ch4' })],
    deadlines: [makeDeadline({ chapterIds: ['ch4'] })],
    revisionTasks: [task({ ficheId: undefined, chapterId: 'ch4' }), task({ id: 'f' })],
  });

  it('deletes a chapter but keeps its fiches, detached', () => {
    const next = deleteChapter(data, 'ch4');
    expect(next.chapters).toEqual([]);
    expect(next.fiches).toEqual([makeFiche()]);
    expect(next.deadlines[0].chapterIds).toEqual([]);
    expect(next.revisionTasks.map((t) => t.id)).toEqual(['f']);
  });

  it('deletes the chapters and their sessions with their subject', () => {
    const next = deleteSubject(data, 'histoire');
    expect(next.chapters).toEqual([]);
    expect(next.revisionTasks).toEqual([]);
  });

  it('records a chapter as reviewed when its session is done', () => {
    const next = setTaskDone(data, 't', true, '2026-11-30');
    expect(next.chapters[0].lastReviewedAt).toBe('2026-11-30');
    expect(next.fiches[0].lastReviewedAt).toBeUndefined();
  });

  it('sets the mastery of several chapters at once', () => {
    expect(setChapterStatuses(data, { ch4: 'maitrise', unknown: 'moyen' }).chapters[0].status).toBe('maitrise');
  });
});

describe('planning by chapter', () => {
  const settings = DEFAULT_SETTINGS;
  const base = makeData({
    subjects: [makeSubject()],
    chapters: [chapter(), chapter({ id: 'ch5', number: 5, status: 'maitrise' })],
    fiches: [makeFiche({ chapterId: 'ch4' })],
    settings,
  });

  it('revises the chapters on the program, three passes each, as whole chapters', () => {
    const data = { ...base, deadlines: [makeDeadline({ date: '2026-12-14', chapterIds: ['ch4', 'ch5'] })] };
    const { tasks, alerts } = generatePlan(buildPlanInput(data, '2026-11-25'));
    expect(alerts).toEqual([]);
    expect(tasks.every((t) => t.chapterId && !t.ficheId)).toBe(true);
    expect(tasks.map((t) => t.id).sort()).toEqual(
      ['ch4', 'ch5'].flatMap((id) => ([1, 2, 3] as const).map((pass) => chapterTaskId('ds-1', id, pass))).sort(),
    );
    const firstPass = tasks.find((t) => t.id === chapterTaskId('ds-1', 'ch4', 1))!;
    const minutes = Number(firstPass.end.slice(0, 2)) * 60 + Number(firstPass.end.slice(3)) - (Number(firstPass.start.slice(0, 2)) * 60 + Number(firstPass.start.slice(3)));
    expect(minutes).toBe(passDuration('a_revoir', 1, settings, CHAPTER_FACTOR));
  });

  it('keeps planning fiches for a deadline without chapters (as before)', () => {
    const data = { ...base, deadlines: [makeDeadline({ date: '2026-12-14' })] };
    const { tasks } = generatePlan(buildPlanInput(data, '2026-11-25'));
    expect(tasks.map((t) => t.id).sort()).toEqual(([1, 2, 3] as const).map((pass) => taskId('ds-1', 'fiche-1', pass)).sort());
  });

  it('keeps a done chapter session and does not plan its pass again', () => {
    const data = { ...base, deadlines: [makeDeadline({ date: '2026-12-14', chapterIds: ['ch4'] })] };
    const done = task({ id: chapterTaskId('ds-1', 'ch4', 1), ficheId: undefined, chapterId: 'ch4', date: '2026-11-24', done: true });
    const { tasks } = generatePlan(buildPlanInput({ ...data, revisionTasks: [done] }, '2026-11-25'));
    expect(tasks.filter((t) => t.id === done.id)).toEqual([done]);
    expect(tasks).toHaveLength(3);
  });

  it('keeps the fingerprint of data without chapters', () => {
    const data = makeData({ subjects: [makeSubject()], fiches: [makeFiche()], deadlines: [makeDeadline()] });
    expect(planFingerprint({ ...data, chapters: [] })).toBe(planFingerprint(data));
    expect(planFingerprint({ ...data, chapters: [chapter()] })).not.toBe(planFingerprint(data));
  });
});

describe('chapters in an import block', () => {
  const block = {
    format: 'dashboard-import',
    version: 1,
    subjects: [makeSubject()],
    chapters: [chapter()],
    fiches: [makeFiche({ chapterId: 'ch4' })],
    deadlines: [makeDeadline({ chapterIds: ['ch4'] })],
  };

  it('imports chapters, fiches attached to them and deadline programs', () => {
    const parsed = parseImport(JSON.stringify(block));
    if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
    const preview = previewImport(makeData(), parsed.payload);
    expect(preview.errors).toEqual([]);
    expect(preview.summary.find((l) => l.key === 'chapters')).toMatchObject({ created: 1 });
    expect(applyImport(makeData(), parsed.payload).chapters).toEqual([chapter()]);
  });

  it('reports a fiche or a deadline pointing to an unknown chapter', () => {
    const data = applyImport(makeData(), { ...block, chapters: [] } as never);
    expect(checkReferences(data)).toEqual([
      'Fiche « Asie-Pacifique » : chapitre « ch4 » introuvable',
      'Échéance « DS n°2 » : chapitre « ch4 » introuvable',
    ]);
  });

  it('keeps my mastery of a chapter sent again, when asked', () => {
    const mine = makeData({ subjects: [makeSubject()], chapters: [chapter({ status: 'maitrise', lastReviewedAt: '2026-11-20' })] });
    const parsed = parseImport(JSON.stringify({ format: 'dashboard-import', version: 1, chapters: [chapter({ contentMd: 'Nouveau' })] }));
    if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
    expect(applyImport(mine, parsed.payload, { keepProgress: true }).chapters[0]).toMatchObject({
      contentMd: 'Nouveau',
      status: 'maitrise',
      lastReviewedAt: '2026-11-20',
    });
    expect(previewImport(mine, parsed.payload).progressConflicts).toBe(1);
  });

  it('refuses a session revising both a fiche and a chapter', () => {
    const parsed = parseImport(
      JSON.stringify({ format: 'dashboard-import', version: 1, revisionTasks: [task({ chapterId: 'ch4' })] }),
    );
    expect(parsed.ok).toBe(false);
  });
});
