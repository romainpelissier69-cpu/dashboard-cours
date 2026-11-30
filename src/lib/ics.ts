// iCalendar (RFC 5545) writer. Pure functions, no React, no network: the .ics file is built on the device.
import { addDays } from './dates';
import type { Recurrence } from './schemas';

/** Time zone written in the file (CLAUDE.md: Europe/Paris). */
export const ICS_TIMEZONE = 'Europe/Paris';

/** Maximum length of a content line in octets, line break excluded (RFC 5545 §3.1). */
const MAX_OCTETS = 75;

const encoder = new TextEncoder();

/** Escapes a TEXT value: backslash, semicolon, comma and line breaks (RFC 5545 §3.3.11). */
export function escapeText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');
}

/** Folds a line at 75 octets; continuation lines start with one space. Never cuts a multi-byte character. */
export function foldLine(line: string): string[] {
  const lines: string[] = [];
  let current = '';
  let octets = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    // A continuation line starts with a space, which counts in its 75 octets.
    const limit = lines.length === 0 ? MAX_OCTETS : MAX_OCTETS - 1;
    if (octets + size > limit) {
      lines.push(lines.length === 0 ? current : ` ${current}`);
      current = '';
      octets = 0;
    }
    current += char;
    octets += size;
  }
  lines.push(lines.length === 0 ? current : ` ${current}`);
  return lines;
}

/** `2026-11-18` → `20261118`. */
export function icsDate(date: string): string {
  return date.replaceAll('-', '');
}

/** `2026-11-18`, `18:30` → `20261118T183000` (local time, goes with a TZID). */
export function icsDateTime(date: string, time: string): string {
  return `${icsDate(date)}T${time.replace(':', '')}00`;
}

/** UTC moment as `20261118T183000Z` (DTSTAMP is the one value that is a real instant, never stored). */
export function icsUtcStamp(now: Date): string {
  return now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/** Europe/Paris rules (CET / CEST) so that Calendar knows the time zone without any network. */
const VTIMEZONE_PARIS = [
  'BEGIN:VTIMEZONE',
  `TZID:${ICS_TIMEZONE}`,
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:+0100',
  'TZOFFSETTO:+0200',
  'TZNAME:CEST',
  'DTSTART:19700329T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:+0200',
  'TZOFFSETTO:+0100',
  'TZNAME:CET',
  'DTSTART:19701025T030000',
  'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
];

/**
 * RRULE of a recurrence, with the same meaning as `eventOccursOn` (agenda.ts): an event on the 29th to 31st
 * falls on the last day of shorter months, and 29 February on 28 February in non-leap years.
 * `until` is inclusive; a timed event gets the end of that day in UTC (the next occurrence is always days later).
 */
export function recurrenceRule(date: string, recurrence: Recurrence, allDay: boolean): string {
  const day = Number(date.slice(8));
  const month = Number(date.slice(5, 7));
  const parts: string[] = [];
  switch (recurrence.freq) {
    case 'weekly':
      parts.push('FREQ=WEEKLY');
      break;
    case 'monthly':
      parts.push('FREQ=MONTHLY');
      if (day >= 29) parts.push(`BYMONTHDAY=${monthDays(day)}`, 'BYSETPOS=-1');
      break;
    case 'yearly':
      parts.push('FREQ=YEARLY', `BYMONTH=${month}`);
      if (month === 2 && day === 29) parts.push('BYMONTHDAY=28,29', 'BYSETPOS=-1');
      break;
  }
  if (recurrence.until) parts.push(`UNTIL=${icsDate(recurrence.until)}${allDay ? '' : 'T235959Z'}`);
  return parts.join(';');
}

/** `28,29,30` for the 30th: the last of these days that exists in the month is the right one. */
function monthDays(day: number): string {
  return Array.from({ length: day - 27 }, (_, i) => 28 + i).join(',');
}

export type IcsEvent = {
  /** Stable identifier: importing the file again updates the event instead of duplicating it. */
  uid: string;
  summary: string;
  /** `YYYY-MM-DD`. */
  date: string;
  /** `HH:mm`; without it the event lasts all day. */
  start?: string;
  /** `HH:mm`, same day as `date`; required with `start`. */
  end?: string;
  description?: string;
  categories?: string[];
  rrule?: string;
};

function eventLines(event: IcsEvent, stamp: string): string[] {
  const lines = ['BEGIN:VEVENT', `UID:${event.uid}`, `DTSTAMP:${stamp}`];
  if (event.start !== undefined && event.end !== undefined) {
    lines.push(
      `DTSTART;TZID=${ICS_TIMEZONE}:${icsDateTime(event.date, event.start)}`,
      `DTEND;TZID=${ICS_TIMEZONE}:${icsDateTime(event.date, event.end)}`,
    );
  } else {
    // All-day events: DTEND is the day after (exclusive).
    lines.push(`DTSTART;VALUE=DATE:${icsDate(event.date)}`, `DTEND;VALUE=DATE:${icsDate(addDays(event.date, 1))}`);
  }
  if (event.rrule) lines.push(`RRULE:${event.rrule}`);
  lines.push(`SUMMARY:${escapeText(event.summary)}`);
  if (event.description) lines.push(`DESCRIPTION:${escapeText(event.description)}`);
  if (event.categories?.length) lines.push(`CATEGORIES:${event.categories.map(escapeText).join(',')}`);
  lines.push('END:VEVENT');
  return lines;
}

/** The whole calendar file: CRLF line breaks, lines folded at 75 octets, ends with a line break. */
export function serializeCalendar(name: string, events: IcsEvent[], now: Date): string {
  const stamp = icsUtcStamp(now);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Dashboard Cours//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(name)}`,
    `X-WR-TIMEZONE:${ICS_TIMEZONE}`,
    ...VTIMEZONE_PARIS,
    ...events.flatMap((event) => eventLines(event, stamp)),
    'END:VCALENDAR',
  ];
  return `${lines.flatMap(foldLine).join('\r\n')}\r\n`;
}
