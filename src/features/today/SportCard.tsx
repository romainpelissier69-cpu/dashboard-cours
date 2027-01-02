import { Check, Dumbbell } from 'lucide-react';
import type { TrainingLog } from '../../lib/schemas';
import { trainingLabel } from '../sport/training';
import { SmallCard } from './SmallCard';

type Props = { logs: TrainingLog[]; /** A session is in the timetable today. */ planned: boolean; onOpen: () => void };

/** Training of the day: done, to do when one is planned, and rest otherwise. */
export function SportCard({ logs, planned, onOpen }: Props) {
  const done = logs.length > 0;
  const caption = logs.map(trainingLabel).join(', ');
  const word = done ? 'Fait' : planned ? 'À faire' : 'Repos';
  return (
    <SmallCard
      id="sport-card-title"
      icon={Dumbbell}
      title="Sport"
      value={
        done ? (
          <span className="inline-flex items-center gap-1.5">
            {word} <Check size={20} strokeWidth={3} className="text-success" aria-hidden="true" />
          </span>
        ) : (
          word
        )
      }
      caption={caption || undefined}
      onOpen={onOpen}
      openLabel={done ? `Sport, fait, ${caption}, corriger` : `Sport, ${word.toLowerCase()}, ajouter un entraînement`}
    />
  );
}
