// Single source of truth for design tokens.
// Used by tailwind.config.ts (classes) and vite.config.ts (PWA manifest colors).

export const colors = {
  background: '#f8fafc',
  surface: '#ffffff',
  border: '#e2e8f0',
  text: '#0f172a',
  muted: '#64748b',
  primary: '#4f46e5',
  'primary-soft': '#e0e7ff',
  'primary-foreground': '#ffffff',
  danger: '#b91c1c',
  'danger-soft': '#fee2e2',
  warning: '#92400e',
  'warning-soft': '#fef3c7',
  success: '#166534',
  'success-soft': '#dcfce7',
} as const;

export const radii = {
  card: '0.75rem',
  control: '0.5rem',
} as const;

export const shadows = {
  card: '0 1px 3px rgb(15 23 42 / 0.08), 0 1px 2px rgb(15 23 42 / 0.04)',
} as const;

export const fonts = {
  sans: ['"Segoe UI"', 'system-ui', '-apple-system', 'Roboto', 'sans-serif'],
} as const;
