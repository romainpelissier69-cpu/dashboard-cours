import { describe, expect, it } from 'vitest';
import { needsBackupReminder } from './backup';
import { daysBetween, todayLocal } from './dates';
import { newId, slugify } from './ids';

describe('needsBackupReminder', () => {
  const today = '2026-11-18';

  it('stays quiet when there is no data', () => {
    expect(needsBackupReminder({ hasData: false, today })).toBe(false);
  });

  it('reminds when data was never exported', () => {
    expect(needsBackupReminder({ hasData: true, today })).toBe(true);
  });

  it('reminds only after 14 days', () => {
    expect(needsBackupReminder({ hasData: true, today, lastExportAt: '2026-11-04' })).toBe(false);
    expect(needsBackupReminder({ hasData: true, today, lastExportAt: '2026-11-03' })).toBe(true);
  });
});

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
