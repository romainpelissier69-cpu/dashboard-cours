import { describe, expect, it } from 'vitest';
import { makeFiche, makeSubject } from '../../test/fixtures';
import { parseLines, parseTags } from '../../lib/text';
import { countByStatus, createFiche, sortFiches } from '../fiches/fiches';
import { pickSubjectColor, sortSubjects, SUBJECT_COLORS, summarizePoints } from './subjects';

describe('subjects', () => {
  it('picks the first unused palette color', () => {
    expect(pickSubjectColor([])).toBe(SUBJECT_COLORS[0]);
    expect(pickSubjectColor([makeSubject({ color: SUBJECT_COLORS[0].toUpperCase() })])).toBe(SUBJECT_COLORS[1]);
  });

  it('sorts subjects alphabetically in French', () => {
    const sorted = sortSubjects([
      makeSubject({ id: 'svt', name: 'SVT' }),
      makeSubject({ id: 'eco', name: 'Économie' }),
      makeSubject({ id: 'anglais', name: 'anglais' }),
    ]);
    expect(sorted.map((s) => s.id)).toEqual(['anglais', 'eco', 'svt']);
  });
});

describe('fiches', () => {
  it('sorts by most recent course, then title', () => {
    const sorted = sortFiches([
      makeFiche({ id: 'a', courseDate: '2026-11-01', title: 'B' }),
      makeFiche({ id: 'b', courseDate: '2026-11-10', title: 'Z' }),
      makeFiche({ id: 'c', courseDate: '2026-11-01', title: 'A' }),
    ]);
    expect(sorted.map((f) => f.id)).toEqual(['b', 'c', 'a']);
  });

  it('creates an empty fiche to review', () => {
    expect(createFiche({ id: 'x', subjectId: 'maths', title: 'Suites', courseDate: '2026-11-18' })).toEqual({
      id: 'x',
      subjectId: 'maths',
      title: 'Suites',
      courseDate: '2026-11-18',
      contentMd: '',
      tags: [],
      status: 'a_revoir',
    });
  });

  it('counts fiches by status', () => {
    expect(countByStatus([makeFiche(), makeFiche({ status: 'maitrise' })])).toEqual({ a_revoir: 1, moyen: 0, maitrise: 1 });
  });
});

describe('text helpers', () => {
  it('parses one item per line', () => {
    expect(parseLines('- Plan clair\n\n  * Vocabulaire précis  \nDates')).toEqual(['Plan clair', 'Vocabulaire précis', 'Dates']);
  });

  it('parses comma-separated tags without duplicates', () => {
    expect(parseTags('guerre froide, Dates, , dates ,URSS')).toEqual(['guerre froide', 'Dates', 'URSS']);
  });
});

describe('summarizePoints (teacher card, P2-M22)', () => {
  it('keeps the first three points and counts the others', () => {
    expect(summarizePoints(['a', 'b', 'c', 'd', 'e'])).toEqual({ shown: ['a', 'b', 'c'], hidden: 2 });
    expect(summarizePoints(['a', 'b'])).toEqual({ shown: ['a', 'b'], hidden: 0 });
    expect(summarizePoints([])).toEqual({ shown: [], hidden: 0 });
  });
});
