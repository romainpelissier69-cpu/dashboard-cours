import type { ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '../../ui/Button';
import { useAppStore } from '../../store/useAppStore';
import type { EventCategory } from '../../lib/schemas';
import { ItemEditor } from '../schedule/ItemEditor';
import { holidayOn, type DayItemRef } from '../schedule/schedule';
import type { AgendaEntry } from './agenda';
import { EntryChip } from './EntryChip';
import { EventForm } from './EventForm';
import { saveEvent } from './eventActions';

export type DeleteRequest = { type: 'event'; id: string } | { type: 'item'; ref: DayItemRef; date: string };

type EntryProps = {
  itemRef: DayItemRef;
  date: string;
  onClose: () => void;
  onDelete: (request: DeleteRequest) => void;
};

/** Editing window of an agenda item: an event, a deadline, a revision session, a class or an unavailability. */
export function EntryEditor({ itemRef, date, onClose, onDelete }: EntryProps) {
  const ref = itemRef;
  return <ItemEditor itemRef={ref} date={date} onClose={onClose} onDelete={(r) => onDelete(r.type === 'event' ? { type: 'event', id: r.id } : { type: 'item', ref: r, date })} />;
}

type CreateProps = { date: string; start?: string; category?: EventCategory; onClose: () => void };

/** New event, pre-filled with the chosen day (and time). */
export function EventCreator({ date, start, category, onClose }: CreateProps) {
  const subjects = useAppStore((s) => s.subjects);
  return (
    <EventForm
      defaults={{ date, ...(start ? { start } : {}), ...(category ? { category } : {}) }}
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

