// Single source of truth for design tokens (conception §9). Three gradient palettes kept from before (Indigo,
// Indigo clair, Bleu nuit) and five plain ambiances in light and dark (V3.1.1): no gradient, no picture.
// - tailwind.config.ts turns each color into a CSS variable (`--c-<name>`, RGB channels) so Tailwind
//   opacity modifiers such as `bg-danger-soft/40` keep working in every palette.
// - vite.config.ts uses the hex values for the PWA manifest and the `theme-color` boot script.
// Text/background pairs are checked for contrast in every palette in tokens.test.ts.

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

export type Scheme = 'light' | 'dark';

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

// Plain ambiances: page, card, text and accent chosen by Romain; accents of light palettes are darkened just
// enough for text to stay readable. Status and agenda colors are those of Indigo (clair or sombre).

const glacierColors: Palette = {
  ...lightColors,
  background: '#f2f7fb',
  'surface-sunken': '#eaf0f4',
  surface: '#ffffff',
  'surface-raised': '#ffffff',
  border: '#e3e6e7',
  'border-strong': '#89939c',
  text: '#172b3b',
  muted: '#5d6a76',
  brand: '#172b3b',
  primary: '#367193',
  'primary-strong': '#367193',
  'primary-soft': '#e7f0f6',
  'primary-foreground': '#ffffff',
  accent: '#e7f0f6',
  'accent-strong': '#367193',
  'subject-fallback': '#bec4c8',
  scrim: '#172b3b',
};

const glacierNuitColors: Palette = {
  ...darkColors,
  background: '#0b141d',
  'surface-sunken': '#091018',
  surface: '#121f2a',
  'surface-raised': '#1b2833',
  border: '#2a3641',
  'border-strong': '#68747c',
  text: '#eaf3f8',
  muted: '#a1abb2',
  brand: '#eaf3f8',
  primary: '#75c4eb',
  'primary-strong': '#75c4eb',
  'primary-soft': '#223949',
  'primary-foreground': '#0b141d',
  accent: '#223949',
  'accent-strong': '#75c4eb',
  'subject-fallback': '#68747c',
  scrim: '#000000',
};

const acierColors: Palette = {
  ...lightColors,
  background: '#f1f3f5',
  'surface-sunken': '#eaecee',
  surface: '#ffffff',
  'surface-raised': '#ffffff',
  border: '#e4e5e7',
  'border-strong': '#8e9297',
  text: '#202833',
  muted: '#61676e',
  brand: '#202833',
  primary: '#536b82',
  'primary-strong': '#536b82',
  'primary-soft': '#e9ecef',
  'primary-foreground': '#ffffff',
  accent: '#e9ecef',
  'accent-strong': '#536b82',
  'subject-fallback': '#c1c3c6',
  scrim: '#202833',
};

const acierNuitColors: Palette = {
  ...darkColors,
  background: '#11161c',
  'surface-sunken': '#0e1217',
  surface: '#1a222b',
  'surface-raised': '#232b33',
  border: '#313841',
  'border-strong': '#70777f',
  text: '#e8edf2',
  muted: '#a2a8ae',
  brand: '#e8edf2',
  primary: '#a4b8ca',
  'primary-strong': '#a4b8ca',
  'primary-soft': '#303a44',
  'primary-foreground': '#11161c',
  accent: '#303a44',
  'accent-strong': '#a4b8ca',
  'subject-fallback': '#6c737b',
  scrim: '#000000',
};

const saugeColors: Palette = {
  ...lightColors,
  background: '#f3f6f1',
  'surface-sunken': '#ecefea',
  surface: '#ffffff',
  'surface-raised': '#ffffff',
  border: '#e5e6e5',
  'border-strong': '#8d948f',
  text: '#243127',
  muted: '#616a63',
  brand: '#243127',
  primary: '#55705b',
  'primary-strong': '#55705b',
  'primary-soft': '#ebefec',
  'primary-foreground': '#ffffff',
  accent: '#ebefec',
  'accent-strong': '#55705b',
  'subject-fallback': '#c2c5c3',
  scrim: '#243127',
  // Much darker than the sage of the actions; badges always carry their word.
  success: '#0a4a37',
  'success-soft': '#d3eee6',
};

