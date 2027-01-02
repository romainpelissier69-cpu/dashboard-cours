import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { cascadeVariants } from '../../ui/motion';
import { APP_NAME } from '../../ui/PageHeader';
import { addDays } from '../../lib/dates';
import { useDevicePrefs } from '../../lib/devicePrefs';
import { lifeDay, lifeMinutes } from '../../lib/lifeDay';
import { useOpening } from '../../lib/opening';
import { useAppStore } from '../../store/useAppStore';
import { markHabit } from '../habits/habitActions';
import { canGoToBed, dayScore, MORNING_END_MIN, occurrenceContext, openNight } from '../habits/habits';
import { LifeDialogs, type LifeDialog } from '../habits/LifeDialogs';
import { useLife } from '../habits/useLife';
import { plannedKinds } from '../sport/training';
import { cancelNight, goToBed, wakeUp } from '../tracking/nightActions';
import { sleepStats } from '../tracking/tracking';
import { Banner } from './Banner';
import { FillBar } from './FillBar';
import { HabitsCard } from './HabitsCard';
import { RhythmCard } from './RhythmCard';
import { RoomsCard } from './RoomsCard';
import { ScreenCard } from './ScreenCard';
import { SleepCard } from './SleepCard';
import { SportCard } from './SportCard';
import { todayList, type TodayAction } from './today';
import { TreeCard } from './TreeCard';
import { useNow } from './useNow';

/**
 * Aujourd'hui (V4): the day of a whole life, on one screen. The order and the sizes come from a picture chosen by
 * Romain (docs/prompts-et-consignes/34-v4-reference.md, §4): nothing is moved nor added here. The courses are
 * behind « Focus cours ».
 */
export function TodayPage() {
  const subjects = useAppStore((s) => s.subjects);
  const { data, index } = useLife();
  const now = useNow();
  const today = lifeDay(now);
  const leftEmpty = useDevicePrefs((s) => s.leftEmpty);
  const setLeftEmpty = useDevicePrefs((s) => s.setLeftEmpty);
  const [dialog, setDialog] = useState<LifeDialog>();
  const items = useMemo(() => todayList({ ...data, subjects }, now, leftEmpty, index), [data, subjects, now, leftEmpty, index]);
  const score = dayScore(index, today, now);
  // Behind the opening animation the cards wait, and come one after the other once the banner is in place.
  const opening = useOpening((state) => state.phase);
  const [greeted] = useState(opening !== 'done');
  const cascade = greeted ? { initial: 'hidden', animate: opening === 'done' || opening === 'leave' ? 'show' : 'hidden' } : {};

  useEffect(() => {
    document.title = `Aujourd’hui · ${APP_NAME}`;
  }, []);

  const night = index.nights.get(today);
  const open = openNight(data, now);
  const minutes = lifeMinutes(now);
  const offer = canGoToBed(now) ? (open ? 'asleep' : 'bed') : !night && minutes < MORNING_END_MIN ? 'wake' : null;
  const goal = score.items.find((item) => item.habit.auto === 'ecran')?.habit.target;

  function wake() {
    const result = wakeUp();
    if (result === 'ask-bedtime') setDialog({ kind: 'night', question: 'bedtime' });
    if (result === 'ask-wake') setDialog({ kind: 'night', question: 'wake' });
    if (result === 'correct') setDialog({ kind: 'sleep', date: today });
  }

  function run(action: Exclude<TodayAction, { kind: 'link' }>) {
    if (action.kind === 'wake') return wake();
    if (action.kind === 'bed') return goToBed();
    if (action.kind === 'check') return markHabit(today, action.habitId, 'done');
    if (action.kind === 'habits') {
      const card = document.getElementById('habitudes-du-jour');
      card?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
      card?.querySelector<HTMLElement>('[aria-pressed="false"]')?.focus({ preventScroll: true });
      return;
    }
    const yesterday = addDays(today, -1);
    if (action.dialog === 'wake-time') return setDialog({ kind: 'night', question: 'wake' });
    if (action.dialog === 'screen-yesterday') return setDialog({ kind: 'screen', date: yesterday, onLeaveEmpty: () => setLeftEmpty(yesterday) });
    setDialog({ kind: action.dialog, date: today });
  }

  return (
    <div data-page-box className="mx-auto flex max-w-[1440px] flex-col gap-3 sm:gap-4">
      <Banner
        now={now}
        covered={opening === 'hold' || opening === 'shrink'}
        progress={score.total > 0 || score.done > 0 ? { done: score.done, total: score.total, complete: score.state === 'complet' } : undefined}
      />
      <motion.div variants={cascadeVariants} {...cascade} className="flex flex-col gap-3 sm:gap-4">
        <FillBar items={items} onAction={run} />
        <div className="grid grid-cols-2 items-stretch gap-3 sm:gap-4 lg:grid-cols-[2fr_1fr_1fr] xl:grid-cols-[3fr_1fr_1fr]">
          <HabitsCard date={today} score={score} started={data.habits.length > 0} open={setDialog} className="col-span-2 lg:col-span-1" />
          <div className="flex min-w-0 flex-col gap-3 sm:gap-4">
            <ScreenCard log={index.screens.get(today)} goal={typeof goal === 'number' ? goal : undefined} onOpen={() => setDialog({ kind: 'screen', date: today })} />
            <SportCard
              logs={data.trainingLogs.filter((log) => log.date === today)}
              planned={plannedKinds(today, occurrenceContext(data)).length > 0}
              onOpen={() => setDialog({ kind: 'training', date: today })}
            />
          </div>
          <SleepCard
            log={night}
            averageMin={sleepStats(data.sleepLogs, today, 7).averageMin}
            offer={offer}
            bedtime={open?.bedtime}
            onOpen={() => setDialog({ kind: 'sleep', date: today })}
            onBed={() => goToBed()}
            onWake={wake}
            onCancelNight={cancelNight}
            onMoveBedtime={() => setDialog({ kind: 'night', question: 'move' })}
          />
        </div>
        <div className="grid items-stretch gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 [&>*]:min-h-[248px] [&>*]:min-w-0">
          <TreeCard />
          <RhythmCard index={index} now={now} />
          <RoomsCard className="sm:col-span-2 lg:col-span-1" />
        </div>
      </motion.div>
      <LifeDialogs dialog={dialog} onClose={() => setDialog(undefined)} />
    </div>
  );
}
