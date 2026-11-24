// Single source of truth for design tokens (conception §9). Two hand-tuned palettes, light and dark.
// - tailwind.config.ts turns each color into a CSS variable (`--c-<name>`, RGB channels) so Tailwind
//   opacity modifiers such as `bg-danger-soft/40` keep working in both themes.
// - vite.config.ts uses the hex values for the PWA manifest and the `theme-color` boot script.
// Text/background pairs are checked for contrast in both palettes in tokens.test.ts.

export const lightColors = {
  // Surfaces, from the page to the most raised layer.
  background: '#f1f5ef',
  'surface-sunken': '#e8efe8',
  surface: '#fcfdfb',
  'surface-raised': '#ffffff',
  border: '#dbe4dc',
  'border-strong': '#7f9188',
  text: '#0f1f1a',
  muted: '#4f6159',
  // Very dark green of the brand: titles, logo, welcome banner.
  brand: '#0a2620',
  primary: '#11684f',
  'primary-strong': '#0b7d74',
  'primary-soft': '#d0f0e0',
  'primary-foreground': '#ffffff',
  // Warm second accent (peach): soft fill and strong tone for text or highlights.
  accent: '#fbd9c5',
  'accent-strong': '#a3461d',
  danger: '#b42318',
  'danger-soft': '#fde5e1',
  warning: '#8a4b0f',
  'warning-soft': '#fcefd3',
  success: '#17663f',
  'success-soft': '#d6f1e0',
  // Backdrop behind dialogs (used with an opacity) and fallback color of an unknown subject.
  scrim: '#0a2620',
  'subject-fallback': '#b8c7bf',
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
  'event-autre': '#4b5a54',
  'event-autre-soft': '#e6ede9',
} as const;

export type ColorName = keyof typeof lightColors;
export type Palette = Record<ColorName, string>;

export const darkColors: Palette = {
  // Deep black tinted green; each elevation is one step lighter.
  background: '#040907',
  'surface-sunken': '#070e0c',
  surface: '#0a1311',
  'surface-raised': '#111d19',
  border: '#17251f',
  'border-strong': '#5e746a',
  text: '#e5eee9',
  muted: '#8b9f97',
  brand: '#ecfaf2',
  // Mint → emerald → turquoise accent.
  primary: '#4fe0a8',
  'primary-strong': '#2dd4bf',
  'primary-soft': '#0d2a21',
  'primary-foreground': '#03130d',
  accent: '#2f1c14',
  'accent-strong': '#ffb58e',
  danger: '#ff8b7b',
  'danger-soft': '#33120e',
  warning: '#f2bf66',
  'warning-soft': '#2c200b',
  success: '#62dc98',
  'success-soft': '#0c2718',
  scrim: '#000000',
  'subject-fallback': '#5d7168',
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
  'event-autre': '#adbfb7',
  'event-autre-soft': '#15201c',
};

export const palettes = { light: lightColors as Palette, dark: darkColors } as const;
export type ThemeName = keyof typeof palettes;

/** Back-compatible alias: the light palette. */
export const colors = lightColors;

/** Effects that cannot be expressed as one color: gradients and shadows, per theme. */
export const effects: Record<ThemeName, Record<string, string>> = {
  light: {
    'gradient-brand': 'linear-gradient(135deg, #0f5e48 0%, #11765a 45%, #0b7d74 100%)',
    'gradient-text': 'linear-gradient(120deg, #0a2620 0%, #11684f 55%, #0b7d74 100%)',
    'gradient-hero':
      'radial-gradient(120% 140% at 0% 0%, #1a5a47 0%, rgba(26, 90, 71, 0) 55%), radial-gradient(90% 120% at 100% 100%, #0c5c5a 0%, rgba(12, 92, 90, 0) 60%), linear-gradient(135deg, #0a2620 0%, #0c3029 100%)',
    'gradient-page':
      'radial-gradient(60rem 30rem at 85% -10%, rgba(45, 212, 191, 0.10), transparent 70%), radial-gradient(50rem 28rem at -10% 0%, rgba(251, 217, 197, 0.45), transparent 70%)',
    'shadow-card': '0 1px 2px rgba(10, 38, 32, 0.05), 0 10px 30px -14px rgba(10, 38, 32, 0.18)',
    'shadow-pop': '0 2px 6px rgba(10, 38, 32, 0.08), 0 24px 48px -16px rgba(10, 38, 32, 0.32)',
    'shadow-glow': '0 10px 28px -10px rgba(17, 104, 79, 0.55)',
    'highlight': 'rgba(255, 255, 255, 0.9)',
  },
  dark: {
    'gradient-brand': 'linear-gradient(135deg, #8af2c9 0%, #3fdc9f 45%, #2dd4bf 100%)',
    'gradient-text': 'linear-gradient(120deg, #ecfaf2 0%, #8af2c9 55%, #2dd4bf 100%)',
    'gradient-hero':
      'radial-gradient(110% 140% at 0% 0%, rgba(63, 220, 159, 0.30) 0%, rgba(63, 220, 159, 0) 55%), radial-gradient(90% 120% at 100% 100%, rgba(45, 212, 191, 0.22) 0%, rgba(45, 212, 191, 0) 60%), radial-gradient(60% 80% at 85% 0%, rgba(255, 181, 142, 0.16) 0%, rgba(255, 181, 142, 0) 70%), linear-gradient(135deg, #07140f 0%, #0a1714 100%)',
    'gradient-page':
      'radial-gradient(60rem 30rem at 85% -10%, rgba(45, 212, 191, 0.08), transparent 70%), radial-gradient(50rem 28rem at -10% 0%, rgba(63, 220, 159, 0.06), transparent 70%)',
    'shadow-card': 'inset 0 1px 0 rgba(255, 255, 255, 0.035), 0 12px 32px -18px rgba(0, 0, 0, 0.9)',
    'shadow-pop': 'inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 28px 60px -18px rgba(0, 0, 0, 0.95)',
    'shadow-glow': '0 10px 30px -10px rgba(63, 220, 159, 0.45)',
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