const saugeNuitColors: Palette = {
  ...darkColors,
  background: '#101711',
  'surface-sunken': '#0d130e',
  surface: '#19231a',
  'surface-raised': '#222c23',
  border: '#303a31',
  'border-strong': '#6f776e',
  text: '#e9f0e7',
  muted: '#a2aaa1',
  brand: '#e9f0e7',
  primary: '#98c39e',
  'primary-strong': '#98c39e',
  'primary-soft': '#2d3d2f',
  'primary-foreground': '#101711',
  accent: '#2d3d2f',
  'accent-strong': '#98c39e',
  'subject-fallback': '#6c756c',
  scrim: '#000000',
  // Lime rather than sage: lighter and yellower than the actions.
  success: '#c2ee7a',
  'success-soft': '#1b2a0c',
};

const roseColors: Palette = {
  ...lightColors,
  background: '#f8f3f4',
  'surface-sunken': '#f1eced',
  surface: '#ffffff',
  'surface-raised': '#ffffff',
  border: '#e7e5e6',
  'border-strong': '#978f93',
  text: '#35262c',
  muted: '#6f6468',
  brand: '#35262c',
  primary: '#975669',
  'primary-strong': '#975669',
  'primary-soft': '#f3eaed',
  'primary-foreground': '#ffffff',
  accent: '#f3eaed',
  'accent-strong': '#975669',
  'subject-fallback': '#c6c2c4',
  scrim: '#35262c',
};

const roseNuitColors: Palette = {
  ...darkColors,
  background: '#191216',
  'surface-sunken': '#150f12',
  surface: '#251a20',
  'surface-raised': '#2e2329',
  border: '#3c3137',
  'border-strong': '#796f74',
  text: '#f5ebef',
  muted: '#aea4a9',
  brand: '#f5ebef',
  primary: '#d78aa2',
  'primary-strong': '#d78aa2',
  'primary-soft': '#412c35',
  'primary-foreground': '#191216',
  accent: '#412c35',
  'accent-strong': '#d78aa2',
  'subject-fallback': '#786e73',
  scrim: '#000000',
};

const graphiteColors: Palette = {
  ...lightColors,
  background: '#f3f4f4',
  'surface-sunken': '#eceded',
  surface: '#ffffff',
  'surface-raised': '#ffffff',
  border: '#e5e5e6',
  'border-strong': '#909293',
  text: '#25292b',
  muted: '#646768',
  brand: '#25292b',
  primary: '#5f6b6f',
  'primary-strong': '#5f6b6f',
  'primary-soft': '#eaecec',
  'primary-foreground': '#ffffff',
  accent: '#eaecec',
  'accent-strong': '#5f6b6f',
  'subject-fallback': '#c2c3c4',
  scrim: '#25292b',
};

const graphiteNuitColors: Palette = {
  ...darkColors,
  background: '#111415',
  'surface-sunken': '#0e1011',
  surface: '#1b2021',
  'surface-raised': '#24292a',
  border: '#323738',
  'border-strong': '#707474',
  text: '#ecefef',
  muted: '#a5a9a9',
  brand: '#ecefef',
  primary: '#aab8ba',
  'primary-strong': '#aab8ba',
  'primary-soft': '#323839',
  'primary-foreground': '#111415',
  accent: '#323839',
  'accent-strong': '#aab8ba',
  'subject-fallback': '#6f7373',
  scrim: '#000000',
};

// Light version of Bleu nuit (V3.1.1), so that every color has a light and a dark mode.
const bleuColors: Palette = {
  ...lightColors,
  background: '#eef5ff',
  'surface-sunken': '#e3edfc',
  surface: '#fcfdff',
  'surface-raised': '#ffffff',
  border: '#d3e0f5',
  'border-strong': '#6f8bb5',
  text: '#0b1a30',
  muted: '#4a5b78',
  brand: '#0a2a52',
  primary: '#0b63c4',
  'primary-strong': '#3a56d4',
  'primary-soft': '#dbe9ff',
  'primary-foreground': '#ffffff',
  accent: '#e7e5ff',
  'accent-strong': '#5a46c8',
  scrim: '#0a2a52',
  'subject-fallback': '#b4c2da',
};

