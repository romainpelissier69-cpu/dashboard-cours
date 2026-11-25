// Actions triggered from the interactive grid. Each one goes through the store (so it can be undone)
// and confirms itself with a message offering « Annuler ».
import { addDays, daysBetween, formatShortDate, weekdayOf } from '../../lib/dates';
import { newId } from '../../lib/ids';
import {
  clearSlotException,
  deleteEvent,
  upsertEvent,
  moveRevisionTask,
  moveSlotOnce,
  skipSlotOnce,
  unpinRevisionTask,
  upsertBusySlots,
} from '../../store/operations';
import { useAppStore } from '../../store/useAppStore';
import { showToast } from '../../ui/toast';
import { duplicateBusySlot, duplicateManualBlock, WEEKDAY_LABELS, type DayItemRef } from './schedule';
import { revisionTarget } from '../chapters/chapters';

const undoAction = { label: 'Annuler', run: () => useAppStore.getState().undo() };

/** Human name of the item behind a grid reference. */
export function itemName(ref: DayItemRef): string {
  const s = useAppStore.getState();
  switch (ref.type) {
    case 'busy':
      return s.busySlots.find((x) => x.id === ref.id)?.label ?? 'Créneau';
    case 'block':
      return s.manualBlocks.find((x) => x.id === ref.id)?.label ?? 'Indisponibilité';
    case 'deadline':
      return s.deadlines.find((x) => x.id === ref.id)?.title ?? 'Échéance';
    case 'task': {
      const task = s.revisionTasks.find((x) => x.id === ref.id);
      if (!task) return 'Séance';
      return (
        revisionTarget(task, new Map(s.fiches.map((f) => [f.id, f])), new Map(s.chapters.map((c) => [c.id, c])))?.title ??
        'Séance'
      );
    }
    case 'event':
      return s.events.find((x) => x.id === ref.id)?.title ?? 'Événement';
  }
}

export function removeItem(ref: DayItemRef): void {
  const s = useAppStore.getState();
  const name = itemName(ref);
  if (ref.type === 'busy') s.deleteBusySlot(ref.id);
  else if (ref.type === 'block') s.deleteManualBlock(ref.id);
  else if (ref.type === 'deadline') s.deleteDeadline(ref.id);
  else if (ref.type === 'event') s.update((d) => deleteEvent(d, ref.id));
  else return;
  showToast(`Supprimé : « ${name} »`, undoAction);
}

export function duplicateItem(ref: DayItemRef): void {
  const s = useAppStore.getState();
  if (ref.type === 'busy') {
    const slot = s.busySlots.find((x) => x.id === ref.id);
    if (!slot) return;
    const copy = duplicateBusySlot(slot, newId(slot.label));
    s.upsertBusySlots([copy]);
    showToast(`« ${slot.label} » copié sur le ${WEEKDAY_LABELS[copy.weekday].toLowerCase()}`, undoAction);
  } else if (ref.type === 'block') {
    const block = s.manualBlocks.find((x) => x.id === ref.id);
    if (!block) return;
    s.upsertManualBlock(duplicateManualBlock(block, newId(block.label)));
    showToast(`« ${block.label} » copié sur le jour suivant`, undoAction);
  } else if (ref.type === 'event') {
    const event = s.events.find((x) => x.id === ref.id);
    if (!event) return;
    s.update((d) => upsertEvent(d, { ...event, id: newId(event.title), date: addDays(event.date, 1) }));
    showToast(`« ${event.title} » copié sur le jour suivant`, undoAction);
  }
}

export function toggleTaskDone(taskId: string): void {
  const s = useAppStore.getState();
  const task = s.revisionTasks.find((t) => t.id === taskId);
  if (!task) return;
  s.setTaskDone(taskId, !task.done);
  showToast(task.done ? 'Séance marquée à faire' : 'Séance marquée faite', undoAction);
}

/** Message shown after an item has been added from the grid. */
export function confirmAdded(label: string): void {
  showToast(`Ajouté : « ${label} »`, undoAction);
}

/** New place of a grid item. */
export type MoveTarget = { date: string; start: string; end: string };

/**
 * Moves a revision task by hand (it becomes pinned), a one-off block or an event. `from` is the date of the
 * moved occurrence (a recurring event shifts all its dates by the same number of days).
 * Weekly slots go through {@link moveSlot}.
 */
export function moveItem(ref: DayItemRef, target: MoveTarget, from?: string): void {
  const s = useAppStore.getState();
  if (ref.type === 'event') {
    const event = s.events.find((x) => x.id === ref.id);
    if (!event) return;
    const shift = from ? daysBetween(from, target.date) : 0;
    const date = event.recurrence ? addDays(event.date, shift) : target.date;
    s.update((d) => upsertEvent(d, { ...event, date, start: target.start, end: target.end }));
    showToast(`« ${event.title} » déplacé${event.recurrence ? ' (toutes ses dates)' : ''}`, undoAction);
    return;
  }
  if (ref.type === 'task') {
    s.update((d) => moveRevisionTask(d, ref.id, target.date, target.start, target.end));
    showToast(`Séance déplacée au ${formatShortDate(target.date)} ${target.start} et épinglée`, undoAction);
  } else if (ref.type === 'block') {
    const block = s.manualBlocks.find((x) => x.id === ref.id);
    if (!block) return;
    s.upsertManualBlock({ ...block, ...target });
    showToast(`« ${block.label || 'Indisponibilité'} » déplacé au ${formatShortDate(target.date)} ${target.start}`, undoAction);
  }
}

/** Moves one occurrence (`once`) or every occurrence of a weekly slot. `date` is the moved occurrence. */
export function moveSlot(slotId: string, date: string, target: MoveTarget, scope: 'once' | 'always'): void {
  const s = useAppStore.getState();
  const slot = s.busySlots.find((x) => x.id === slotId);
  if (!slot) return;
  if (scope === 'once') {
    s.update((d) => moveSlotOnce(d, slotId, date, target, { exception: newId('exception'), block: newId(slot.label) }));
    showToast(`« ${slot.label} » déplacé pour cette fois seulement`, undoAction);
  } else {
    s.update((d) =>
      clearSlotException(
        upsertBusySlots(d, [{ ...slot, weekday: weekdayOf(target.date), start: target.start, end: target.end }]),
        slotId,
        date,
      ),
    );
    showToast(`« ${slot.label} » déplacé toutes les semaines`, undoAction);
  }
}

/** Removes one occurrence of a weekly slot (« cette fois seulement »). */
export function skipSlot(slotId: string, date: string): void {
  const s = useAppStore.getState();
  const name = itemName({ type: 'busy', id: slotId });
  s.update((d) => skipSlotOnce(d, slotId, date, newId('exception')));
  showToast(`« ${name} » retiré le ${formatShortDate(date)} seulement`, undoAction);
}

/** Puts an occurrence back at its usual hours. */
export function restoreSlot(slotId: string, date: string): void {
  const s = useAppStore.getState();
  s.update((d) => clearSlotException(d, slotId, date));
  showToast('Horaire habituel rétabli', undoAction);
}

/** Lets the planner place a pinned task again at the next generation. */
export function unpinTask(taskId: string): void {
  useAppStore.getState().update((d) => unpinRevisionTask(d, taskId));
  showToast('Séance libérée : le planificateur pourra la déplacer', undoAction);
}
