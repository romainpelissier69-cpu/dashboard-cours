// Single source of truth for design tokens (conception §9). Hand-tuned palettes (Indigo, Indigo clair and the
// V3 ones, P2-M26), each light or dark, plus the « Verre » and « Papier » styles.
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

// ---------------------------------------------------------------------------------------------------------------
// V3 palettes (P2-M26). Each palette = every color token + brand gradient stops + effects + browser chrome color
// + scheme (light / dark) + the colored backdrop of the « Verre » style + the always-dark welcome banner.
// `light` (« Indigo clair ») and `dark` (« Indigo ») are the V2 palettes, kept value for value.
// ---------------------------------------------------------------------------------------------------------------

export type Scheme = 'light' | 'dark';

/** Colors of the eight V3 palettes, hand-tuned (contrast checked in tokens.test.ts). */
const bleuNuitColors: Palette = {
  // Deep night blue, cyan for actions, a cold violet as second accent (images 1 and 2 of Romain's mock-ups).
  background: '#04182f',
  'surface-sunken': '#03142a',
  surface: '#0a2440',
  'surface-raised': '#0f2d4e',
  border: '#1a3d60',
  'border-strong': '#5f82aa',
  text: '#e8f2fc',
  muted: '#9db6d2',
  brand: '#f1f6fe',
  primary: '#38d4f5',
  'primary-strong': '#4aa8ff',
  'primary-soft': '#08304a',
  'primary-foreground': '#02121f',
  accent: '#152457',
  'accent-strong': '#a3b3ff',
  danger: '#ff8b7b',
  'danger-soft': '#33120e',
  warning: '#f2c366',
  'warning-soft': '#2a200b',
  success: '#5fe0a0',
  'success-soft': '#0a2619',
  scrim: '#000000',
  'subject-fallback': '#5f7594',
  'event-perso': '#cdb6f5',
  'event-perso-soft': '#1d2a4f',
  'event-rdv': '#a0c6f6',
  'event-rdv-soft': '#0b2a48',
  'event-sortie': '#f7b893',
  'event-sortie-soft': '#2e2433',
  'event-anniversaire': '#f4a8c9',
  'event-anniversaire-soft': '#2d2140',
  'event-devoir': '#b7c4fb',
  'event-devoir-soft': '#13295a',
  'event-autre': '#b3bdd0',
  'event-autre-soft': '#10263f',
};

const cremeSaugeColors: Palette = {
  // Warm cream paper, sage for actions, deep green for titles, dusty berry as the second accent.
  background: '#f3f0e4',
  'surface-sunken': '#ebe7d8',
  surface: '#fbf9f1',
  'surface-raised': '#fffef9',
  border: '#ddd8c4',
  'border-strong': '#857f6c',
  text: '#1e2a21',
  muted: '#575f55',
  brand: '#22402b',
  primary: '#41694a',
  'primary-strong': '#5a7d45',
  'primary-soft': '#e1ecdb',
  'primary-foreground': '#ffffff',
  accent: '#f4e1e2',
  'accent-strong': '#954058',
  danger: '#b42318',
  'danger-soft': '#fbe4dd',
  warning: '#8a4b0f',
  'warning-soft': '#f8ebcd',
  // Much darker than the sage of the actions; badges always carry their word.
  success: '#0a4a37',
  'success-soft': '#d3eee6',
  scrim: '#1d3b2a',
  'subject-fallback': '#bdb7a3',
  'event-perso': '#5b3a8c',
  'event-perso-soft': '#ece4f2',
  'event-rdv': '#1f4f8a',
  'event-rdv-soft': '#e1e9f1',
  'event-sortie': '#8a3b12',
  'event-sortie-soft': '#f8e4d3',
  'event-anniversaire': '#9c2a5c',
  'event-anniversaire-soft': '#f6e0e6',
  'event-devoir': '#2f5a3d',
  'event-devoir-soft': '#e0eadb',
  'event-autre': '#4f5548',
  'event-autre-soft': '#e9e5d8',
};

const auroreColors: Palette = {
  // Deep violet night, violet → pink → orange like a dawn sky.
  background: '#1c0a35',
  'surface-sunken': '#17082d',
  surface: '#280f45',
  'surface-raised': '#321553',
  border: '#45226a',
  'border-strong': '#9a7cc4',
  text: '#fcf3ff',
  muted: '#cfb9e6',
  brand: '#fff4f8',
  primary: '#ff9ccb',
  'primary-strong': '#ffb07a',
  'primary-soft': '#3d1650',
  'primary-foreground': '#1d0820',
  accent: '#2e1a55',
  'accent-strong': '#c9a6ff',
  danger: '#ff7f86',
  'danger-soft': '#3a1219',
  warning: '#f5cf6e',
  'warning-soft': '#2e220c',
  success: '#6ee0a8',
  'success-soft': '#0f2a20',
  scrim: '#000000',
  'subject-fallback': '#76649a',
  'event-perso': '#d7c0fa',
  'event-perso-soft': '#33195a',
  'event-rdv': '#a8c8f8',
  'event-rdv-soft': '#1d2050',
  'event-sortie': '#ffbd91',
  'event-sortie-soft': '#3e1c2e',
  'event-anniversaire': '#ffadd0',
  'event-anniversaire-soft': '#43174a',
  'event-devoir': '#c4c2ff',
  'event-devoir-soft': '#2c1d5e',
  'event-autre': '#bdb3cf',
  'event-autre-soft': '#271640',
};