const lavandeColors: Palette = {
  ...lightColors,
  background: '#f6f5fb',
  'surface-sunken': '#efeef4',
  surface: '#ffffff',
  'surface-raised': '#ffffff',
  border: '#e5e5e8',
  'border-strong': '#92909d',
  text: '#2a2740',
  muted: '#686678',
  brand: '#2a2740',
  primary: '#6b629f',
  'primary-strong': '#6b629f',
  'primary-soft': '#eeecf5',
  'primary-foreground': '#ffffff',
  accent: '#eeecf5',
  'accent-strong': '#6b629f',
  'subject-fallback': '#c3c3ca',
  scrim: '#2a2740',
};
const lavandeNuitColors: Palette = {
  ...darkColors,
  background: '#121120',
  'surface-sunken': '#0f0e1a',
  surface: '#1c1a2e',
  'surface-raised': '#252336',
  border: '#333144',
  'border-strong': '#716f80',
  text: '#eeecf8',
  muted: '#a7a5b3',
  brand: '#eeecf8',
  primary: '#b3a8ec',
  'primary-strong': '#b3a8ec',
  'primary-soft': '#34314c',
  'primary-foreground': '#121120',
  accent: '#34314c',
  'accent-strong': '#b3a8ec',
  'subject-fallback': '#706e7f',
  scrim: '#000000',
};
const violetColors: Palette = {
  ...lightColors,
  background: '#f6f3fd',
  'surface-sunken': '#efebf6',
  surface: '#ffffff',
  'surface-raised': '#ffffff',
  border: '#e5e3e8',
  'border-strong': '#968ea1',
  text: '#27193f',
  muted: '#6c637d',
  brand: '#27193f',
  primary: '#7c3aed',
  'primary-strong': '#7c3aed',
  'primary-soft': '#eee5fd',
  'primary-foreground': '#ffffff',
  accent: '#eee5fd',
  'accent-strong': '#7c3aed',
  'subject-fallback': '#c3bfc9',
  scrim: '#27193f',
};
const violetNuitColors: Palette = {
  ...darkColors,
  background: '#110c1c',
  'surface-sunken': '#0e0a17',
  surface: '#1c142c',
  'surface-raised': '#251d34',
  border: '#332c43',
  'border-strong': '#716a7f',
  text: '#f1ebfc',
  muted: '#a9a2b5',
  brand: '#f1ebfc',
  primary: '#a78bfa',
  'primary-strong': '#a78bfa',
  'primary-soft': '#32274d',
  'primary-foreground': '#110c1c',
  accent: '#32274d',
  'accent-strong': '#a78bfa',
  'subject-fallback': '#716a7f',
  scrim: '#000000',
};
const orchideeColors: Palette = {
  ...lightColors,
  background: '#fbf3fa',
  'surface-sunken': '#f4ebf3',
  surface: '#ffffff',
  'surface-raised': '#ffffff',
  border: '#e7e3e6',
  'border-strong': '#9d8d99',
  text: '#38172f',
  muted: '#786172',
  brand: '#38172f',
  primary: '#a8328f',
  'primary-strong': '#a8328f',
  'primary-soft': '#f4e4f0',
  'primary-foreground': '#ffffff',
  accent: '#f4e4f0',
  'accent-strong': '#a8328f',
  'subject-fallback': '#c7bec5',
  scrim: '#38172f',
};
const orchideeNuitColors: Palette = {
  ...darkColors,
  background: '#180c16',
  'surface-sunken': '#140a12',
  surface: '#251421',
  'surface-raised': '#2e1d2a',
  border: '#3d2c39',
  'border-strong': '#7b6a77',
  text: '#fbeaf7',
  muted: '#b2a1ae',
  brand: '#fbeaf7',
  primary: '#e879c9',
  'primary-strong': '#e879c9',
  'primary-soft': '#44243c',
  'primary-foreground': '#180c16',
  accent: '#44243c',
  'accent-strong': '#e879c9',
  'subject-fallback': '#7b6a77',
  scrim: '#000000',
};
const roseVifColors: Palette = {
  ...lightColors,
  background: '#fdf3f7',
  'surface-sunken': '#f6ebf0',
  surface: '#ffffff',
  'surface-raised': '#ffffff',
  border: '#e7e3e5',
  'border-strong': '#9e8e95',
  text: '#3a1826',
  muted: '#78616b',
  brand: '#3a1826',
  primary: '#be2d60',
  'primary-strong': '#be2d60',
  'primary-soft': '#fae4ec',
  'primary-foreground': '#ffffff',
  accent: '#fae4ec',
  'accent-strong': '#be2d60',
  'subject-fallback': '#c8bec2',
  scrim: '#3a1826',
};
const roseVifNuitColors: Palette = {
  ...darkColors,
  background: '#1a0d12',
  'surface-sunken': '#150b0f',
  surface: '#28151d',
  'surface-raised': '#311e26',
  border: '#3f2d34',
  'border-strong': '#7d6b72',
  text: '#fdebf1',
  muted: '#b5a2a9',
  brand: '#fdebf1',
  primary: '#ff7eab',
  'primary-strong': '#ff7eab',
  'primary-soft': '#4a2634',
  'primary-foreground': '#1a0d12',
  accent: '#4a2634',
  'accent-strong': '#ff7eab',
  'subject-fallback': '#7d6b72',
  scrim: '#000000',
};
const rougeColors: Palette = {
  ...lightColors,
  background: '#fcf4f3',
  'surface-sunken': '#f5eceb',
  surface: '#ffffff',
  'surface-raised': '#ffffff',
  border: '#e7e3e4',
  'border-strong': '#9c8e8f',
  text: '#34191b',
  muted: '#766365',
  brand: '#34191b',
  primary: '#b3172b',
  'primary-strong': '#b3172b',
  'primary-soft': '#f5e1e3',
  'primary-foreground': '#ffffff',
  accent: '#f5e1e3',
  'accent-strong': '#6e0d1c',
  'subject-fallback': '#c6bfbf',
  scrim: '#34191b',
};
const rougeNuitColors: Palette = {
  ...darkColors,
  background: '#1a0e0e',
  'surface-sunken': '#150b0b',
  surface: '#281717',
  'surface-raised': '#312020',
  border: '#3f2e2e',
  'border-strong': '#7c6c6c',
  text: '#fbecec',
  muted: '#b3a4a4',
  brand: '#fbecec',
  primary: '#ff7a7f',
  'primary-strong': '#ff7a7f',
  'primary-soft': '#4a2728',
  'primary-foreground': '#1a0e0e',
  accent: '#4a2728',
  'accent-strong': '#ffc9cc',
  'subject-fallback': '#7c6c6c',
  scrim: '#000000',
};

