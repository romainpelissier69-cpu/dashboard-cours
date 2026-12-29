// Palette and style chosen by hand (conception §9, « Palettes et styles (V3) »). Each lives in its own localStorage
// key, outside the data store: never exported nor imported with the data, and not a STORAGE_KEY change.
import { chromeColors } from '../ui/tokens';
import { DEFAULT_STYLE, resolveLook, schemeOf, STYLE_KEY, THEME_KEY, type Look, type LookStyle, type Theme } from './themeConfig';

export {
  DEFAULT_STYLE,
  DEFAULT_THEME,
  isStyleAvailable,
  parseStyle,
  parseTheme,
  resolveLook,
  schemeOf,
  STYLE_IDS,
  STYLE_KEY,
  STYLES_BY_SCHEME,
  THEME_KEY,
  themeBootScript,
  type Look,
  type LookStyle,
  type Scheme,
  type Theme,
} from './themeConfig';

type ReadableStorage = Pick<Storage, 'getItem'>;
type WritableStorage = Pick<Storage, 'setItem'>;

function defaultStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

function safeGet(storage: ReadableStorage | undefined, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** Stored palette and style, resolved (`resolveLook`); defaults when nothing valid is stored or the storage fails. */
export function readLook(storage: ReadableStorage | undefined = defaultStorage()): Look {
  return resolveLook(safeGet(storage, THEME_KEY), safeGet(storage, STYLE_KEY));
}

/** Stored palette, or the default one. */
export function readTheme(storage: ReadableStorage | undefined = defaultStorage()): Theme {
  return readLook(storage).theme;
}

/** Remembers the palette; silently does nothing when the storage is unavailable (private mode, quota). */
export function writeTheme(theme: Theme, storage: WritableStorage | undefined = defaultStorage()): void {
  try {
    storage?.setItem(THEME_KEY, theme);
  } catch {
    // The palette simply falls back to the default next time.
  }
}

/** Remembers the style, like `writeTheme`. */
export function writeStyle(style: LookStyle, storage: WritableStorage | undefined = defaultStorage()): void {
  try {
    storage?.setItem(STYLE_KEY, style);
  } catch {
    // The style simply falls back to « Standard » next time.
  }
}

/** Sets `data-theme`, `data-style`, `color-scheme` and the browser chrome color on the page. */
export function applyLook({ theme, style }: Look, doc: Document = document): void {
  const root = doc.documentElement;
  root.dataset.theme = theme;
  root.dataset.style = style;
  root.style.colorScheme = schemeOf(theme);
  doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', chromeColors[theme]);
}

/** Back-compatible: applies a palette with the standard style. */
export function applyTheme(theme: Theme, doc: Document = document): void {
  applyLook({ theme, style: DEFAULT_STYLE }, doc);
}
