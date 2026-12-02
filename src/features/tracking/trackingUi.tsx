// Small pieces shared by the panels of « Cycle et suivi » (P2-M10).
import type { ReactNode } from 'react';

export type Period = 7 | 30;

/** « 7 jours » | « 30 jours », as two pressed buttons. */
export function PeriodToggle({ value, onChange, label }: { value: Period; onChange: (period: Period) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-control border border-border bg-surface-sunken p-1">
      {([7, 30] as const).map((period) => (
        <button
          key={period}
          type="button"
          aria-pressed={value === period}
          onClick={() => onChange(period)}
          className={`fx-press min-h-11 rounded-[0.55rem] px-3 text-sm font-semibold ${
            value === period ? 'border border-border bg-surface-raised text-text shadow-card' : 'text-muted hover:text-text'
          }`}
        >
          {period} jours
        </button>
      ))}
    </div>
  );
}

/** One figure with its name and an optional explanation, e.g. « Durée moyenne 7 h 40 ». */
export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-control bg-surface-sunken/60 px-3 py-2.5">
      <dt className="text-caption text-muted">{label}</dt>
      <dd className="mt-0.5 text-lg font-bold tabular-nums text-text">{value}</dd>
      {hint && <dd className="text-caption text-muted">{hint}</dd>}
    </div>
  );
}