/** Every palette. Each color (`COLOR_FAMILIES`) has a light and a dark one. */
export const PALETTE_IDS = [
  'dark',
  'light',
  'bleu',
  'bleu-nuit',
  'glacier',
  'glacier-nuit',
  'acier',
  'acier-nuit',
  'sauge',
  'sauge-nuit',
  'rose',
  'rose-nuit',
  'graphite',
  'graphite-nuit',
  'lavande',
  'lavande-nuit',
  'violet',
  'violet-nuit',
  'orchidee',
  'orchidee-nuit',
  'rose-vif',
  'rose-vif-nuit',
  'rouge',
  'rouge-nuit',
] as const;

export type ThemeName = (typeof PALETTE_IDS)[number];

export const palettes: Record<ThemeName, Palette> = {
  light: lightColors as Palette,
  dark: darkColors,
  bleu: bleuColors,
  'bleu-nuit': bleuNuitColors,
  glacier: glacierColors,
  'glacier-nuit': glacierNuitColors,
  acier: acierColors,
  'acier-nuit': acierNuitColors,
  sauge: saugeColors,
  'sauge-nuit': saugeNuitColors,
  rose: roseColors,
  'rose-nuit': roseNuitColors,
  graphite: graphiteColors,
  'graphite-nuit': graphiteNuitColors,
  lavande: lavandeColors,
  'lavande-nuit': lavandeNuitColors,
  violet: violetColors,
  'violet-nuit': violetNuitColors,
  orchidee: orchideeColors,
  'orchidee-nuit': orchideeNuitColors,
  'rose-vif': roseVifColors,
  'rose-vif-nuit': roseVifNuitColors,
  rouge: rougeColors,
  'rouge-nuit': rougeNuitColors,
};

