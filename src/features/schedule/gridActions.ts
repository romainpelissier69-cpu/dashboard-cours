// Actions triggered from the interactive grid. Each one goes through the store (so it can be undone)
// and confirms itself with a message offering « Annuler ».
import { newId } from '../../lib/ids';
import { useAppStore } from '../../store/useAppStore';
import { showToast } from '../../ui/toast';
import { duplicateBusySlot, duplicateManualBlock, WEEKDAY_LABELS, type DayItemRef } from './schedule';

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
      return s.fiches.find((f) => f.id === task?.ficheId)?.title ?? 'Séance';
    }
  }
}

export function removeItem(ref: DayItemRef): void {
  const s = useAppStore.getState();
  const name = itemName(ref);
  if (ref.type === 'busy') s.deleteBusySlot(ref.id);
  else if (ref.type === 'block') s.deleteManualBlock(ref.id);
  else if (ref.type === 'deadline') s.deleteDeadline(ref.id);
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
