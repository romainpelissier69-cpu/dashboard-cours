// Opening animation (V4): 3 seconds, skipped by a tap or a key, never replayed, and never able to block the app.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OPENING_KEY, useDevicePrefs } from '../lib/devicePrefs';
import { DEFAULT_SETTINGS } from '../lib/schemas';
import { startOpening, useOpening } from '../lib/opening';
import { OPENED_KEY, openingBootScript } from '../lib/openingConfig';
import { resetStore } from '../test/store';
import { App } from './App';

const layer = () => screen.queryByTestId('opening');
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

/** jsdom lays nothing out: gives a place to everything, so the animation has a banner to land on. */
function withLayout() {
  const box = { x: 20, y: 20, left: 20, top: 20, right: 620, bottom: 200, width: 600, height: 180, toJSON: () => ({}) };
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(box);
  Range.prototype.getBoundingClientRect = () => box;
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2027, 0, 14, 20, 0) });
  resetStore({ settings: { ...DEFAULT_SETTINGS, firstName: 'Camille' } });
  useDevicePrefs.setState({ opening: true });
  window.location.hash = '#/';
});
afterEach(() => {
  act(() => useOpening.getState().go('done'));
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('opening greeting', () => {
  it('stays 1.75 s, shrinks for 1.25 s, then leaves the page alone', () => {
    withLayout();
    startOpening();
    render(<App />);
    expect(layer()).toHaveTextContent('Bonsoir, Camille.Jeudi 14 janvier');
    expect(layer()).toHaveAttribute('aria-hidden', 'true');
    // The page is there at once for a screen reader, its title too.
    expect(screen.getByRole('heading', { level: 1, name: 'Bonsoir, Camille.' })).toHaveStyle({ opacity: 0 });
    wait(1740);
    expect(useOpening.getState().phase).toBe('hold');
    wait(20);
    expect(useOpening.getState().phase).toBe('shrink');
    wait(1230);
    expect(layer()).not.toBeNull();
    wait(20);
    expect(layer()).toBeNull();
    expect(document.documentElement).not.toHaveAttribute('data-opening');
    expect(screen.getByRole('heading', { level: 1 })).not.toHaveStyle({ opacity: 0 });
  });

  it.each([
    ['a tap', () => fireEvent.pointerDown(document.body)],
    ['Escape', () => fireEvent.keyDown(window, { key: 'Escape' })],
    ['Enter', () => fireEvent.keyDown(window, { key: 'Enter' })],
    ['Space', () => fireEvent.keyDown(window, { key: ' ' })],
  ])('is skipped by %s in 0.2 s', (_name, skip) => {
    withLayout();
    startOpening();
    render(<App />);
    wait(400);
    act(() => void skip());
    wait(210);
    expect(layer()).toBeNull();
  });

  it('simply fades away when there is no banner to become, or when the window changes on the way', () => {
    startOpening();
    const { unmount } = render(<App />);
    wait(1760);
    expect(useOpening.getState().phase).toBe('leave');
    wait(300);
    expect(layer()).toBeNull();
    unmount();

    withLayout();
    startOpening();
    render(<App />);
    wait(1800);
    act(() => void window.dispatchEvent(new Event('resize')));
    expect(useOpening.getState().phase).toBe('leave');
    wait(300);
    expect(layer()).toBeNull();
  });

  it('is over after 4 s whatever happens, and does not start again by itself', () => {
    startOpening();
    // Nothing plays the animation here: only the hard limit is left.
    wait(3990);
    expect(useOpening.getState().phase).toBe('hold');
    wait(20);
    expect(useOpening.getState().phase).toBe('done');
    useOpening.getState().go('shrink');
    expect(useOpening.getState().phase).toBe('done');
    render(<App />);
    expect(layer()).toBeNull();
  });
});

describe('decision before the first paint', () => {
  const root = document.documentElement;
  const run = () => {
    root.removeAttribute('data-opening');
    new Function(openingBootScript())();
    return root.dataset.opening;
  };
  const media = (reduce: boolean) => vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce && /reduced-motion/.test(query) }));

  beforeEach(() => {
    vi.useRealTimers();
    sessionStorage.clear();
    media(false);
  });
  afterEach(() => {
    root.removeAttribute('data-opening');
    vi.unstubAllGlobals();
  });

  it('plays once per visit, on Aujourd’hui only', () => {
    expect(run()).toBe('hold');
    expect(run()).toBeUndefined();
    sessionStorage.clear();
    window.location.hash = '#/fiches/x';
    expect(run()).toBeUndefined();
    // The mark is left there too: coming back to Aujourd'hui does not greet.
    expect(sessionStorage.getItem(OPENED_KEY)).toBe('1');
    window.location.hash = '#/';
    expect(run()).toBeUndefined();
  });

  it('respects reduced motion, the setting, and an app opened in the background', () => {
    media(true);
    expect(run()).toBeUndefined();
    media(false);
    sessionStorage.clear();
    localStorage.setItem(OPENING_KEY, 'non');
    expect(run()).toBeUndefined();
    localStorage.removeItem(OPENING_KEY);
    sessionStorage.clear();
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    expect(run()).toBeUndefined();
    hidden.mockRestore();
    sessionStorage.clear();
    expect(run()).toBe('hold');
  });

  it('is plain ES5, like the palette script', () => {
    expect(openingBootScript()).not.toMatch(/=>|\blet\b|\bconst\b|`/);
  });
});
