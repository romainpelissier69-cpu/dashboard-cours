import { describe, expect, it } from 'vitest';
import { escapeText, foldLine, icsDateTime, icsUtcStamp, recurrenceRule, serializeCalendar } from './ics';

const NOW = new Date('2026-11-30T09:15:00Z');
const octets = (s: string) => new TextEncoder().encode(s).length;

describe('escapeText', () => {
  it('escapes backslash, semicolon, comma and line breaks', () => {
    expect(escapeText('a\\b; c, d\ne\r\nf')).toBe('a\\\\b\\; c\\, d\\ne\\nf');
  });
});

describe('foldLine', () => {
  it('leaves a short line alone', () => {
    expect(foldLine('SUMMARY:DS')).toEqual(['SUMMARY:DS']);
  });
  it('folds at 75 octets, continuation lines start with a space and stay within 75', () => {
    const parts = foldLine(`SUMMARY:${'a'.repeat(200)}`);
    expect(parts.length).toBeGreaterThan(2);
    expect(parts[0]).toHaveLength(75);
    for (const part of parts) expect(octets(part)).toBeLessThanOrEqual(75);
    for (const part of parts.slice(1)) expect(part.startsWith(' ')).toBe(true);
    expect(parts.map((p, i) => (i === 0 ? p : p.slice(1))).join('')).toBe(`SUMMARY:${'a'.repeat(200)}`);
  });
  it('counts octets, not characters, and never cuts a character', () => {
    const line = `SUMMARY:${'é'.repeat(60)}😀${'è'.repeat(30)}`;
    const parts = foldLine(line);
    for (const part of parts) expect(octets(part)).toBeLessThanOrEqual(75);
    expect(parts.map((p, i) => (i === 0 ? p : p.slice(1))).join('')).toBe(line);
  });
});

describe('dates', () => {
  it('writes local date-times and the UTC stamp', () => {
    expect(icsDateTime('2026-11-18', '08:05')).toBe('20261118T080500');
    expect(icsUtcStamp(NOW)).toBe('20261130T091500Z');
  });
});

describe('recurrenceRule', () => {
  it('weekly with an inclusive end: a date for an all-day event, the end of the day in UTC for a timed one', () => {
    expect(recurrenceRule('2026-11-18', { freq: 'weekly', until: '2027-01-31' }, true)).toBe('FREQ=WEEKLY;UNTIL=20270131');
    expect(recurrenceRule('2026-11-18', { freq: 'weekly', until: '2027-01-31' }, false)).toBe('FREQ=WEEKLY;UNTIL=20270131T235959Z');
  });
  it('monthly: a plain day up to the 28th, the last existing day among 28..n afterwards (as the agenda does)', () => {
    expect(recurrenceRule('2026-11-18', { freq: 'monthly' }, true)).toBe('FREQ=MONTHLY');
    expect(recurrenceRule('2026-01-31', { freq: 'monthly' }, true)).toBe('FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1');
    expect(recurrenceRule('2026-01-29', { freq: 'monthly' }, true)).toBe('FREQ=MONTHLY;BYMONTHDAY=28,29;BYSETPOS=-1');
  });
  it('yearly: 29 February falls on the 28th in non-leap years', () => {
    expect(recurrenceRule('2026-11-18', { freq: 'yearly' }, true)).toBe('FREQ=YEARLY;BYMONTH=11');
    expect(recurrenceRule('2028-02-29', { freq: 'yearly' }, true)).toBe('FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=28,29;BYSETPOS=-1');
  });
});

describe('serializeCalendar', () => {
  const text = serializeCalendar(
    'Cours',
    [
      { uid: 'a@x', summary: 'Maths; DS, n°1', date: '2026-11-18', start: '08:00', end: '09:30', description: 'ligne 1\nligne 2', categories: ['Échéance', 'Maths'] },
      { uid: 'b@x', summary: 'Anniversaire', date: '2026-12-31', rrule: 'FREQ=YEARLY;BYMONTH=12' },
    ],
    NOW,
  );
  const lines = text.split('\r\n');

  it('is a CRLF file wrapped in VCALENDAR with the Paris time zone', () => {
    expect(text.endsWith('\r\n')).toBe(true);
    expect(text).not.toMatch(/[^\r]\n/);
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('VERSION:2.0');
    expect(lines).toContain('TZID:Europe/Paris');
    expect(lines).toContain('RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU');
    expect(lines.at(-2)).toBe('END:VCALENDAR');
  });
  it('writes a timed event in Europe/Paris, with escaped text', () => {
    expect(lines).toContain('UID:a@x');
    expect(lines).toContain('DTSTAMP:20261130T091500Z');
    expect(lines).toContain('DTSTART;TZID=Europe/Paris:20261118T080000');
    expect(lines).toContain('DTEND;TZID=Europe/Paris:20261118T093000');
    expect(lines).toContain('SUMMARY:Maths\\; DS\\, n°1');
    expect(lines).toContain('DESCRIPTION:ligne 1\\nligne 2');
    expect(lines).toContain('CATEGORIES:Échéance,Maths');
  });
  it('writes an all-day event with an exclusive end and its rule', () => {
    expect(lines).toContain('DTSTART;VALUE=DATE:20261231');
    expect(lines).toContain('DTEND;VALUE=DATE:20270101');
    expect(lines).toContain('RRULE:FREQ=YEARLY;BYMONTH=12');
  });
  it('keeps every line within 75 octets', () => {
    const long = serializeCalendar('Cours', [{ uid: 'c@x', summary: 'é'.repeat(100), date: '2026-11-18' }], NOW);
    for (const line of long.split('\r\n')) expect(octets(line)).toBeLessThanOrEqual(75);
  });
  it('has balanced BEGIN and END lines', () => {
    const count = (prefix: string) => lines.filter((l) => l.startsWith(prefix)).length;
    expect(count('BEGIN:')).toBe(count('END:'));
    expect(count('BEGIN:VEVENT')).toBe(2);
  });
});
