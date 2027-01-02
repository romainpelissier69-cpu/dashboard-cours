import { useEffect, useMemo, useRef } from 'react';
import { formatWeekdayDate } from '../../lib/dates';
import { habitRoot } from '../../store/lifeOperations';
import { habitHistory, habitsByRoot, type HistoryDay, type LifeIndex } from './habits';
import { HABIT_MOMENT_LABELS } from './labels';

const MARK: Record<HistoryDay['state'], string> = {
  fait: 'h-2 w-2 rounded-full bg-primary',
  vide: 'h-2 w-2 rounded-full border-[1.5px] border-border-strong',
  hors: 'h-[1.5px] w-1.5 bg-border-strong',
};
const WORD: Record<HistoryDay['state'], string> = { fait: 'faite', vide: 'vide', hors: 'ne comptait pas' };

/** One line of the last 30 days per habit: full, empty, or a dash when it did not count. Never a word of reproach. */
export function HabitHistoryList({ index, now, shown }: { index: LifeIndex; now: Date; shown?: string }) {
  const minute = Math.floor(now.getTime() / 60_000);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const lines = useMemo(() => habitsByRoot(index.habits).map((habit) => ({ habit, history: habitHistory(index, habit.id, now) })), [index, minute]);
  const target = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (shown) target.current?.scrollIntoView?.({ block: 'center' });
  }, [shown]);

  return (
    <div className="mt-5 border-t border-border pt-4">
      <h3 className="text-sm font-semibold text-text">Les 30 derniers jours</h3>
      <ul className="mt-2 flex flex-col">
        {lines.map(({ habit, history }) => {
          const root = habitRoot(habit.id);
          const score = `${history.done} sur ${history.total}`;
          return (
            <li
              key={root}
              ref={root === shown ? target : undefined}
              className={`-mx-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-control px-2 py-2 ${root === shown ? 'bg-primary-soft/60' : ''}`}
            >
              <span className="min-w-0 flex-1 basis-40 truncate text-sm text-text" title={habit.name}>
                {habit.name} <span className="text-caption text-muted">{HABIT_MOMENT_LABELS[habit.moment].toLowerCase()}</span>
              </span>
              <span role="img" aria-label={`Faite ${history.done} jours sur ${history.total}`} className="order-last flex h-3 w-full items-center justify-between sm:order-none sm:w-[21rem]">
                {history.days.map((day) => (
                  <span key={day.date} title={`${formatWeekdayDate(day.date)}, ${WORD[day.state]}`} className={MARK[day.state]} />
                ))}
              </span>
              <span className="w-16 shrink-0 text-right text-caption tabular-nums text-muted" aria-hidden="true">
                {history.total > 0 ? score : '—'}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-caption text-muted">Rond plein : faite. Rond vide : pas cochée. Tiret : elle ne comptait pas.</p>
    </div>
  );
}