const bleuGlacierColors: Palette = {
  // Sky blue fading to white, deep blue for titles, teal as the second accent.
  background: '#e8f3fd',
  'surface-sunken': '#dcebf9',
  surface: '#fafcff',
  'surface-raised': '#ffffff',
  border: '#d3e1ef',
  'border-strong': '#71859e',
  text: '#0f1c2d',
  muted: '#4c5e74',
  brand: '#0c2a4b',
  primary: '#185fc0',
  'primary-strong': '#2453c8',
  'primary-soft': '#dde9f8',
  'primary-foreground': '#ffffff',
  accent: '#d6f0f3',
  'accent-strong': '#0d6b78',
  danger: '#b42318',
  'danger-soft': '#fde5e1',
  warning: '#8a4b0f',
  'warning-soft': '#fbefd5',
  success: '#17663f',
  'success-soft': '#d6f1e0',
  scrim: '#0c2a4b',
  'subject-fallback': '#b4c0d0',
  'event-perso': '#5b3a8c',
  'event-perso-soft': '#ebe4f7',
  'event-rdv': '#1f4f8a',
  'event-rdv-soft': '#dfeaf8',
  'event-sortie': '#8a3b12',
  'event-sortie-soft': '#fbe6d6',
  'event-anniversaire': '#9c2a5c',
  'event-anniversaire-soft': '#fae3ee',
  'event-devoir': '#24439a',
  'event-devoir-soft': '#dfe6f8',
  'event-autre': '#4a5568',
  'event-autre-soft': '#e6ecf3',
};

const neonColors: Palette = {
  // Deep black, violet-magenta for actions (violet of image 1, magenta of image 2), cyan as the second accent.
  background: '#060409',
  'surface-sunken': '#09060e',
  surface: '#0f0b16',
  'surface-raised': '#171222',
  border: '#261d38',
  'border-strong': '#64647f',
  text: '#f2f1fb',
  muted: '#a09db8',
  brand: '#ffffff',
  primary: '#f25ce6',
  'primary-strong': '#a970ff',
  'primary-soft': '#2e0c33',
  'primary-foreground': '#0b0410',
  accent: '#062a31',
  'accent-strong': '#3ee6ff',
  danger: '#ff7a6e',
  'danger-soft': '#35110d',
  warning: '#ffd166',
  'warning-soft': '#2c220a',
  success: '#5af0a8',
  'success-soft': '#09291b',
  scrim: '#000000',
  'subject-fallback': '#626078',
  'event-perso': '#dcb8ff',
  'event-perso-soft': '#24133a',
  'event-rdv': '#9fd8ff',
  'event-rdv-soft': '#0b2136',
  'event-sortie': '#ffb98f',
  'event-sortie-soft': '#33190c',
  'event-anniversaire': '#ff9fd6',
  'event-anniversaire-soft': '#371330',
  'event-devoir': '#c6b8ff',
  'event-devoir-soft': '#1d1640',
  'event-autre': '#b6b4c8',
  'event-autre-soft': '#16161f',
};

const emeraudeColors: Palette = {
  // Emerald green fading to deep blue, turquoise for actions.
  background: '#021c18',
  'surface-sunken': '#021815',
  surface: '#04241f',
  'surface-raised': '#0a3e37',
  border: '#12534b',
  'border-strong': '#56958b',
  text: '#eafbf5',
  muted: '#a2ccc1',
  brand: '#effbf7',
  primary: '#4ae394',
  'primary-strong': '#35d3c6',
  'primary-soft': '#0a3d31',
  'primary-foreground': '#02140c',
  accent: '#0b2c4c',
  'accent-strong': '#79b6ff',
  danger: '#ff8b7b',
  'danger-soft': '#33120e',
  warning: '#f2c366',
  'warning-soft': '#2a200b',
  // Lime rather than emerald: lighter and yellower than the actions; badges always carry their word.
  success: '#b5ec6e',
  'success-soft': '#1b2a0c',
  scrim: '#000000',
  'subject-fallback': '#5e857e',
  'event-perso': '#cdb6f5',
  'event-perso-soft': '#1d2a45',
  'event-rdv': '#a0c6f6',
  'event-rdv-soft': '#0b2c48',
  'event-sortie': '#f7b893',
  'event-sortie-soft': '#2c2a1c',
  'event-anniversaire': '#f4a8c9',
  'event-anniversaire-soft': '#2d2234',
  'event-devoir': '#a8e8dc',
  'event-devoir-soft': '#0b3a36',
  'event-autre': '#b0c4bf',
  'event-autre-soft': '#0d302c',
};

