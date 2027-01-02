// Rules of the trainings (P2-M30), pure and tested.
import { addDays } from '../../lib/dates';
import { TRAINING_KINDS, type Rating, type TrainingKind, type TrainingLog } from '../../lib/schemas';
import { formatMinutes, toMinutes } from '../../lib/time';
import { slotOccurrences, type OccurrenceContext } from '../schedule/schedule';
import { TRAINING_KIND_LABELS } from '../habits/labels';

const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** « Gym » is gymnastics, « Salle » the gym: the words of the timetable tell which one is planned. */
export function kindOfSlot(label: string): TrainingKind {
  const text = fold(label);
  if (/salle|muscu/.test(text)) return 'salle';
  return /\bgym/.test(text) ? 'gym' : 'autre';
}

/** The kinds of sport planned on a day, in its order. */
export function plannedKinds(date: string, ctx: OccurrenceContext): TrainingKind[] {
  const slots = slotOccurrences(date, ctx).filter((o) => o.slot.kind === 'sport');
  slots.sort((a, b) => toMinutes(a.slot.start) - toMinutes(b.slot.start));
  return [...new Set(slots.map((o) => kindOfSlot(o.slot.label)))];
}

/** Duration and intensity of the last training of the same kind before this one: shown, never saved by themselves. */
export function lastOfKind(logs: readonly TrainingLog[], log: Pick<TrainingLog, 'id' | 'date' | 'kind'>): { durationMin?: number; intensity?: Rating } {
  const before = logs.filter((l) => l.kind === log.kind && l.id !== log.id && l.date <= log.date && (l.durationMin || l.intensity));
  const last = before.reduce<TrainingLog | undefined>((best, l) => (!best || l.date > best.date ? l : best), undefined);
  return { durationMin: last?.durationMin, intensity: last?.intensity };
}

export const kindLabel = ({ kind, label }: Pick<TrainingLog, 'kind' | 'label'>) => label ?? TRAINING_KIND_LABELS[kind];

/** « Gym · 2 h ». */
export const trainingLabel = (log: TrainingLog) => [kindLabel(log), log.durationMin && formatMinutes(log.durationMin)].filter(Boolean).join(' · ');

/** The trainings of the last days, newest first. */
export function recentTrainings(logs: readonly TrainingLog[], today: string, days = 30): TrainingLog[] {
  const from = addDays(today, -days + 1);
  return logs
    .filter((log) => log.date >= from)
    .sort((a, b) => b.date.localeCompare(a.date) || TRAINING_KINDS.indexOf(a.kind) - TRAINING_KINDS.indexOf(b.kind) || a.id.localeCompare(b.id));
}
