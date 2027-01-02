import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router';
import { Plus, Sprout } from 'lucide-react';
import { Card } from '../../ui/Card';
import { habitRoot } from '../../store/lifeOperations';
import { scoreLabel, type DayScore } from '../habits/habits';
import { HabitTile } from '../habits/HabitTile';
import type { LifeDialog } from '../habits/LifeDialogs';
import { StarterHabits } from '../habits/StarterHabits';
import { useHabitActions } from '../habits/useHabitActions';
import { bodyClass, CardLink, CardTitle } from './cardParts';

const tiles = 'grid grid-cols-2 gap-2 sm:grid-cols-5 lg:grid-cols-4 xl:grid-cols-5';
const MAX_TILES = 10;

type Props = { date: string; score: DayScore; /** Some habits exist. */ started: boolean; open: (dialog: LifeDialog) => void; className?: string };

/** Habits of the day, in the order of the day. Beyond ten, those still to do come first and the rest is one tap away. */
export function HabitsCard({ date, score, started, open, className = '' }: Props) {
  const navigate = useNavigate();
  const actions = useHabitActions(date, open);
  const { items } = score;
  const ids = items.map((item) => item.habit.id).join(' ');
  // Chosen once for the day: a card does not jump away when it is checked.
  const shownIds = useMemo(() => {
    if (items.length <= MAX_TILES) return null;
    const first = [...items].sort((a, b) => Number(a.done || a.skipped) - Number(b.done || b.skipped)).slice(0, MAX_TILES - 1);
    return new Set(first.map((item) => item.habit.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, ids]);
  const shown = shownIds ? items.filter((item) => shownIds.has(item.habit.id)) : items;

  return (
    <Card flush aria-labelledby="habits-title" id="habitudes-du-jour" className={`flex scroll-mt-4 flex-col ${bodyClass} ${className}`}>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <CardTitle id="habits-title" icon={Sprout}>
            Habitudes
          </CardTitle>
        </div>
        {started && (
          <>
            <span aria-hidden="true" className="text-sm font-semibold tabular-nums text-muted">
              {items.length > 0 && scoreLabel(score)}
            </span>
            <button
              type="button"
              aria-label="Ajouter une habitude"
              aria-haspopup="dialog"
              onClick={() => open({ kind: 'habit' })}
              className="relative -my-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-muted after:absolute after:-inset-1.5 hover:bg-surface-sunken hover:text-text"
            >
              <Plus size={18} aria-hidden="true" />
            </button>
          </>
        )}
        <CardLink to="/habitudes" label="Ouvrir Habitudes" />
      </div>
      <p className="sr-only" aria-live="polite">
        {items.length > 0 && scoreLabel(score)}
      </p>
      <div className="mt-3 flex min-h-[180px] flex-1 flex-col">
        {!started ? (
          <StarterHabits className={tiles} />
        ) : items.length === 0 ? (
          <p className="m-auto text-sm text-muted">Pas d’habitudes aujourd’hui.</p>
        ) : (
          <div className={tiles}>
            {shown.map((item) => (
              <HabitTile
                key={item.habit.id}
                item={item}
                opens={actions.opens(item)}
                onPress={() => actions.press(item)}
                onSkip={() => actions.skip(item)}
                onEdit={() => open({ kind: 'habit', habit: item.habit })}
                onHistory={() => navigate(`/habitudes#historique-${encodeURIComponent(habitRoot(item.habit.id))}`)}
              />
            ))}
            {shownIds && (
              <Link to="/habitudes" className="fx-lift flex h-[84px] items-center justify-center rounded-control border border-border p-2 text-center text-sm font-semibold text-primary">
                Tout voir ({items.length})
              </Link>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