const papierClairColors: Palette = {
  // Cream paper, ink blue for actions and rules, correction red for urgency (image 4, « Papier clair »).
  background: '#f4efe3',
  'surface-sunken': '#ece5d3',
  surface: '#fdfaf2',
  'surface-raised': '#fffdf8',
  border: '#e0d7c2',
  'border-strong': '#837a66',
  text: '#1a2132',
  muted: '#545a69',
  brand: '#14306e',
  primary: '#1c4cbd',
  'primary-strong': '#183c94',
  'primary-soft': '#e2e7f5',
  'primary-foreground': '#ffffff',
  accent: '#f9ecbc',
  'accent-strong': '#6b3f9a',
  danger: '#c0241a',
  'danger-soft': '#fbe3dc',
  warning: '#8a4b0f',
  'warning-soft': '#f8eacb',
  success: '#17663f',
  'success-soft': '#d9efdc',
  scrim: '#1b2e6a',
  'subject-fallback': '#bdb5a1',
  'event-perso': '#5b3a8c',
  'event-perso-soft': '#ece4f2',
  'event-rdv': '#1f4f8a',
  'event-rdv-soft': '#e0e7f1',
  'event-sortie': '#8a3b12',
  'event-sortie-soft': '#f8e3d2',
  'event-anniversaire': '#9c2a5c',
  'event-anniversaire-soft': '#f6e0e6',
  'event-devoir': '#2347a6',
  'event-devoir-soft': '#e2e7f5',
  'event-autre': '#4f5260',
  'event-autre-soft': '#ebe5d6',
};

const neonVioletColors: Palette = {
  // Bonus: the purely violet neon of image 1 (no magenta, no cyan).
  ...neonColors,
  primary: '#b88cff',
  'primary-strong': '#9a7bff',
  'primary-soft': '#1e1238',
  'primary-foreground': '#0a0614',
  accent: '#1f1335',
  'accent-strong': '#d3a6ff',
  'event-devoir': '#cbbcff',
  'event-devoir-soft': '#1d1640',
};

const papierSaugeColors: Palette = {
  // Bonus: paper of « Papier clair », ink blue for actions, sage as the second accent.
  ...papierClairColors,
  accent: '#e3ecdc',
  'accent-strong': '#3c6a4c',
  'event-devoir': '#2347a6',
  'event-devoir-soft': '#e2e7f5',
};

/** « Glace liquide » (image 3, light): sky-blue frosted glass, bright blue for actions. Made for the « Verre » style. */
const glaceColors: Palette = {
  ...bleuGlacierColors,
  danger: '#a51f15',
  warning: '#7a420d',
  success: '#125836',
  background: '#d4e9fb',
  'surface-sunken': '#c8e0f6',
  surface: '#f5faff',
  'surface-raised': '#ffffff',
  border: '#c3dbf1',
  'border-strong': '#4e6a8c',
  text: '#0c182c',
  muted: '#33466a',
  brand: '#0a2150',
  primary: '#1048b8',
  'primary-strong': '#2b55d8',
  'primary-soft': '#dbeaff',
  'primary-foreground': '#ffffff',
  accent: '#e6e1ff',
  'accent-strong': '#4f33b8',
  scrim: '#0a2150',
  'event-devoir': '#1f4cc0',
  'event-devoir-soft': '#dde8fb',
};

/** « Glace liquide nuit » (image 3, dark): indigo night glass with blue, violet and pink lights. */
const glaceNuitColors: Palette = {
  ...darkColors,
  background: '#0b1038',
  'surface-sunken': '#090d30',
  surface: '#151b52',
  'surface-raised': '#1c2361',
  border: '#2a3272',
  'border-strong': '#8a96d4',
  text: '#f3f5ff',
  muted: '#c2c9ee',
  brand: '#ffffff',
  primary: '#a4b5ff',
  'primary-strong': '#b79aff',
  'primary-soft': '#1f2870',
  'primary-foreground': '#080b2c',
  accent: '#3a1748',
  'accent-strong': '#ff94c2',
  'subject-fallback': '#6a73a8',
  'event-perso-soft': '#2a1f5c',
  'event-rdv-soft': '#16285e',
  'event-sortie-soft': '#3a2340',
  'event-anniversaire-soft': '#3d1c50',
  'event-devoir-soft': '#22296a',
  'event-autre-soft': '#1a2050',
};

/** Dark sisters of light palettes, for their always-dark welcome banner (never a page palette on their own). */
const inkNightColors: Palette = { ...bleuNuitColors, primary: '#aabdff', 'primary-strong': '#8ea6ff', 'accent-strong': '#f3dc8a' };
const sageNightColors: Palette = { ...emeraudeColors, primary: '#a9d8b6', 'primary-strong': '#c9dca0', 'accent-strong': '#f2b6c6' };

/** Every palette: Indigo (`dark`, default) and Indigo clair (`light`) first, then the V3 ones. */
export const PALETTE_IDS = [
  'dark',
  'light',
  'bleu-nuit',
  'creme-sauge',
  'aurore',
  'bleu-glacier',
  'neon',
  'neon-violet',
  'emeraude',
  'papier-clair',
  'papier-sauge',
  'glace',
  'glace-nuit',
] as const;

export type ThemeName = (typeof PALETTE_IDS)[number];

export const palettes: Record<ThemeName, Palette> = {
  light: lightColors as Palette,
  dark: darkColors,
  'bleu-nuit': bleuNuitColors,
  'creme-sauge': cremeSaugeColors,
  aurore: auroreColors,
  'bleu-glacier': bleuGlacierColors,
  neon: neonColors,
  'neon-violet': neonVioletColors,
  emeraude: emeraudeColors,
  'papier-clair': papierClairColors,
  'papier-sauge': papierSaugeColors,
  glace: glaceColors,
  'glace-nuit': glaceNuitColors,
};

