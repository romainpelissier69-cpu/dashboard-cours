import { Link } from 'react-router';
import { BookOpen } from 'lucide-react';
import { Badge } from '../../ui/Badge';
import { useTheme } from '../../ui/useTheme';
import { subjectDisplay } from '../../lib/color';
import { formatShortDate } from '../../lib/dates';
import type { Deadline, RevisionTask, Subject } from '../../lib/schemas';
import type { RevisionTarget } from '../chapters/chapters';
import { PASS_LABELS } from '../schedule/schedule';

type Props = {
  task: RevisionTask;
  /** The fiche or the chapter revised (see `revisionTarget`). */
  target?: RevisionTarget;
  subject?: Subject;
  deadline?: Deadline;
  onToggle: (done: boolean) => void;
};

/** One revision session, with a checkbox to mark it done. */
export function TaskRow({ task, target, subject, deadline, onToggle }: Props) {
  const title = target?.title ?? (task.chapterId ? 'Chapitre supprimé' : 'Fiche supprimée');
  const color = subjectDisplay(subject?.color, useTheme()).color;
  return (
    <li className={`flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm transition-colors hover:bg-surface-sunken/60 ${task.done ? 'bg-surface-sunken/30' : ''}`}>
      {/* The padding gives the small checkbox a touch target of about 44 px. */}
      <label className="-m-3.5 flex cursor-pointer items-center p-3.5">
        <input
          type="checkbox"
          className="h-[1.05rem] w-[1.05rem] cursor-pointer accent-primary"
          checked={task.done}
          onChange={(e) => onToggle(e.target.checked)}
          aria-label={`${title}, ${task.start}–${task.end} : faite`}
        />
      </label>
      <span className="w-24 shrink-0 text-caption font-semibold tabular-nums text-muted">
        {task.start}–{task.end}
      </span>
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
      {/* On a narrow screen the title goes to its own line instead of being squeezed. */}
      <span className={`min-w-[12rem] flex-1 ${task.done ? 'text-muted line-through' : ''}`}>
        {target ? (
          <Link to={target.href} className="inline-flex items-center gap-1.5 font-semibold hover:text-primary hover:underline">
            {target.kind === 'chapter' && <BookOpen size={14} className="shrink-0 text-primary" aria-hidden="true" />}
            {title}
          </Link>
        ) : (
          title
        )}
        {deadline && (
          <span className="text-muted">
            {' '}
            · pour « {deadline.title} » ({formatShortDate(deadline.date)})
          </span>
        )}
      </span>
      <Badge tone={task.pass === 1 ? 'primary' : 'neutral'}>{PASS_LABELS[task.pass]}</Badge>
    </li>
  );
}
