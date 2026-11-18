// Shared class names for form controls and cards, so every screen looks the same.
export const inputClass =
  'w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-text placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft';

export type CardTone = 'default' | 'danger' | 'warning' | 'success';

/** Border and background of a card for each tone (kept separate so they never conflict). */
export const cardToneClasses: Record<CardTone, string> = {
  default: 'border-border bg-surface',
  danger: 'border-danger-soft bg-danger-soft/40',
  warning: 'border-warning-soft bg-warning-soft/40',
  success: 'border-success-soft bg-success-soft/40',
};

export const cardBaseClass = 'rounded-card border shadow-card';

export const cardClass = `${cardBaseClass} ${cardToneClasses.default} p-5`;
