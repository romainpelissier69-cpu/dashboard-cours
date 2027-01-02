import { useState, type KeyboardEvent } from 'react';
import { motion } from 'framer-motion';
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
const STEPS: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 };
/** The whole grid is drawn in 0.6 s, one column after the other. */
const DRAW_S = 0.6;
const CELL_S = 0.2;

type Props = {
  days: readonly RhythmDay[];
  today: string;
  weeks?: number;
  /** Chosen day, outlined (Habitudes tab). */
  selected?: string;
  onOpen?: (date: string) => void;
  /** Day under the pointer or the focus, to write its name somewhere. */
  onPoint?: (day: RhythmDay | null) => void;
  className?: string;
};

/**
 * Weeks of seven days, Monday at the top. The days to come are not drawn; today has an outline. One stop of the Tab
 * key for the whole grid: the arrows move inside it.
 */
export function RhythmGrid({ days, today, weeks: count = RHYTHM_WEEKS, selected, onOpen, onPoint, className = 'max-w-[258px]' }: Props) {
  const weeks = rhythmWeeks(today, count);
  const months = monthLabels(weeks);
  const byDate = new Map(days.map((day) => [day.date, day]));
  const [stop, setStop] = useState(selected ?? today);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = STEPS[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const next = addDays(stop, step);
    if (next > today || next < weeks[0]!) return;
    setStop(next);
    event.currentTarget.querySelector<HTMLElement>(`[data-date="${next}"]`)?.focus();
  }

  return (
    <div
      role="group"
      aria-label={`Mes ${count === RHYTHM_WEEKS ? 'douze' : 'vingt-quatre'} dernières semaines, jour par jour`}
      onKeyDown={onKeyDown}
      onPointerLeave={() => onPoint?.(null)}
      className={`mx-auto grid w-full gap-[3px] ${className}`}
      style={{ gridTemplateColumns: `27px repeat(${count}, minmax(0, 1fr))`, gridTemplateRows: `14px repeat(7, auto)`, gridAutoFlow: 'column' }}
    >
      <span aria-hidden="true" />
      {DAY_NAMES.map((name, index) => (
        <span key={index} aria-hidden="true" className="flex items-center text-[0.6875rem] leading-none text-muted">
          {name}
        </span>
      ))}
      {weeks.map((monday, week) => [
        <span key={`${monday}-month`} aria-hidden="true" className={`whitespace-nowrap text-[0.6875rem] leading-none text-muted ${week === count - 1 ? 'justify-self-end' : 'w-0 overflow-visible'}`}>
          {months[week]}
        </span>,
        ...Array.from({ length: 7 }, (_, index) => {
          const date = addDays(monday, index);
          if (date > today) return <span key={date} aria-hidden="true" className="aspect-square" />;
          const day = byDate.get(date);
          const look = `aspect-square rounded-[3px] ${LEVEL_CLASS[day?.level ?? 0]} ${date === (selected ?? today) ? 'ring-[1.5px] ring-primary' : 'ring-1 ring-inset ring-border'}`;
          return (
            <motion.button
              key={date}
              type="button"
              data-date={date}
              data-level={day?.level ?? 0}
              aria-label={day?.label}
              title={day?.label}
              tabIndex={date === stop ? 0 : -1}
              onFocus={() => {
                setStop(date);
                onPoint?.(day ?? null);
              }}
              onBlur={() => onPoint?.(null)}
              onPointerEnter={() => onPoint?.(day ?? null)}
              onClick={() => onOpen?.(date)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: CELL_S, delay: (week / count) * (DRAW_S - CELL_S) }}
              className={`min-w-0 p-0 ${look}`}
            />
          );
        }),
      ])}
    </div>
  );
}
