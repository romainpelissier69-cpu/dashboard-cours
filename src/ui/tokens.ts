// Single source of truth for design tokens (SPEC §8: dark green, mint, peach, off-white background).
// Used by tailwind.config.ts (classes) and vite.config.ts (PWA manifest colors).
// Text/background pairs are checked for contrast in tokens.test.ts.

export const colors = {
  background: '#f4f7f5',
  surface: '#ffffff',
  border: '#dde6e1',
  text: '#13241f',
  muted: '#56665f',
  brand: '#0f2a24',
  primary: '#1d5e4a',
  'primary-soft': '#bfe8d4',
  'primary-foreground': '#ffffff',
  accent: '#f8c9b0',
  danger: '#b42318',
  'danger-soft': '#fde4e1',
  warning: '#8a4b0f',
  'warning-soft': '#fdf0d5',
  success: '#1d6b45',
  'success-soft': '#d9f2e3',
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
  'event-autre-soft': '#e9efec',
} as const;

export const radii = {
  card: '1rem',
  control: '0.625rem',
} as const;

export const shadows = {
  card: '0 1px 2px rgb(15 42 36 / 0.04), 0 4px 16px rgb(15 42 36 / 0.06)',
} as const;

export const fonts = {
  sans: ['"Segoe UI"', 'system-ui', '-apple-system', 'Roboto', 'sans-serif'],
} as const;
