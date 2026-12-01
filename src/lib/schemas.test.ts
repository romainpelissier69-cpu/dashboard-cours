import { describe, expect, it } from 'vitest';
import {
  busySlotSchema,
  chapterSchema,
  dateSchema,
  DEFAULT_SETTINGS,
  deadlineSchema,
  ficheSchema,
  formatPath,
  settingsSchema,
  studySessionSchema,
  subjectSchema,
  timeSchema,
} from './schemas';
import { makeChapter, makeDeadline, makeFiche, makeSession, makeSubject } from '../test/fixtures';

describe('dateSchema / timeSchema', () => {
  it('accepts local dates and 24h times', () => {
    expect(dateSchema.safeParse('2026-02-28').success).toBe(true);
    expect(timeSchema.safeParse('07:30').success).toBe(true);
    expect(timeSchema.safeParse('23:59').success).toBe(true);
  });

  it('rejects malformed or impossible values', () => {
    expect(dateSchema.safeParse('2026-02-30').success).toBe(false);
    expect(dateSchema.safeParse('17/11/2026').success).toBe(false);
    expect(dateSchema.safeParse('2026-11-17T10:00:00Z').success).toBe(false);
    expect(timeSchema.safeParse('24:00').success).toBe(false);
    expect(timeSchema.safeParse('7:30').success).toBe(false);
  });
});

describe('entity schemas', () => {
  it('accepts valid entities', () => {
    expect(subjectSchema.safeParse(makeSubject()).success).toBe(true);
    expect(ficheSchema.safeParse(makeFiche()).success).toBe(true);
    expect(deadlineSchema.safeParse(makeDeadline({ startTime: '08:00', durationMin: 120 })).success).toBe(true);
  });

  it('rejects unknown fields (strict)', () => {
    expect(subjectSchema.safeParse({ ...makeSubject(), extra: true }).success).toBe(false);
  });

  it('rejects invalid enum values and weights', () => {
    expect(ficheSchema.safeParse(makeFiche({ status: 'parfait' as never })).success).toBe(false);
    expect(deadlineSchema.safeParse(makeDeadline({ weight: 4 as never })).success).toBe(false);
  });

  it('requires a busy slot to end after it starts', () => {
    const result = busySlotSchema.safeParse({
      id: 's1',
      weekday: 1,
      start: '10:00',
      end: '09:00',
      kind: 'cours',
      label: 'Maths',
    });
    expect(result.success).toBe(false);
  });
});

describe('settingsSchema', () => {
  it('accepts the defaults', () => {
    expect(settingsSchema.safeParse(DEFAULT_SETTINGS).success).toBe(true);
  });

  it('rejects inconsistent bounds', () => {
    expect(settingsSchema.safeParse({ ...DEFAULT_SETTINGS, dayStart: '22:00' }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...DEFAULT_SETTINGS, sessionMinMin: 50 }).success).toBe(false);
  });
});

describe('formatPath', () => {
  it('builds a readable path', () => {
    expect(formatPath(['fiches', 1, 'courseDate'])).toBe('fiches[1].courseDate');
  });
});

describe('mastery levels (P2-M19)', () => {
  it('accepts a subject kind and refuses any other value', () => {
    expect(subjectSchema.safeParse(makeSubject({ kind: 'scientifique' })).success).toBe(true);
    expect(subjectSchema.safeParse(makeSubject({ kind: 'litteraire' })).success).toBe(true);
    expect(subjectSchema.safeParse(makeSubject()).success).toBe(true);
    expect(subjectSchema.safeParse({ ...makeSubject(), kind: 'artistique' }).success).toBe(false);
  });

  it('accepts a chapter level from 0 to 4 and refuses the others with a clear message', () => {
    for (const level of [0, 1, 2, 3, 4]) expect(chapterSchema.safeParse(makeChapter({ level: level as never })).success).toBe(true);
    expect(chapterSchema.safeParse(makeChapter()).success).toBe(true);
    for (const level of [-1, 5, 2.5]) {
      const result = chapterSchema.safeParse({ ...makeChapter(), level });
      expect(result.success).toBe(false);
      if (!result.success) expect(result.error.issues[0]!.message).toMatch(/niveau/i);
    }
  });

  it('gives a level and a note only to a practice exam', () => {
    expect(studySessionSchema.safeParse(makeSession({ type: 'entrainement', level: 3, note: 'Plan clair, contenu moyen' })).success).toBe(true);
    expect(studySessionSchema.safeParse(makeSession({ type: 'entrainement' })).success).toBe(true);
    expect(studySessionSchema.safeParse(makeSession({ type: 'cours', level: 3 })).success).toBe(false);
    expect(studySessionSchema.safeParse(makeSession({ type: 'fiche', note: 'x' })).success).toBe(false);
    expect(studySessionSchema.safeParse(makeSession({ type: 'entrainement', level: 5 as never })).success).toBe(false);
    expect(studySessionSchema.safeParse(makeSession({ type: 'entrainement', note: 'a'.repeat(2001) })).success).toBe(false);
    expect(studySessionSchema.safeParse(makeSession({ type: 'entrainement', note: 'a'.repeat(2000) })).success).toBe(true);
  });
});
