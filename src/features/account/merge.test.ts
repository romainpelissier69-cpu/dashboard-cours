import { describe, expect, it } from 'vitest';
import frozen from '../../test/fixtures/v1-backup.json';
import { makeChapter, makeCopy, makeData, makeDeadline, makeFiche, makeSession, makeStudentProfile, makeSubject } from '../../test/fixtures';
import { createEmptyData, type AppData } from '../../store/data';
import { migrate } from '../../store/migrations';
import * as ops from '../../store/operations';
import type { FileRef, RevisionTask } from '../../lib/schemas';
import { buildExport, checkReferences, importPayloadSchema } from '../importer/importFormat';
import { dataFingerprint } from './cloudSync';
import { canKeepBoth, countDeletions, mergeData, nextBase, resolveConflict, type MergeResult } from './merge';

const histoire = makeSubject();
const maths = makeSubject({ id: 'maths', name: 'Maths', color: '#3366CC' });
const f1 = makeFiche({ id: 'f1', title: 'Asie', contentMd: 'Asie v1' });
const f2 = makeFiche({ id: 'f2', title: 'Chine', contentMd: 'Chine v1' });
const f3 = makeFiche({ id: 'f3', subjectId: 'maths', title: 'Suites', contentMd: 'Suites v1' });
const base = makeData({ subjects: [histoire, maths], fiches: [f1, f2, f3], deadlines: [makeDeadline({ ficheIds: ['f1', 'f2'] })] });

function edit(data: AppData, ficheId: string, patch: Partial<typeof f1>): AppData {
  const fiche = data.fiches.find((f) => f.id === ficheId)!;
  return ops.upsertFiche(data, { ...fiche, ...patch });
}

function valid(data: AppData): void {
  expect(importPayloadSchema.safeParse(buildExport(data, '')).success).toBe(true);
  expect(checkReferences(data)).toEqual([]);
}

/** Both sides once the upload is saved: the account holds `upload`, this browser `merged`. */
function afterUpload(result: MergeResult, previousBase: AppData | null) {
  return { base: nextBase(previousBase, result.upload, result.held, result.conflicts), local: result.merged, remote: result.upload };
}

describe('mergeData — changes on one side only', () => {
  it('keeps the changes of two different fiches, without a question (criterion 1)', () => {
    const local = edit(base, 'f1', { contentMd: 'Asie v2 (PC)' });
    const remote = edit(base, 'f2', { contentMd: 'Chine v2 (téléphone)' });
    const result = mergeData(base, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.fiches.map((f) => f.contentMd)).toEqual(['Asie v2 (PC)', 'Chine v2 (téléphone)', 'Suites v1']);
    expect(dataFingerprint(result.upload)).toBe(dataFingerprint(result.merged));
    expect(result.pulled).toBe(1);
    expect(result.pushed).toBe(1);
    valid(result.merged);
  });

  it('changes nothing when only one side changed', () => {
    const local = edit(base, 'f1', { title: 'Asie-Pacifique' });
    const result = mergeData(base, local, base);
    expect(result.merged).toEqual(local);
    expect(dataFingerprint(result.upload)).toBe(dataFingerprint(local));
    expect(result.pulled).toBe(0);
    expect(mergeData(base, base, local).merged.fiches[0]!.title).toBe('Asie-Pacifique');
  });

  it('merges two different fields of the same fiche', () => {
    const local = edit(base, 'f1', { title: 'Asie-Pacifique' });
    const remote = edit(base, 'f1', { contentMd: 'Asie v2' });
    const result = mergeData(base, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.fiches[0]).toMatchObject({ title: 'Asie-Pacifique', contentMd: 'Asie v2' });
    expect(result.upload.fiches[0]).toEqual(result.merged.fiches[0]);
  });

  it('keeps items added on both sides', () => {
    const local = ops.upsertFiche(base, makeFiche({ id: 'f4', title: 'Japon' }));
    const remote = ops.upsertFiche(base, makeFiche({ id: 'f5', title: 'Corée' }));
    const result = mergeData(base, local, remote);
    expect(result.merged.fiches.map((f) => f.id)).toEqual(['f1', 'f2', 'f3', 'f4', 'f5']);
    expect(result.upload.fiches.map((f) => f.id)).toEqual(['f1', 'f2', 'f3', 'f4', 'f5']);
  });

  it('takes the same change made on both sides once', () => {
    const changed = edit(base, 'f1', { status: 'maitrise' });
    const result = mergeData(base, changed, changed);
    expect(result.conflicts).toEqual([]);
    expect(result.merged).toEqual(changed);
    expect(result.pulled + result.pushed).toBe(0);
  });
});

