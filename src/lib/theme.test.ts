import { afterEach, describe, expect, it } from 'vitest';
import { chromeColors } from '../ui/tokens';
import { applyLook, applyTheme, DEFAULT_STYLE, DEFAULT_THEME, isStyleAvailable, parseStyle, parseTheme, readLook, readTheme, resolveLook, STYLE_KEY, THEME_KEY, themeBootScript, writeStyle, writeTheme } from './theme';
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
    document.documentElement.removeAttribute('data-style');
    document.head.innerHTML = '';
  });

  it('uses its own keys, distinct from the data store', () => {
    expect(THEME_KEY).toBe('dashboard-cours:theme');
    expect(STYLE_KEY).toBe('dashboard-cours:style');
    expect(THEME_KEY).not.toBe(STORAGE_KEY);
    expect(STYLE_KEY).not.toBe(STORAGE_KEY);
  });

  it('keeps the V2 values valid: « light » and « dark » are the Indigo palettes', () => {
    expect(parseTheme('light')).toBe('light');
    expect(parseTheme('dark')).toBe('dark');
    expect(resolveLook('light', null)).toEqual({ theme: 'light', style: 'standard' });
    expect(resolveLook('dark', undefined)).toEqual({ theme: 'dark', style: 'standard' });
  });

  it('accepts every palette and every style', () => {
    for (const id of PALETTE_IDS) expect(parseTheme(id)).toBe(id);
    expect(parseStyle('verre')).toBe('verre');
    expect(parseStyle('papier')).toBe('papier');
    expect(parseStyle('standard')).toBe('standard');
    expect(parseStyle('glass')).toBe(DEFAULT_STYLE);
    expect(DEFAULT_STYLE).toBe('standard');
  });

  it('resolves invalid combinations and unknown values without throwing', () => {
    expect(resolveLook('neon', 'papier')).toEqual({ theme: 'neon', style: 'standard' });
    expect(resolveLook('papier-clair', 'papier')).toEqual({ theme: 'papier-clair', style: 'papier' });
    expect(resolveLook('neon', 'verre')).toEqual({ theme: 'neon', style: 'verre' });
    expect(resolveLook('violet', 'verre')).toEqual({ theme: DEFAULT_THEME, style: 'verre' });
    expect(resolveLook('violet', 'papier')).toEqual({ theme: DEFAULT_THEME, style: 'standard' });
    expect(resolveLook(42, { a: 1 })).toEqual({ theme: DEFAULT_THEME, style: 'standard' });
    expect(resolveLook('__proto__', 'constructor')).toEqual({ theme: DEFAULT_THEME, style: 'standard' });
  });

  it('offers « Papier » on light palettes only', () => {
    for (const id of PALETTE_IDS) {
      expect(isStyleAvailable(id, 'standard')).toBe(true);
      expect(isStyleAvailable(id, 'verre')).toBe(true);
      expect(isStyleAvailable(id, 'papier')).toBe(paletteMeta[id].scheme === 'light');
    }
  });

  it('reads and writes the style under its own key', () => {
    const storage = memoryStorage({ [THEME_KEY]: 'bleu-glacier', [STYLE_KEY]: 'verre' });
    expect(readLook(storage)).toEqual({ theme: 'bleu-glacier', style: 'verre' });
    writeStyle('papier', storage);
    expect(storage.values.get(STYLE_KEY)).toBe('papier');
    expect(readLook(storage)).toEqual({ theme: 'bleu-glacier', style: 'papier' });
    expect(readLook(throwingStorage)).toEqual({ theme: DEFAULT_THEME, style: DEFAULT_STYLE });
    expect(() => writeStyle('verre', throwingStorage)).not.toThrow();
  });

  it('applies the palette, the style and the scheme to the page', () => {
    document.head.innerHTML = '<meta name="theme-color" content="#000000" />';
    applyLook({ theme: 'creme-sauge', style: 'papier' });
    expect(document.documentElement.dataset.theme).toBe('creme-sauge');
    expect(document.documentElement.dataset.style).toBe('papier');
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(chromeColors['creme-sauge']);
    applyLook({ theme: 'neon', style: 'verre' });
    expect(document.documentElement.style.colorScheme).toBe('dark');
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
    expect(document.documentElement.dataset.style).toBe('standard');
    expect(document.documentElement.style.colorScheme).toBe('dark');
  });

  it('boot script follows resolveLook for every palette and style', () => {
    document.head.innerHTML = '<meta name="theme-color" content="#000000" />';
    for (const theme of [...PALETTE_IDS, 'nonsense', 'toString']) {
      for (const style of ['standard', 'verre', 'papier', 'nonsense', null]) {
        localStorage.setItem(THEME_KEY, theme);
        if (style === null) localStorage.removeItem(STYLE_KEY);
        else localStorage.setItem(STYLE_KEY, style);
        new Function(themeBootScript())();
        const look = resolveLook(theme, style);
        expect(document.documentElement.dataset.theme).toBe(look.theme);
        expect(document.documentElement.dataset.style).toBe(look.style);
        expect(document.documentElement.style.colorScheme).toBe(paletteMeta[look.theme].scheme);
        expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(chromeColors[look.theme]);
      }
    }
  });

  it('boot script is plain ES5 (no arrow functions, let, const or template strings)', () => {
    const script = themeBootScript();
    expect(script).not.toMatch(/=>|\blet\b|\bconst\b|`/);
  });
});
