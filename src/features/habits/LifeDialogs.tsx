// The dialogs of daily life (P2-M30), shared by Aujourd'hui and the Habitudes tab. Each one is loaded when it opens.
import { lazy, Suspense } from 'react';
import type { Habit, TrainingLog } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import type { NightQuestionKind } from '../tracking/NightQuestion';
import { NightScreen } from '../tracking/NightScreen';

export type LifeDialog =
  /** `date`: the wake-up day. */
  | { kind: 'sleep'; date: string }
  | { kind: 'screen'; date: string; onLeaveEmpty?: () => void }
  | { kind: 'training'; date: string; log?: TrainingLog }
  | { kind: 'mood'; date: string }
  | { kind: 'night'; question: NightQuestionKind }
  | { kind: 'habit'; habit?: Habit };

const SleepDialog = lazy(() => import('../tracking/SleepDialog').then((module) => ({ default: module.SleepDialog })));
const ScreenDialog = lazy(() => import('../tracking/ScreenDialog').then((module) => ({ default: module.ScreenDialog })));
const NightQuestion = lazy(() => import('../tracking/NightQuestion').then((module) => ({ default: module.NightQuestion })));
const TrainingDialog = lazy(() => import('../sport/TrainingDialog').then((module) => ({ default: module.TrainingDialog })));
const MoodDialog = lazy(() => import('../mood/MoodDialog').then((module) => ({ default: module.MoodDialog })));
const HabitForm = lazy(() => import('./HabitForm').then((module) => ({ default: module.HabitForm })));

function Dialog({ dialog, onClose }: { dialog: LifeDialog; onClose: () => void }) {
  const state = useAppStore.getState();
  switch (dialog.kind) {
    case 'sleep':
      return <SleepDialog log={state.sleepLogs.find((log) => log.date === dialog.date)} defaultDate={dialog.date} onClose={onClose} />;
    case 'screen':
      return (
        <ScreenDialog
          log={state.screenTimeLogs.find((log) => log.date === dialog.date)}
          defaultDate={dialog.date}
          onLeaveEmpty={
            dialog.onLeaveEmpty &&
            (() => {
              dialog.onLeaveEmpty?.();
              onClose();
            })
          }
          onClose={onClose}
        />
      );
    case 'training':
      return <TrainingDialog date={dialog.date} log={dialog.log} onClose={onClose} />;
    case 'mood':
      return <MoodDialog date={dialog.date} onClose={onClose} />;
    case 'night':
      return <NightQuestion kind={dialog.question} onClose={onClose} />;
    case 'habit':
      return <HabitForm habit={dialog.habit} onClose={onClose} />;
  }
}

export function LifeDialogs({ dialog, onClose }: { dialog: LifeDialog | undefined; onClose: () => void }) {
  return (
    <>
      <Suspense fallback={null}>{dialog && <Dialog dialog={dialog} onClose={onClose} />}</Suspense>
      <NightScreen />
    </>
  );
}