describe('mergeData — conflicts (criterion 2)', () => {
  const local = edit(base, 'f1', { contentMd: 'Asie : version du PC' });
  const remote = edit(base, 'f1', { contentMd: 'Asie : version du téléphone' });

  it('presents the same field changed on both sides, with both versions', () => {
    const result = mergeData(base, local, remote);
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0]).toMatchObject({ key: 'fiches/f1', reason: 'both-changed', fields: ['contentMd'] });
    expect(result.conflicts[0]!.local!.contentMd).toBe('Asie : version du PC');
    expect(result.conflicts[0]!.remote!.contentMd).toBe('Asie : version du téléphone');
    // Nothing overwritten: each side keeps its own version until the choice.
    expect(result.merged.fiches[0]!.contentMd).toBe('Asie : version du PC');
    expect(result.upload.fiches[0]!.contentMd).toBe('Asie : version du téléphone');
    expect(result.held).toEqual(['fiches/f1']);
  });

  it('keeps the other changes flowing while a conflict waits', () => {
    const localMore = edit(local, 'f3', { status: 'moyen' });
    const remoteMore = edit(remote, 'f2', { title: 'Chine (2)' });
    const result = mergeData(base, localMore, remoteMore);
    expect(result.conflicts.map((c) => c.key)).toEqual(['fiches/f1']);
    expect(result.merged.fiches.find((f) => f.id === 'f2')!.title).toBe('Chine (2)');
    expect(result.upload.fiches.find((f) => f.id === 'f3')!.status).toBe('moyen');
  });

  it('presents the conflict again at the next synchronisation, until it is settled', () => {
    const first = mergeData(base, local, remote);
    const state = afterUpload(first, base);
    const again = mergeData(state.base, state.local, state.remote);
    expect(again.conflicts.map((c) => c.key)).toEqual(['fiches/f1']);
    expect(again.merged).toEqual(state.local);
    expect(again.pushed).toBe(0);
  });

  it('sends the version of this browser once chosen', () => {
    const state = afterUpload(mergeData(base, local, remote), base);
    const conflict = mergeData(state.base, state.local, state.remote).conflicts[0]!;
    const settled = resolveConflict(state.local, state.base, conflict, 'local', () => 'unused');
    const next = mergeData(settled.base, settled.local, state.remote);
    expect(next.conflicts).toEqual([]);
    expect(next.upload.fiches[0]!.contentMd).toBe('Asie : version du PC');
    expect(next.merged.fiches[0]!.contentMd).toBe('Asie : version du PC');
  });

  it('takes the version of the account once chosen', () => {
    const state = afterUpload(mergeData(base, local, remote), base);
    const conflict = mergeData(state.base, state.local, state.remote).conflicts[0]!;
    const settled = resolveConflict(state.local, state.base, conflict, 'remote', () => 'unused');
    expect(settled.local.fiches[0]!.contentMd).toBe('Asie : version du téléphone');
    const next = mergeData(settled.base, settled.local, state.remote);
    expect(next.conflicts).toEqual([]);
    expect(next.pushed).toBe(0);
  });

  it('can keep both versions of a fiche (a copy)', () => {
    const conflict = mergeData(base, local, remote).conflicts[0]!;
    expect(canKeepBoth(conflict)).toBe(true);
    const settled = resolveConflict(local, base, conflict, 'both', () => 'asie-copie');
    expect(settled.local.fiches.map((f) => [f.id, f.title, f.contentMd])).toContainEqual(['asie-copie', 'Asie (autre appareil)', 'Asie : version du téléphone']);
    expect(settled.local.fiches.find((f) => f.id === 'f1')!.contentMd).toBe('Asie : version du PC');
    const next = mergeData(settled.base, settled.local, remote);
    expect(next.conflicts).toEqual([]);
    expect(next.upload.fiches).toHaveLength(4);
    valid(next.upload);
  });

  it('is a conflict when two sides add the same id with different contents', () => {
    const local2 = ops.upsertFiche(base, makeFiche({ id: 'f9', title: 'Ici' }));
    const remote2 = ops.upsertFiche(base, makeFiche({ id: 'f9', title: 'Là-bas' }));
    const result = mergeData(base, local2, remote2);
    expect(result.conflicts).toMatchObject([{ key: 'fiches/f9', reason: 'both-changed', fields: ['title'] }]);
    // The base did not know it: it stays unknown, so the conflict stays.
    const state = afterUpload(result, base);
    expect(state.base.fiches.some((f) => f.id === 'f9')).toBe(false);
    expect(mergeData(state.base, state.local, state.remote).conflicts).toHaveLength(1);
  });
});

