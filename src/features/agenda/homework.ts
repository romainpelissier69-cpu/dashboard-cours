// « Bilan du soir »: turns homework lines written (or dictated) in the evening into homework events.
// Pure and local: no AI, only simple French patterns (conception §10.2).
import { addDays, weekdayOf } from '../../lib/dates';
import type { CalendarEvent, Subject } from '../../lib/schemas';
import { slotOccurrences, type OccurrenceContext } from '../schedule/schedule';

/** Where the due date of a homework comes from. */
export type DueSource = 'texte' | 'prochain-cours' | 'demain';

export type HomeworkDraft = {
  /** The line as written. */
  line: string;
  title: string;
  subjectId?: string;
  date: string;
  source: DueSource;
};

export const DUE_SOURCE_LABELS: Record<DueSource, string> = {
  texte: 'date écrite',
  'prochain-cours': 'prochain cours',
  demain: 'par défaut : demain',
};

/** How far ahead the next lesson of a subject is looked for. */
const NEXT_LESSON_HORIZON_DAYS = 21;

/** Lowercase without accents, keeping the same length (so positions match the original text). */
function fold(text: string): string {
  return text
    .split('')
    .map((ch) => (ch.normalize('NFD')[0] ?? ch).toLowerCase().charAt(0) || ch)
    .join('');
}

const WEEKDAY_NUMBERS: Record<string, number> = {
  lundi: 1,
  mardi: 2,
  mercredi: 3,
  jeudi: 4,
  vendredi: 5,
  samedi: 6,
  dimanche: 7,
};

const MONTHS: Record<string, number> = {
  janvier: 1,
  fevrier: 2,
  mars: 3,
  avril: 4,
  mai: 5,
  juin: 6,
  juillet: 7,
  aout: 8,
  septembre: 9,
  octobre: 10,
  novembre: 11,
  decembre: 12,
};

const NUMBER_WORDS: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10 };

/** Common short names, mapped to words found in subject names or ids. */
const SUBJECT_SYNONYMS: Record<string, string[]> = {
  philo: ['philosophie'],
  math: ['maths', 'mathematiques'],
  maths: ['mathematiques'],
  mathematiques: ['maths'],
  pc: ['physique'],
  physique: ['physique-chimie'],
  chimie: ['physique-chimie'],
  hg: ['histoire'],
  'histoire-geo': ['histoire'],
  geo: ['geographie', 'histoire-geo'],
  hggsp: ['hggsp'],
  ang: ['anglais'],
  lva: ['anglais'],
  esp: ['espagnol'],
  lvb: ['espagnol'],
  'grand oral': ['grand-oral'],
  francais: ['francais'],
  svt: ['svt'],
  ses: ['ses'],
  nsi: ['nsi'],
  emc: ['emc'],
  eps: ['eps'],
};

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Whole-word search (accents folded), allowing spaces or dashes inside the key. */
function findWord(haystack: string, key: string): { index: number; length: number } | null {
  const pattern = escapeRegExp(key).replace(/[\s-]+/g, '[\\s-]+');
  const match = new RegExp(`(^|[^a-z0-9])(${pattern})(?=$|[^a-z0-9])`).exec(haystack);
  return match ? { index: match.index + match[1].length, length: match[2].length } : null;
}

/** Names that designate each subject: its name, its id, long words of its name, and synonyms. */
function subjectKeys(subjects: Subject[]): { key: string; subjectId: string }[] {
  const keys: { key: string; subjectId: string }[] = [];
  const full = subjects.map((subject) => ({ subject, names: new Set([fold(subject.name).trim(), fold(subject.id)]) }));
  const wordOwners = new Map<string, Set<string>>();
  for (const { subject, names } of full) {
    for (const word of [...names].flatMap((n) => n.split(/[\s-]+/)).filter((w) => w.length >= 4)) {
      if (!wordOwners.has(word)) wordOwners.set(word, new Set());
      wordOwners.get(word)!.add(subject.id);
    }
  }
  for (const { subject, names } of full) {
    for (const key of names) keys.push({ key, subjectId: subject.id });
  }
  // A single word stands for a subject only when no other subject uses it (« maths » vs « maths expertes »).
  for (const [word, owners] of wordOwners) {
    if (owners.size === 1 && !keys.some((k) => k.key === word)) keys.push({ key: word, subjectId: [...owners][0] });
  }
  for (const [alias, targets] of Object.entries(SUBJECT_SYNONYMS)) {
    const target = keys.find((k) => targets.includes(k.key));
    if (target && !keys.some((k) => k.key === alias)) keys.push({ key: alias, subjectId: target.subjectId });
  }
  // Longest first: « maths expertes » wins over « maths ».
  return keys.sort((a, b) => b.key.length - a.key.length);
}

