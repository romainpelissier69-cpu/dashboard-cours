import type { ReactNode } from 'react';
import { CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { useAppStore } from '../../store/useAppStore';
import { ItemEditor } from '../schedule/ItemEditor';
import { holidayOn, type DayItemRef } from '../schedule/schedule';
import type { AgendaEntry } from './agenda';
import { EntryChip } from './EntryChip';
import { EventForm } from './EventForm';
import { saveEvent, toggleEventDone } from './eventActions';

export type DeleteRequest = { type: 'event'; id: string } | { type: 'item'; ref: DayItemRef; date: string };

type EntryProps = {
  entry: AgendaEntry;
  date: string;
  onClose: () => void;
  onDelete: (request: DeleteRequest) => void;
};

/** Editing window of an agenda entry: an event, a deadline or a revision session. */
export function EntryEditor({ entry, date, onClose, onDelete }: EntryProps) {
  const subjects = useAppStore((s) => s.subjects);
  const event = useAppStore((s) => (entry.ref.type === 'event' ? s.events.find((e) => e.id === entry.ref.id) : undefined));

  if (entry.ref.type !== 'event') {
    const ref: DayItemRef = { type: entry.ref.type, id: entry.ref.id };
    return <ItemEditor itemRef={ref} date={date} onClose={onClose} onDelete={(r) => onDelete({ type: 'item', ref: r, date })} />;
  }
  if (!event) return <p className="text-sm text-muted">Cet élément n'existe plus.</p>;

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
        <Button variant="danger" onClick={() => onDelete({ type: 'event', id: event.id })}>
          <Trash2 size={15} aria-hidden="true" /> Supprimer
        </Button>
      </div>
    </>
  );
}

type CreateProps = { date: string; start?: string; onClose: () => void };

/** New event, pre-filled with the chosen day (and time). */
export function EventCreator({ date, start, onClose }: CreateProps) {
  const subjects = useAppStore((s) => s.subjects);
  return (
    <EventForm
      defaults={{ date, ...(start ? { start } : {}) }}
      subjects={subjects}
      onSubmit={(event) => {
        saveEvent(event);
        onClose();
      }}
      onCancel={onClose}
    />
  );
}

type DayProps = {
  date: string;
  entries: AgendaEntry[];
  onOpen: (entry: AgendaEntry) => void;
  onCreate: () => void;
  extra?: ReactNode;
};

/** Everything of one day, from the month view. */
export function DayPanel({ date, entries, onOpen, onCreate, extra }: DayProps) {
  const holidays = useAppStore((s) => s.holidays);
  const holiday = holidayOn(date, holidays);
  return (
    <div className="flex flex-col gap-3">
      {holiday && <p className="rounded-control bg-accent/60 px-2 py-1 text-xs">{holiday.label}</p>}
      {entries.length === 0 ? (
        <p className="text-sm text-muted">Rien de prévu.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {entries.map((entry) => (
            <li key={entry.key}>
              <EntryChip entry={entry} onOpen={() => onOpen(entry)} showLayer />
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onCreate}>
          <Plus size={15} aria-hidden="true" /> Ajouter un événement
        </Button>
        {extra}
      </div>
    </div>
  );
}

