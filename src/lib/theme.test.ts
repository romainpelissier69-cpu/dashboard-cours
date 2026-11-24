import { afterEach, describe, expect, it } from 'vitest';
import { chromeColors } from '../ui/tokens';
import { applyTheme, DEFAULT_THEME, parseTheme, readTheme, THEME_KEY, themeBootScript, writeTheme } from './theme';
import { STORAGE_KEY } from '../store/migrations';

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    values,
  };
}

const throwingStorage = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('quota');
  },
};

describe('theme', () => {
  afterEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.head.innerHTML = '';
  });

  it('uses its own key, distinct from the data store', () => {
    expect(THEME_KEY).toBe('dashboard-cours:theme');
    expect(THEME_KEY).not.toBe(STORAGE_KEY);
  });

  it('defaults to dark on a first visit', () => {
    expect(DEFAULT_THEME).toBe('dark');
    expect(readTheme(memoryStorage())).toBe('dark');
  });

  it('reads a stored theme and ignores unknown values', () => {
    expect(readTheme(memoryStorage({ [THEME_KEY]: 'light' }))).toBe('light');
    expect(readTheme(memoryStorage({ [THEME_KEY]: 'dark' }))).toBe('dark');
    expect(readTheme(memoryStorage({ [THEME_KEY]: 'blue' }))).toBe(DEFAULT_THEME);
    expect(parseTheme(undefined)).toBe(DEFAULT_THEME);
  });

  it('never throws when the storage is unavailable', () => {
    expect(readTheme(throwingStorage)).toBe(DEFAULT_THEME);
    expect(() => writeTheme('light', throwingStorage)).not.toThrow();
    expect(readTheme(undefined)).toBe(DEFAULT_THEME);
  });

  it('writes the theme under its key only', () => {
    const storage = memoryStorage();
    writeTheme('light', storage);
    expect([...storage.values.entries()]).toEqual([[THEME_KEY, 'light']]);
  });

  it('applies the theme to the page and the browser chrome', () => {
    document.head.innerHTML = '<meta name="theme-color" content="#000000" />';
    applyTheme('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(chromeColors.light);
  });

  it('boot script applies the stored theme before the app starts', () => {
    document.head.innerHTML = '<meta name="theme-color" content="#000000" />';
    localStorage.setItem(THEME_KEY, 'light');
    new Function(themeBootScript())();
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(chromeColors.light);

    localStorage.setItem(THEME_KEY, 'nonsense');
    new Function(themeBootScript())();
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
  });
});