type Found = { index: number; length: number };

/** Subject named in the line (the part before « : » first, then anywhere). */
function findSubject(folded: string, keys: { key: string; subjectId: string }[]): { subjectId: string; found: Found } | null {
  const colon = folded.indexOf(':');
  const zones = colon > 0 ? [folded.slice(0, colon), folded] : [folded];
  for (const zone of zones) {
    for (const { key, subjectId } of keys) {
      const found = findWord(zone, key);
      if (found) return { subjectId, found };
    }
  }
  return null;
}

/** Next date after `today` (excluded) falling on `weekday`. */
function nextWeekdayDate(today: string, weekday: number): string {
  const delta = ((weekday - weekdayOf(today) + 7) % 7) || 7;
  return addDays(today, delta);
}

/** Next date after `today` with this day of month (and month when given). */
function nextDayOfMonth(today: string, day: number, month?: number, year?: number): string | null {
  const pad = (n: number) => String(n).padStart(2, '0');
  const isValid = (y: number, m: number, d: number) => {
    const date = new Date(y, m - 1, d);
    return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
  };
  const [ty, tm] = today.split('-').map(Number);
  if (month !== undefined) {
    const years = year !== undefined ? [year < 100 ? 2000 + year : year] : [ty, ty + 1];
    for (const y of years) {
      if (!isValid(y, month, day)) continue;
      const candidate = `${y}-${pad(month)}-${pad(day)}`;
      if (year !== undefined || candidate > today) return candidate;
    }
    return null;
  }
  for (let i = 0; i < 13; i += 1) {
    const m = ((tm - 1 + i) % 12) + 1;
    const y = ty + Math.floor((tm - 1 + i) / 12);
    if (!isValid(y, m, day)) continue;
    const candidate = `${y}-${pad(m)}-${pad(day)}`;
    if (candidate > today) return candidate;
  }
  return null;
}

