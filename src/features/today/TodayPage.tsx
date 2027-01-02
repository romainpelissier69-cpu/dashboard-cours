import { lazy, Suspense, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { cascadeVariants } from '../../ui/motion';
import { APP_NAME } from '../../ui/PageHeader';
import { todayLocal } from '../../lib/dates';
import { useOpening } from '../../lib/opening';
import { useAppStore } from '../../store/useAppStore';
import { sleepDuration, sleepStats } from '../tracking/tracking';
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

const SleepDialog = lazy(() => import('../tracking/SleepDialog').then((module) => ({ default: module.SleepDialog })));
const ScreenDialog = lazy(() => import('../tracking/ScreenDialog').then((module) => ({ default: module.ScreenDialog })));

type DialogName = Extract<TodayAction, { kind: 'dialog' }>['dialog'];

/**
 * Aujourd'hui (V4): the day of a whole life, on one screen. The order and the sizes come from a picture chosen by
 * Romain (docs/prompts-et-consignes/34-v4-reference.md, §4): nothing is moved nor added here. The courses are
 * behind « Focus cours ».
 */
export function TodayPage() {
  const data = useAppStore(
    useShallow((s) => ({
      subjects: s.subjects,
      habits: s.habits,
      habitDays: s.habitDays,
      sleepLogs: s.sleepLogs,
      screenTimeLogs: s.screenTimeLogs,
      trainingLogs: s.trainingLogs,
      moodLogs: s.moodLogs,
      journal: s.journal,
      fiches: s.fiches,
      chapters: s.chapters,
      events: s.events,
      busySlots: s.busySlots,
      slotExceptions: s.slotExceptions,
      holidays: s.holidays,
      settings: s.settings,
    })),
  );
  const now = useNow();
  const today = todayLocal(now);
  const enabled = data.settings.cycleTracking === true;
  const [dialog, setDialog] = useState<DialogName>();
  const close = () => setDialog(undefined);
  // Behind the opening animation the cards wait, and come one after the other once the banner is in place.
  const opening = useOpening((state) => state.phase);
  const [greeted] = useState(opening !== 'done');
  const cascade = greeted ? { initial: 'hidden', animate: opening === 'done' || opening === 'leave' ? 'show' : 'hidden' } : {};

  useEffect(() => {
    document.title = `Aujourd’hui · ${APP_NAME}`;
  }, []);

  const night = data.sleepLogs.find((log) => log.date === today);
  const screen = data.screenTimeLogs.find((log) => log.date === today);

  return (
    <div data-page-box className="mx-auto flex max-w-[1440px] flex-col gap-3 sm:gap-4">
      <Banner now={now} covered={opening === 'hold' || opening === 'shrink'} />
      <motion.div variants={cascadeVariants} {...cascade} className="flex flex-col gap-3 sm:gap-4">
        <FillBar items={todayList(data, now).filter((item) => item.action.kind === 'link')} onAction={(action) => action.kind === 'dialog' && setDialog(action.dialog)} />
        <div className="grid grid-cols-2 items-stretch gap-3 sm:gap-4 lg:grid-cols-[2fr_1fr_1fr] xl:grid-cols-[3fr_1fr_1fr]">
          <HabitsCard className="col-span-2 lg:col-span-1" />
          <div className="flex min-w-0 flex-col gap-3 sm:gap-4">
            <ScreenCard minutes={screen?.minutes} enabled={enabled} onOpen={() => setDialog('screen')} />
            <SportCard />
          </div>
          <SleepCard
            minutes={night && sleepDuration(night)}
            averageMin={sleepStats(data.sleepLogs, today, 7).averageMin}
            enabled={enabled}
            onOpen={() => setDialog('sleep')}
          />
        </div>
        <div className="grid items-stretch gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 [&>*]:min-h-[248px] [&>*]:min-w-0">
          <TreeCard />
          <RhythmCard today={today} />
          <RoomsCard className="sm:col-span-2 lg:col-span-1" />
        </div>
      </motion.div>
      <Suspense fallback={null}>
        {dialog === 'sleep' && <SleepDialog log={night} onClose={close} />}
        {dialog === 'screen' && <ScreenDialog log={screen} defaultDate={today} onClose={close} />}
      </Suspense>
    </div>
  );
}
