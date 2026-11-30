import { describe, expect, it } from 'vitest';
import { movedTooFar, swipeDirection } from './gestures';

describe('swipeDirection', () => {
  it('goes to the next page when the finger moves left, to the previous when it moves right', () => {
    expect(swipeDirection(-120, 10, 250)).toBe('next');
    expect(swipeDirection(120, -10, 250)).toBe('previous');
  });
  it('ignores short, slow and vertical moves (scrolling the page)', () => {
    expect(swipeDirection(-40, 0, 200)).toBeNull();
    expect(swipeDirection(-150, 0, 1200)).toBeNull();
    expect(swipeDirection(-90, 80, 300)).toBeNull();
    expect(swipeDirection(-20, 300, 300)).toBeNull();
  });
  it('accepts a slightly diagonal swipe', () => {
    expect(swipeDirection(-130, 40, 300)).toBe('next');
  });
});

describe('movedTooFar', () => {
  it('allows a small tremor and refuses a real move', () => {
    expect(movedTooFar(4, 4)).toBe(false);
    expect(movedTooFar(0, 12)).toBe(true);
  });
});
