import { FICHE_STATUSES, type FicheStatus } from '../../lib/schemas';
import { STATUS_LABELS } from './fiches';

const activeClasses: Record<FicheStatus, string> = {
  a_revoir: 'bg-danger-soft text-danger border-danger/40',
  moyen: 'bg-warning-soft text-warning border-warning/40',
  maitrise: 'bg-success-soft text-success border-success/40',
};

type Props = {
  value: FicheStatus;
  onChange: (status: FicheStatus) => void;
  /** Accessible name of the group, e.g. « Statut de la fiche ». */
  label: string;
  compact?: boolean;
};

/** « À revoir / Moyen / Maîtrisée » toggle, for a fiche or a chapter. */
export function StatusPicker({ value, onChange, label, compact = false }: Props) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {FICHE_STATUSES.map((status) => {
        const active = value === status;
        return (
          <button
            key={status}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(status)}
            className={`fx-press rounded-full border font-semibold ${compact ? 'px-2.5 py-1 text-[0.7rem]' : 'px-3.5 py-1.5 text-caption'} ${
              active ? activeClasses[status] : 'border-border text-muted hover:border-border-strong/60 hover:text-text'
            }`}
          >
            {STATUS_LABELS[status]}
          </button>
        );
      })}
    </div>
  );
}
