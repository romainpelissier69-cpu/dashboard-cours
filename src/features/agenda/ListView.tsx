import { CalendarDays } from 'lucide-react';
import { EmptyState } from '../../ui/EmptyState';
import { NoResultsArt } from '../../ui/illustrations';
import { addDays } from '../../lib/dates';
import { capitalizeFirst } from '../../lib/text';
import { formatLongDate } from '../../lib/dates';
import type { AgendaEntry } from './agenda';
import { EntryChip } from './EntryChip';

type Props = {
  days: { date: string; entries: AgendaEntry[] }[];
  today: string;
  onOpenEntry: (entry: AgendaEntry, date: string, element: HTMLElement) => void;
};

function dayHeading(date: string, today: string): string {
  const long = capitalizeFirst(formatLongDate(date));
  if (date === today) return `Aujourd’hui · ${long}`;
  if (date === addDays(today, 1)) return `Demain · ${long}`;
  return long;
}

/** Upcoming days with something planned, one after the other. */
export function ListView({ days, today, onOpenEntry }: Props) {
  if (days.length === 0) {
    return (
      <EmptyState
        icon={CalendarDays}
        art={<NoResultsArt className="h-28 w-auto" />}
        title="Rien de prévu"
        text="Aucun élément sur cette période avec les filtres choisis."
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {days.map(({ date, entries }) => (
        <section key={date} aria-label={dayHeading(date, today)}>
          <h2 className={`mb-2 text-sm font-bold ${date === today ? 'text-primary' : 'text-brand'}`}>{dayHeading(date, today)}</h2>
          <ul className="flex flex-col gap-1">
            {entries.map((entry) => (
              <li key={entry.key}>
                <EntryChip entry={entry} showLayer onOpen={(element) => onOpenEntry(entry, date, element)} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