/** Due date written in the line, with where it was found (to remove it from the title). */
export function findDueDate(line: string, today: string): { date: string; found: Found } | null {
  const folded = fold(line);
  const rules: { regex: RegExp; date: (m: RegExpExecArray) => string | null }[] = [
    { regex: /(?:pour |a rendre |a faire )?(?:l')?apres[\s-]demain/, date: () => addDays(today, 2) },
    { regex: /(?:pour |a rendre |a faire )?demain/, date: () => addDays(today, 1) },
    {
      regex: /(?:pour |a rendre |a faire )?dans (\d+|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix) (jours?|semaines?)/,
      date: (m) => {
        const count = /^\d+$/.test(m[1]) ? Number(m[1]) : NUMBER_WORDS[m[1]];
        return addDays(today, m[2].startsWith('semaine') ? count * 7 : count);
      },
    },
    { regex: /(?:pour )?la semaine prochaine/, date: () => addDays(today, 8 - weekdayOf(today)) },
    {
      regex: /(?:(?:pour |a rendre |a faire |avant )(?:le )?|le )(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/,
      date: (m) => nextDayOfMonth(today, Number(m[1]), Number(m[2]), m[3] ? Number(m[3]) : undefined),
    },
    {
      regex: new RegExp(
        `(?:pour |a rendre |a faire )?(?:le |avant le )?(?:(?:${Object.keys(WEEKDAY_NUMBERS).join('|')}) )?(\\d{1,2}|1er) (${Object.keys(MONTHS).join('|')})`,
      ),
      date: (m) => nextDayOfMonth(today, m[1] === '1er' ? 1 : Number(m[1]), MONTHS[m[2]]),
    },
    {
      regex: new RegExp(`(?:pour |a rendre |a faire )?(?:ce |le )?(${Object.keys(WEEKDAY_NUMBERS).join('|')})(?: prochain)?`),
      date: (m) => nextWeekdayDate(today, WEEKDAY_NUMBERS[m[1]]),
    },
    { regex: /(?:pour |a rendre )le (\d{1,2}|1er)(?![\d/])/, date: (m) => nextDayOfMonth(today, m[1] === '1er' ? 1 : Number(m[1])) },
  ];
  for (const { regex, date } of rules) {
    const bounded = new RegExp(`(^|[^a-z0-9])(${regex.source})(?=$|[^a-z0-9])`);
    const match = bounded.exec(folded);
    if (!match) continue;
    const inner = regex.exec(match[2])!;
    const value = date(inner);
    if (value) return { date: value, found: { index: match.index + match[1].length, length: match[2].length } };
  }
  return null;
}

/** First lesson of the subject after `today`, within three weeks. */
export function nextLessonDate(today: string, subjectId: string, ctx: OccurrenceContext): string | null {
  for (let i = 1; i <= NEXT_LESSON_HORIZON_DAYS; i += 1) {
    const date = addDays(today, i);
    if (slotOccurrences(date, ctx).some((o) => o.slot.subjectId === subjectId)) return date;
  }
  return null;
}

/** The line without the subject and date parts, and without leftover punctuation. */
function cleanTitle(line: string, parts: Found[]): string {
  let text = line;
  for (const part of [...parts].sort((a, b) => b.index - a.index)) {
    text = text.slice(0, part.index) + ' ' + text.slice(part.index + part.length);
  }
  const cleaned = text
    .replace(/\s+/g, ' ')
    .replace(/^[\s:,;.\-–—]+|[\s:,;\-–—]+$/g, '')
    // French typography: no space before a comma or a full stop, but one before « : » and « ; ».
    .replace(/\s+([,.])/g, '$1')
    .trim();
  return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : '';
}

/** Lines of homework → drafts with subject and due date (written date, else next lesson, else tomorrow). */
export function parseHomeworkLines(text: string, today: string, subjects: Subject[], ctx: OccurrenceContext): HomeworkDraft[] {
  const keys = subjectKeys(subjects);
  const drafts: HomeworkDraft[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^\s*(?:[-*•·]|\d+[.)])\s*/, '').trim();
    if (!line) continue;
    const folded = fold(line);
    const subject = findSubject(folded, keys);
    const due = findDueDate(line, today);
    const parts = [subject?.found, due?.found].filter((p): p is Found => p !== undefined);
    let date = due?.date;
    let source: DueSource = 'texte';
    if (!date && subject) {
      const next = nextLessonDate(today, subject.subjectId, ctx);
      if (next) {
        date = next;
        source = 'prochain-cours';
      }
    }
    if (!date) {
      date = addDays(today, 1);
      source = 'demain';
    }
    drafts.push({
      line,
      title: cleanTitle(line, parts) || 'Devoir',
      ...(subject ? { subjectId: subject.subjectId } : {}),
      date,
      source,
    });
  }
  return drafts;
}

/** Homework event made from a draft. */
export function draftToEvent(draft: HomeworkDraft, id: string): CalendarEvent {
  return {
    id,
    title: draft.title,
    date: draft.date,
    category: 'devoir',
    blocksRevision: false,
    ...(draft.subjectId ? { subjectId: draft.subjectId } : {}),
    done: false,
  };
}

/** Homework still to do, due on `date` or late (due before it). */
export function homeworkDue(events: CalendarEvent[], date: string): { due: CalendarEvent[]; late: CalendarEvent[] } {
  const homework = events.filter((e) => e.category === 'devoir' && !e.recurrence);
  const sort = (list: CalendarEvent[]) => list.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title, 'fr'));
  return {
    due: sort(homework.filter((e) => e.date === date)),
    late: sort(homework.filter((e) => e.date < date && !e.done)),
  };
}
