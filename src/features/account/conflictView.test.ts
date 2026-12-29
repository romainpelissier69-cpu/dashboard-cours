import { describe, expect, it } from 'vitest';
import { makeChapter, makeCopy, makeData, makeFiche, makeSession, makeSubject } from '../../test/fixtures';
import * as ops from '../../store/operations';
import { choiceLabels, conflictReason, conflictSubjectKind, conflictTitle, fieldLabel, fieldsToShow, formatValue } from './conflictView';
import { describePhase, indicatorView } from './syncStatusText';
import { mergeData } from './merge';

const base = makeData({ subjects: [makeSubject()], fiches: [makeFiche({ id: 'f1', title: 'Asie', contentMd: 'v1' })] });
const edited = (patch: object) => ops.upsertFiche(base, { ...base.fiches[0]!, ...patch });

describe('conflict texts', () => {
  it('names the item and the field changed on both sides', () => {
    const [conflict] = mergeData(base, edited({ contentMd: 'ici' }), edited({ contentMd: 'là-bas' })).conflicts;
    expect(conflictTitle(conflict!)).toBe('Fiche « Asie »');
    expect(conflictReason(conflict!)).toBe('Contenu modifié des deux côtés, différemment.');
    expect(fieldsToShow(conflict!)).toEqual(['contentMd']);
    expect(choiceLabels(conflict!)).toEqual({ local: 'Garder cette version', remote: 'Garder cette version' });
  });

  it('explains a deletion and summarises the item that is left', () => {
    const [conflict] = mergeData(base, edited({ contentMd: 'ici' }), ops.deleteFiche(base, 'f1')).conflicts;
    expect(conflictReason(conflict!)).toMatch(/Supprimé sur un autre appareil/);
    expect(fieldsToShow(conflict!)).toEqual(['title', 'courseDate', 'status', 'contentMd']);
    expect(choiceLabels(conflict!)).toEqual({ local: 'Garder cette version', remote: 'Confirmer la suppression' });
    const [here] = mergeData(base, ops.deleteFiche(base, 'f1'), edited({ contentMd: 'là-bas' })).conflicts;
    expect(choiceLabels(here!)).toEqual({ local: 'Confirmer la suppression', remote: 'Restaurer cette version' });
  });

  it('never shows the start time of a study session (P2-M18)', () => {
    const withSession = ops.upsertStudySession(base, makeSession({ id: 's' }));
    const changed = ops.upsertStudySession(withSession, makeSession({ id: 's', durationMin: 40, start: '18:10' }));
    const [deleted] = mergeData(withSession, ops.deleteStudySession(withSession, 's'), changed).conflicts;
    expect(conflictTitle(deleted!)).toBe('Temps de révision « 2026-11-30 »');
    expect(fieldsToShow(deleted!)).toEqual(['date', 'durationMin', 'type']);
    const [both] = mergeData(withSession, ops.upsertStudySession(withSession, makeSession({ id: 's', durationMin: 50, start: '18:20' })), changed).conflicts;
    expect(fieldsToShow(both!)).toEqual(['durationMin']);
  });

  it('puts the level of a chapter first and its old status aside (P2-M27)', () => {
    const chapter = { id: 'c1', subjectId: 'histoire', title: 'Asie', contentMd: '', status: 'a_revoir' as const };
    const before = ops.upsertChapter(base, chapter);
    const conflictOf = (local: object, remote: object) =>
      mergeData(before, ops.upsertChapter(before, { ...chapter, ...local }), ops.upsertChapter(before, { ...chapter, ...remote })).conflicts[0]!;
    expect(fieldsToShow(conflictOf({ status: 'moyen', title: 'A' }, { status: 'maitrise', title: 'B' }))).toEqual(['title']);
    expect(fieldsToShow(conflictOf({ status: 'moyen' }, { status: 'maitrise' }))).toEqual(['status']);
    expect(fieldLabel('status', 'chapters')).toBe('Ancien statut (sans effet)');
    expect(fieldLabel('status', 'fiches')).toBe('Maîtrise');
  });

  it('names the settings', () => {
    const [conflict] = mergeData(base, ops.updateSettings(base, { dayStart: '08:00' }), ops.updateSettings(base, { dayStart: '06:30' })).conflicts;
    expect(conflictTitle(conflict!)).toBe('Réglages');
    expect(conflictReason(conflict!)).toBe('Début de journée modifié des deux côtés, différemment.');
  });

  it('formats values as plain text', () => {
    expect(formatValue('status', 'maitrise')).toBe('Maîtrisé');
    expect(formatValue('done', true)).toBe('Oui');
    expect(formatValue('tags', [])).toBe('(aucun)');
    expect(formatValue('tags', ['a', 'b'])).toBe('a, b');
    expect(formatValue('preferredWindow', { start: '17:00', end: '19:00' })).toBe('17:00 – 19:00');
    expect(formatValue('notes', undefined)).toBe('(vide)');
    expect(formatValue('contentMd', '<b>x</b>')).toBe('<b>x</b>');
  });
});

