import { ChevronsUpDown } from 'lucide-react';
import type { Subject } from '../../lib/schemas';
import { useSubjectDisplay } from '../../ui/subjectStyle';

type Props = { subjects: readonly Subject[]; value: string; onChange: (subjectId: string) => void; className?: string };

/**
 * The subject of « Je bosse », as a pill (P2-M28). Touching it opens the list of the phone itself: another subject takes
 * one gesture, before or while working.
 */
export function SubjectPicker({ subjects, value, onChange, className = '' }: Props) {
  const subject = subjects.find((s) => s.id === value);
  const display = useSubjectDisplay(subject?.color);
  return (
    <span
      className={`relative inline-flex min-h-[44px] min-w-0 max-w-full items-center gap-1.5 rounded-full border border-border px-3 py-1 text-sm font-semibold leading-tight text-text focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/40 ${className}`}
      style={{ backgroundColor: display.soft }}
    >
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: display.color }} aria-hidden="true" />
      <span className="line-clamp-2 min-w-0 break-words" aria-hidden="true">
        {subject?.name ?? 'Matière supprimée'}
      </span>
      <ChevronsUpDown size={14} className="ml-auto shrink-0 text-muted" aria-hidden="true" />
      <select
        aria-label="Matière"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer rounded-full bg-surface-raised text-base text-text opacity-0"
      >
        {!subject && <option value={value}>Matière supprimée</option>}
        {subjects.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
    </span>
  );
}
