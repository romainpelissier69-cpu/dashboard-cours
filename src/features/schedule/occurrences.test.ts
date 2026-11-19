import { describe, expect, it } from 'vitest';
import type { BusySlot } from '../../lib/schemas';
import { movedPosition, slotOccurrences } from './schedule';

const lycee: BusySlot = { id: 'lycee', weekday: 1, start: '08:00', end: '17:00', kind: 'cours', label: 'Lycée' };
const MONDAY = '2026-11-16';

describe('slotOccurrences', () => {
  it('lists the weekly slots of the day', () => {
    expect(slotOccurrences(MONDAY, { busySlots: [lycee] })).toMatchObject([
      { slot: lycee, start: '08:00', end: '17:00', label: 'Lycée', overridden: false },
    ]);
    expect(slotOccurrences('2026-11-17', { busySlots: [lycee] })).toEqual([]);
  });

  it('skips an occurrence on its date only', () => {
    const ctx = { busySlots: [lycee], slotExceptions: [{ id: 'e', slotId: 'lycee', date: MONDAY, action: 'skip' as const }] };
    expect(slotOccurrences(MONDAY, ctx)).toEqual([]);
    expect(slotOccurrences('2026-11-23', ctx)).toHaveLength(1);
  });

  it('applies other hours on the overridden date', () => {
    const ctx = {
      busySlots: [lycee],
      slotExceptions: [{ id: 'e', slotId: 'lycee', date: MONDAY, action: 'override' as const, start: '10:00', end: '12:00' }],
    };
    expect(slotOccurrences(MONDAY, ctx)).toMatchObject([{ start: '10:00', end: '12:00', overridden: true }]);
  });
});

describe('movedPosition', () => {
  const item = { start: 18 * 60, end: 20 * 60 };

  it('moves by snapped steps and keeps the duration', () => {
    expect(movedPosition(item, 22, 15)).toEqual({ start: 18 * 60 + 15, end: 20 * 60 + 15 });
    expect(movedPosition(item, 22, 5)).toEqual({ start: 18 * 60 + 20, end: 20 * 60 + 20 });
  });

  it('stays inside the day', () => {
    expect(movedPosition(item, -2000, 15)).toEqual({ start: 0, end: 120 });
    expect(movedPosition(item, 2000, 15).end).toBeLessThanOrEqual(24 * 60 - 1);
  });

  it('resizes the end, never below one step', () => {
    expect(movedPosition(item, 30, 15, true)).toEqual({ start: 18 * 60, end: 20 * 60 + 30 });
    expect(movedPosition(item, -500, 15, true)).toEqual({ start: 18 * 60, end: 18 * 60 + 15 });
  });
});