describe('indicator and status sentence', () => {
  it('stays hidden while the browser is not linked', () => {
    expect(indicatorView({ phase: 'off', conflicts: [] })).toBeNull();
  });

  it('gives a short label per state', () => {
    expect(indicatorView({ phase: 'idle', conflicts: [] })).toEqual({ label: 'À jour', tone: 'success', spinning: false });
    expect(indicatorView({ phase: 'syncing', conflicts: [] })?.spinning).toBe(true);
    expect(indicatorView({ phase: 'offline', conflicts: [] })?.label).toBe('Hors-ligne');
    const [conflict] = mergeData(base, edited({ contentMd: 'ici' }), edited({ contentMd: 'là-bas' })).conflicts;
    expect(indicatorView({ phase: 'conflicts', conflicts: [conflict!, conflict!] })).toMatchObject({ label: '2 à régler', tone: 'warning' });
  });

  it('describes the conflicts and the other states', () => {
    const [conflict] = mergeData(base, edited({ contentMd: 'ici' }), edited({ contentMd: 'là-bas' })).conflicts;
    expect(describePhase({ phase: 'conflicts', conflicts: [conflict!], message: null })).toBe(
      '1 élément a été modifié des deux côtés : choisis la version à garder. Le reste est synchronisé.',
    );
    expect(describePhase({ phase: 'offline', conflicts: [], message: 'Hors-ligne : …' })).toBe('Hors-ligne : …');
  });

  it('words a mastery level conflict with the level and its label, not a bare number (P2-M19)', () => {
    const maths = makeSubject({ id: 'maths', name: 'Maths', kind: 'scientifique' });
    const start = makeData({ subjects: [maths], chapters: [makeChapter({ id: 'ch-1', subjectId: 'maths', title: 'Suites' })] });
    const rate = (level: number) => ops.upsertChapter(start, { ...start.chapters[0]!, level: level as never });
    const [conflict] = mergeData(start, rate(2), rate(3)).conflicts;
    expect(conflictTitle(conflict!)).toBe('Chapitre « Suites »');
    expect(conflictReason(conflict!)).toBe('Niveau modifié des deux côtés, différemment.');
    expect(fieldsToShow(conflict!)).toEqual(['level']);
    const kind = conflictSubjectKind(conflict!, start.subjects);
    expect(kind).toBe('scientifique');
    expect(formatValue('level', conflict!.local!.level, { scope: 'chapters', subjectKind: kind })).toBe('Niveau 2 – Exercices de base faits ou commencés');
    expect(formatValue('level', 3, { scope: 'chapters', subjectKind: kind })).toBe('Niveau 3 – Approfondissement');
    expect(formatValue('level', 3, { scope: 'chapters', subjectKind: 'litteraire' })).toBe('Niveau 3 – Bien (forme bien, contenu bien à moyen)');
    expect(formatValue('level', 3)).toBe('Niveau 3');
    expect(formatValue('level', undefined)).toBe('(vide)');
  });

  it('words the kind of subject and the note of a practice exam (P2-M19)', () => {
    expect(fieldLabel('kind', 'subjects')).toBe('Type de matière');
    expect(fieldLabel('kind', 'busySlots')).toBe('Genre');
    expect(fieldLabel('note', 'studySessions')).toBe('Note sur l’entraînement');
    expect(fieldLabel('level')).toBe('Niveau');
    expect(formatValue('kind', 'litteraire', { scope: 'subjects' })).toBe('Littéraire');
    expect(formatValue('kind', 'scientifique', { scope: 'subjects' })).toBe('Scientifique');
    expect(formatValue('kind', 'cours', { scope: 'busySlots' })).toBe('cours');
    const histoire = makeSubject({ kind: 'litteraire' });
    const exam = makeSession({ id: 's', type: 'entrainement' });
    const start = ops.upsertStudySession(makeData({ subjects: [histoire] }), exam);
    const rated = (level: number) => ops.upsertStudySession(start, { ...exam, level: level as never });
    const [conflict] = mergeData(start, rated(2), rated(4)).conflicts;
    expect(conflictReason(conflict!)).toBe('Niveau modifié des deux côtés, différemment.');
    expect(formatValue('level', 4, { scope: 'studySessions', subjectKind: conflictSubjectKind(conflict!, start.subjects) })).toBe('Niveau 4 – Excellent (forme et contenu excellents)');
    // A deleted-or-kept session still never shows its start time, but shows its rating.
    const withNote = ops.upsertStudySession(start, { ...exam, level: 3, note: 'Forme bien' });
    const [deleted] = mergeData(start, ops.deleteStudySession(start, 's'), withNote).conflicts;
    expect(fieldsToShow(deleted!)).toEqual(['date', 'durationMin', 'type', 'level', 'note']);
  });
});

describe('conflict texts — copies (P2-M23)', () => {
  it('words the grade, the kind and the files of a copy, never their path', () => {
    const file = { path: 'c-1/p1.jpg', name: 'IMG_0001.jpg', type: 'image/jpeg' as const, size: 400_000 };
    expect(formatValue('grade', { value: 14.5, outOf: 20 })).toBe('14,5/20');
    expect(formatValue('kind', 'reference', { scope: 'copies' })).toBe('Copie de référence');
    expect(formatValue('files', [file])).toBe('IMG_0001.jpg');
    expect(fieldLabel('kind', 'copies')).toBe('Type de copie');
    expect(fieldLabel('analysisMd')).toBe('Analyse');
    const start = makeData({ subjects: [makeSubject()], copies: [makeCopy({ files: [file], analysisMd: 'v1' })] });
    const [deleted] = mergeData(start, ops.deleteCopy(start, 'copie-1'), ops.upsertCopy(start, makeCopy({ files: [file], analysisMd: 'v2' }))).conflicts;
    expect(conflictTitle(deleted!)).toBe('Copie « DS n°2 »');
    expect(fieldsToShow(deleted!)).toEqual(['title', 'date', 'kind', 'files', 'analysisMd']);
  });
});
