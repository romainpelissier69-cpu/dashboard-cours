import { Link } from 'react-router';
import { CheckCircle2, Circle, Copy, ExternalLink, Pin, PinOff, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { formatLongDate } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import { DEADLINE_TYPE_LABELS, formatTimeAndDuration } from '../deadlines/deadlines';
import { BusySlotForm } from './BusySlotForm';
import { duplicateItem, moveItem, restoreSlot, toggleTaskDone, unpinTask } from './gridActions';
import { ManualBlockForm } from './ManualBlockForm';
import { PASS_LABELS, type DayItemRef } from './schedule';
import { TaskMoveForm } from './TaskMoveForm';
import { EventForm } from '../agenda/EventForm';
import { saveEvent, toggleEventDone } from '../agenda/eventActions';
import { revisionTarget } from '../chapters/chapters';

type Props = {
  itemRef: DayItemRef;
  /** Day of the clicked occurrence (for weekly slots). */
  date?: string;
  onClose: () => void;
  onDelete: (ref: DayItemRef) => void;
};

/** Content of the editing window opened by a click on a grid item. */
export function ItemEditor({ itemRef, date, onClose, onDelete }: Props) {
  const subjects = useAppStore((s) => s.subjects);
  const slot = useAppStore((s) => (itemRef.type === 'busy' ? s.busySlots.find((x) => x.id === itemRef.id) : undefined));
  const block = useAppStore((s) => (itemRef.type === 'block' ? s.manualBlocks.find((x) => x.id === itemRef.id) : undefined));
  const deadline = useAppStore((s) => (itemRef.type === 'deadline' ? s.deadlines.find((x) => x.id === itemRef.id) : undefined));
  const task = useAppStore((s) => (itemRef.type === 'task' ? s.revisionTasks.find((x) => x.id === itemRef.id) : undefined));
  const event = useAppStore((s) => (itemRef.type === 'event' ? s.events.find((x) => x.id === itemRef.id) : undefined));
  const fiches = useAppStore((s) => s.fiches);
  const chapters = useAppStore((s) => s.chapters);
  const allDeadlines = useAppStore((s) => s.deadlines);
  const upsertBusySlots = useAppStore((s) => s.upsertBusySlots);
  const upsertManualBlock = useAppStore((s) => s.upsertManualBlock);
  const exception = useAppStore((s) =>
    itemRef.type === 'busy' && date
      ? s.slotExceptions.find((e) => e.slotId === itemRef.id && e.date === date && e.action === 'override')
      : undefined,
  );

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
        <p className="mb-3 text-xs text-muted">
          Ces changements valent pour toutes les semaines. Pour une seule fois, fais glisser le créneau ou choisis
          « Déplacer » dans son menu.
        </p>
        {exception && date && (
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-control bg-surface-sunken px-3 py-2 text-sm">
            <span className="flex-1">
              Cette fois : {exception.start}–{exception.end}
            </span>
            <Button
              variant="secondary"
              onClick={() => {
                restoreSlot(slot.id, date);
                onClose();
              }}
            >
              <RotateCcw size={15} aria-hidden="true" /> Rétablir l’horaire habituel
            </Button>
          </div>
        )}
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
    const target = revisionTarget(task, new Map(fiches.map((f) => [f.id, f])), new Map(chapters.map((c) => [c.id, c])));
    const taskDeadline = allDeadlines.find((d) => d.id === task.deadlineId);
    return (
      <>
        <p className="text-sm">
          {task.start}–{task.end} · {PASS_LABELS[task.pass]}
        </p>
        {taskDeadline && <p className="mt-1 text-sm text-muted">Pour « {taskDeadline.title} » ({formatLongDate(taskDeadline.date)})</p>}
        {task.pinned && (
          <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary">
            <Pin size={13} aria-hidden="true" /> Épinglée : la régénération du planning la laisse ici.
          </p>
        )}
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
          {target && (
            <Link
              to={target.href}
              className="inline-flex items-center gap-1.5 rounded-control border border-border px-3 py-2 text-sm font-medium hover:bg-surface-sunken"
            >
              <ExternalLink size={15} aria-hidden="true" /> {target.kind === 'chapter' ? 'Ouvrir le chapitre' : 'Ouvrir la fiche'}
            </Link>
          )}
          {task.pinned && (
            <Button
              variant="ghost"
              onClick={() => {
                unpinTask(task.id);
                onClose();
              }}
            >
              <PinOff size={15} aria-hidden="true" /> Libérer
            </Button>
          )}
        </div>
        {!task.done && (
          <TaskMoveForm
            task={task}
            onSubmit={(target) => {
              moveItem({ type: 'task', id: task.id }, target);
              onClose();
            }}
          />
        )}
      </>
    );
  }

  if (event) {
    return (
      <>
        {event.recurrence && (
          <p className="mb-3 text-xs text-muted">Événement répété : les changements valent pour toutes ses dates.</p>
        )}
        <EventForm
          initial={event}
          subjects={subjects}
          onSubmit={(next) => {
            saveEvent(next);
            onClose();
          }}
          onCancel={onClose}
        />
        <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
          {event.category === 'devoir' && (
            <Button
              variant="secondary"
              onClick={() => {
                toggleEventDone(event.id);
                onClose();
              }}
            >
              {event.done ? <Circle size={15} aria-hidden="true" /> : <CheckCircle2 size={15} aria-hidden="true" />}
              {event.done ? 'Marquer à faire' : 'Marquer fait'}
            </Button>
          )}
          <Button variant="danger" onClick={() => onDelete(itemRef)}>
            <Trash2 size={15} aria-hidden="true" /> Supprimer
          </Button>
        </div>
      </>
    );
  }

  return <p className="text-sm text-muted">Cet élément n’existe plus.</p>;
}
