import { afterEach, describe, expect, it } from 'vitest';
import { chromeColors } from '../ui/tokens';
import { applyTheme, DEFAULT_THEME, parseTheme, readTheme, REPLACED_THEMES, THEME_KEY, themeBootScript, writeTheme } from './theme';
import { PALETTE_IDS, paletteMeta } from '../ui/tokens';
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

  it('accepts every palette, and « light » and « dark » stay the Indigo ones', () => {
    for (const id of PALETTE_IDS) expect(parseTheme(id)).toBe(id);
    expect(parseTheme('light')).toBe('light');
    expect(parseTheme('dark')).toBe('dark');
  });

  it('gives a removed palette the closest one left', () => {
    expect(parseTheme('bleu-glacier')).toBe('glacier');
    expect(parseTheme('papier-clair')).toBe('light');
    expect(parseTheme('neon')).toBe('orchidee-nuit');
    for (const [removed, replacement] of Object.entries(REPLACED_THEMES)) {
      expect(PALETTE_IDS).not.toContain(removed);
      expect(PALETTE_IDS).toContain(replacement);
    }
    for (const unknown of [42, { a: 1 }, '__proto__', 'constructor', 'toString']) expect(parseTheme(unknown)).toBe(DEFAULT_THEME);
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

  it('boot script follows parseTheme for every stored value', () => {
    document.head.innerHTML = '<meta name="theme-color" content="#000000" />';
    for (const stored of [...PALETTE_IDS, ...Object.keys(REPLACED_THEMES), 'nonsense', 'toString', null]) {
      if (stored === null) localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, stored);
      new Function(themeBootScript())();
      const theme = parseTheme(stored);
      expect(document.documentElement.dataset.theme).toBe(theme);
      expect(document.documentElement.style.colorScheme).toBe(paletteMeta[theme].scheme);
      expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(chromeColors[theme]);
    }
  });

  it('boot script is plain ES5 (no arrow functions, let, const or template strings)', () => {
    const script = themeBootScript();
    expect(script).not.toMatch(/=>|\blet\b|\bconst\b|`/);
  });
});
