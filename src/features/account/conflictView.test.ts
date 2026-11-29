import { describe, expect, it } from 'vitest';
import { makeData, makeFiche, makeSubject } from '../../test/fixtures';
import * as ops from '../../store/operations';
import { choiceLabels, conflictReason, conflictTitle, fieldsToShow, formatValue } from './conflictView';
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
});