describe('mergeData — deletions (criterion 4)', () => {
  it('does not bring back an item deleted on one side', () => {
    const deleted = ops.deleteFiche(base, 'f2');
    for (const [local, remote] of [
      [deleted, base],
      [base, deleted],
    ] as const) {
      const result = mergeData(base, local, remote);
      expect(result.conflicts).toEqual([]);
      expect(result.merged.fiches.map((f) => f.id)).toEqual(['f1', 'f3']);
      expect(result.upload.fiches.map((f) => f.id)).toEqual(['f1', 'f3']);
      // The deletion also took the fiche out of the deadline (cascade, conception §5.2).
      expect(result.merged.deadlines[0]!.ficheIds).toEqual(['f1']);
    }
  });

  it('presents a deletion against a change as a conflict, both ways', () => {
    const deleted = ops.deleteFiche(base, 'f2');
    const changed = edit(base, 'f2', { contentMd: 'Chine v2' });
    const there = mergeData(base, changed, deleted);
    expect(there.conflicts).toMatchObject([{ key: 'fiches/f2', reason: 'deleted-there', remote: null }]);
    expect(there.merged.fiches.some((f) => f.id === 'f2')).toBe(true);
    expect(there.upload.fiches.some((f) => f.id === 'f2')).toBe(false);
    valid(there.merged);
    valid(there.upload);

    const here = mergeData(base, deleted, changed);
    expect(here.conflicts).toMatchObject([{ key: 'fiches/f2', reason: 'deleted-here', local: null }]);
    expect(here.merged.fiches.some((f) => f.id === 'f2')).toBe(false);
    expect(here.upload.fiches.find((f) => f.id === 'f2')!.contentMd).toBe('Chine v2');
  });

  it('settles a deletion conflict either way', () => {
    const deleted = ops.deleteFiche(base, 'f2');
    const changed = edit(base, 'f2', { contentMd: 'Chine v2' });
    const result = mergeData(base, changed, deleted);
    const state = afterUpload(result, base);
    const conflict = result.conflicts[0]!;
    const restore = resolveConflict(state.local, state.base, conflict, 'local', () => 'x');
    expect(mergeData(restore.base, restore.local, state.remote).upload.fiches.find((f) => f.id === 'f2')!.contentMd).toBe('Chine v2');
    const remove = resolveConflict(state.local, state.base, conflict, 'remote', () => 'x');
    expect(remove.local.fiches.some((f) => f.id === 'f2')).toBe(false);
    expect(mergeData(remove.base, remove.local, state.remote).conflicts).toEqual([]);
  });

  it('agrees when both sides deleted the same item', () => {
    const deleted = ops.deleteFiche(base, 'f2');
    const result = mergeData(base, deleted, deleted);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.fiches.map((f) => f.id)).toEqual(['f1', 'f3']);
  });

  it('keeps a subject deleted on the account when a fiche was added to it here', () => {
    const remote = ops.deleteSubject(base, 'maths');
    const local = ops.upsertFiche(base, makeFiche({ id: 'f-new', subjectId: 'maths', title: 'Limites' }));
    const result = mergeData(base, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.subjects.map((s) => s.id)).toContain('maths');
    expect(result.upload.subjects.map((s) => s.id)).toContain('maths');
    expect(result.upload.fiches.map((f) => f.id)).toEqual(['f1', 'f2', 'f-new']);
    expect(result.notices).toEqual([expect.stringMatching(/Matière « Maths » gardée/)]);
    valid(result.merged);
    valid(result.upload);
  });

  it('keeps the subject of a fiche in conflict here only, until the conflict is settled', () => {
    const remote = ops.deleteSubject(base, 'maths');
    const local = edit(base, 'f3', { contentMd: 'Suites v2' });
    const result = mergeData(base, local, remote);
    expect(result.conflicts).toMatchObject([{ key: 'fiches/f3', reason: 'deleted-there' }]);
    expect(result.merged.subjects.map((s) => s.id)).toContain('maths');
    expect(result.upload.subjects.map((s) => s.id)).not.toContain('maths');
    expect(result.held).toEqual(['fiches/f3', 'subjects/maths']);
    valid(result.merged);
    valid(result.upload);

    // Still in conflict at the next synchronisation; deleting it then takes the subject away too.
    const state = afterUpload(result, base);
    const again = mergeData(state.base, state.local, state.remote);
    expect(again.conflicts.map((c) => c.key)).toEqual(['fiches/f3']);
    expect(again.upload.subjects.map((s) => s.id)).not.toContain('maths');
    const removed = resolveConflict(again.merged, state.base, again.conflicts[0]!, 'remote', () => 'x');
    const final = mergeData(removed.base, removed.local, state.remote);
    expect(final.conflicts).toEqual([]);
    expect(final.merged.subjects.map((s) => s.id)).toEqual(['histoire']);
  });

  it('takes a deleted fiche out of a deadline changed on the other side', () => {
    const remote = ops.deleteFiche(base, 'f2');
    const deadline = base.deadlines[0]!;
    const local = ops.upsertDeadline(base, { ...deadline, title: 'DS n°3', ficheIds: [...deadline.ficheIds, 'f3'] });
    const result = mergeData(base, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.deadlines[0]).toMatchObject({ title: 'DS n°3', ficheIds: ['f1', 'f3'] });
  });
});

