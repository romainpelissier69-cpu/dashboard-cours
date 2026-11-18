import { describe, expect, it } from 'vitest';
import { formatDateTime, formatLongDate, formatShortDate, formatWeekRange, startOfWeek, weekDates, weekdayOf } from './dates';
import { formatMinutes, fromMinutes, overlaps, subtractIntervals, toMinutes } from './time';

describe('time helpers', () => {
  it('converts between HH:mm and minutes', () => {
    expect(toMinutes('07:30')).toBe(450);
    expect(fromMinutes(450)).toBe('07:30');
    expect(fromMinutes(21 * 60 + 5)).toBe('21:05');
  });

  it('formats durations in French', () => {
    expect(formatMinutes(45)).toBe('45 min');
    expect(formatMinutes(120)).toBe('2 h');
    expect(formatMinutes(90)).toBe('1 h 30');
  });

  it('detects overlaps (half-open intervals)', () => {
    expect(overlaps({ start: 0, end: 10 }, { start: 5, end: 15 })).toBe(true);
    expect(overlaps({ start: 0, end: 10 }, { start: 10, end: 15 })).toBe(false);
  });

  it('subtracts busy intervals from a window', () => {
    const window = { start: 450, end: 1290 }; // 07:30 -> 21:30
    const busy = [
      { start: 480, end: 1060 }, // 08:00 -> 17:40
      { start: 1095, end: 1245 }, // 18:15 -> 20:45
      { start: 1000, end: 1080 }, // overlaps the first one
      { start: 1300, end: 1400 }, // outside the window
    ];
    expect(subtractIntervals(window, busy)).toEqual([
      { start: 450, end: 480 },
      { start: 1080, end: 1095 },
      { start: 1245, end: 1290 },
    ]);
    expect(subtractIntervals(window, [{ start: 0, end: 2000 }])).toEqual([]);
    expect(subtractIntervals(window, [])).toEqual([window]);
  });
});

describe('week helpers', () => {
  it('uses Monday as the first day of the week', () => {
    expect(weekdayOf('2026-11-16')).toBe(1);
    expect(weekdayOf('2026-11-22')).toBe(7);
    expect(startOfWeek('2026-11-22')).toBe('2026-11-16');
    expect(startOfWeek('2026-11-16')).toBe('2026-11-16');
    expect(weekDates('2026-11-30')).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
  });

  it('formats week ranges', () => {
    expect(formatWeekRange('2026-11-16')).toBe('du 16 au 22 novembre 2026');
    expect(formatWeekRange('2026-11-30')).toBe('du 30 novembre au 6 décembre 2026');
    expect(formatWeekRange('2026-12-28')).toBe('du 28 décembre 2026 au 3 janvier 2027');
    expect(formatWeekRange('2027-02-01')).toBe('du 1er au 7 février 2027');
  });

  it('writes the first day of the month "1er"', () => {
    expect(formatLongDate('2026-12-01')).toBe('mardi 1er décembre 2026');
    expect(formatLongDate('2026-12-05')).toBe('samedi 5 décembre 2026');
    expect(formatShortDate('2026-12-01')).toBe('mar. 1er déc.');
    expect(formatDateTime(new Date(2026, 11, 1, 16, 5).toISOString())).toBe('mardi 1er décembre à 16:05');
  });
});
