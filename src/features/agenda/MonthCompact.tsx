import { Plus } from 'lucide-react';
import { formatLongDate } from '../../lib/dates';
import type { Holiday } from '../../lib/schemas';
import type { Point } from '../../ui/FloatingPanel';
import { Button } from '../../ui/Button';
import { holidayOn, WEEKDAY_SHORT, WEEKDAYS } from '../schedule/schedule';
import { monthWeeks, dayTitle, type AgendaEntry } from './agenda';
import { DayRowList } from './DayRows';
import { LAYER_DOT_CLASSES } from './layerStyles';
import { monthDots, type DayRow } from './phoneAgenda';

type Props = {
  anchor: string;
  today: string;
  selected: string;
  holidays: Holiday[];
  entriesOf: (date: string) => AgendaEntry[];
  rowsOf: (date: string) => DayRow[];
  onSelect: (date: string) => void;
  onOpen: (row: DayRow, element: HTMLElement) => void;
  onMenu: (row: DayRow, point: Point) => void;
  onCreate: (date: string, element: HTMLElement) => void;
  onOpenDay: (date: string) => void;
};

/** The month on a phone: day numbers with colored dots, and the list of the touched day underneath. */
export function MonthCompact({ anchor, today, selected, holidays, entriesOf, rowsOf, onSelect, onOpen, onMenu, onCreate, onOpenDay }: Props) {
  const month = anchor.slice(0, 7);
  return (
    <div>
      <div className="surface-card rounded-card border border-border p-1.5">
        <div className="grid grid-cols-7" role="grid" aria-label="Mois">
          <div role="row" className="contents">
            {WEEKDAYS.map((day) => (
              <div key={day} role="columnheader" className="py-1.5 text-center text-overline uppercase text-muted">
                {WEEKDAY_SHORT[day]}
              </div>
            ))}
          </div>
          {monthWeeks(anchor).map((week) => (
            <div key={week[0]} role="row" className="contents">
              {week.map((date) => {
                const entries = entriesOf(date);
                const { dots, more } = monthDots(entries);
                const outside = date.slice(0, 7) !== month;
                const holiday = holidayOn(date, holidays);
                const isSelected = date === selected;
                return (
                  <div key={date} role="gridcell" data-date={date} className="p-0.5">
                    <button
                      type="button"
                      onClick={() => onSelect(date)}
                      aria-pressed={isSelected}
                      aria-label={`${formatLongDate(date)}${entries.length ? `, ${entries.length} élément${entries.length > 1 ? 's' : ''}` : ''}${holiday ? `, ${holiday.label}` : ''}`}
                      className={`fx-press flex h-12 w-full flex-col items-center justify-start gap-1 rounded-control pt-1.5 ${
                        isSelected ? 'border border-primary bg-primary-soft' : 'border border-transparent'
                      } ${holiday && !outside && !isSelected ? 'bg-accent/25' : ''} ${outside ? 'opacity-45' : ''}`}
                    >
                      <span
                        className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-bold tabular-nums ${
                          date === today ? 'bg-gradient-brand text-primary-foreground' : 'text-text'
                        }`}
                      >
                        {Number(date.slice(8))}
                      </span>
                      <span className="flex h-1.5 items-center gap-0.5" aria-hidden="true">
                        {dots.map((dot) => (
                          <span key={dot.layer} className={`h-1.5 w-1.5 rounded-full ${LAYER_DOT_CLASSES[dot.layer]}`} />
                        ))}
                        {more > 0 && <span className="text-[9px] font-bold leading-none text-muted">+</span>}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <section aria-label={dayTitle(selected)} className="surface-card mt-3 rounded-card border border-border p-2">
        <h2 className="px-2 pb-1 text-sm font-bold text-brand">{dayTitle(selected)}</h2>
        <DayRowList rows={rowsOf(selected)} onOpen={onOpen} onMenu={onMenu} />
        <div className="flex flex-wrap gap-2 px-2 pt-2">
          <Button variant="secondary" className="min-h-11" onClick={(event) => onCreate(selected, event.currentTarget)}>
            <Plus size={15} aria-hidden="true" /> Ajouter un événement
          </Button>
          <Button variant="ghost" className="min-h-11" onClick={() => onOpenDay(selected)}>
            Voir la journée
          </Button>
        </div>
      </section>
    </div>
  );
}
