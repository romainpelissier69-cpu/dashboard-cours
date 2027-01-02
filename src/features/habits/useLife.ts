import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../store/useAppStore';
import { indexLife, type LifeData, type LifeIndex } from './habits';

/** What daily life is computed from, and its index: made again only when one of these lists changes. */
export function useLife(): { data: LifeData; index: LifeIndex } {
  const data = useAppStore(
    useShallow((s) => ({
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
  const index = useMemo(() => indexLife(data), [data]);
  return { data, index };
}
