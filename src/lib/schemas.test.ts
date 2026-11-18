import { describe, expect, it } from 'vitest';
import {
  busySlotSchema,
  dateSchema,
  DEFAULT_SETTINGS,
  deadlineSchema,
  ficheSchema,
  formatIssues,
  settingsSchema,
  subjectSchema,
  timeSchema,
} from './schemas';
import { makeDeadline, makeFiche, makeSubject } from '../test/fixtures';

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

describe('formatIssues', () => {
  it('builds a readable French path', () => {
    const result = ficheSchema.array().safeParse([makeFiche(), makeFiche({ courseDate: '2026-13-01' })]);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(formatIssues(result.error)).toContain('[1].courseDate : Date inexistante');
    }
  });
});
