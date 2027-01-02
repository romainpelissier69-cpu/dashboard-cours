import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { PageHeader } from '../../ui/PageHeader';
import { addDays, formatWeekdayDate } from '../../lib/dates';
import { lifeDay } from '../../lib/lifeDay';
import { dateSchema, HABIT_MOMENTS, type Habit } from '../../lib/schemas';
import { capitalizeFirst } from '../../lib/text';
import { habitRoot } from '../../store/lifeOperations';
import { useNow } from '../today/useNow';
import { DayQuantities } from './DayQuantities';
import { checkAll } from './habitActions';
import { HabitHistoryList } from './HabitHistoryList';
import { dayScore, scoreLabel, type HabitItem } from './habits';
import { HabitTile } from './HabitTile';
import { HABIT_MOMENT_LABELS } from './labels';
import { LifeDialogs, type LifeDialog } from './LifeDialogs';
import { ManageHabits } from './ManageHabits';
import { RhythmPanel } from './RhythmPanel';
import { StarterHabits } from './StarterHabits';
import { useHabitActions } from './useHabitActions';
import { useLife } from './useLife';

const tiles = 'grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5';

/** Habitudes (P2-M30): a day and its habits by moment, the past to fill in, the history and the list itself. */
export function HabitsPage() {
  const { data, index } = useLife();
  const now = useNow();
  const today = lifeDay(now);
  const [params, setParams] = useSearchParams();
  const asked = dateSchema.safeParse(params.get('jour'));
  const date = asked.success && asked.data < today ? asked.data : today;
  const [dialog, setDialog] = useState<LifeDialog>();
  const actions = useHabitActions(date, setDialog);
  const score = dayScore(index, date, now);
  const history = useRef<HTMLDivElement>(null);
  const [shownHistory, setShownHistory] = useState<string>();
  const { hash } = useLocation();
  const groups = useMemo(
    () => HABIT_MOMENTS.map((moment) => ({ moment, items: score.items.filter((item) => item.habit.moment === moment) })).filter((group) => group.items.length > 0),
    [score.items],
  );

  const go = (next: string) => setParams(next >= today ? {} : { jour: next }, { replace: true });
  const edit = (habit?: Habit) => setDialog({ kind: 'habit', habit });
  const showHistory = (id: string) => {
    setShownHistory(habitRoot(id));
    history.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  };
  // « Voir l'historique » of Aujourd'hui.
  useEffect(() => {
    if (!hash.startsWith('#historique-')) return;
    setShownHistory(decodeURIComponent(hash.slice('#historique-'.length)));
    history.current?.scrollIntoView?.({ block: 'start' });
  }, [hash]);

  const arrow = 'flex h-11 w-11 items-center justify-center rounded-control text-muted hover:bg-surface-sunken hover:text-text disabled:opacity-30 disabled:hover:bg-transparent';
  const dayName = capitalizeFirst(formatWeekdayDate(date));
  const add = (
    <Button variant={data.habits.length ? 'secondary' : 'ghost'} className="min-h-[44px]" onClick={() => edit()}>
      <Plus size={16} aria-hidden="true" /> Ajouter
    </Button>
  );

  return (
    <>
      <PageHeader title="Habitudes" subtitle="Ta journée, à cocher en un appui. Un jour oublié se complète ici." actions={add} />
      <div className="flex flex-col gap-4">
        <Card aria-labelledby="habits-day-title">
          <div className="-mx-2 -mt-2 flex items-center gap-1">
            <button type="button" aria-label="Jour précédent" className={arrow} onClick={() => go(addDays(date, -1))}>
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <div className="min-w-0 flex-1 text-center">
              <h2 id="habits-day-title" className="truncate text-heading text-brand" aria-live="polite">
                {dayName}
              </h2>
              {score.items.length > 0 && (
                <p className="text-caption tabular-nums text-muted" aria-live="polite">
                  {score.state === 'complet' ? `Journée complète, ${scoreLabel(score)}` : scoreLabel(score)}
                </p>
              )}
            </div>
            <button type="button" aria-label="Jour suivant" className={arrow} disabled={date >= today} onClick={() => go(addDays(date, 1))}>
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </div>
          {date !== today && (
            <div className="-mb-3 flex justify-center">
              <Button variant="ghost" className="min-h-[44px] px-3" onClick={() => go(today)}>
                Revenir à aujourd’hui
              </Button>
            </div>
          )}
          {data.habits.length === 0 ? (
            <div className="mt-4">
              <StarterHabits className={tiles} />
            </div>
          ) : groups.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">Pas d’habitudes ce jour-là.</p>
          ) : (
            groups.map(({ moment, items }) => (
              <section key={moment} aria-labelledby={`moment-${moment}`} className="mt-4">
                <div className="flex min-h-[44px] items-center justify-between gap-2">
                  <h3 id={`moment-${moment}`} className="text-sm font-semibold text-text">
                    {HABIT_MOMENT_LABELS[moment]}
                  </h3>
                  <CheckAll date={date} items={items} moment={HABIT_MOMENT_LABELS[moment]} />
                </div>
                <div className={tiles}>
                  {items.map((item) => (
                    <HabitTile
                      key={item.habit.id}
                      item={item}
                      showMenu
                      opens={actions.opens(item)}
                      onPress={() => actions.press(item)}
                      onSkip={() => actions.skip(item)}
                      onEdit={() => edit(item.habit)}
                      onHistory={() => showHistory(item.habit.id)}
                    />
                  ))}
                </div>
              </section>
            ))
          )}
        </Card>
        <DayQuantities data={data} date={date} today={today} now={now} open={setDialog} />
        <div ref={history} className="scroll-mt-4">
          <Card aria-labelledby="habits-history-title">
            <h2 id="habits-history-title" className="text-heading text-brand">
              Historique
            </h2>
            <RhythmPanel index={index} now={now} selected={date} large />
            {index.habits.length > 0 && <HabitHistoryList index={index} now={now} shown={shownHistory} />}
          </Card>
        </div>
        {data.habits.length > 0 && <ManageHabits habits={data.habits} today={today} habitDays={data.habitDays} onEdit={edit} />}
      </div>
      <LifeDialogs dialog={dialog} onClose={() => setDialog(undefined)} />
    </>
  );
}

/** « Tout cocher »: the habits checked by hand that count and are still to do. */
function CheckAll({ date, items, moment }: { date: string; items: HabitItem[]; moment: string }) {
  const left = items.filter((item) => !item.done && item.counted && !item.habit.auto).map((item) => item.habit.id);
  if (left.length < 2) return null;
  return (
    <Button variant="ghost" className="-mr-2 min-h-[44px] px-2" aria-label={`Tout cocher, ${moment.toLowerCase()}`} onClick={() => checkAll(date, left)}>
      Tout cocher
    </Button>
  );
}
