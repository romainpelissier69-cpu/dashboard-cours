import { describe, expect, it } from 'vitest';
import { daysBetween, todayLocal } from './dates';
import { newId, slugify } from './ids';

describe('dates', () => {
  it('formats today as a local date', () => {
    expect(todayLocal(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('counts calendar days across a DST change', () => {
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(daysBetween('2026-12-05', '2026-12-01')).toBe(-4);
  });
});

describe('ids', () => {
  it('slugifies French labels', () => {
    expect(slugify('Histoire-Géo : Asie !')).toBe('histoire-geo-asie');
  });

  it('builds readable ids', () => {
    expect(newId('Maths', () => 'abc123')).toBe('maths-abc123');
    expect(newId('', () => 'abc123')).toBe('abc123');
  });
});
