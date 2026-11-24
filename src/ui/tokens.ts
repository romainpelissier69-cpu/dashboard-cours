// Single source of truth for design tokens (conception §9). Two hand-tuned palettes, light and dark.
// - tailwind.config.ts turns each color into a CSS variable (`--c-<name>`, RGB channels) so Tailwind
//   opacity modifiers such as `bg-danger-soft/40` keep working in both themes.
// - vite.config.ts uses the hex values for the PWA manifest and the `theme-color` boot script.
// Text/background pairs are checked for contrast in both palettes in tokens.test.ts.

export const lightColors = {
  // Surfaces, from the page to the most raised layer (cool white with a lavender hint).
  background: '#f4f5fa',
  'surface-sunken': '#eceef6',
  surface: '#fdfdff',
  'surface-raised': '#ffffff',
  border: '#dfe2ee',
  'border-strong': '#80869e',
  text: '#11131f',
  muted: '#555b73',
  // Very dark indigo of the brand: titles, logo, welcome banner.
  brand: '#141a3d',
  // Blue → violet → red identity (Romain, 2026-11-24): blue for actions, violet as the bridge.
  primary: '#3048c9',
  'primary-strong': '#6a3fd1',
  'primary-soft': '#e3e8ff',
  'primary-foreground': '#ffffff',
  // Red of the brand (raspberry): soft fill and strong tone. Kept apart from `danger` (vermilion).
  accent: '#ffe0e6',
  'accent-strong': '#c42350',
  danger: '#b42318',
  'danger-soft': '#fde5e1',
  warning: '#8a4b0f',
  'warning-soft': '#fcefd3',
  success: '#17663f',
  'success-soft': '#d6f1e0',
  // Backdrop behind dialogs (used with an opacity) and fallback color of an unknown subject.
  scrim: '#141a3d',
  'subject-fallback': '#b9bdd0',
  // Agenda categories (text on its soft background).
  'event-perso': '#5b3a8c',
  'event-perso-soft': '#ece4f7',
  'event-rdv': '#1f4f8a',
  'event-rdv-soft': '#e0ebf8',
  'event-sortie': '#8a3b12',
  'event-sortie-soft': '#fde6d6',
  'event-anniversaire': '#9c2a5c',
  'event-anniversaire-soft': '#fbe3ee',
  'event-devoir': '#3730a3',
  'event-devoir-soft': '#e3e3fb',
  'event-autre': '#4d5368',
  'event-autre-soft': '#e8eaf2',
} as const;

export type ColorName = keyof typeof lightColors;
export type Palette = Record<ColorName, string>;

export const darkColors: Palette = {
  // Deep black with an indigo hint; each elevation is one step lighter.
  background: '#07080e',
  'surface-sunken': '#0a0b13',
  surface: '#0e1019',
  'surface-raised': '#151826',
  border: '#1c2031',
  'border-strong': '#646b88',
  text: '#e9ebf5',
  muted: '#9298b0',
  brand: '#f2f3fc',
  // Luminous blue → violet → red.
  primary: '#8ea6ff',
  'primary-strong': '#b896ff',
  'primary-soft': '#151d3d',
  'primary-foreground': '#080a18',
  accent: '#351421',
  'accent-strong': '#ff7d9b',
  danger: '#ff8b7b',
  'danger-soft': '#33120e',
  warning: '#f2bf66',
  'warning-soft': '#2c200b',
  success: '#62dc98',
  'success-soft': '#0c2718',
  scrim: '#000000',
  'subject-fallback': '#646a84',
  'event-perso': '#cdb6f5',
  'event-perso-soft': '#231933',
  'event-rdv': '#a0c6f6',
  'event-rdv-soft': '#0f2138',
  'event-sortie': '#f7b893',
  'event-sortie-soft': '#33190c',
  'event-anniversaire': '#f4a8c9',
  'event-anniversaire-soft': '#341326',
  'event-devoir': '#b7b9fb',
  'event-devoir-soft': '#1b1b42',
  'event-autre': '#b3b8cc',
  'event-autre-soft': '#171a26',
};

export const palettes = { light: lightColors as Palette, dark: darkColors } as const;
export type ThemeName = keyof typeof palettes;

/** Back-compatible alias: the light palette. */
export const colors = lightColors;

/**
 * Stops of the brand gradient (blue → violet → red), per theme. Buttons write `primary-foreground` on
 * them, so each stop is checked for contrast in tokens.test.ts.
 */
export const brandStops: Record<ThemeName, [string, string, string]> = {
  light: ['#2f4fd8', '#6a3fd6', '#c8234e'],
  dark: ['#7d97ff', '#a98bff', '#ff7b98'],
};

const brandGradient = (theme: ThemeName, angle = 120) => {
  const [blue, violet, red] = brandStops[theme];
  return `linear-gradient(${angle}deg, ${blue} 0%, ${violet} 55%, ${red} 100%)`;
};

/**
 * Welcome banner (always dark, `.theme-dark-island`): its secondary text is lighter than the dark
 * `muted`, so it stays readable on the brightest spot of the red halo (`hero.brightest`).
 */
export const hero = { muted: '#b8bdd3', base: '#141a3d', brightest: '#6b2150' } as const;