/** Name shown in Paramètres → Apparence and scheme (light or dark) of each palette. */
export const paletteMeta: Record<ThemeName, { label: string; scheme: Scheme }> = {
  dark: { label: 'Indigo', scheme: 'dark' },
  light: { label: 'Indigo clair', scheme: 'light' },
  'bleu-nuit': { label: 'Bleu nuit', scheme: 'dark' },
  'creme-sauge': { label: 'Crème & sauge', scheme: 'light' },
  aurore: { label: 'Aurore', scheme: 'dark' },
  'bleu-glacier': { label: 'Bleu glacier', scheme: 'light' },
  neon: { label: 'Néon', scheme: 'dark' },
  'neon-violet': { label: 'Néon violet', scheme: 'dark' },
  emeraude: { label: 'Émeraude', scheme: 'dark' },
  'papier-clair': { label: 'Papier clair', scheme: 'light' },
  'papier-sauge': { label: 'Papier & sauge', scheme: 'light' },
  glace: { label: 'Glace liquide', scheme: 'light' },
  'glace-nuit': { label: 'Glace liquide nuit', scheme: 'dark' },
};

export function paletteScheme(theme: ThemeName): Scheme {
  return paletteMeta[theme].scheme;
}

/** Back-compatible alias: the light palette. */
export const colors = lightColors;

/**
 * Stops of the brand gradient, per palette (Indigo: blue → violet → red). Buttons write `primary-foreground`
 * on them, so each stop is checked for contrast in tokens.test.ts.
 */
export const brandStops: Record<ThemeName, [string, string, string]> = {
  light: ['#2f4fd8', '#6a3fd6', '#c8234e'],
  dark: ['#7d97ff', '#a98bff', '#ff7b98'],
  'bleu-nuit': ['#4cc9ee', '#5f9bff', '#9a8cff'],
  'creme-sauge': ['#3b6a4f', '#4f6a39', '#944057'],
  aurore: ['#b493ff', '#ff86b8', '#ffa66e'],
  'bleu-glacier': ['#1866b4', '#2453c2', '#0d6a7a'],
  neon: ['#b07bff', '#e060f6', '#ff5fc8'],
  'neon-violet': ['#9a7bff', '#b088ff', '#cf96ff'],
  emeraude: ['#38cf8c', '#35c9c0', '#6b9fff'],
  'papier-clair': ['#2347a6', '#1f3d96', '#2b3485'],
  'papier-sauge': ['#2347a6', '#2a4f86', '#3c6a4c'],
  glace: ['#1559e0', '#3d4fe0', '#6a3fe0'],
  'glace-nuit': ['#4d8bff', '#7280ff', '#a86bff'],
};

const brandGradient = (theme: ThemeName, angle = 120) => {
  const [blue, violet, red] = brandStops[theme];
  return `linear-gradient(${angle}deg, ${blue} 0%, ${violet} 55%, ${red} 100%)`;
};

/**
 * Welcome banner (always dark, `.theme-dark-island`) of Indigo: its secondary text is lighter than the dark
 * `muted`, so it stays readable on the brightest spot of the red halo (`hero.brightest`).
 */
export const hero = { muted: '#b8bdd3', base: '#141a3d', brightest: '#6b2150' } as const;

/**
 * Always-dark welcome banner of each palette: the dark colors it uses (the palette itself when it is dark, a
 * dark sister otherwise), its secondary text, and the darkest and brightest spots of its background (tests).
 */
export const islands: Record<ThemeName, { colors: Palette; muted: string; base: string; brightest: string; gradientText: string }> = {
  light: { colors: darkColors, muted: hero.muted, base: hero.base, brightest: hero.brightest, gradientText: 'linear-gradient(120deg, #f2f3fc 0%, #a9bbff 45%, #c9a8ff 75%, #ff8fa8 100%)' },
  dark: { colors: darkColors, muted: hero.muted, base: hero.base, brightest: hero.brightest, gradientText: 'linear-gradient(120deg, #f2f3fc 0%, #a9bbff 45%, #c9a8ff 75%, #ff8fa8 100%)' },
  'bleu-nuit': { colors: bleuNuitColors, muted: '#b3c2dc', base: '#08122a', brightest: '#123f63', gradientText: 'linear-gradient(120deg, #f1f6fe 0%, #9fe6fa 45%, #a9c4ff 75%, #c7beff 100%)' },
  'creme-sauge': { colors: sageNightColors, muted: '#b7cfc5', base: '#14291f', brightest: '#3a3a2a', gradientText: 'linear-gradient(120deg, #effbf7 0%, #c8e6cf 50%, #f2c6cf 100%)' },
  aurore: { colors: auroreColors, muted: '#cdbfe0', base: '#150b26', brightest: '#5a2a4a', gradientText: 'linear-gradient(120deg, #fff4f8 0%, #d9c2ff 40%, #ffb0cf 70%, #ffc79e 100%)' },
  'bleu-glacier': { colors: bleuNuitColors, muted: '#b9c9e2', base: '#0b2244', brightest: '#1d4a7a', gradientText: 'linear-gradient(120deg, #f1f6fe 0%, #b9ddff 50%, #a6eef6 100%)' },
  neon: { colors: neonColors, muted: '#c0bdd6', base: '#0a0610', brightest: '#4a1650', gradientText: 'linear-gradient(120deg, #ffffff 0%, #f0b0ff 45%, #c2a6ff 70%, #8cf0ff 100%)' },
  'neon-violet': { colors: neonVioletColors, muted: '#c3bbd9', base: '#0a0614', brightest: '#3a2066', gradientText: 'linear-gradient(120deg, #ffffff 0%, #d9c4ff 50%, #b89cff 100%)' },
  emeraude: { colors: emeraudeColors, muted: '#b2d0c8', base: '#05171a', brightest: '#0f4a44', gradientText: 'linear-gradient(120deg, #effbf7 0%, #9ff0d6 45%, #9fe8f0 70%, #b5ccff 100%)' },
  'papier-clair': { colors: inkNightColors, muted: '#bcc6de', base: '#14204a', brightest: '#2d3a78', gradientText: 'linear-gradient(120deg, #f1f6fe 0%, #c6d4ff 55%, #f6e7a8 100%)' },
  'papier-sauge': { colors: inkNightColors, muted: '#bcc6de', base: '#14204a', brightest: '#2a4a56', gradientText: 'linear-gradient(120deg, #f1f6fe 0%, #c6d4ff 55%, #cfe6c6 100%)' },
  // Exception: the banner of « Glace liquide » stays light, frosted like the rest of image 3.
  glace: { colors: glaceColors, muted: '#3b4e6e', base: '#e4f0fd', brightest: '#a9cdfd', gradientText: 'linear-gradient(120deg, #0a2150 0%, #1252c8 60%, #5a3ccc 100%)' },
  'glace-nuit': { colors: glaceNuitColors, muted: '#c0c8ec', base: '#0b1038', brightest: '#3a2a8a', gradientText: 'linear-gradient(120deg, #ffffff 0%, #b5c6ff 45%, #cdb2ff 75%, #ffa8cc 100%)' },
};

