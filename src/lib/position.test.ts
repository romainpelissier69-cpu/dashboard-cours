import { describe, expect, it } from 'vitest';
import { clampToViewport } from './position';

describe('clampToViewport', () => {
  it('keeps the box at the point when it fits', () => {
    expect(clampToViewport(100, 100, 200, 100, 1000, 800)).toEqual({ left: 100, top: 100 });
  });

  it('shifts the box left and opens it upwards near the edges', () => {
    expect(clampToViewport(950, 750, 200, 100, 1000, 800)).toEqual({ left: 792, top: 650 });
  });

  it('never goes past the margins on a tiny screen', () => {
    expect(clampToViewport(10, 10, 400, 900, 360, 640)).toEqual({ left: 8, top: 8 });
  });
});
