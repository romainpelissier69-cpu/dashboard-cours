import { Plus } from 'lucide-react';
import { addDays, formatLongDate } from '../../lib/dates';
import type { Holiday } from '../../lib/schemas';
import { capitalizeFirst } from '../../lib/text';
import type { Point } from '../../ui/FloatingPanel';
import { holidayOn } from '../schedule/schedule';
import { DayRowList } from './DayRows';
import type { DayRow } from './phoneAgenda';

type Props = {
  days: { date: string; rows: DayRow[] }[];
  today: string;
  holidays: Holiday[];
  onOpen: (row: DayRow, element: HTMLElement) => void;
  onMenu: (row: DayRow, point: Point) => void;
  onCreate: (date: string, element: HTMLElement) => void;
};

function heading(date: string, today: string): string {
  const long = capitalizeFirst(formatLongDate(date));
  if (date === today) return `Aujourd’hui · ${long}`;
  if (date === addDays(today, 1)) return `Demain · ${long}`;
  return long;
}

/** The week on a phone: one section per day, the day's items one under the other (no sideways scrolling). */
export function WeekList({ days, today, holidays, onOpen, onMenu, onCreate }: Props) {
  return (
    <div className="flex flex-col gap-3">
      {days.map(({ date, rows }) => {
        const title = heading(date, today);
        const holiday = holidayOn(date, holidays);
        return (
          <section
            key={date}
            data-date={date}
            aria-label={title}
            className={`surface-card rounded-card border p-2 ${date === today ? 'border-primary/60' : 'border-border'}`}
          >
            <div className="flex items-center justify-between gap-2 px-2">
              <h2 className={`text-sm font-bold ${date === today ? 'text-primary' : 'text-brand'}`}>{title}</h2>
              <button
                type="button"
                onClick={(event) => onCreate(date, event.currentTarget)}
                aria-label={`Ajouter un événement le ${formatLongDate(date)}`}
                className="fx-press flex h-11 w-11 items-center justify-center rounded-control text-muted hover:bg-surface-sunken hover:text-text"
              >
                <Plus size={18} aria-hidden="true" />
              </button>
            </div>
            {holiday && <p className="mx-2 mb-1 rounded-control bg-accent/60 px-2 py-1 text-xs">{holiday.label}</p>}
            <DayRowList rows={rows} onOpen={onOpen} onMenu={onMenu} />
          </section>
        );
      })}
    </div>
  );
}
