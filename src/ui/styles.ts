// Shared class names for form controls and cards, so every screen looks the same.
export const inputClass =
  'w-full rounded-control border border-border-strong/80 bg-surface-sunken/70 px-3 py-2 text-sm text-text placeholder:text-muted transition-colors duration-150 hover:border-border-strong focus:border-primary focus:bg-surface focus:outline-none focus:ring-4 focus:ring-primary/15';

export type CardTone = 'default' | 'danger' | 'warning' | 'success' | 'accent';

/** Border and background of a card for each tone (kept separate so they never conflict). */
export const cardToneClasses: Record<CardTone, string> = {
  default: 'border-border bg-surface',
  danger: 'border-danger/25 bg-danger-soft/50',
  /** Raspberry tint of the brand (compositions): not the red of urgency. Text keeps 5:1 or more in both themes. */
  accent: 'border-accent-strong/30 bg-accent/60',
  warning: 'border-warning/25 bg-warning-soft/50',
  success: 'border-success/25 bg-success-soft/50',
};

/** Card surface: hairline border, soft sheen and shadow of the theme (index.css `.surface-card`). */
export const cardBaseClass = 'surface-card rounded-card border';

export const cardClass = `${cardBaseClass} ${cardToneClasses.default} p-5`;

/** Floating layers (menus, popovers, dialogs). */
export const popClass = 'rounded-card border border-border bg-surface-raised shadow-pop';
