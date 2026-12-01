import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../lib/schemas';
import { makeChapter, makeCopy, makeData, makeDeadline, makeFiche, makeSession, makeStudentProfile, makeSubject, makeTeacher } from '../../test/fixtures';
import {
  hasBrokenFormula,
  applyImport,
  buildExport,
  checkReferences,
  describeIssuePath,
  exportFileName,
  extractJson,
  formatSummaryLine,
  MAX_IMPORT_BYTES,
  parseImport,
  previewImport,
  type ImportPayload,
} from './importFormat';

const payload: ImportPayload = {
  format: 'dashboard-import',
  version: 1,
  createdAt: '2026-11-17T21:30:00+01:00',
  subjects: [makeSubject()],
  teachers: [makeTeacher()],
  fiches: [makeFiche(), makeFiche({ id: 'fiche-2', title: 'Chine' })],
  deadlines: [makeDeadline()],
};

const errorsOf = (text: string): string[] => {
  const result = parseImport(text);
  if (result.ok) throw new Error('expected the import to be refused');
  return result.errors;
};

describe('extractJson', () => {
  const json = '{ "format": "dashboard-import", "version": 1 }';

  it('keeps a bare JSON object', () => {
    expect(extractJson(`  ${json}\n`)).toBe(json);
  });

  it('takes the content of a ```json block from a chat answer', () => {
    expect(extractJson(`Voici le bloc :\n\n\`\`\`json\n${json}\n\`\`\`\n\nBonne révision !`)).toBe(json);
  });

  it('is not fooled by code fences inside a fiche', () => {
    const withCode = JSON.stringify({ contentMd: 'Exemple :\n```python\nprint(1)\n```' }, null, 2);
    expect(extractJson(`\`\`\`json\n${withCode}\n\`\`\``)).toBe(withCode);
  });

  it('cuts the text around an object without fences', () => {
    expect(extractJson(`Voici : ${json} Fin.`)).toBe(json);
  });

  it('ignores a byte order mark', () => {
    expect(extractJson(`${String.fromCharCode(0xfeff)}${json}`)).toBe(json);
  });
});

describe('parseImport', () => {
  it('accepts the documented format, bare or inside a chat answer', () => {
    expect(parseImport(JSON.stringify(payload)).ok).toBe(true);
    expect(parseImport(`Voilà :\n\`\`\`json\n${JSON.stringify(payload, null, 2)}\n\`\`\``).ok).toBe(true);
  });

  it('gives the line and column of a JSON syntax error', () => {
    expect(errorsOf('{\n  "format": "dashboard-import",\n  oops\n}')[0]).toMatch(/^JSON invalide à la ligne 3, colonne 3/);
  });

  it('explains a truncated block', () => {
    expect(errorsOf('{ "format": "dashboard-import", "version": 1, "fiches": [')[0]).toMatch(/^JSON incomplet/);
  });

  it('explains a chat answer cut in the middle of the block', () => {
    const full = JSON.stringify(payload, null, 2);
    // Cut after a closing brace: the text still ends with "}", but the fence and the outer object are not closed.
    const cut = full.slice(0, full.indexOf('}') + 1);
    expect(errorsOf(`Voici le bloc :\n\`\`\`json\n${cut}`)[0]).toMatch(/^JSON incomplet/);
    expect(errorsOf(cut)[0]).toMatch(/^JSON incomplet/);
  });

  it('does not mistake brackets inside strings for a cut block', () => {
    expect(errorsOf('{ "format": "dashboard-import", "note": "a { [ \\" b", oops }')[0]).toMatch(/^JSON invalide/);
  });

  it('rejects blocks over 5 MB and empty blocks', () => {
    expect(errorsOf(' '.repeat(MAX_IMPORT_BYTES + 1))).toEqual(['Bloc trop volumineux (5 Mo maximum).']);
    expect(errorsOf('   ')).toEqual(['Le bloc est vide.']);
  });

  it('requires the version', () => {
    const { version: _version, ...withoutVersion } = payload;
    void _version;
    expect(errorsOf(JSON.stringify(withoutVersion))).toContain('Champ « version » : Version 1 attendue');
  });

  it('names the faulty item and field in French, with the technical path', () => {
    const errors = errorsOf(
      JSON.stringify({
        ...payload,
        fiches: [makeFiche(), { ...makeFiche({ id: 'fiche-2', title: 'Japon', courseDate: '2026-13-01' }), couleur: 'rouge' }],
      }),
    );
    expect(errors).toContain('Fiche n°2 « Japon » › date du cours : Date inexistante (fiches[1].courseDate)');
    expect(errors.some((e) => e.startsWith('Fiche n°2 « Japon » : Clé non reconnue') && e.endsWith('(fiches[1])'))).toBe(true);
  });

  it('says plainly when a field is missing', () => {
    const { title: _title, ...withoutTitle } = makeFiche();
    void _title;
    expect(errorsOf(JSON.stringify({ ...payload, fiches: [withoutTitle] }))).toContain(
      'Fiche n°1 « fiche-1 » › titre : Champ obligatoire manquant (fiches[0].title)',
    );
  });

  it('rejects duplicate ids', () => {
    expect(errorsOf(JSON.stringify({ ...payload, fiches: [makeFiche(), makeFiche()] }))).toContain(
      'Fiche n°2 « Asie-Pacifique » › identifiant : Identifiant en double : « fiche-1 » (fiches[1].id)',
    );
  });
});

