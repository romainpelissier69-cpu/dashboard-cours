// What Aujourd'hui says and proposes (V4), without React nor clock: `now` is always given.
import { GraduationCap, Moon, NotebookPen, Smartphone, type LucideIcon } from 'lucide-react';
import { todayLocal } from '../../lib/dates';
import { greetingFor } from '../../lib/stats';
import type { AppData } from '../../store/data';
import { slotOccurrences } from '../schedule/schedule';

/** « Bonsoir, Léa. », or « Bonsoir. » without a name. */
export function greeting(now: Date, firstName: string | null): string {
  const hello = greetingFor(now.getHours());
  return firstName ? `${hello}, ${firstName}.` : `${hello}.`;
}

export type TodayAction = { kind: 'dialog'; dialog: 'sleep' | 'screen' } | { kind: 'link'; to: string };

export type TodayItem = {
  id: 'installer' | 'sommeil' | 'ecran' | 'bilan';
  label: string;
  icon: LucideIcon;
  done: boolean;
  action: TodayAction;
};

/** From this hour on, the evening review is worth proposing. */
export const REVIEW_FROM_HOUR = 17;

type TodayData = Pick<AppData, 'subjects' | 'sleepLogs' | 'screenTimeLogs' | 'journal' | 'busySlots' | 'slotExceptions' | 'holidays' | 'settings'>;

function hasClasses(data: TodayData, date: string): boolean {
  const { referenceEvenWeek, parityByWeekNumber } = data.settings;
  const slots = data.busySlots.filter((slot) => slot.kind === 'cours');
  return slotOccurrences(date, { busySlots: slots, slotExceptions: data.slotExceptions, holidays: data.holidays, referenceEvenWeek, parityByWeekNumber }).length > 0;
}

/** The things to fill in today, in the order of the day. M30 adds the habits here. */
export function todayList(data: TodayData, now: Date): TodayItem[] {
  const today = todayLocal(now);
  const items: TodayItem[] = [];
  if (data.subjects.length === 0) {
    items.push({ id: 'installer', label: 'Installer tes cours', icon: GraduationCap, done: false, action: { kind: 'link', to: '/cours' } });
  }
  if (data.settings.cycleTracking) {
    const slept = data.sleepLogs.some((log) => log.date === today);
    const screen = data.screenTimeLogs.some((log) => log.date === today);
    items.push({ id: 'sommeil', label: 'Sommeil', icon: Moon, done: slept, action: { kind: 'dialog', dialog: 'sleep' } });
    items.push({ id: 'ecran', label: 'Écran', icon: Smartphone, done: screen, action: { kind: 'dialog', dialog: 'screen' } });
  }
  if (now.getHours() >= REVIEW_FROM_HOUR && hasClasses(data, today)) {
    const written = data.journal.some((entry) => entry.date === today && entry.text.trim() !== '');
    items.push({ id: 'bilan', label: 'Bilan du soir', icon: NotebookPen, done: written, action: { kind: 'link', to: '/agenda?vue=jour#bilan-du-soir' } });
  }
  return items;
}