/** Name shown in Paramètres → Apparence and scheme (light or dark) of each palette. */
export const paletteMeta: Record<ThemeName, { label: string; scheme: Scheme }> = {
  dark: { label: 'Indigo', scheme: 'dark' },
  light: { label: 'Indigo clair', scheme: 'light' },
  bleu: { label: 'Bleu clair', scheme: 'light' },
  'bleu-nuit': { label: 'Bleu nuit', scheme: 'dark' },
  glacier: { label: 'Glacier clair', scheme: 'light' },
  'glacier-nuit': { label: 'Glacier nuit', scheme: 'dark' },
  acier: { label: 'Acier clair', scheme: 'light' },
  'acier-nuit': { label: 'Acier nuit', scheme: 'dark' },
  sauge: { label: 'Sauge clair', scheme: 'light' },
  'sauge-nuit': { label: 'Sauge nuit', scheme: 'dark' },
  rose: { label: 'Rose poudré clair', scheme: 'light' },
  'rose-nuit': { label: 'Rose poudré nuit', scheme: 'dark' },
  graphite: { label: 'Graphite clair', scheme: 'light' },
  'graphite-nuit': { label: 'Graphite nuit', scheme: 'dark' },
  lavande: { label: 'Lavande clair', scheme: 'light' },
  'lavande-nuit': { label: 'Lavande nuit', scheme: 'dark' },
  violet: { label: 'Violet clair', scheme: 'light' },
  'violet-nuit': { label: 'Violet nuit', scheme: 'dark' },
  orchidee: { label: 'Orchidée clair', scheme: 'light' },
  'orchidee-nuit': { label: 'Orchidée nuit', scheme: 'dark' },
  'rose-vif': { label: 'Rose clair', scheme: 'light' },
  'rose-vif-nuit': { label: 'Rose nuit', scheme: 'dark' },
  rouge: { label: 'Rouge clair', scheme: 'light' },
  'rouge-nuit': { label: 'Rouge nuit', scheme: 'dark' },
};

export function paletteScheme(theme: ThemeName): Scheme {
  return paletteMeta[theme].scheme;
}

/** What the user picks: a color, then light or dark. The stored value stays the palette id. */
export const COLOR_FAMILIES: readonly { label: string; light: ThemeName; dark: ThemeName }[] = [
  { label: 'Indigo', light: 'light', dark: 'dark' },
  { label: 'Bleu', light: 'bleu', dark: 'bleu-nuit' },
  { label: 'Glacier', light: 'glacier', dark: 'glacier-nuit' },
  { label: 'Acier', light: 'acier', dark: 'acier-nuit' },
  { label: 'Sauge', light: 'sauge', dark: 'sauge-nuit' },
  { label: 'Graphite', light: 'graphite', dark: 'graphite-nuit' },
  { label: 'Lavande', light: 'lavande', dark: 'lavande-nuit' },
  { label: 'Violet', light: 'violet', dark: 'violet-nuit' },
  { label: 'Orchidée', light: 'orchidee', dark: 'orchidee-nuit' },
  { label: 'Rose', light: 'rose-vif', dark: 'rose-vif-nuit' },
  { label: 'Rose poudré', light: 'rose', dark: 'rose-nuit' },
  { label: 'Rouge', light: 'rouge', dark: 'rouge-nuit' },
];

export function familyOf(theme: ThemeName) {
  return COLOR_FAMILIES.find((family) => family.light === theme || family.dark === theme)!;
}

/** The plain palettes: one flat color everywhere a gradient would be. */
export const PLAIN_IDS = [
  'glacier',
  'glacier-nuit',
  'acier',
  'acier-nuit',
  'sauge',
  'sauge-nuit',
  'rose',
  'rose-nuit',
  'graphite',
  'graphite-nuit',
  'lavande',
  'lavande-nuit',
  'violet',
  'violet-nuit',
  'orchidee',
  'orchidee-nuit',
  'rose-vif',
  'rose-vif-nuit',
  'rouge',
  'rouge-nuit',
] as const satisfies readonly ThemeName[];

type PlainName = (typeof PLAIN_IDS)[number];