describe('describeIssuePath', () => {
  it('describes root fields, lists, items and settings', () => {
    expect(describeIssuePath([], {})).toBe('Bloc JSON');
    expect(describeIssuePath(['fiches'], {})).toBe('Liste « fiches »');
    expect(describeIssuePath(['deadlines', 0, 'ficheIds', 2], { deadlines: [{ title: 'DS' }] })).toBe(
      'Échéance n°1 « DS » › fiches du périmètre (ficheIds) › n°3',
    );
    expect(describeIssuePath(['settings', 'dayEnd'], {})).toBe('Paramètres › fin de journée');
  });
});

describe('applyImport', () => {
  it('creates then updates by id (idempotent)', () => {
    const once = applyImport(makeData(), payload);
    const twice = applyImport(once, payload);
    expect(twice).toEqual(once);
    expect(once.fiches).toHaveLength(2);
    expect(once.subjects[0].teacherId).toBe('prof-histoire');
  });

  it('never deletes existing items', () => {
    const existing = makeData({ subjects: [makeSubject({ id: 'maths', name: 'Maths' })] });
    const next = applyImport(existing, { format: 'dashboard-import', version: 1, subjects: [makeSubject()] });
    expect(next.subjects.map((s) => s.id)).toEqual(['maths', 'histoire']);
  });

  it('keeps the teacher link when the incoming subject has none', () => {
    const existing = applyImport(makeData(), payload);
    const next = applyImport(existing, { format: 'dashboard-import', version: 1, subjects: [makeSubject({ coef: 4 })] });
    expect(next.subjects[0]).toMatchObject({ coef: 4, teacherId: 'prof-histoire' });
  });

  it('can keep the revision progress of existing fiches', () => {
    const existing = makeData({
      subjects: [makeSubject()],
      fiches: [makeFiche({ status: 'maitrise', lastReviewedAt: '2026-11-15' })],
    });
    const update: ImportPayload = {
      format: 'dashboard-import',
      version: 1,
      fiches: [makeFiche({ contentMd: '# Nouveau contenu', status: 'a_revoir' })],
    };
    expect(applyImport(existing, update).fiches[0]).toMatchObject({ status: 'a_revoir', contentMd: '# Nouveau contenu' });
    expect(applyImport(existing, update, { keepProgress: true }).fiches[0]).toEqual(
      makeFiche({ contentMd: '# Nouveau contenu', status: 'maitrise', lastReviewedAt: '2026-11-15' }),
    );
  });
});

