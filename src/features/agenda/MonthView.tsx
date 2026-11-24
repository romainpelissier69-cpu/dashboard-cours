import { formatLongDate } from '../../lib/dates';
import type { Holiday } from '../../lib/schemas';
import { holidayOn, WEEKDAY_SHORT, WEEKDAYS } from '../schedule/schedule';
import { monthWeeks, type AgendaEntry } from './agenda';
import { EntryChip } from './EntryChip';

/** Entries shown in a month cell before « +N ». */
const MAX_VISIBLE = 3;

type Props = {
  anchor: string;
  today: string;
  holidays: Holiday[];
  entriesOf: (date: string) => AgendaEntry[];
  onOpenDay: (date: string, element: HTMLElement) => void;
  onOpenEntry: (entry: AgendaEntry, date: string, element: HTMLElement) => void;
};

/** Month grid (Monday first): deadlines, revision sessions and events of each day. */
export function MonthView({ anchor, today, holidays, entriesOf, onOpenDay, onOpenEntry }: Props) {
  const month = anchor.slice(0, 7);
  const weeks = monthWeeks(anchor);

  return (
    <div className="surface-card overflow-x-auto rounded-card border border-border">
      <div className="grid min-w-[640px] grid-cols-7" role="grid" aria-label="Mois">
        <div role="row" className="contents">
          {WEEKDAYS.map((day) => (
            <div key={day} role="columnheader" className="border-b border-border px-2 py-2 text-center text-overline uppercase text-muted">
              {WEEKDAY_SHORT[day]}
            </div>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={week[0]} role="row" className="contents">
            {week.map((date) => {
              const entries = entriesOf(date);
              const holiday = holidayOn(date, holidays);
              const outside = date.slice(0, 7) !== month;
              const hidden = entries.length - MAX_VISIBLE;
              return (
                <div
                  key={date}
                  role="gridcell"
                  data-date={date}
                  className={`flex min-h-24 cursor-pointer flex-col gap-0.5 border-b border-l border-border p-1 transition-colors first:border-l-0 hover:bg-surface-sunken/40 ${
                    outside ? 'bg-surface-sunken/50' : ''
                  } ${holiday && !outside ? 'bg-accent/25' : ''}`}
                  onClick={(event) => onOpenDay(date, event.currentTarget)}
                >
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onOpenDay(date, event.currentTarget);
                    }}
                    aria-label={`${formatLongDate(date)}${entries.length ? `, ${entries.length} élément${entries.length > 1 ? 's' : ''}` : ''}${
                      holiday ? `, ${holiday.label}` : ''
                    }`}
                    className={`flex h-6 min-w-6 items-center justify-center self-start rounded-full px-1.5 text-xs font-bold tabular-nums hover:bg-surface-sunken ${
                      date === today ? 'bg-gradient-brand text-primary-foreground' : outside ? 'text-muted' : 'text-brand'
                    }`}
                  >
                    {Number(date.slice(8))}
                  </button>
                  {entries.slice(0, hidden > 0 ? MAX_VISIBLE - 1 : MAX_VISIBLE).map((entry) => (
                    <EntryChip key={entry.key} entry={entry} compact onOpen={(element) => onOpenEntry(entry, date, element)} />
                  ))}
                  {hidden > 0 && <span className="px-1 text-[11px] font-medium text-muted">+{hidden + 1} autres</span>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
