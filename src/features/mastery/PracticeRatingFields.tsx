import type { Level, SubjectKind } from '../../lib/schemas';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { LevelPicker } from './LevelPicker';

export const NOTE_MAX = 2000;

type Props = {
  kind: SubjectKind | undefined;
  level: Level | undefined;
  note: string;
  onLevel: (level: Level | undefined) => void;
  onNote: (note: string) => void;
  idPrefix: string;
};

/** Level (0 to 4) and free note (form, content) of a practice exam. */
export function PracticeRatingFields({ kind, level, note, onLevel, onNote, idPrefix }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="mb-1.5 text-sm font-semibold text-text">Niveau de cet entraînement</p>
        <LevelPicker kind={kind} value={level} onChange={onLevel} label="Niveau de l’entraînement" />
        {level !== undefined && (
          <button
            type="button"
            className="min-h-[44px] text-caption font-semibold text-muted underline-offset-2 hover:text-text hover:underline"
            onClick={() => onLevel(undefined)}
          >
            Retirer le niveau
          </button>
        )}
      </div>
      <Field label="Note (forme, contenu)" htmlFor={`${idPrefix}-note`} hint={`${note.length} / ${NOTE_MAX}`}>
        <textarea
          id={`${idPrefix}-note`}
          className={`${inputClass} min-h-[96px]`}
          rows={4}
          maxLength={NOTE_MAX}
          value={note}
          placeholder="Forme : plan, transitions… Contenu : exemples, connaissances…"
          onChange={(e) => onNote(e.target.value)}
        />
      </Field>
    </div>
  );
}