describe('days of review (P2-M17)', () => {
  const reviewed = makeFiche({ status: 'maitrise', lastReviewedAt: '2026-11-30', reviewedOn: ['2026-11-20', '2026-11-30'] });

  it('survives an export followed by an import (a backup keeps the checks)', () => {
    const data = makeData({ subjects: [makeSubject()], fiches: [reviewed] });
    const parsed = parseImport(JSON.stringify(buildExport(data, '2026-11-30T20:00:00.000Z')));
    if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
    expect(applyImport(makeData(), parsed.payload).fiches[0]).toEqual(reviewed);
  });

  it('keeps the existing days when a fiche is sent again with the progress kept', () => {
    const existing = makeData({ subjects: [makeSubject()], fiches: [reviewed] });
    const update: ImportPayload = { format: 'dashboard-import', version: 1, fiches: [makeFiche({ contentMd: '# Mis à jour' })] };
    expect(applyImport(existing, update, { keepProgress: true }).fiches[0]).toEqual({ ...reviewed, contentMd: '# Mis à jour', status: 'maitrise' });
    expect(applyImport(existing, update).fiches[0]).not.toHaveProperty('reviewedOn');
  });

  it('accepts an old export without the field', () => {
    const parsed = parseImport(JSON.stringify({ format: 'dashboard-import', version: 1, subjects: [makeSubject()], fiches: [makeFiche({ lastReviewedAt: '2026-11-15' })] }));
    expect(parsed.ok).toBe(true);
  });

  it('still accepts an old export with sessions and passes, and keeps them untouched (P2-M17)', () => {
    const session = { id: 's1', deadlineId: 'ds-1', ficheId: 'fiche-1', date: '2026-11-20', start: '18:00', end: '18:45', pass: 2 as const, done: true, pinned: true };
    const old = { format: 'dashboard-import', version: 1, subjects: [makeSubject()], fiches: [makeFiche()], deadlines: [makeDeadline()], revisionTasks: [session] };
    const parsed = parseImport(JSON.stringify(old));
    if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
    const restored = applyImport(makeData(), parsed.payload);
    expect(restored.revisionTasks).toEqual([session]);
    expect(restored.fiches).toEqual([makeFiche()]);
    expect(buildExport(restored, '2026-11-30T20:00:00.000Z').revisionTasks).toEqual([session]);
  });

  it('refuses a malformed day with a readable message', () => {
    const parsed = parseImport(JSON.stringify({ format: 'dashboard-import', version: 1, subjects: [makeSubject()], fiches: [{ ...makeFiche(), reviewedOn: ['hier'] }] }));
    expect(parsed.ok).toBe(false);
  });
});

describe('study sessions (P2-M18)', () => {
  const sessions = [makeSession({ ficheId: 'fiche-1' }), makeSession({ id: 's2', chapterId: 'ch-1', type: 'exercices', durationMin: 95 })];
  const data = makeData({ subjects: [makeSubject()], fiches: [makeFiche()], chapters: [makeChapter()], studySessions: sessions });

  it('survive an export followed by an import', () => {
    const parsed = parseImport(JSON.stringify(buildExport(data, '2026-11-30T20:00:00.000Z')));
    if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
    expect(applyImport(makeData(), parsed.payload).studySessions).toEqual(sessions);
  });

  it('accepts an old export without the list (version 9 and before)', () => {
    const parsed = parseImport(JSON.stringify({ format: 'dashboard-import', version: 1, subjects: [makeSubject()] }));
    if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
    expect(applyImport(makeData(), parsed.payload).studySessions).toEqual([]);
  });

  it('refuses a session aimed at a fiche and a chapter at once, or without a duration', () => {
    const both = { ...makeSession(), ficheId: 'fiche-1', chapterId: 'ch-1' };
    expect(parseImport(JSON.stringify({ format: 'dashboard-import', version: 1, studySessions: [both] })).ok).toBe(false);
    const zero = { ...makeSession(), durationMin: 0 };
    expect(parseImport(JSON.stringify({ format: 'dashboard-import', version: 1, studySessions: [zero] })).ok).toBe(false);
  });

  it('flags a session whose subject, fiche or chapter is unknown', () => {
    const broken = makeData({ studySessions: [makeSession({ ficheId: 'x' }), makeSession({ id: 's2', chapterId: 'y' })] });
    expect(checkReferences(broken)).toEqual([
      'Session « session-1 » : matière « histoire » introuvable',
      'Session « session-1 » : fiche « x » introuvable',
      'Session « s2 » : matière « histoire » introuvable',
      'Session « s2 » : chapitre « y » introuvable',
    ]);
  });
});

