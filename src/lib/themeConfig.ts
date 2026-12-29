// Palette constants and the anti-flash boot script, without browser types (also used by vite.config.ts).
// One setting, in its own localStorage key outside the data store (never exported nor synchronized): the palette
// (`dashboard-cours:theme`, the V2 key: its old values 'light' and 'dark' are palettes too).
import { chromeColors, PALETTE_IDS, paletteMeta, type Scheme, type ThemeName } from '../ui/tokens';

export type Theme = ThemeName;
export type { Scheme };

export const THEME_KEY = 'dashboard-cours:theme';

/** Palette of a first visit (one-line setting): Indigo, the V2 dark theme. */
export const DEFAULT_THEME: Theme = 'dark';

/** Palettes removed in V3.1.1: a device that had one gets the closest palette that is left. */
export const REPLACED_THEMES: Record<string, Theme> = {
  'bleu-glacier': 'glacier',
  glace: 'glacier',
  'glace-nuit': 'glacier-nuit',
  'creme-sauge': 'sauge',
  emeraude: 'sauge-nuit',
  'papier-clair': 'light',
  'papier-sauge': 'sauge',
  aurore: 'violet-nuit',
  neon: 'orchidee-nuit',
  'neon-violet': 'violet-nuit',
};

export function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (PALETTE_IDS as readonly string[]).includes(value);
}

/** What is shown from what is stored: a removed palette is replaced, an unknown value falls back to the default. */
export function parseTheme(value: unknown): Theme {
  if (isTheme(value)) return value;
  return typeof value === 'string' && Object.hasOwn(REPLACED_THEMES, value) ? REPLACED_THEMES[value] : DEFAULT_THEME;
}

export function schemeOf(theme: Theme): Scheme {
  return paletteMeta[theme].scheme;
}

/**
 * Inline script run by index.html before the first paint, so the page never flashes in the wrong palette.
 * Same rules as `parseTheme` and `applyTheme` (theme.ts), written in plain ES5.
 */
export function themeBootScript(): string {
  const schemes = Object.fromEntries(PALETTE_IDS.map((id) => [id, paletteMeta[id].scheme]));
  return [
    '(function(){var t;',
    `try{t=localStorage.getItem(${JSON.stringify(THEME_KEY)})}catch(e){}`,
    `var k=${JSON.stringify(schemes)};var r=${JSON.stringify(REPLACED_THEMES)};`,
    'var h=Object.prototype.hasOwnProperty;',
    `if(!h.call(k,t))t=h.call(r,t)?r[t]:${JSON.stringify(DEFAULT_THEME)};`,
    'var d=document.documentElement;d.setAttribute("data-theme",t);d.style.colorScheme=k[t];',
    `var c=${JSON.stringify(chromeColors)};`,
    'var m=document.querySelector(\'meta[name="theme-color"]\');if(m)m.setAttribute("content",c[t]);',
    '})();',
  ].join('');
}