describe('mergeData — fields with their own rule', () => {
  it('merges tags as a set', () => {
    const tagged = edit(base, 'f1', { tags: ['a', 'b'] });
    const local = edit(tagged, 'f1', { tags: ['a', 'b', 'c'] });
    const remote = edit(tagged, 'f1', { tags: ['b', 'd'] });
    const result = mergeData(tagged, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.fiches[0]!.tags).toEqual(['b', 'c', 'd']);
  });

  it('keeps the latest review date', () => {
    const local = edit(base, 'f1', { lastReviewedAt: '2026-11-28' });
    const remote = edit(base, 'f1', { lastReviewedAt: '2026-11-29' });
    const result = mergeData(base, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.fiches[0]!.lastReviewedAt).toBe('2026-11-29');
  });

  it('merges the days of review as a set: two devices checking the same fiche never conflict (P2-M17)', () => {
    const local = edit(base, 'f1', { reviewedOn: ['2026-11-29'], lastReviewedAt: '2026-11-29' });
    const remote = edit(base, 'f1', { reviewedOn: ['2026-11-30'], lastReviewedAt: '2026-11-30' });
    const result = mergeData(base, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.fiches[0]).toMatchObject({ reviewedOn: ['2026-11-29', '2026-11-30'], lastReviewedAt: '2026-11-30' });
    expect(result.upload.fiches[0]).toEqual(result.merged.fiches[0]);
    valid(result.merged);
  });

  it('keeps one day when both devices checked the same fiche the same day', () => {
    const local = edit(base, 'f1', { reviewedOn: ['2026-11-30'], lastReviewedAt: '2026-11-30' });
    const remote = edit(base, 'f1', { reviewedOn: ['2026-11-30'], lastReviewedAt: '2026-11-30', title: 'Asie (renommée)' });
    const result = mergeData(base, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.fiches[0]).toMatchObject({ reviewedOn: ['2026-11-30'], title: 'Asie (renommée)' });
  });

  it('lets an uncheck on one device reach the other (a plain maximum would undo it)', () => {
    const checked = edit(base, 'f1', { reviewedOn: ['2026-11-29', '2026-11-30'], lastReviewedAt: '2026-11-30' });
    const local = edit(checked, 'f1', { reviewedOn: ['2026-11-29'], lastReviewedAt: '2026-11-29' });
    const remote = edit(checked, 'f1', { contentMd: 'Asie v2' });
    const result = mergeData(checked, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.fiches[0]).toMatchObject({ reviewedOn: ['2026-11-29'], lastReviewedAt: '2026-11-29', contentMd: 'Asie v2' });
  });

  it('merges the days of review of a chapter too', () => {
    const chapter = { id: 'c1', subjectId: 'histoire', title: 'Asie', contentMd: '', status: 'a_revoir' as const };
    const withChapter = makeData({ ...base, chapters: [chapter] });
    const local = { ...withChapter, chapters: [{ ...chapter, reviewedOn: ['2026-11-29'], lastReviewedAt: '2026-11-29' }] };
    const remote = { ...withChapter, chapters: [{ ...chapter, reviewedOn: ['2026-11-30'], lastReviewedAt: '2026-11-30' }] };
    const result = mergeData(withChapter, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.chapters[0]!.reviewedOn).toEqual(['2026-11-29', '2026-11-30']);
  });

  it('never asks about planner sessions: done wins, a changed one is kept', () => {
    const task: RevisionTask = { id: 'ds-1__f1__p1', deadlineId: 'ds-1', ficheId: 'f1', date: '2026-12-01', start: '18:00', end: '18:30', pass: 1, done: false };
    const withTask = { ...base, revisionTasks: [task] };
    const local = { ...withTask, revisionTasks: [{ ...task, start: '19:00', end: '19:30' }] };
    const remote = { ...withTask, revisionTasks: [{ ...task, start: '17:00', end: '17:30', done: true }] };
    const result = mergeData(withTask, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.revisionTasks[0]).toMatchObject({ start: '19:00', done: true });
    const replanned = mergeData(withTask, { ...withTask, revisionTasks: [] }, remote);
    expect(replanned.merged.revisionTasks).toHaveLength(1);
  });

  it('merges the settings field by field, and presents the same field changed twice', () => {
    const local = ops.updateSettings(base, { dayStart: '08:00' });
    const remote = ops.updateSettings(base, { dayEnd: '22:00' });
    const result = mergeData(base, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.settings).toMatchObject({ dayStart: '08:00', dayEnd: '22:00' });

    const clash = mergeData(base, ops.updateSettings(base, { dayStart: '08:00' }), ops.updateSettings(base, { dayStart: '06:30' }));
    expect(clash.conflicts).toMatchObject([{ key: 'settings/settings', scope: 'settings', fields: ['dayStart'] }]);
    expect(clash.merged.settings.dayStart).toBe('08:00');
    expect(clash.upload.settings.dayStart).toBe('06:30');
    const state = afterUpload(clash, base);
    expect(mergeData(state.base, state.local, state.remote).conflicts).toHaveLength(1);
    const settled = resolveConflict(state.local, state.base, clash.conflicts[0]!, 'remote', () => 'x');
    expect(settled.local.settings.dayStart).toBe('06:30');
    expect(mergeData(settled.base, settled.local, state.remote).conflicts).toEqual([]);
  });

  it('keeps the date of the last export of this browser, never a conflict', () => {
    const local = ops.updateSettings(base, { lastExportAt: '2026-11-29' });
    const remote = ops.updateSettings(base, { lastExportAt: '2026-11-20' });
    const result = mergeData(base, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.settings.lastExportAt).toBe('2026-11-29');
    expect(result.pulled).toBe(0);
    expect(result.pushed).toBe(0);
  });
});