describe('student profile and copies (P2-M23)', () => {
  const photo = { path: 'c-1/p1.jpg', name: 'IMG_0001.jpg', type: 'image/jpeg' as const, size: 480_000, thumb: true as const };
  const data = makeData({
    subjects: [makeSubject()],
    deadlines: [makeDeadline()],
    chapters: [makeChapter()],
    studentProfiles: [makeStudentProfile()],
    copies: [
      makeCopy({ grade: { value: 14.5, outOf: 20 }, coef: 2, deadlineId: 'ds-1', chapterIds: ['ch-1'], files: [photo] }),
      makeCopy({ id: 'ref-1', kind: 'reference', title: 'Copie à 19', files: [{ ...photo, path: 'r-1/p1.jpg' }], anonymized: true }),
    ],
  });
  const block = (content: object) => JSON.stringify({ format: 'dashboard-import', version: 1, ...content });

  it('survive an export followed by an import', () => {
    const parsed = parseImport(JSON.stringify(buildExport(data, '2026-12-01T20:00:00.000Z')));
    if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
    const restored = applyImport(makeData(), parsed.payload);
    expect(restored.studentProfiles).toEqual(data.studentProfiles);
    expect(restored.copies).toEqual(data.copies);
  });

  it('accepts an old export without these lists (version 12 and before)', () => {
    const parsed = parseImport(block({ subjects: [makeSubject()] }));
    if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
    expect(applyImport(makeData(), parsed.payload)).toMatchObject({ studentProfiles: [], copies: [] });
  });

  it('keeps the files of a copy when Claude updates its analysis without listing them', () => {
    const parsed = parseImport(block({ copies: [makeCopy({ id: 'ref-1', kind: 'reference', title: 'Copie à 19', analysisMd: 'Plan en 3 parties' })] }));
    if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
    const ref = applyImport(data, parsed.payload).copies.find((c) => c.id === 'ref-1');
    expect(ref).toMatchObject({ analysisMd: 'Plan en 3 parties', files: [{ path: 'r-1/p1.jpg' }], anonymized: true });
  });

  it('replaces the profile of a subject whatever the id Claude gave it (one profile per subject)', () => {
    const parsed = parseImport(block({ studentProfiles: [makeStudentProfile({ id: 'autre-id', strengths: ['Plan'] })] }));
    if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
    const next = applyImport(data, parsed.payload);
    expect(next.studentProfiles).toEqual([makeStudentProfile({ strengths: ['Plan'] })]);
    expect(checkReferences(next)).toEqual([]);
  });

  it('refuses two profiles for one subject, a grade above its scale, a strange file path or a reference not anonymized', () => {
    const twice = parseImport(block({ studentProfiles: [makeStudentProfile(), makeStudentProfile({ id: 'p2' })] }));
    expect(twice.ok ? [] : twice.errors).toEqual([
      'Mon profil n°2 « p2 » › matière (subjectId) : Un seul profil par matière : « histoire » en a déjà un (studentProfiles[1].subjectId)',
    ]);
    const above = parseImport(block({ copies: [makeCopy({ grade: { value: 21, outOf: 20 } })] }));
    expect(above.ok ? [] : above.errors).toEqual(['Copie n°1 « DS n°2 » › note › note obtenue : La note dépasse le barème (copies[0].grade.value)']);
    for (const path of ['../x/p.jpg', 'c-1/../../p.jpg', 'p.jpg', '/c-1/p.jpg', 'a/b/c.jpg', 'c 1/p.jpg']) {
      expect(parseImport(block({ copies: [makeCopy({ files: [{ ...photo, path }] })] })).ok, path).toBe(false);
    }
    const big = parseImport(block({ copies: [makeCopy({ files: [{ ...photo, size: 11 * 1024 * 1024 }] })] }));
    expect(big.ok ? [] : big.errors).toEqual(['Copie n°1 « DS n°2 » › fichiers › n°1 › taille : Fichier trop gros (10 Mo au plus) (copies[0].files[0].size)']);
    const named = parseImport(block({ copies: [makeCopy({ kind: 'reference', files: [photo] })] }));
    expect(named.ok ? [] : named.errors).toEqual([
      'Copie n°1 « DS n°2 » › anonymisée : Une copie de référence avec des fichiers doit être anonymisée (anonymized: true) (copies[0].anonymized)',
    ]);
  });

  it('flags a copy or a profile whose subject, deadline or chapter is unknown', () => {
    const broken = makeData({ studentProfiles: [makeStudentProfile()], copies: [makeCopy({ deadlineId: 'x', chapterIds: ['y'] })] });
    expect(checkReferences(broken)).toEqual([
      'Profil « profil-histoire » : matière « histoire » introuvable',
      'Copie « DS n°2 » : matière « histoire » introuvable',
      'Copie « DS n°2 » : échéance « x » introuvable',
      'Copie « DS n°2 » : chapitre « y » introuvable',
    ]);
  });
});

