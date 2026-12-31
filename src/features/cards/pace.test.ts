import { beforeEach, describe, expect, it } from 'vitest';
import { CARD_PACE_KEY, estimatedMinutes, MEASURED_FROM, readPace, recordPace, secondsPerCard } from './pace';

describe('pace of the flashcards', () => {
  beforeEach(() => localStorage.clear());

  it('counts 15 seconds per card until 50 were measured, then the real average', () => {
    expect(estimatedMinutes(32, readPace())).toBe(8);
    expect(estimatedMinutes(1, readPace())).toBe(1);
    for (let i = 0; i < MEASURED_FROM - 1; i++) recordPace(30, false);
    expect(secondsPerCard(readPace())).toBe(15);
    recordPace(30, false);
    expect(secondsPerCard(readPace())).toBe(30);
    expect(estimatedMinutes(32, readPace())).toBe(16);
  });

  it('adds the time of the cards that came back without counting them twice', () => {
    for (let i = 0; i < MEASURED_FROM; i++) recordPace(10, false);
    for (let i = 0; i < 10; i++) recordPace(10, true);
    expect(readPace()).toEqual({ cards: 50, seconds: 600 });
    expect(secondsPerCard(readPace())).toBe(12);
  });

  it('follows the pace of the moment', () => {
    for (let i = 0; i < 400; i++) recordPace(30, false);
    for (let i = 0; i < 800; i++) recordPace(10, false);
    expect(secondsPerCard(readPace())).toBeLessThan(15);
  });

  it('ignores a damaged value', () => {
    for (const value of ['{', '[]', '{"cards":-1,"seconds":3}', '{"cards":"60","seconds":3}']) {
      localStorage.setItem(CARD_PACE_KEY, value);
      expect(readPace()).toEqual({ cards: 0, seconds: 0 });
    }
  });
});