describe('mergeData — study sessions (P2-M18)', () => {
  it('keeps the sessions added on two devices, without any conflict', () => {
    const local = ops.upsertStudySession(base, makeSession({ id: 'pc', ficheId: 'f1' }));
    const remote = ops.upsertStudySession(base, makeSession({ id: 'phone', subjectId: 'maths', type: 'exercices' }));
    const result = mergeData(base, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.studySessions.map((s) => s.id).sort()).toEqual(['pc', 'phone']);
    expect(result.upload.studySessions.map((s) => s.id).sort()).toEqual(['pc', 'phone']);
    valid(result.merged);
  });

  it('keeps a session whose fiche was deleted on the other device, without the link', () => {
    const local = ops.upsertStudySession(base, makeSession({ id: 's', ficheId: 'f2' }));
    const remote = ops.deleteFiche(base, 'f2');
    const result = mergeData(base, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.studySessions).toEqual([makeSession({ id: 's' })]);
    valid(result.merged);
    valid(result.upload);
  });

  it('keeps a subject deleted on the account when a session was timed on it here', () => {
    const local = ops.upsertStudySession(base, makeSession({ id: 's', subjectId: 'maths' }));
    const remote = ops.deleteSubject(base, 'maths');
    const result = mergeData(base, local, remote);
    expect(result.merged.subjects.map((s) => s.id)).toContain('maths');
    expect(result.merged.studySessions.map((s) => s.id)).toEqual(['s']);
    valid(result.merged);
  });

  it('does not bring back a session deleted on one side', () => {
    const withSession = ops.upsertStudySession(base, makeSession({ id: 's' }));
    const result = mergeData(withSession, ops.deleteStudySession(withSession, 's'), withSession);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.studySessions).toEqual([]);
    expect(result.upload.studySessions).toEqual([]);
  });
});