function plainRecord<T>(build: (id: PlainName) => T): Record<PlainName, T> {
  return Object.fromEntries(PLAIN_IDS.map((id) => [id, build(id)])) as Record<PlainName, T>;
}

/** Back-compatible alias: the light palette. */
export const colors = lightColors;

/**
 * Stops of the brand color, per palette (Indigo: blue → violet → red; plain palettes: one color three times).
 * Buttons write `primary-foreground` on them, so each stop is checked for contrast in tokens.test.ts.
 */
export const brandStops: Record<ThemeName, [string, string, string]> = {
  light: ['#2f4fd8', '#6a3fd6', '#c8234e'],
  dark: ['#7d97ff', '#a98bff', '#ff7b98'],
  bleu: ['#0a6a9c', '#1a5fd0', '#5a46c8'],
  'bleu-nuit': ['#4cc9ee', '#5f9bff', '#9a8cff'],
  ...plainRecord((id): [string, string, string] => [palettes[id].primary, palettes[id].primary, palettes[id].primary]),
};

const brandGradient = (theme: ThemeName, angle = 120) => {
  const [blue, violet, red] = brandStops[theme];
  return `linear-gradient(${angle}deg, ${blue} 0%, ${violet} 55%, ${red} 100%)`;
};

/**
 * Welcome banner of Indigo (always dark, `.theme-dark-island`): its secondary text is lighter than the dark
 * `muted`, so it stays readable on the brightest spot of the red halo (`hero.brightest`).
 */
export const hero = { muted: '#b8bdd3', base: '#141a3d', brightest: '#6b2150' } as const;

type Island = { colors: Palette; muted: string; base: string; brightest: string; gradientText: string };

const indigoIsland: Island = { colors: darkColors, muted: hero.muted, base: hero.base, brightest: hero.brightest, gradientText: 'linear-gradient(120deg, #f2f3fc 0%, #a9bbff 45%, #c9a8ff 75%, #ff8fa8 100%)' };

/**
 * Welcome banner of each palette: the colors it uses, its secondary text, and the darkest and brightest spots
 * of its background (tests). Indigo and Bleu nuit keep their always-dark banner; a plain palette's banner is a
 * card of that palette.
 */
export const islands: Record<ThemeName, Island> = {
  light: indigoIsland,
  dark: indigoIsland,
  bleu: { colors: bleuNuitColors, muted: '#b3c2dc', base: '#08122a', brightest: '#123f63', gradientText: 'linear-gradient(120deg, #f1f6fe 0%, #9fe6fa 45%, #a9c4ff 75%, #c7beff 100%)' },
  'bleu-nuit': { colors: bleuNuitColors, muted: '#b3c2dc', base: '#08122a', brightest: '#123f63', gradientText: 'linear-gradient(120deg, #f1f6fe 0%, #9fe6fa 45%, #a9c4ff 75%, #c7beff 100%)' },
  ...plainRecord((id): Island => {
    const own = palettes[id];
    return { colors: own, muted: own.muted, base: own.surface, brightest: own.surface, gradientText: `linear-gradient(${own.text}, ${own.text})` };
  }),
};