/** `rgba(r, g, b, a)` of a `#RRGGBB` color. */
function rgba(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

type HaloSpec = [color: string, alpha: number];

/** Gradients and shadows of a V3 palette, built like the Indigo ones. */
function makeEffects(theme: ThemeName, o: { textGradient: string; page: [HaloSpec, HaloSpec]; hero: [HaloSpec, HaloSpec, HaloSpec, string, string]; shadowTint: string; glow: HaloSpec }): Record<string, string> {
  const dark = paletteScheme(theme) === 'dark';
  const [h1, h2, h3, from, to] = o.hero;
  return {
    'gradient-brand': brandGradient(theme),
    'gradient-text': o.textGradient,
    'gradient-hero': `radial-gradient(80% 120% at 100% 0%, ${rgba(h1[0], h1[1])} 0%, ${rgba(h1[0], 0)} 60%), radial-gradient(70% 110% at 100% 100%, ${rgba(h2[0], h2[1])} 0%, ${rgba(h2[0], 0)} 60%), radial-gradient(70% 90% at 0% 100%, ${rgba(h3[0], h3[1])} 0%, ${rgba(h3[0], 0)} 70%), linear-gradient(135deg, ${from} 0%, ${to} 100%)`,
    'gradient-page': `radial-gradient(60rem 30rem at 85% -10%, ${rgba(o.page[0][0], o.page[0][1])}, transparent 70%), radial-gradient(50rem 28rem at -10% 0%, ${rgba(o.page[1][0], o.page[1][1])}, transparent 70%)`,
    'shadow-card': dark
      ? 'inset 0 1px 0 rgba(255, 255, 255, 0.035), 0 12px 32px -18px rgba(0, 0, 0, 0.9)'
      : `0 1px 2px ${rgba(o.shadowTint, 0.05)}, 0 10px 30px -14px ${rgba(o.shadowTint, 0.18)}`,
    'shadow-pop': dark
      ? 'inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 28px 60px -18px rgba(0, 0, 0, 0.95)'
      : `0 2px 6px ${rgba(o.shadowTint, 0.08)}, 0 24px 48px -16px ${rgba(o.shadowTint, 0.32)}`,
    'shadow-glow': `0 10px 28px -10px ${rgba(o.glow[0], o.glow[1])}`,
    highlight: dark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
  };
}

/** Effects that cannot be expressed as one color: gradients and shadows, per palette. */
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
  'bleu-nuit': makeEffects('bleu-nuit', {
    textGradient: 'linear-gradient(120deg, #f1f6fe 0%, #9fe6fa 45%, #a9c4ff 75%, #c7beff 100%)',
    page: [['#1fa8e6', 0.2], ['#2a5cff', 0.14]],
    hero: [['#2fb8e6', 0.34], ['#6a5cff', 0.28], ['#2a63ff', 0.22], '#060d1f', '#0b1230'],
    shadowTint: '#050a16',
    glow: ['#4cc9ee', 0.5],
  }),
  'creme-sauge': makeEffects('creme-sauge', {
    textGradient: 'linear-gradient(120deg, #1d3b2a 0%, #3d6a50 55%, #954058 100%)',
    page: [['#7fa88a', 0.16], ['#d9a0a8', 0.12]],
    hero: [['#6f9f7e', 0.42], ['#c46e86', 0.3], ['#a7b86a', 0.22], '#14291f', '#1b2f24'],
    shadowTint: '#3a3322',
    glow: ['#3d6a50', 0.45],
  }),
  aurore: makeEffects('aurore', {
    textGradient: 'linear-gradient(120deg, #fff4f8 0%, #d9c2ff 40%, #ffb0cf 70%, #ffc79e 100%)',
    page: [['#ff6fae', 0.22], ['#8a4dff', 0.3]],
    hero: [['#ff6fae', 0.36], ['#ff9a5c', 0.3], ['#8a5cff', 0.3], '#120a22', '#1a0d24'],
    shadowTint: '#0d0717',
    glow: ['#ff86b8', 0.5],
  }),
  'bleu-glacier': makeEffects('bleu-glacier', {
    textGradient: 'linear-gradient(120deg, #0c2a4b 0%, #1c62b6 55%, #0d6b78 100%)',
    page: [['#7ab8f0', 0.2], ['#a8e4ee', 0.18]],
    hero: [['#4aa3ff', 0.45], ['#3fd0e0', 0.3], ['#7a8cff', 0.24], '#0b2244', '#0e2a52'],
    shadowTint: '#0c2a4b',
    glow: ['#1c62b6', 0.45],
  }),
  neon: makeEffects('neon', {
    textGradient: 'linear-gradient(120deg, #ffffff 0%, #f0b0ff 45%, #c2a6ff 70%, #8cf0ff 100%)',
    page: [['#d23cff', 0.16], ['#1fd0ff', 0.08]],
    hero: [['#d23cff', 0.38], ['#1fd0ff', 0.22], ['#7b4dff', 0.3], '#08060c', '#0e0614'],
    shadowTint: '#000000',
    glow: ['#e060f6', 0.6],
  }),
  'neon-violet': makeEffects('neon-violet', {
    textGradient: 'linear-gradient(120deg, #ffffff 0%, #d9c4ff 50%, #b89cff 100%)',
    page: [['#8a5cff', 0.11], ['#b07bff', 0.06]],
    hero: [['#8a5cff', 0.4], ['#c08bff', 0.22], ['#5b3dff', 0.3], '#08060e', '#0d0818'],
    shadowTint: '#000000',
    glow: ['#9a7bff', 0.6],
  }),
  emeraude: makeEffects('emeraude', {
    textGradient: 'linear-gradient(120deg, #effbf7 0%, #9ff0d6 45%, #9fe8f0 70%, #b5ccff 100%)',
    page: [['#2a6bff', 0.22], ['#18c06a', 0.2]],
    hero: [['#2fd08a', 0.3], ['#3a6bff', 0.3], ['#2fc8c0', 0.22], '#04141a', '#071a26'],
    shadowTint: '#03100f',
    glow: ['#3fdcc8', 0.45],
  }),
  'papier-clair': makeEffects('papier-clair', {
    textGradient: 'linear-gradient(120deg, #1b2e6a 0%, #2347a6 60%, #6b3f9a 100%)',
    page: [['#c9b98a', 0.14], ['#a9b6dc', 0.12]],
    hero: [['#4a6fe0', 0.42], ['#e0c45a', 0.2], ['#7a5ad0', 0.24], '#14204a', '#18265a'],
    shadowTint: '#3a3222',
    glow: ['#2347a6', 0.4],
  }),
  'papier-sauge': makeEffects('papier-sauge', {
    textGradient: 'linear-gradient(120deg, #1b2e6a 0%, #2347a6 55%, #3c6a4c 100%)',
    page: [['#c9b98a', 0.14], ['#9fc0a6', 0.14]],
    hero: [['#4a6fe0', 0.42], ['#6fae84', 0.26], ['#7a8ad0', 0.2], '#14204a', '#172a4c'],
    shadowTint: '#3a3222',
    glow: ['#2347a6', 0.4],
  }),
  glace: makeEffects('glace', {
    textGradient: 'linear-gradient(120deg, #0a2150 0%, #1660e0 60%, #5a3ccc 100%)',
    page: [['#ffffff', 0.7], ['#8cc4ff', 0.45]],
    hero: [['#7fb8ff', 0.55], ['#b9a8ff', 0.4], ['#ffffff', 0.7], '#e4f0fd', '#d3e7fc'],
    shadowTint: '#1a3f78',
    glow: ['#1660e0', 0.5],
  }),
  'glace-nuit': makeEffects('glace-nuit', {
    textGradient: 'linear-gradient(120deg, #ffffff 0%, #b5c6ff 45%, #cdb2ff 75%, #ffa8cc 100%)',
    page: [['#3a5cff', 0.3], ['#ff4f8a', 0.14]],
    hero: [['#3a6bff', 0.45], ['#8a4dff', 0.4], ['#ff4f8a', 0.28], '#0b1038', '#141448'],
    shadowTint: '#000000',
    glow: ['#8a7bff', 0.6],
  }),
};

