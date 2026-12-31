// What the course agenda shows (V4): the same data as the Agenda, without the rest of life.
import type { BusySlot, CalendarEvent, ManualBlock } from '../../lib/schemas';

type LifeData = { busySlots: BusySlot[]; manualBlocks: ManualBlock[]; events: CalendarEvent[] };

/** Classes among the weekly slots and homework among the events; no sport, unavailability nor appointment. */
export function courseOnly<T extends LifeData>(data: T): T {
  return {
    ...data,
    busySlots: data.busySlots.filter((slot) => slot.kind === 'cours'),
    manualBlocks: [],
    events: data.events.filter((event) => event.category === 'devoir'),
  };
}