describe('mastery levels (P2-M19)', () => {
  const book = (extra: object) => JSON.stringify({ format: 'dashboard-import', version: 1, subjects: [makeSubject()], ...extra });

  it('survive an export followed by an import (kind, chapter level, practice level and note)', () => {
    const data = makeData({
      subjects: [makeSubject({ kind: 'litteraire' })],
      chapters: [makeChapter({ level: 3 })],
      studySessions: [makeSession({ type: 'entrainement', level: 2, note: 'Forme moyenne, contenu bien' })],
    });
    const parsed = parseImport(JSON.stringify(buildExport(data, '2026-12-01T20:00:00.000Z')));
    if (!parsed.ok) throw new Error(parsed.errors.join('\n'));
    const restored = applyImport(makeData(), parsed.payload);
    expect(restored.subjects).toEqual(data.subjects);
    expect(restored.chapters).toEqual(data.chapters);
    expect(restored.studySessions).toEqual(data.studySessions);
  });

  it('accepts an old export without any of the new fields', () => {
    const parsed = parseImport(book({ chapters: [makeChapter()], studySessions: [makeSession({ type: 'entrainement' })] }));
    expect(parsed.ok).toBe(true);
  });

  it('refuses a level outside 0 to 4 with a message in French that names the chapter', () => {
    const result = parseImport(book({ chapters: [{ ...makeChapter(), level: 7 }] }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0]).toContain('Chapitre n°1');
      expect(result.errors[0]).toContain('niveau');
      expect(result.errors[0]).toContain('de 0 à 4');
    }
    const session = parseImport(book({ studySessions: [{ ...makeSession({ type: 'entrainement' }), level: -1 }] }));
    expect(session.ok).toBe(false);
  });

  it('refuses a level on a session that is not a practice exam, and an unknown kind of subject', () => {
    expect(parseImport(book({ studySessions: [{ ...makeSession({ type: 'cours' }), level: 2 }] })).ok).toBe(false);
    expect(parseImport(JSON.stringify({ format: 'dashboard-import', version: 1, subjects: [{ ...makeSubject(), kind: 'sportive' }] })).ok).toBe(false);
  });

  it('keeps the level of an existing chapter when the progress is kept, and lets an incoming level fill a gap', () => {
    const existing = makeData({ subjects: [makeSubject()], chapters: [makeChapter({ level: 3 }), makeChapter({ id: 'ch-2', number: 2 })] });
    const update: ImportPayload = {
      format: 'dashboard-import',
      version: 1,
      chapters: [makeChapter({ contentMd: '# Cours', level: 1 }), makeChapter({ id: 'ch-2', number: 2, level: 4 })],
    };
    const kept = applyImport(existing, update, { keepProgress: true });
    expect(kept.chapters[0]).toMatchObject({ contentMd: '# Cours', level: 3 });
    expect(kept.chapters[1]).toMatchObject({ level: 4 });
    const replaced = applyImport(existing, update);
    expect(replaced.chapters[0]).toMatchObject({ level: 1 });
  });

  it('drops no level when a chapter without one is sent again with the progress kept', () => {
    const existing = makeData({ subjects: [makeSubject()], chapters: [makeChapter({ level: 2 })] });
    const update: ImportPayload = { format: 'dashboard-import', version: 1, chapters: [makeChapter({ contentMd: '# Mis à jour' })] };
    expect(applyImport(existing, update, { keepProgress: true }).chapters[0]).toMatchObject({ level: 2 });
    expect(applyImport(existing, update).chapters[0]).not.toHaveProperty('level');
  });

  it('keeps the kind of an existing subject when an import does not mention it', () => {
    const existing = makeData({ subjects: [makeSubject({ kind: 'litteraire' })] });
    const sameWithoutKind: ImportPayload = { format: 'dashboard-import', version: 1, subjects: [makeSubject({ name: 'Histoire-Géo' })] };
    expect(applyImport(existing, sameWithoutKind).subjects[0]).toMatchObject({ name: 'Histoire-Géo', kind: 'litteraire' });
    const other: ImportPayload = { format: 'dashboard-import', version: 1, subjects: [makeSubject({ kind: 'scientifique' })] };
    expect(applyImport(existing, other).subjects[0]).toMatchObject({ kind: 'scientifique' });
  });
});