/** Effects that cannot be expressed as one color: gradients and shadows, per theme. */
export const effects: Record<ThemeName, Record<string, string>> = {
  light: {
    'gradient-brand': brandGradient('light'),
    'gradient-text': 'linear-gradient(120deg, #141a3d 0%, #3048c9 50%, #c42350 100%)',
    'gradient-hero':
      'radial-gradient(80% 120% at 100% 0%, rgba(59, 91, 255, 0.5) 0%, rgba(59, 91, 255, 0) 60%), radial-gradient(70% 110% at 100% 100%, rgba(224, 51, 94, 0.4) 0%, rgba(224, 51, 94, 0) 60%), radial-gradient(70% 90% at 0% 100%, rgba(140, 90, 255, 0.25) 0%, rgba(140, 90, 255, 0) 70%), linear-gradient(135deg, #141a3d 0%, #1d1645 100%)',
    'gradient-page':
      'radial-gradient(60rem 30rem at 85% -10%, rgba(59, 91, 255, 0.10), transparent 70%), radial-gradient(50rem 28rem at -10% 0%, rgba(224, 51, 94, 0.08), transparent 70%)',
    'shadow-card': '0 1px 2px rgba(20, 26, 61, 0.05), 0 10px 30px -14px rgba(20, 26, 61, 0.18)',
    'shadow-pop': '0 2px 6px rgba(20, 26, 61, 0.08), 0 24px 48px -16px rgba(20, 26, 61, 0.32)',
    'shadow-glow': '0 10px 28px -10px rgba(106, 63, 214, 0.55)',
    'highlight': 'rgba(255, 255, 255, 0.9)',
  },
  dark: {
    'gradient-brand': brandGradient('dark'),
    'gradient-text': 'linear-gradient(120deg, #f2f3fc 0%, #a9bbff 45%, #c9a8ff 75%, #ff8fa8 100%)',
    'gradient-hero':
      'radial-gradient(80% 120% at 100% 0%, rgba(79, 110, 255, 0.36) 0%, rgba(79, 110, 255, 0) 60%), radial-gradient(70% 110% at 100% 100%, rgba(255, 77, 115, 0.28) 0%, rgba(255, 77, 115, 0) 60%), radial-gradient(70% 90% at 0% 100%, rgba(150, 100, 255, 0.2) 0%, rgba(150, 100, 255, 0) 70%), linear-gradient(135deg, #0b0c18 0%, #110d1d 100%)',
    'gradient-page':
      'radial-gradient(60rem 30rem at 85% -10%, rgba(79, 110, 255, 0.09), transparent 70%), radial-gradient(50rem 28rem at -10% 0%, rgba(255, 77, 115, 0.06), transparent 70%)',
    'shadow-card': 'inset 0 1px 0 rgba(255, 255, 255, 0.035), 0 12px 32px -18px rgba(0, 0, 0, 0.9)',
    'shadow-pop': 'inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 28px 60px -18px rgba(0, 0, 0, 0.95)',
    'shadow-glow': '0 10px 30px -10px rgba(140, 110, 255, 0.5)',
    'highlight': 'rgba(255, 255, 255, 0.05)',
  },
};

/** `#RRGGBB` → `R G B` (the format Tailwind needs for `rgb(var(--c-x) / <alpha-value>)`). */
export function hexToChannels(hex: string): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

/** All CSS custom properties of a theme (colors only when `withEffects` is false). */
export function themeVariables(theme: ThemeName, withEffects = true): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [name, hex] of Object.entries(palettes[theme])) vars[`--c-${name}`] = hexToChannels(hex);
  if (withEffects) for (const [name, value] of Object.entries(effects[theme])) vars[`--${name}`] = value;
  return vars;
}

/** Tailwind color map: every token reads its CSS variable. */
export const tailwindColors = Object.fromEntries(
  (Object.keys(lightColors) as ColorName[]).map((name) => [name, `rgb(var(--c-${name}) / <alpha-value>)`]),
) as Record<ColorName, string>;

/** Browser chrome color (`theme-color`) and manifest colors of each theme. */
export const chromeColors: Record<ThemeName, string> = {
  light: lightColors.background,
  dark: darkColors.background,
};

export const radii = {
  card: '1.25rem',
  control: '0.75rem',
  pill: '9999px',
} as const;

export const shadows = {
  card: 'var(--shadow-card)',
  pop: 'var(--shadow-pop)',
  glow: 'var(--shadow-glow)',
} as const;

export const fonts = {
  sans: ['"Manrope Variable"', 'Manrope', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
} as const;

/** Type scale: [size, { lineHeight, letterSpacing, fontWeight }]. */
type FontSize = [string, { lineHeight?: string; letterSpacing?: string; fontWeight?: string }];

export const fontSizes: Record<'display' | 'title' | 'heading' | 'caption' | 'overline', FontSize> = {
  display: ['2.25rem', { lineHeight: '2.6rem', letterSpacing: '-0.035em', fontWeight: '750' }],
  title: ['1.75rem', { lineHeight: '2.1rem', letterSpacing: '-0.03em', fontWeight: '750' }],
  heading: ['1.0625rem', { lineHeight: '1.5rem', letterSpacing: '-0.012em', fontWeight: '650' }],
  caption: ['0.75rem', { lineHeight: '1rem', letterSpacing: '0.01em' }],
  overline: ['0.6875rem', { lineHeight: '1rem', letterSpacing: '0.08em', fontWeight: '650' }],
};

/** Motion: durations (s) and easing curves shared by CSS and framer-motion (conception §9.4). */
export const motionTokens = {
  fast: 0.15,
  base: 0.25,
  enter: 0.35,
  count: 0.8,
  bars: 0.7,
  staggerStart: 0.05,
  staggerStep: 0.08,
  staggerMax: 0.7,
  easeOut: [0.22, 1, 0.36, 1] as [number, number, number, number],
  easeInOut: [0.65, 0, 0.35, 1] as [number, number, number, number],
} as const;
