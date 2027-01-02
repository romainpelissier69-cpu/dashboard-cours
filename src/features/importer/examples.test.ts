import { describe, expect, it } from 'vitest';
import { createEmptyData } from '../../store/data';
import { applyImport, parseImport, previewImport } from './importFormat';

// Every example of docs/examples, as raw text, sorted by file name.
const files = Object.entries(
  import.meta.glob<string>('/docs/examples/*.json', { query: '?raw', import: 'default', eager: true }),
).sort(([a], [b]) => a.localeCompare(b));

const validExamples = files.filter(([path]) => !path.includes('erreurs'));

describe('docs/examples', () => {
  it('contains the documented examples', () => {
    expect(files.map(([path]) => path.split('/').pop())).toEqual([
      '01-matieres-et-prof.json',
      '02-fiches-du-soir.json',
      '03-mise-a-jour.json',
      '04-emploi-du-temps.json',
      '05-agenda-et-vacances.json',
      '06-chapitres.json',
      '07-temps-de-revision.json',
      '08-niveaux-de-maitrise.json',
      '09-evaluation.json',
      '10-profil-et-copies.json',
      '11-flashcards.json',
      '12-ma-journee.json',
      'erreurs-exemple.json',
    ]);
  });

  it('valid examples import in order on an empty app, without broken links', () => {
    let data = createEmptyData();
    for (const [path, text] of validExamples) {
      const parsed = parseImport(text);
      expect(parsed.ok, path).toBe(true);
      if (!parsed.ok) continue;
      const preview = previewImport(data, parsed.payload);
      expect(preview.errors, path).toEqual([]);
      expect(preview.nothingToDo, path).toBe(false);
      data = applyImport(data, parsed.payload);
    }
    expect(data.fiches.map((f) => f.id)).toEqual([
      'exemple-histoire-2026-11-17-chine',
      'exemple-histoire-2026-11-17-japon',
      'exemple-maths-2026-11-19-suites',
      'exemple-maths-2026-11-25-recurrence-methode',
      'exemple-maths-2026-12-14-limites-de-suites',
      'exemple-histoire-2026-12-15-guerre-froide',
    ]);
    expect(data.chapters.map((c) => c.id)).toEqual(['exemple-maths-ch1-suites-recurrence', 'exemple-maths-ch2-limites']);
    // P2-M28: 20 flashcards never seen, all from a fiche except one attached to the chapter alone.
    expect(data.cards).toHaveLength(20);
    expect(data.cards.filter((c) => c.review || c.suspended)).toEqual([]);
    expect(data.cards.filter((c) => c.chapterId).map((c) => c.id)).toEqual(['carte-exemple-maths-ch2-limites-01']);
    // P2-M20: a small evaluation, with its fiche, is a deadline of its own type.
    expect(data.deadlines.find((d) => d.type === 'evaluation')).toMatchObject({
      id: 'exemple-evaluation-histoire-2026-12-09',
      weight: 1,
      ficheIds: ['exemple-histoire-2026-11-17-japon'],
    });
    // P2-M23: the student's profile and two copies written by Claude, without any file.
    expect(data.studentProfiles.map((p) => p.subjectId)).toEqual(['exemple-histoire']);
    expect(data.copies.map((c) => [c.kind, c.grade, c.files])).toEqual([
      ['copie', { value: 13.5, outOf: 20 }, undefined],
      ['reference', undefined, undefined],
    ]);
  });

  it('the flashcards example can be imported alone (to try a preview of the app)', () => {
    const parsed = parseImport(files.find(([path]) => path.includes('11-'))![1]);
    if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
    const preview = previewImport(createEmptyData(), parsed.payload, { today: '2026-12-29' });
    expect(preview.errors).toEqual([]);
    expect(preview.warnings).toEqual([]);
  });

  it('the update example updates a fiche of the evening example', () => {
    let data = createEmptyData();
    for (const [, text] of validExamples.slice(0, 2)) {
      const parsed = parseImport(text);
      if (parsed.ok) data = applyImport(data, parsed.payload);
    }
    const update = parseImport(validExamples[2][1]);
    expect(update.ok).toBe(true);
    if (update.ok) {
      expect(previewImport(data, update.payload).items.fiches?.map((i) => i.change)).toEqual(['updated', 'new']);
    }
  });

  it('the error example shows clear messages', () => {
    const [, text] = files.find(([path]) => path.includes('erreurs'))!;
    const parsed = parseImport(text);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.errors).toEqual(
      expect.arrayContaining([
        'Champ « version » : Version 1 attendue',
        'Fiche n°1 « Fiche avec une date impossible » › date du cours : Date inexistante (fiches[0].courseDate)',
        expect.stringMatching(/^Fiche n°2 « Fiche en double.* › statut : Option invalide/),
        expect.stringMatching(/^Fiche n°2 « Fiche en double.* : Clé non reconnue/),
      ]),
    );
  });
});
