import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../lib/schemas';
import { makeData, makeDeadline, makeFiche, makeSubject, makeTeacher } from '../../test/fixtures';
import {
  applyImport,
  buildExport,
  checkReferences,
  exportFileName,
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

describe('parseImport', () => {
  it('accepts the documented format', () => {
    const result = parseImport(JSON.stringify(payload));
    expect(result.ok).toBe(true);
  });

  it('rejects invalid JSON', () => {
    const result = parseImport('{ oops');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toMatch(/^JSON invalide/);
  });

  it('rejects files over 1 MB', () => {
    const result = parseImport(' '.repeat(MAX_IMPORT_BYTES + 1));
    expect(result).toEqual({ ok: false, errors: ['Fichier trop volumineux (1 Mo maximum).'] });
  });

  it('requires the version', () => {
    const { version: _version, ...withoutVersion } = payload;
    void _version;
    const result = parseImport(JSON.stringify(withoutVersion));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.some((e) => e.startsWith('version :'))).toBe(true);
  });

  it('rejects unknown fields with the field path', () => {
    const result = parseImport(JSON.stringify({ ...payload, fiches: [{ ...makeFiche(), couleur: 'rouge' }] }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.some((e) => e.startsWith('fiches[0]'))).toBe(true);
  });

  it('rejects duplicate ids', () => {
    const result = parseImport(JSON.stringify({ ...payload, fiches: [makeFiche(), makeFiche()] }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors).toContain('fiches[1].id : Identifiant en double : « fiche-1 »');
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
});

describe('previewImport', () => {
  it('counts creations and updates', () => {
    const existing = makeData({ subjects: [makeSubject()], fiches: [makeFiche()] });
    const preview = previewImport(existing, payload);
    expect(preview.errors).toEqual([]);
    expect(preview.summary.map(formatSummaryLine)).toEqual([
      'Matières : 1 mise à jour',
      'Profils de profs : 1 ajout',
      'Fiches : 1 ajout, 1 mise à jour',
      'Échéances : 1 ajout',
    ]);
  });

  it('reports broken references', () => {
    const preview = previewImport(makeData(), { format: 'dashboard-import', version: 1, fiches: [makeFiche()] });
    expect(preview.errors).toEqual(['Fiche « Asie-Pacifique » : matière « histoire » introuvable']);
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
