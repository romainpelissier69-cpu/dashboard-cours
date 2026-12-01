import { useShallow } from 'zustand/react/shallow';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { useAppStore } from '../../store/useAppStore';
import { chapterLabel, sortChapters } from '../chapters/chapters';

type Props = { id: string; subjectId: string; value: string; onChange: (value: string) => void };

/** Optional fiche or chapter of a subject, for the timer and the manual entry. */
export function TargetSelect({ id, subjectId, value, onChange }: Props) {
  const all = useAppStore(useShallow((s) => ({ chapters: s.chapters, fiches: s.fiches })));
  const chapters = all.chapters.filter((c) => c.subjectId === subjectId);
  const sortedFiches = all.fiches.filter((f) => f.subjectId === subjectId).sort((a, b) => b.courseDate.localeCompare(a.courseDate));
  return (
    <Field label="Chapitre ou fiche (facultatif)" htmlFor={id}>
      <select id={id} className={inputClass} value={value} onChange={(e) => onChange(e.target.value)} disabled={!subjectId}>
        <option value="">Toute la matière</option>
        {chapters.length > 0 && (
          <optgroup label="Chapitres">
            {sortChapters(chapters).map((c) => (
              <option key={c.id} value={`chapter:${c.id}`}>
                {chapterLabel(c)}
              </option>
            ))}
          </optgroup>
        )}
        {sortedFiches.length > 0 && (
          <optgroup label="Fiches">
            {sortedFiches.map((f) => (
              <option key={f.id} value={`fiche:${f.id}`}>
                {f.title}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </Field>
  );
}