/** `rgba(r, g, b, a)` of a `#RRGGBB` color. */
function rgba(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Lines and tiles drawn on the always-dark banner. */
const darkHero = { 'hero-edge': 'rgba(255, 255, 255, 0.1)', 'hero-tile': 'rgba(255, 255, 255, 0.06)' };

function plainEffects(id: PlainName): Record<string, string> {
  const own = palettes[id];
  const dark = paletteScheme(id) === 'dark';
  const flat = (color: string) => `linear-gradient(${color}, ${color})`;
  return {
    'gradient-brand': flat(own.primary),
    'gradient-text': flat(own.text),
    'gradient-hero': flat(own.surface),
    'gradient-page': 'none',
    'shadow-card': dark ? '0 8px 24px -18px rgba(0, 0, 0, 0.8)' : `0 1px 2px ${rgba(own.text, 0.05)}, 0 8px 24px -16px ${rgba(own.text, 0.16)}`,
    'shadow-pop': dark ? '0 24px 48px -18px rgba(0, 0, 0, 0.9)' : `0 2px 6px ${rgba(own.text, 0.08)}, 0 20px 40px -16px ${rgba(own.text, 0.24)}`,
    'shadow-glow': 'none',
    highlight: 'transparent',
    'hero-edge': own.border,
    'hero-tile': own['surface-sunken'],
  };
}

/** Effects that cannot be expressed as one color: gradients, shadows and banner lines, per palette. */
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
    highlight: 'rgba(255, 255, 255, 0.9)',
    ...darkHero,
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
    highlight: 'rgba(255, 255, 255, 0.05)',
    ...darkHero,
  },
  bleu: {
    'gradient-brand': brandGradient('bleu'),
    'gradient-text': 'linear-gradient(120deg, #0a2a52 0%, #0b63c4 50%, #5a46c8 100%)',
    // Same deep-blue banner as Bleu nuit, as Indigo clair keeps the Indigo one.
    'gradient-hero':
      'radial-gradient(80% 120% at 100% 0%, rgba(47, 184, 230, 0.34) 0%, rgba(47, 184, 230, 0) 60%), radial-gradient(70% 110% at 100% 100%, rgba(106, 92, 255, 0.28) 0%, rgba(106, 92, 255, 0) 60%), radial-gradient(70% 90% at 0% 100%, rgba(42, 99, 255, 0.22) 0%, rgba(42, 99, 255, 0) 70%), linear-gradient(135deg, #060d1f 0%, #0b1230 100%)',
    'gradient-page':
      'radial-gradient(60rem 30rem at 85% -10%, rgba(31, 168, 230, 0.14), transparent 70%), radial-gradient(50rem 28rem at -10% 0%, rgba(90, 70, 200, 0.08), transparent 70%)',
    'shadow-card': '0 1px 2px rgba(10, 42, 82, 0.05), 0 10px 30px -14px rgba(10, 42, 82, 0.18)',
    'shadow-pop': '0 2px 6px rgba(10, 42, 82, 0.08), 0 24px 48px -16px rgba(10, 42, 82, 0.32)',
    'shadow-glow': '0 10px 28px -10px rgba(26, 95, 208, 0.55)',
    highlight: 'rgba(255, 255, 255, 0.9)',
    ...darkHero,
  },
  'bleu-nuit': {
    'gradient-brand': brandGradient('bleu-nuit'),
    'gradient-text': 'linear-gradient(120deg, #f1f6fe 0%, #9fe6fa 45%, #a9c4ff 75%, #c7beff 100%)',
    'gradient-hero':
      'radial-gradient(80% 120% at 100% 0%, rgba(47, 184, 230, 0.34) 0%, rgba(47, 184, 230, 0) 60%), radial-gradient(70% 110% at 100% 100%, rgba(106, 92, 255, 0.28) 0%, rgba(106, 92, 255, 0) 60%), radial-gradient(70% 90% at 0% 100%, rgba(42, 99, 255, 0.22) 0%, rgba(42, 99, 255, 0) 70%), linear-gradient(135deg, #060d1f 0%, #0b1230 100%)',
    'gradient-page':
      'radial-gradient(60rem 30rem at 85% -10%, rgba(31, 168, 230, 0.2), transparent 70%), radial-gradient(50rem 28rem at -10% 0%, rgba(42, 92, 255, 0.14), transparent 70%)',
    'shadow-card': 'inset 0 1px 0 rgba(255, 255, 255, 0.035), 0 12px 32px -18px rgba(0, 0, 0, 0.9)',
    'shadow-pop': 'inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 28px 60px -18px rgba(0, 0, 0, 0.95)',
    'shadow-glow': '0 10px 28px -10px rgba(76, 201, 238, 0.5)',
    highlight: 'rgba(255, 255, 255, 0.05)',
    ...darkHero,
  },
  ...plainRecord(plainEffects),
};

/** `#RRGGBB` → `R G B` (the format Tailwind needs for `rgb(var(--c-x) / <alpha-value>)`). */
export function hexToChannels(hex: string): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

/** All CSS custom properties of a palette (colors only when `withEffects` is false). */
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

/** Browser chrome color (`theme-color`) and manifest colors of each palette. */
export const chromeColors = Object.fromEntries(PALETTE_IDS.map((id) => [id, palettes[id].background])) as Record<ThemeName, string>;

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
