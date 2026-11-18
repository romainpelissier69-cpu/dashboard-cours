import { Link } from 'react-router';
import { Badge } from '../../ui/Badge';
import { formatShortDate } from '../../lib/dates';
import type { Deadline, Fiche, RevisionTask, Subject } from '../../lib/schemas';
import { PASS_LABELS } from '../schedule/schedule';

type Props = {
  task: RevisionTask;
  fiche?: Fiche;
  subject?: Subject;
  deadline?: Deadline;
  onToggle: (done: boolean) => void;
};

/** One revision session, with a checkbox to mark it done. */
export function TaskRow({ task, fiche, subject, deadline, onToggle }: Props) {
  const title = fiche?.title ?? 'Fiche supprimée';
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
      <input
        type="checkbox"
        className="h-4 w-4 accent-primary"
        checked={task.done}
        onChange={(e) => onToggle(e.target.checked)}
        aria-label={`${title}, ${task.start}–${task.end} : faite`}
      />
      <span className="w-24 shrink-0 tabular-nums text-muted">
        {task.start}–{task.end}
      </span>
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: subject?.color ?? '#cbd5e1' }} aria-hidden="true" />
      <span className={`min-w-0 flex-1 ${task.done ? 'text-muted line-through' : ''}`}>
        {fiche ? (
          <Link to={`/fiches/${fiche.id}`} className="font-medium hover:underline">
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
