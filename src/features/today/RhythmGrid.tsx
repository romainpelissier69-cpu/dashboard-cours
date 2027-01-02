import { addDays } from '../../lib/dates';
import type { RhythmDay, RhythmLevel } from '../habits/habits';
import { monthLabels, RHYTHM_WEEKS, rhythmWeeks } from './rhythm';

const LEVEL_CLASS: Record<RhythmLevel, string> = {
  0: 'bg-surface-sunken',
  1: 'bg-primary/30',
  2: 'bg-primary/50',
  3: 'bg-primary/75',
  4: 'bg-primary',
};
const DAY_NAMES = ['lun', '', 'mer', '', 'ven', '', ''];

/** Twelve weeks of seven days, Monday at the top. The days to come are not drawn; today has an outline. */
export function RhythmGrid({ days, today }: { days: readonly RhythmDay[]; today: string }) {
  const weeks = rhythmWeeks(today);
  const months = monthLabels(weeks);
  const byDate = new Map(days.map((day) => [day.date, day]));
  return (
    <div
      role="img"
      aria-label="Mes douze dernières semaines, jour par jour"
      className="mx-auto grid w-full max-w-[258px] gap-[3px]"
      style={{ gridTemplateColumns: `27px repeat(${RHYTHM_WEEKS}, minmax(0, 1fr))`, gridTemplateRows: `14px repeat(7, auto)`, gridAutoFlow: 'column' }}
    >
      <span aria-hidden="true" />
      {DAY_NAMES.map((name, index) => (
        <span key={index} aria-hidden="true" className="flex items-center text-[0.6875rem] leading-none text-muted">
          {name}
        </span>
      ))}
      {weeks.map((monday, week) => [
        <span key={`${monday}-month`} aria-hidden="true" className={`whitespace-nowrap text-[0.6875rem] leading-none text-muted ${week === RHYTHM_WEEKS - 1 ? 'justify-self-end' : 'w-0 overflow-visible'}`}>
          {months[week]}
        </span>,
        ...Array.from({ length: 7 }, (_, index) => {
          const date = addDays(monday, index);
          if (date > today) return <span key={date} aria-hidden="true" className="aspect-square" />;
          const day = byDate.get(date);
          return (
            <span
              key={date}
              data-date={date}
              data-level={day?.level ?? 0}
              title={day?.label}
              className={`aspect-square rounded-[3px] ${LEVEL_CLASS[day?.level ?? 0]} ${date === today ? 'ring-[1.5px] ring-primary' : 'ring-1 ring-inset ring-border'}`}
            />
          );
        }),
      ])}
    </div>
  );
}