describe('previewImport', () => {
  it('counts additions, updates and unchanged items', () => {
    const existing = makeData({ subjects: [makeSubject()], fiches: [makeFiche()] });
    const preview = previewImport(existing, payload);
    expect(preview.errors).toEqual([]);
    expect(preview.summary.map(formatSummaryLine)).toEqual([
      'Matières : 1 mise à jour',
      'Profils de profs : 1 ajout',
      'Fiches : 1 ajout, 1 sans changement',
      'Échéances : 1 ajout',
    ]);
    expect(preview.items.fiches).toEqual([
      { id: 'fiche-1', label: 'Asie-Pacifique', change: 'unchanged' },
      { id: 'fiche-2', label: 'Chine', change: 'new' },
    ]);
    expect(preview.nothingToDo).toBe(false);
  });

  it('has nothing to do when the same block is imported again', () => {
    const preview = previewImport(applyImport(makeData(), payload), payload);
    expect(preview.nothingToDo).toBe(true);
  });

  it('reports broken references', () => {
    const preview = previewImport(makeData(), { format: 'dashboard-import', version: 1, fiches: [makeFiche()] });
    expect(preview.errors).toEqual(['Fiche « Asie-Pacifique » : matière « histoire » introuvable']);
  });

  it('warns about past deadlines and empty fiches, and counts progress conflicts', () => {
    const existing = makeData({ subjects: [makeSubject()], fiches: [makeFiche({ status: 'maitrise' })] });
    const preview = previewImport(
      existing,
      {
        format: 'dashboard-import',
        version: 1,
        fiches: [makeFiche({ contentMd: '  ' })],
        deadlines: [makeDeadline({ title: 'Vieux DS', date: '2026-11-02' })],
      },
      { today: '2026-11-18' },
    );
    expect(preview.warnings).toEqual(['Échéance « Vieux DS » : date déjà passée (lun. 2 nov.).', 'Fiche « Asie-Pacifique » : contenu vide.']);
    expect(preview.progressConflicts).toBe(1);
  });

  it('only flags the settings when they really change', () => {
    const same = previewImport(makeData(), { format: 'dashboard-import', version: 1, settings: DEFAULT_SETTINGS });
    expect(same.settingsReplaced).toBe(false);
    expect(same.nothingToDo).toBe(true);
    const changed = previewImport(makeData(), {
      format: 'dashboard-import',
      version: 1,
      settings: { ...DEFAULT_SETTINGS, dayStart: '09:00' },
    });
    expect(changed.settingsReplaced).toBe(true);
  });

  it('accepts the week-number parity setting in a backup (version 7)', () => {
    const settings = { ...DEFAULT_SETTINGS, referenceEvenWeek: '2026-11-30', parityByWeekNumber: true };
    const result = parseImport(JSON.stringify({ format: 'dashboard-import', version: 1, settings }));
    expect(result.ok && result.payload.settings).toEqual(settings);
  });
});

