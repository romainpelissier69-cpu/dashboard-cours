import type { Level, SubjectKind } from '../../lib/schemas';
import { LEVELS, levelShort, levelText } from './mastery';

type Props = {
  kind: SubjectKind | undefined;
  /** Level shown as chosen; undefined = not rated yet. */
  value: Level | undefined;
  onChange: (level: Level) => void;
  /** Accessible name of the group, e.g. « Niveau de maîtrise du chapitre ». */
  label: string;
  /** Levels below this one cannot be chosen (the derived level 1 stays). */
  minLevel?: Level;
  /** True when `value` comes from the fiches, not from a choice. */
  auto?: boolean;
};

/** Five big buttons, 0 to 4, with the full wording of the chosen level underneath. Made for one hand at 390 px. */
export function LevelPicker({ kind, value, onChange, label, minLevel = 0, auto = false }: Props) {
  return (
    <div>
      <div role="group" aria-label={label} className="grid grid-cols-5 gap-1.5">
        {LEVELS.map((level) => {
          const active = value === level;
          const disabled = level < minLevel;
          return (
            <button
              key={level}
              type="button"
              aria-pressed={active}
              disabled={disabled}
              aria-label={levelText(kind, level)}
              onClick={() => onChange(level)}
              className={`fx-press flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-control border px-0.5 py-1.5 text-center transition-colors ${
                active ? 'border-transparent bg-gradient-brand text-primary-foreground shadow-glow ring-2 ring-primary/40 ring-offset-2 ring-offset-surface' : 'border-border text-text hover:bg-surface-sunken'
              } ${disabled ? 'cursor-not-allowed opacity-40' : ''}`}
            >
              <span className="text-base font-bold leading-none">{level}</span>
              {kind && <span className="w-full break-words text-[0.65rem] font-semibold leading-tight">{levelShort(kind, level)}</span>}
            </button>
          );
        })}
      </div>
      <p className="mt-2 min-h-[1.25rem] text-sm font-semibold" aria-live="polite">
        {value === undefined ? <span className="text-muted">Pas encore évalué</span> : levelText(kind, value)}
        {auto && <span className="ml-1.5 text-caption font-medium text-muted">(automatique)</span>}
      </p>
    </div>
  );
}