/**
 * « Verre » style (P2-M26, image 3 of the mock-ups): a fixed backdrop of big blurred color spots behind the
 * content gives each palette its own glass (frosted ice, tinted aurora, smoked neon…). Surfaces are the palette
 * surface at `alpha`; the text is checked on the worst spot (tokens.test.ts, `compositeOver`).
 */
export type GlassSpot = { color: string; alpha: number; at: string; size: string };
export type GlassSpec = {
  /** Page color under the spots. */
  base: string;
  spots: GlassSpot[];
  /** Opacity of cards over the backdrop. */
  alpha: number;
  /** Opacity of the tinted cards (danger, warning, success, composition) over the backdrop. */
  toneAlpha: number;
  /** Hairline border and top reflection. */
  edge: string;
};

export const glassBackdrop: Record<ThemeName, GlassSpec> = {
  light: {
    base: '#e9ecf8',
    spots: [
      { color: '#b3c0ff', alpha: 0.6, at: '85% 5%', size: '55% 50%' },
      { color: '#ffc0d0', alpha: 0.6, at: '5% 95%', size: '50% 45%' },
      { color: '#d2c4ff', alpha: 0.6, at: '10% 10%', size: '45% 40%' },
    ],
    alpha: 0.55,
    toneAlpha: 0.85,
    edge: 'rgba(255, 255, 255, 0.85)',
  },
  dark: {
    base: '#07080e',
    spots: [
      { color: '#3a4fd8', alpha: 0.42, at: '85% 5%', size: '55% 50%' },
      { color: '#c8234e', alpha: 0.4, at: '5% 95%', size: '50% 45%' },
      { color: '#6a3fd6', alpha: 0.42, at: '10% 15%', size: '45% 40%' },
    ],
    alpha: 0.6,
    toneAlpha: 0.85,
    edge: 'rgba(255, 255, 255, 0.1)',
  },
  'bleu-nuit': {
    base: '#04182f',
    spots: [
      { color: '#1f8fd6', alpha: 0.34, at: '85% 5%', size: '55% 50%' },
      { color: '#4b3fd0', alpha: 0.52, at: '5% 90%', size: '50% 45%' },
      { color: '#14b8c8', alpha: 0.26, at: '40% 55%', size: '40% 35%' },
    ],
    alpha: 0.6,
    toneAlpha: 0.85,
    edge: 'rgba(170, 230, 255, 0.14)',
  },
  'creme-sauge': {
    base: '#efe9da',
    spots: [
      { color: '#bcd6b6', alpha: 0.65, at: '85% 5%', size: '55% 50%' },
      { color: '#f2d0d0', alpha: 0.65, at: '5% 95%', size: '50% 45%' },
      { color: '#e6e2b4', alpha: 0.65, at: '10% 10%', size: '45% 40%' },
    ],
    alpha: 0.55,
    toneAlpha: 0.85,
    edge: 'rgba(255, 255, 250, 0.85)',
  },
  aurore: {
    base: '#1c0a35',
    spots: [
      { color: '#8a4dff', alpha: 0.44, at: '15% 10%', size: '55% 50%' },
      { color: '#ff5fa2', alpha: 0.33, at: '90% 40%', size: '50% 45%' },
      { color: '#ff9a4d', alpha: 0.27, at: '30% 100%', size: '50% 40%' },
    ],
    alpha: 0.62,
    toneAlpha: 0.88,
    edge: 'rgba(255, 220, 240, 0.14)',
  },
  'bleu-glacier': {
    base: '#e8f2fc',
    spots: [
      { color: '#aed6f8', alpha: 0.7, at: '85% 0%', size: '60% 50%' },
      { color: '#c8eef7', alpha: 0.8, at: '0% 90%', size: '55% 50%' },
      { color: '#c8cff8', alpha: 0.65, at: '10% 5%', size: '45% 40%' },
    ],
    alpha: 0.5,
    toneAlpha: 0.85,
    edge: 'rgba(255, 255, 255, 0.9)',
  },
  neon: {
    base: '#060409',
    spots: [
      { color: '#c02cf0', alpha: 0.36, at: '85% 5%', size: '50% 45%' },
      { color: '#0fb8e0', alpha: 0.22, at: '5% 95%', size: '50% 45%' },
      { color: '#6a2cff', alpha: 0.42, at: '10% 10%', size: '45% 40%' },
    ],
    alpha: 0.58,
    toneAlpha: 0.88,
    edge: 'rgba(240, 170, 255, 0.16)',
  },
  'neon-violet': {
    base: '#050507',
    spots: [
      { color: '#7a3cff', alpha: 0.38, at: '85% 5%', size: '50% 45%' },
      { color: '#a05cff', alpha: 0.29, at: '5% 95%', size: '50% 45%' },
      { color: '#4a2ccc', alpha: 0.5, at: '10% 10%', size: '45% 40%' },
    ],
    alpha: 0.58,
    toneAlpha: 0.88,
    edge: 'rgba(210, 180, 255, 0.16)',
  },
  emeraude: {
    base: '#021c18',
    spots: [
      { color: '#14b07a', alpha: 0.32, at: '10% 5%', size: '55% 50%' },
      { color: '#2a55d8', alpha: 0.52, at: '90% 95%', size: '55% 50%' },
      { color: '#17b3ae', alpha: 0.3, at: '85% 10%', size: '40% 35%' },
    ],
    alpha: 0.6,
    toneAlpha: 0.88,
    edge: 'rgba(170, 255, 230, 0.13)',
  },
  'papier-clair': {
    base: '#efe9db',
    spots: [
      { color: '#c4cff0', alpha: 0.65, at: '85% 5%', size: '55% 50%' },
      { color: '#f2e3a6', alpha: 0.7, at: '5% 95%', size: '50% 45%' },
      { color: '#dacfee', alpha: 0.6, at: '10% 10%', size: '45% 40%' },
    ],
    alpha: 0.55,
    toneAlpha: 0.85,
    edge: 'rgba(255, 255, 250, 0.85)',
  },
  'papier-sauge': {
    base: '#efe9db',
    spots: [
      { color: '#c4cff0', alpha: 0.65, at: '85% 5%', size: '55% 50%' },
      { color: '#c2dbc2', alpha: 0.65, at: '5% 95%', size: '50% 45%' },
      { color: '#f2e3a6', alpha: 0.6, at: '10% 10%', size: '45% 40%' },
    ],
    alpha: 0.55,
    toneAlpha: 0.85,
    edge: 'rgba(255, 255, 250, 0.85)',
  },  glace: {
    // Image 3, light: sky blue, big white mists, deeper blue towards the bottom right.
    base: '#c4e0fa',
    spots: [
      { color: '#ffffff', alpha: 0.85, at: '12% 18%', size: '55% 45%' },
      { color: '#eaf6ff', alpha: 0.8, at: '0% 90%', size: '45% 45%' },
      { color: '#8fc3fb', alpha: 0.75, at: '90% 8%', size: '50% 45%' },
      { color: '#6aa8f6', alpha: 0.42, at: '75% 100%', size: '55% 45%' },
      { color: '#ffffff', alpha: 0.6, at: '55% 55%', size: '40% 35%' },
    ],
    alpha: 0.6,
    toneAlpha: 0.85,
    edge: 'rgba(255, 255, 255, 0.95)',
  },
  'glace-nuit': {
    // Image 3, dark: indigo night, blue light at the top, violet on the right, pink on the left.
    base: '#0b1038',
    spots: [
      { color: '#2f5cff', alpha: 0.55, at: '15% 0%', size: '55% 45%' },
      { color: '#7a3cff', alpha: 0.5, at: '100% 45%', size: '45% 50%' },
      { color: '#ff4f8a', alpha: 0.38, at: '0% 62%', size: '35% 35%' },
      { color: '#3a4dff', alpha: 0.45, at: '65% 100%', size: '55% 40%' },
      { color: '#8f5cff', alpha: 0.35, at: '85% 0%', size: '40% 35%' },
    ],
    alpha: 0.6,
    toneAlpha: 0.85,
    edge: 'rgba(205, 215, 255, 0.22)',
  },
};