describe('checkReferences', () => {
  it('flags unknown fiches in a deadline scope', () => {
    const data = makeData({ subjects: [makeSubject()], deadlines: [makeDeadline({ ficheIds: ['nope'] })] });
    expect(checkReferences(data)).toEqual(['Échéance « DS n°2 » : fiche « nope » introuvable']);
  });
});

describe('export', () => {
  it('round-trips through parseImport', () => {
    const data = applyImport(makeData(), { ...payload, settings: { ...DEFAULT_SETTINGS, lastExportAt: '2026-11-18' } });
    const exported = buildExport(data, '2026-11-18T10:00:00.000Z');
    const parsed = parseImport(JSON.stringify(exported));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(applyImport(makeData(), parsed.payload)).toEqual(data);
  });

  it('names the file with the local date', () => {
    expect(exportFileName('2026-11-18')).toBe('dashboard-2026-11-18.json');
  });
});

describe('formulas in an import block', () => {
  // JSON text as the chat writes it: `contentMd` is given raw, backslashes included.
  const block = (contentMd: string) =>
    String.raw`{"format":"dashboard-import","version":1,"fiches":[{"id":"f1","subjectId":"s","title":"Ondes","courseDate":"2026-11-20","contentMd":"` +
    contentMd +
    String.raw`","tags":[],"status":"a_revoir"}]}`;

  it('keeps formulas written with doubled backslashes', () => {
    const result = parseImport(block(String.raw`$\\nu = \\frac{c}{\\lambda}$ et $\\theta$`));
    expect(result.ok && result.payload.fiches?.[0].contentMd).toBe(String.raw`$\nu = \frac{c}{\lambda}$ et $\theta$`);
    expect(result.ok && previewImport(makeData(), result.payload).warnings).toEqual([]);
  });

  it('warns when a single backslash broke a formula (\\frac became a form feed, \\theta a tab)', () => {
    const result = parseImport(block(String.raw`$\frac{c}{x}$ et $\theta$`));
    expect(result.ok).toBe(true);
    expect(result.ok && hasBrokenFormula(result.payload.fiches![0].contentMd)).toBe(true);
    expect(result.ok && previewImport(makeData(), result.payload).warnings).toEqual([
      'Fiche « Ondes » : formule probablement abîmée (antislash non doublé dans le bloc). Demande au chat de doubler les \\.',
    ]);
  });

  it('explains an invalid escape such as \\underline written with one backslash', () => {
    const result = parseImport(block(String.raw`$\underline{x}$`));
    expect(result.ok).toBe(false);
    expect(!result.ok && result.errors[0]).toMatch(/antislash n’est pas doublé/);
  });

  it('does not flag ordinary text', () => {
    expect(hasBrokenFormula('Ligne 1\nLigne 2\n- u_n est croissante\n\tIndenté')).toBe(false);
  });
});
