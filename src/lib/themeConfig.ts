// Theme constants and the anti-flash boot script, without browser types (also used by vite.config.ts).
import { chromeColors, type ThemeName } from '../ui/tokens';

export type Theme = ThemeName;

export const THEME_KEY = 'dashboard-cours:theme';
/** Theme of a first visit (one-line setting). */
export const DEFAULT_THEME: Theme = 'dark';

export function parseTheme(value: unknown): Theme {
  return value === 'light' || value === 'dark' ? value : DEFAULT_THEME;
}

/**
 * Inline script run by index.html before the first paint, so the page never flashes in the wrong
 * theme. Same rules as `readTheme` and `applyTheme` (theme.ts), written in plain ES5.
 */
export function themeBootScript(): string {
  return [
    '(function(){var t;',
    `try{t=localStorage.getItem(${JSON.stringify(THEME_KEY)})}catch(e){}`,
    `if(t!=='light'&&t!=='dark')t=${JSON.stringify(DEFAULT_THEME)};`,
    'var d=document.documentElement;d.setAttribute("data-theme",t);d.style.colorScheme=t;',
    `var c=${JSON.stringify(chromeColors)};`,
    'var m=document.querySelector(\'meta[name="theme-color"]\');if(m)m.setAttribute("content",c[t]);',
    '})();',
  ].join('');
}
