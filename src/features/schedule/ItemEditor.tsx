import { Link } from 'react-router';
import { CheckCircle2, Circle, Copy, ExternalLink, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { formatLongDate } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import { DEADLINE_TYPE_LABELS, formatTimeAndDuration } from '../deadlines/deadlines';
import { BusySlotForm } from './BusySlotForm';
import { duplicateItem, restoreSlot } from './gridActions';
import { ManualBlockForm } from './ManualBlockForm';
import type { DayItemRef } from './schedule';
import { EventForm } from '../agenda/EventForm';
import { saveEvent, toggleEventDone } from '../agenda/eventActions';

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
  const event = useAppStore((s) => (itemRef.type === 'event' ? s.events.find((x) => x.id === itemRef.id) : undefined));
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
