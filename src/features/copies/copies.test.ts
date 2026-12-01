import { describe, expect, it } from 'vitest';
import { makeCopy } from '../../test/fixtures';
import { copiesOf, formatBytes, formatGrade, objectsOf, thumbPath, totalFileBytes } from './copies';

describe('copies (P2-M23)', () => {
  it('words a grade and a size the French way', () => {
    expect(formatGrade({ value: 14.5, outOf: 20 })).toBe('14,5/20');
    expect(formatGrade({ value: 7, outOf: 10 })).toBe('7/10');
    expect(formatGrade({ value: 13.333, outOf: 20 })).toBe('13,33/20');
    expect(formatBytes(300)).toBe('1 Ko');
    expect(formatBytes(480_000)).toBe('469 Ko');
    expect(formatBytes(3.4 * 1024 * 1024)).toBe('3,4 Mo');
  });

  it('names the preview of a file and every object it occupies online', () => {
    expect(thumbPath('c-1/p1.jpg')).toBe('c-1/p1.thumb.jpg');
    expect(thumbPath('c-1/p1')).toBe('c-1/p1.thumb.jpg');
    expect(objectsOf({ path: 'c-1/p1.jpg', name: 'a', type: 'image/jpeg', size: 1, thumb: true })).toEqual(['c-1/p1.jpg', 'c-1/p1.thumb.jpg']);
    expect(objectsOf({ path: 'c-1/s.pdf', name: 'a', type: 'application/pdf', size: 1 })).toEqual(['c-1/s.pdf']);
  });

  it('lists the copies of a subject, most recent first, and adds up their files', () => {
    const copies = [
      makeCopy({ id: 'a', date: '2026-11-01', files: [{ path: 'a/1.jpg', name: '1', type: 'image/jpeg', size: 100 }] }),
      makeCopy({ id: 'b', date: '2026-11-20', kind: 'entrainement', files: [{ path: 'b/1.pdf', name: '1', type: 'application/pdf', size: 50 }] }),
      makeCopy({ id: 'c', date: '2026-11-25', kind: 'reference' }),
      makeCopy({ id: 'd', subjectId: 'maths', date: '2026-11-30' }),
    ];
    expect(copiesOf(copies, 'histoire', ['copie', 'entrainement']).map((c) => c.id)).toEqual(['b', 'a']);
    expect(copiesOf(copies, 'histoire', ['reference']).map((c) => c.id)).toEqual(['c']);
    expect(totalFileBytes(copies)).toBe(150);
  });
});
