import { useState } from 'react';
import { weekdayOf } from '../../lib/dates';
import type { EventCategory } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { BusySlotForm } from './BusySlotForm';
import { confirmAdded } from './gridActions';
import { ManualBlockForm } from './ManualBlockForm';
import { creationTimes } from './schedule';
import { EventForm } from '../agenda/EventForm';
import { saveEvent } from '../agenda/eventActions';

export type CreateKind = 'event' | 'block' | 'busy';

const CHOICES: { kind: CreateKind; label: string; hint: string }[] = [
  { kind: 'event', label: 'Événement', hint: 'agenda' },
  { kind: 'block', label: 'Indisponibilité', hint: 'ce jour seulement' },
  { kind: 'busy', label: 'Créneau fixe', hint: 'chaque semaine' },
];

type Props = { date: string; startMinute: number; onClose: () => void; initialKind?: CreateKind; eventCategory?: EventCategory };

/** Content of the window opened by a click on an empty spot of the grid. */
export function CreateEditor({ date, startMinute, onClose, initialKind = 'block', eventCategory }: Props) {
  const [kind, setKind] = useState<CreateKind>(initialKind);
  const subjects = useAppStore((s) => s.subjects);
  const upsertBusySlots = useAppStore((s) => s.upsertBusySlots);
  const upsertManualBlock = useAppStore((s) => s.upsertManualBlock);
  const times = creationTimes(startMinute);

  return (
    <>
      <div role="radiogroup" aria-label="Type d’élément" className="mb-4 grid gap-2 min-[400px]:grid-cols-3">
        {CHOICES.map((choice) => (
          <button
            key={choice.kind}
            type="button"
            role="radio"
            aria-checked={kind === choice.kind}
            onClick={() => setKind(choice.kind)}
            className={`rounded-control border px-2.5 py-2 text-left text-sm ${
              kind === choice.kind ? 'border-primary bg-primary-soft text-primary' : 'border-border text-muted hover:text-text'
            }`}
          >
            <span className="block font-medium">{choice.label}</span>
            <span className="block text-xs">{choice.hint}</span>
          </button>
        ))}
      </div>
      {kind === 'event' && (
        <EventForm
          defaults={{ date, ...times, ...(eventCategory ? { category: eventCategory } : {}) }}
          subjects={subjects}
          onSubmit={(event) => {
            saveEvent(event);
            onClose();
          }}
          onCancel={onClose}
        />
      )}
      {kind === 'block' && (
        <ManualBlockForm
          defaults={{ date, ...times }}
          onSubmit={(block) => {
            upsertManualBlock(block);
            confirmAdded(block.label);
            onClose();
          }}
          onCancel={onClose}
        />
      )}
      {kind === 'busy' && (
        <BusySlotForm
          defaults={{ weekday: weekdayOf(date), ...times, kind: 'autre' }}
          subjects={subjects}
          onSubmit={(slots) => {
            upsertBusySlots(slots);
            confirmAdded(slots[0]?.label ?? 'Créneau');
            onClose();
          }}
          onCancel={onClose}
        />
      )}
    </>
  );
}