describe('mergeData — student profile and copies (P2-M23)', () => {
  const photo = (name: string): FileRef => ({ path: `c-1/${name}.jpg`, name: `${name}.jpg`, type: 'image/jpeg', size: 400_000, thumb: true });
  const withCopy = ops.upsertCopy(base, makeCopy({ deadlineId: 'ds-1', files: [photo('p1')] }));

  it('keeps the photos added to the same copy on two devices, without any conflict', () => {
    const local = ops.upsertCopy(withCopy, makeCopy({ deadlineId: 'ds-1', files: [photo('p1'), photo('pc')] }));
    const remote = ops.upsertCopy(withCopy, makeCopy({ deadlineId: 'ds-1', files: [photo('p1'), photo('tel')] }));
    const result = mergeData(withCopy, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.copies[0].files?.map((f) => f.name)).toEqual(['p1.jpg', 'pc.jpg', 'tel.jpg']);
    expect(result.upload.copies[0].files).toEqual(result.merged.copies[0].files);
    valid(result.merged);
  });

  it('removes a photo removed on one device while the other changed the analysis', () => {
    const local = ops.upsertCopy(withCopy, makeCopy({ deadlineId: 'ds-1', files: [] }));
    const remote = ops.upsertCopy(withCopy, makeCopy({ deadlineId: 'ds-1', files: [photo('p1')], analysisMd: 'Bonne intro' }));
    const result = mergeData(withCopy, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.copies[0]).toMatchObject({ files: [], analysisMd: 'Bonne intro' });
  });

  it('makes two different grades a conflict, worded in full', () => {
    const local = ops.upsertCopy(withCopy, makeCopy({ deadlineId: 'ds-1', files: [photo('p1')], grade: { value: 14, outOf: 20 } }));
    const remote = ops.upsertCopy(withCopy, makeCopy({ deadlineId: 'ds-1', files: [photo('p1')], grade: { value: 15, outOf: 20 } }));
    const result = mergeData(withCopy, local, remote);
    expect(result.conflicts.map((c) => [c.key, c.fields])).toEqual([['copies/copie-1', ['grade']]]);
  });

  it('keeps a copy whose deadline was deleted on the other device, without the link', () => {
    const local = ops.upsertCopy(withCopy, makeCopy({ deadlineId: 'ds-1', files: [photo('p1')], analysisMd: 'Relu' }));
    const remote = ops.deleteDeadline(withCopy, 'ds-1');
    const result = mergeData(withCopy, local, remote);
    expect(result.merged.copies[0]).not.toHaveProperty('deadlineId');
    expect(result.merged.copies[0].analysisMd).toBe('Relu');
    valid(result.merged);
    valid(result.upload);
  });

  it('drops the link of a copy to a deadline in conflict, never the copy (known limit, like the chapter of a fiche)', () => {
    // The DS is deleted here and renamed on the phone, which adds a copy of it meanwhile.
    const local = ops.deleteDeadline(base, 'ds-1');
    const renamed = ops.upsertDeadline(base, { ...base.deadlines[0], title: 'DS renommé' });
    const remote = ops.upsertCopy(renamed, makeCopy({ deadlineId: 'ds-1' }));
    const first = mergeData(base, local, remote);
    expect(first.conflicts.map((c) => c.key)).toEqual(['deadlines/ds-1']);
    expect(first.merged.copies[0]).not.toHaveProperty('deadlineId');
    expect(first.upload.copies[0].deadlineId).toBe('ds-1');
    const state = afterUpload(first, base);
    const again = mergeData(state.base, state.local, state.remote);
    // The copy, its grade and its files are kept on both sides; only the optional link goes.
    expect(again.upload.copies.map((c) => c.id)).toEqual(['copie-1']);
    expect(again.upload.copies[0]).not.toHaveProperty('deadlineId');
    valid(again.upload);
  });

  it('keeps a subject deleted on the account when a copy was added to it here', () => {
    const local = ops.upsertCopy(base, makeCopy({ id: 'c-maths', subjectId: 'maths' }));
    const remote = ops.deleteSubject(base, 'maths');
    const result = mergeData(base, local, remote);
    expect(result.merged.subjects.map((s) => s.id)).toContain('maths');
    expect(result.notices).toHaveLength(1);
    valid(result.merged);
  });

  it('merges the profile written on two devices field by field (same id for the same subject)', () => {
    const withProfile = ops.upsertStudentProfile(base, makeStudentProfile());
    const local = ops.upsertStudentProfile(withProfile, makeStudentProfile({ strengths: ['Introduction', 'Plan'], updatedAt: '2026-12-02' }));
    const remote = ops.upsertStudentProfile(withProfile, makeStudentProfile({ notesMd: 'Revoir les dates', updatedAt: '2026-12-03' }));
    const result = mergeData(withProfile, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.studentProfiles).toEqual([
      makeStudentProfile({ strengths: ['Introduction', 'Plan'], notesMd: 'Revoir les dates', updatedAt: '2026-12-03' }),
    ]);
  });

  it('keeps one profile per subject when two devices imported it under two ids', () => {
    const local = ops.upsertStudentProfile(base, makeStudentProfile({ id: 'profil-a' }));
    const remote = ops.upsertStudentProfile(base, makeStudentProfile({ id: 'profil-b' }));
    const result = mergeData(base, local, remote);
    expect(result.merged.studentProfiles.map((p) => p.id)).toEqual(['profil-a']);
    valid(result.merged);
    valid(result.upload);
  });
});

