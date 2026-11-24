// Light / dark theme chosen by hand (conception §10.3). It lives in its own localStorage key, outside
// the data store: it is never exported nor imported with the data, and it is not a STORAGE_KEY change.
import { chromeColors } from '../ui/tokens';
import { DEFAULT_THEME, parseTheme, THEME_KEY, type Theme } from './themeConfig';

export { DEFAULT_THEME, parseTheme, THEME_KEY, themeBootScript, type Theme } from './themeConfig';

type ReadableStorage = Pick<Storage, 'getItem'>;
type WritableStorage = Pick<Storage, 'setItem'>;

function defaultStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

/** Stored theme, or the default when nothing valid is stored or the storage is unavailable. */
export function readTheme(storage: ReadableStorage | undefined = defaultStorage()): Theme {
  try {
    return parseTheme(storage?.getItem(THEME_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

/** Remembers the theme; silently does nothing when the storage is unavailable (private mode, quota). */
export function writeTheme(theme: Theme, storage: WritableStorage | undefined = defaultStorage()): void {
  try {
    storage?.setItem(THEME_KEY, theme);
  } catch {
    // The theme simply falls back to the default next time.
  }
}

/** Sets `data-theme`, `color-scheme` and the browser chrome color on the page. */
export function applyTheme(theme: Theme, doc: Document = document): void {
  const root = doc.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', chromeColors[theme]);
}
