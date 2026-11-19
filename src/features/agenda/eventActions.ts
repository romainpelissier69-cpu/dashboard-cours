// Agenda actions: each one goes through the store (so it can be undone) and confirms itself with a message.
import { deleteEvent, setEventDone, upsertEvent } from '../../store/operations';
import { useAppStore } from '../../store/useAppStore';
import { showToast } from '../../ui/toast';
import type { CalendarEvent } from '../../lib/schemas';

const undoAction = { label: 'Annuler', run: () => useAppStore.getState().undo() };

export function saveEvent(event: CalendarEvent): void {
  const s = useAppStore.getState();
  const isNew = !s.events.some((e) => e.id === event.id);
  s.update((d) => upsertEvent(d, event));
  showToast(isNew ? `Ajouté : « ${event.title} »` : `Modifié : « ${event.title} »`, undoAction);
}

export function removeEvent(eventId: string): void {
  const s = useAppStore.getState();
  const event = s.events.find((e) => e.id === eventId);
  if (!event) return;
  s.update((d) => deleteEvent(d, eventId));
  showToast(`Supprimé : « ${event.title} »`, undoAction);
}

export function toggleEventDone(eventId: string): void {
  const s = useAppStore.getState();
  const event = s.events.find((e) => e.id === eventId);
  if (!event) return;
  s.update((d) => setEventDone(d, eventId, !event.done));
  showToast(event.done ? `« ${event.title} » à faire` : `« ${event.title} » fait`, undoAction);
}
