import { SUBJECT_KINDS, type SubjectKind } from '../../lib/schemas';
import { KIND_LABELS } from './mastery';

type Props = {
  value: SubjectKind | undefined;
  onChange: (kind: SubjectKind) => void;
  /** Kind proposed from the name of the subject, shown as a hint on its button. */
  suggested?: SubjectKind;
  label: string;
};

/** « Scientifique / Littéraire »: the two kinds of subject, big enough for a thumb. */
export function KindToggle({ value, onChange, suggested, label }: Props) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-2 gap-2">
      {SUBJECT_KINDS.map((kind) => {
        const active = value === kind;
        return (
          <button
            key={kind}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(kind)}
            className={`fx-press flex min-h-[48px] flex-col items-center justify-center rounded-control border px-3 py-1.5 text-sm font-semibold transition-colors ${
              active ? 'border-primary/50 bg-primary-soft text-primary' : 'border-border text-text hover:bg-surface-sunken'
            }`}
          >
            {KIND_LABELS[kind]}
            {suggested === kind && <span className="text-[0.65rem] font-medium text-muted">suggéré d’après le nom</span>}
          </button>
        );
      })}
    </div>
  );
}