/**
 * « Papier » style (light palettes only): yellow highlighter behind titles and the active tab, paper shadow.
 * The highlighter is checked under `brand`, `primary` and `text` (tokens.test.ts).
 */
export const paperStyle = {
  highlighter: { color: '#ffe066', alpha: 0.55 },
  shadow: '0 1px 0 rgba(60, 50, 30, 0.06), 0 1px 2px rgba(60, 50, 30, 0.08), 0 8px 18px -12px rgba(60, 50, 30, 0.35)',
  /** Light paper grain (SVG noise, a few hundred bytes, no image file). */
  texture:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .35 0 0 0 0 .3 0 0 0 0 .2 0 0 0 .07 0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E\")",
} as const;

/** CSS background of the « Verre » backdrop: the spots, then the base color. */
export function glassBackdropCss(theme: ThemeName): string {
  const spec = glassBackdrop[theme];
  const spots = spec.spots.map((s) => `radial-gradient(${s.size} at ${s.at}, ${rgba(s.color, s.alpha)} 0%, ${rgba(s.color, 0)} 100%)`);
  return [...spots, `linear-gradient(${spec.base}, ${spec.base})`].join(', ');
}

/** `#RRGGBB` → `R G B` (the format Tailwind needs for `rgb(var(--c-x) / <alpha-value>)`). */
export function hexToChannels(hex: string): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

