// Palette and style constants and the anti-flash boot script, without browser types (also used by vite.config.ts).
// Two settings, each in its own localStorage key outside the data store (never exported nor synchronized):
// - the palette (`dashboard-cours:theme`, the V2 key: its old values 'light' and 'dark' are palettes too);
// - the style of the surfaces (`dashboard-cours:style`): standard, verre (glass) or papier (light palettes only).
import { chromeColors, PALETTE_IDS, paletteMeta, type Scheme, type ThemeName } from '../ui/tokens';

export type Theme = ThemeName;
export type { Scheme };

export const THEME_KEY = 'dashboard-cours:theme';
export const STYLE_KEY = 'dashboard-cours:style';

/** Palette of a first visit (one-line setting): Indigo, the V2 dark theme. */
export const DEFAULT_THEME: Theme = 'dark';

export const STYLE_IDS = ['standard', 'verre', 'papier'] as const;
export type LookStyle = (typeof STYLE_IDS)[number];
export const DEFAULT_STYLE: LookStyle = 'standard';

/** Styles offered for each scheme: « Papier » needs a light palette. */
export const STYLES_BY_SCHEME: Record<Scheme, readonly LookStyle[]> = {
  light: STYLE_IDS,
  dark: ['standard', 'verre'],
};

export function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (PALETTE_IDS as readonly string[]).includes(value);
}

export function parseTheme(value: unknown): Theme {
  return isTheme(value) ? value : DEFAULT_THEME;
}

export function parseStyle(value: unknown): LookStyle {
  return typeof value === 'string' && (STYLE_IDS as readonly string[]).includes(value) ? (value as LookStyle) : DEFAULT_STYLE;
}

export function schemeOf(theme: Theme): Scheme {
  return paletteMeta[theme].scheme;
}

export function isStyleAvailable(theme: Theme, style: LookStyle): boolean {
  return STYLES_BY_SCHEME[schemeOf(theme)].includes(style);
}

export type Look = { theme: Theme; style: LookStyle };

/**
 * What is shown from what is stored: an unknown palette falls back to the default one, an unknown style or a
 * style the palette does not offer (« Papier » on a dark palette) to « Standard ». Never throws.
 */
export function resolveLook(theme: unknown, style: unknown): Look {
  const palette = parseTheme(theme);
  const wanted = parseStyle(style);
  return { theme: palette, style: isStyleAvailable(palette, wanted) ? wanted : DEFAULT_STYLE };
}

/**
 * Inline script run by index.html before the first paint, so the page never flashes in the wrong palette or
 * style. Same rules as `resolveLook` and `applyLook` (theme.ts), written in plain ES5.
 */
export function themeBootScript(): string {
  const schemes = Object.fromEntries(PALETTE_IDS.map((id) => [id, paletteMeta[id].scheme]));
  return [
    '(function(){var t,s;',
    `try{t=localStorage.getItem(${JSON.stringify(THEME_KEY)});s=localStorage.getItem(${JSON.stringify(STYLE_KEY)})}catch(e){}`,
    `var k=${JSON.stringify(schemes)};`,
    `if(!Object.prototype.hasOwnProperty.call(k,t))t=${JSON.stringify(DEFAULT_THEME)};`,
    `var o=${JSON.stringify(STYLES_BY_SCHEME)}[k[t]];`,
    `var ok=false;for(var i=0;i<o.length;i++)if(o[i]===s)ok=true;if(!ok)s=${JSON.stringify(DEFAULT_STYLE)};`,
    'var d=document.documentElement;d.setAttribute("data-theme",t);d.setAttribute("data-style",s);d.style.colorScheme=k[t];',
    `var c=${JSON.stringify(chromeColors)};`,
    'var m=document.querySelector(\'meta[name="theme-color"]\');if(m)m.setAttribute("content",c[t]);',
    '})();',
  ].join('');
}