describe('mergeData — mastery levels (P2-M19)', () => {
  const chapter = makeChapter({ id: 'ch-1', subjectId: 'maths', number: 1, title: 'Suites' });
  const withChapter = makeData({ ...base, chapters: [chapter] });
  const setLevel = (data: AppData, level: number | undefined): AppData => {
    const { level: _old, ...rest } = data.chapters[0]!;
    void _old;
    return ops.upsertChapter(data, { ...rest, ...(level !== undefined ? { level: level as never } : {}) });
  };

  it('takes a level entered on one device only, without any conflict', () => {
    const result = mergeData(withChapter, setLevel(withChapter, 2), withChapter);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.chapters[0]!.level).toBe(2);
    const other = mergeData(withChapter, withChapter, setLevel(withChapter, 4));
    expect(other.merged.chapters[0]!.level).toBe(4);
    valid(result.merged);
  });

  it('merges a level on one device with a status or a course edited on the other', () => {
    const remote = ops.upsertChapter(withChapter, { ...chapter, status: 'maitrise', contentMd: '# Suites' });
    const result = mergeData(withChapter, setLevel(withChapter, 3), remote);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.chapters[0]).toMatchObject({ level: 3, status: 'maitrise', contentMd: '# Suites' });
  });

  it('presents the same level changed differently as a conflict on the field « level »', () => {
    const result = mergeData(withChapter, setLevel(withChapter, 2), setLevel(withChapter, 3));
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0]).toMatchObject({ scope: 'chapters', id: 'ch-1', fields: ['level'] });
    expect(result.conflicts[0]!.local).toMatchObject({ level: 2 });
    expect(result.conflicts[0]!.remote).toMatchObject({ level: 3 });
  });

  it('treats the same level on both devices as no change, and a removed level as a change', () => {
    expect(mergeData(withChapter, setLevel(withChapter, 2), setLevel(withChapter, 2)).conflicts).toEqual([]);
    const rated = setLevel(withChapter, 2);
    const result = mergeData(rated, setLevel(rated, undefined), rated);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.chapters[0]).not.toHaveProperty('level');
  });

  it('takes the kind of a subject chosen on one device, and conflicts when both choose differently', () => {
    const setKind = (data: AppData, kind: 'scientifique' | 'litteraire'): AppData =>
      ops.upsertSubject(data, { ...data.subjects.find((s) => s.id === 'maths')!, kind });
    const result = mergeData(base, setKind(base, 'scientifique'), base);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.subjects.find((s) => s.id === 'maths')!.kind).toBe('scientifique');
    const clash = mergeData(base, setKind(base, 'scientifique'), setKind(base, 'litteraire'));
    expect(clash.conflicts[0]).toMatchObject({ scope: 'subjects', id: 'maths', fields: ['kind'] });
  });

  it('merges the level and the note of a practice exam field by field, and conflicts on the same note', () => {
    const exam = makeSession({ id: 'dissert', type: 'entrainement', subjectId: 'histoire' });
    const start = ops.upsertStudySession(base, exam);
    const local = ops.upsertStudySession(start, { ...exam, level: 3 });
    const remote = ops.upsertStudySession(start, { ...exam, note: 'Contenu bien' });
    const result = mergeData(start, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.studySessions[0]).toMatchObject({ level: 3, note: 'Contenu bien' });
    valid(result.merged);
    const clash = mergeData(start, ops.upsertStudySession(start, { ...exam, note: 'A' }), ops.upsertStudySession(start, { ...exam, note: 'B' }));
    expect(clash.conflicts[0]).toMatchObject({ scope: 'studySessions', fields: ['note'] });
  });
});

describe('mergeData — without a base', () => {
  it('keeps everything that exists on one side and presents every difference', () => {
    const local = edit(ops.deleteFiche(base, 'f3'), 'f1', { contentMd: 'Asie ici' });
    const remote = ops.upsertFiche(edit(base, 'f1', { contentMd: 'Asie là-bas' }), makeFiche({ id: 'f5', title: 'Corée' }));
    const result = mergeData(null, local, remote);
    // Nothing deleted: the deletion of f3 cannot be told from an addition on the account.
    expect(result.merged.fiches.map((f) => f.id)).toEqual(['f1', 'f2', 'f3', 'f5']);
    expect(result.conflicts.map((c) => c.key)).toEqual(['fiches/f1']);
    const state = afterUpload(result, null);
    expect(state.base.fiches.some((f) => f.id === 'f1')).toBe(false);
    expect(mergeData(state.base, state.local, state.remote).conflicts.map((c) => c.key)).toEqual(['fiches/f1']);
  });

  it('keeps a settings conflict without a base until it is settled', () => {
    const result = mergeData(null, ops.updateSettings(base, { dayStart: '08:00' }), ops.updateSettings(base, { dayStart: '06:30' }));
    expect(result.conflicts.map((c) => c.key)).toEqual(['settings/settings']);
    const state = afterUpload(result, null);
    expect(mergeData(state.base, state.local, state.remote).conflicts.map((c) => c.key)).toEqual(['settings/settings']);
  });
});

