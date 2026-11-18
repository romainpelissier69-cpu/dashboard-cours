import { Link } from 'react-router';
import { CheckCircle2, Circle, Copy, ExternalLink, Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { formatLongDate } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import { DEADLINE_TYPE_LABELS, formatTimeAndDuration } from '../deadlines/deadlines';
import { BusySlotForm } from './BusySlotForm';
import { duplicateItem, toggleTaskDone } from './gridActions';
import { ManualBlockForm } from './ManualBlockForm';
import { PASS_LABELS, type DayItemRef } from './schedule';

type Props = { itemRef: DayItemRef; onClose: () => void; onDelete: (ref: DayItemRef) => void };

/** Content of the editing window opened by a click on a grid item. */
export function ItemEditor({ itemRef, onClose, onDelete }: Props) {
  const subjects = useAppStore((s) => s.subjects);
  const slot = useAppStore((s) => (itemRef.type === 'busy' ? s.busySlots.find((x) => x.id === itemRef.id) : undefined));
  const block = useAppStore((s) => (itemRef.type === 'block' ? s.manualBlocks.find((x) => x.id === itemRef.id) : undefined));
  const deadline = useAppStore((s) => (itemRef.type === 'deadline' ? s.deadlines.find((x) => x.id === itemRef.id) : undefined));
  const task = useAppStore((s) => (itemRef.type === 'task' ? s.revisionTasks.find((x) => x.id === itemRef.id) : undefined));
  const fiches = useAppStore((s) => s.fiches);
  const allDeadlines = useAppStore((s) => s.deadlines);
  const upsertBusySlots = useAppStore((s) => s.upsertBusySlots);
  const upsertManualBlock = useAppStore((s) => s.upsertManualBlock);

  const footer = (duplicable: boolean) => (
    <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
      {duplicable && (
        <Button
          variant="secondary"
          onClick={() => {
            duplicateItem(itemRef);
            onClose();
          }}
        >
          <Copy size={15} aria-hidden="true" /> Dupliquer sur le jour suivant
        </Button>
      )}
      <Button variant="danger" onClick={() => onDelete(itemRef)}>
        <Trash2 size={15} aria-hidden="true" /> Supprimer
      </Button>
    </div>
  );

  if (slot) {
    return (
      <>
        <BusySlotForm
          initial={slot}
          subjects={subjects}
          onSubmit={(slots) => {
            upsertBusySlots(slots);
            onClose();
          }}
          onCancel={onClose}
        />
        {footer(true)}
      </>
    );
  }

  if (block) {
    return (
      <>
        <ManualBlockForm
          initial={block}
          onSubmit={(next) => {
            upsertManualBlock(next);
            onClose();
          }}
          onCancel={onClose}
        />
        {footer(true)}
      </>
    );
  }

  if (deadline) {
    const subject = subjects.find((s) => s.id === deadline.subjectId);
    const timing = formatTimeAndDuration(deadline);
    return (
      <>
        <p className="text-sm">
          <strong>{DEADLINE_TYPE_LABELS[deadline.type]}</strong> · {subject?.name ?? 'Matière inconnue'}
        </p>
        <p className="mt-1 text-sm text-muted">
          {formatLongDate(deadline.date)}
          {timing && ` · ${timing}`}
        </p>
        <Link to="/echeances" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          <ExternalLink size={14} aria-hidden="true" /> Modifier dans Échéances
        </Link>
        {footer(false)}
      </>
    );
  }

  if (task) {
    const fiche = fiches.find((f) => f.id === task.ficheId);
    const taskDeadline = allDeadlines.find((d) => d.id === task.deadlineId);
    return (
      <>
        <p className="text-sm">
          {task.start}–{task.end} · {PASS_LABELS[task.pass]}
        </p>
        {taskDeadline && <p className="mt-1 text-sm text-muted">Pour « {taskDeadline.title} » ({formatLongDate(taskDeadline.date)})</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            onClick={() => {
              toggleTaskDone(task.id);
              onClose();
            }}
          >
            {task.done ? <Circle size={15} aria-hidden="true" /> : <CheckCircle2 size={15} aria-hidden="true" />}
            {task.done ? 'Marquer à faire' : 'Marquer faite'}
          </Button>
          {fiche && (
            <Link
              to={`/fiches/${fiche.id}`}
              className="inline-flex items-center gap-1.5 rounded-control border border-border px-3 py-2 text-sm font-medium hover:bg-background"
            >
              <ExternalLink size={15} aria-hidden="true" /> Ouvrir la fiche
            </Link>
          )}
        </div>
      </>
    );
  }

  return <p className="text-sm text-muted">Cet élément n'existe plus.</p>;
}
