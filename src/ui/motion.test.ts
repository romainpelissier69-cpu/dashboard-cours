import { describe, expect, it } from 'vitest';
import { barRatios, countAt, easeOutCubic, MIN_BAR_RATIO, shares, staggerDelay } from './motion';

describe('staggerDelay', () => {
  it('starts at 0.05 s and steps by 0.08 s', () => {
    expect(staggerDelay(0)).toBe(0.05);
    expect(staggerDelay(1)).toBe(0.13);
    expect(staggerDelay(2)).toBe(0.21);
  });

  it('caps the whole cascade at 0.7 s, so later items arrive together', () => {
    expect(staggerDelay(8)).toBe(0.69);
    expect(staggerDelay(9)).toBe(0.7);
    expect(staggerDelay(30)).toBe(0.7);
    expect(staggerDelay(-3)).toBe(0.05);
  });
});

describe('counters', () => {
  it('eases out from 0 to 1', () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
    expect(easeOutCubic(2)).toBe(1);
  });

  it('counts from a value to another', () => {
    expect(countAt(0, 12, 0)).toBe(0);
    expect(countAt(0, 12, 1)).toBe(12);
    expect(countAt(0, 12, 0.5)).toBe(11);
    expect(countAt(10, 4, 1)).toBe(4);
    expect(countAt(0, 1.5, 1, 1)).toBe(1.5);
  });
});

describe('barRatios', () => {
  it('scales bars to the largest value by default', () => {
    expect(barRatios([30, 60, 120])).toEqual([0.25, 0.5, 1]);
  });

  it('uses a given maximum (e.g. a grade out of 20) and clamps above it', () => {
    expect(barRatios([10, 20, 25], 20)).toEqual([0.5, 1, 1]);
  });

  it('keeps zero and negative values at zero and small values visible', () => {
    expect(barRatios([0, -5, 1, 100])).toEqual([0, 0, MIN_BAR_RATIO, 1]);
  });

  it('handles an empty or all-zero series', () => {
    expect(barRatios([])).toEqual([]);
    expect(barRatios([0, 0])).toEqual([0, 0]);
  });
});

describe('shares', () => {
  it('splits a total into fractions', () => {
    expect(shares([1, 1, 2])).toEqual([0.25, 0.25, 0.5]);
    expect(shares([0, 0])).toEqual([0, 0]);
  });
});