/** Pen check mark of the « Papier » style, drawn in the palette's ink. */
function paperCheck(hex: string): string {
  return `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M3 8.6c1.2.9 2.2 2 3 3.4C7.6 8.4 9.9 5.6 13.2 3.2' fill='none' stroke='%23${hex.slice(1)}' stroke-width='2.1' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")`;
}

/** All CSS custom properties of a palette (colors only when `withEffects` is false). */
export function themeVariables(theme: ThemeName, withEffects = true): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [name, hex] of Object.entries(palettes[theme])) vars[`--c-${name}`] = hexToChannels(hex);
  if (withEffects) for (const [name, value] of Object.entries(effects[theme])) vars[`--${name}`] = value;
  return vars;
}

/** Variables of the « Verre » and « Papier » styles for a palette (used only under `data-style`). */
export function styleVariables(theme: ThemeName): Record<string, string> {
  const glass = glassBackdrop[theme];
  const { color, alpha } = paperStyle.highlighter;
  return {
    '--glass-backdrop': glassBackdropCss(theme),
    '--glass-base': glass.base,
    '--glass-alpha': String(glass.alpha),
    '--glass-tone-alpha': String(glass.toneAlpha),
    '--glass-strong-alpha': String(Math.min(0.92, Math.round((glass.alpha + 0.12) * 100) / 100)),
    '--glass-edge': glass.edge,
    '--paper-check': paperCheck(palettes[theme].primary),
    '--highlighter': rgba(color, alpha),
  };
}

/** Tailwind color map: every token reads its CSS variable. */
export const tailwindColors = Object.fromEntries(
  (Object.keys(lightColors) as ColorName[]).map((name) => [name, `rgb(var(--c-${name}) / <alpha-value>)`]),
) as Record<ColorName, string>;

/** Browser chrome color (`theme-color`) and manifest colors of each palette. */
export const chromeColors = Object.fromEntries(PALETTE_IDS.map((id) => [id, palettes[id].background])) as Record<ThemeName, string>;

/** Radii; the « Verre » and « Papier » styles change `--radius-card` and `--radius-control` (index.css). */
export const radii = {
  card: 'var(--radius-card, 1.25rem)',
  control: 'var(--radius-control, 0.75rem)',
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