describe('mergeData — frozen V1 backup', () => {
  const { planMeta: _planMeta, ...v1 } = migrate(frozen.state, frozen.version);
  void _planMeta;

  it('leaves identical copies unchanged', () => {
    const result = mergeData(v1, v1, v1);
    expect(result.conflicts).toEqual([]);
    expect(result.merged).toEqual(v1);
    expect(dataFingerprint(result.upload)).toBe(dataFingerprint(v1));
    expect(result.pulled + result.pushed).toBe(0);
  });

  it('merges changes made on each side of the frozen data into valid data', () => {
    const [first, second] = v1.fiches;
    const local = ops.upsertFiche(v1, { ...first!, contentMd: `${first!.contentMd}\n\nAjout du PC` });
    const remote = ops.deleteDeadline(ops.upsertFiche(v1, { ...second!, title: `${second!.title} (bis)` }), v1.deadlines[0]!.id);
    const result = mergeData(v1, local, remote);
    expect(result.conflicts).toEqual([]);
    expect(result.merged.fiches.find((f) => f.id === first!.id)!.contentMd).toMatch(/Ajout du PC$/);
    expect(result.merged.fiches.find((f) => f.id === second!.id)!.title).toMatch(/\(bis\)$/);
    expect(result.merged.deadlines.some((d) => d.id === v1.deadlines[0]!.id)).toBe(false);
    valid(result.merged);
    expect(dataFingerprint(result.upload)).toBe(dataFingerprint(result.merged));
  });

  it('merges the frozen data with an empty base without losing anything', () => {
    const result = mergeData(null, v1, createEmptyData());
    expect(result.merged).toEqual({ ...v1 });
    expect(result.conflicts.map((c) => c.scope)).toEqual(result.conflicts.length ? ['settings'] : []);
  });
});

describe('countDeletions', () => {
  it('counts the account items an upload would delete', () => {
    expect(countDeletions(base, base)).toBe(0);
    expect(countDeletions(base, ops.deleteSubject(base, 'histoire'))).toBe(4); // subject, two fiches, the deadline
  });
});

describe('mergeData — random edits on both sides', () => {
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

  function randomEdits(data: AppData, next: () => number, tag: string): AppData {
    let result = data;
    for (let step = 0; step < 4; step += 1) {
      const roll = next();
      const fiche = result.fiches[Math.floor(next() * result.fiches.length)];
      if (roll < 0.3 && fiche) result = edit(result, fiche.id, { contentMd: `${fiche.contentMd} ${tag}${step}` });
      else if (roll < 0.45 && fiche) result = edit(result, fiche.id, { status: next() < 0.5 ? 'moyen' : 'maitrise' });
      else if (roll < 0.6 && fiche) result = ops.deleteFiche(result, fiche.id);
      else if (roll < 0.75) result = ops.upsertFiche(result, makeFiche({ id: `${tag}-${step}`, subjectId: next() < 0.5 ? 'maths' : 'histoire', title: `Nouvelle ${tag}` }));
      else if (roll < 0.82) result = ops.deleteSubject(result, next() < 0.5 ? 'maths' : 'histoire');
      else if (roll < 0.88) result = ops.updateSettings(result, { dayStart: next() < 0.5 ? '07:00' : '08:00' });
      else if (roll < 0.94) {
        // A copy with a photo (P2-M23). Not linked to the DS: a link to an item in conflict is dropped one round
        // later (tested on its own below), as for the chapter of a fiche.
        const file = { path: `${tag}-${step}/p.jpg`, name: 'p.jpg', type: 'image/jpeg' as const, size: 1000 };
        const copy = result.copies[0];
        result = copy && next() < 0.5
          ? ops.upsertCopy(result, { ...copy, files: [...(copy.files ?? []), file] })
          : ops.upsertCopy(result, makeCopy({ id: `${tag}-copy-${step}`, files: [file] }));
      } else {
        const deadline = result.deadlines[0];
        if (deadline) result = ops.upsertDeadline(result, { ...deadline, title: `DS ${tag}` });
      }
    }
    return result;
  }

  it('always gives valid data on both sides, stable once uploaded', () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const next = rng(seed);
      const local = randomEdits(base, next, 'pc');
      const remote = randomEdits(base, next, 'tel');
      const result = mergeData(base, local, remote);
      valid(result.merged);
      valid(result.upload);
      // A conflict only where both sides changed something.
      for (const conflict of result.conflicts) expect(conflict.local ?? conflict.remote).not.toBeNull();
      // Nothing changed on one side only is lost: what only this browser changed reaches the account.
      const state = afterUpload(result, base);
      const again = mergeData(state.base, state.local, state.remote);
      expect(again.merged).toEqual(state.local);
      expect(again.pushed).toBe(0);
      expect(again.conflicts.map((c) => c.key)).toEqual(result.conflicts.map((c) => c.key));
      // Settling every conflict in favour of this browser makes both sides equal.
      let settled = { local: again.merged, base: state.base };
      for (const conflict of again.conflicts) settled = resolveConflict(settled.local, settled.base, conflict, 'local', (label) => label);
      const final = mergeData(settled.base, settled.local, state.remote);
      expect(final.conflicts).toEqual([]);
      expect(dataFingerprint(final.upload)).toBe(dataFingerprint(final.merged));
    }
  });
});
