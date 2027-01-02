// Words of daily life (P2-M30), in one place.
import type { HabitMoment, Rating, TrainingKind } from '../../lib/schemas';
import { habitRoot } from '../../store/lifeOperations';
import type { HabitItem } from './habits';

export const HABIT_MOMENT_LABELS: Record<HabitMoment, string> = {
  reveil: 'Au réveil',
  journee: 'En journée',
  retour: 'Au retour',
  soir: 'Le soir',
  objectif: 'Objectifs du jour',
};

export const TRAINING_KIND_LABELS: Record<TrainingKind, string> = { gym: 'Gym', salle: 'Salle', autre: 'Autre' };

export const INTENSITY_LABELS: Record<Rating, string> = { 1: 'Très facile', 2: 'Facile', 3: 'Moyen', 4: 'Dur', 5: 'Très dur' };

export const MOOD_LABELS: Record<Rating, string> = { 1: 'Très bas', 2: 'Bas', 3: 'Moyen', 4: 'Bien', 5: 'Très bien' };

/** « Me brosser les dents » exists twice: the moment tells them apart. */
export function habitLabel({ habit, done, skipped }: HabitItem): string {
  return [
    habit.name,
    HABIT_MOMENT_LABELS[habit.moment].toLowerCase(),
    'habitude',
    habit.bonus && 'bonus',
    habit.auto && 'se coche seule',
    skipped ? 'pas aujourd’hui' : done ? 'cochée' : 'à faire',
  ]
    .filter(Boolean)
    .join(', ');
}

/** Flowers drawn in PlantArt.tsx. */
export const FLOWER_COUNT = 3;

/** The same flower for every version of a habit, and on every device. */
export function flowerOf(id: string): number {
  let hash = 0;
  for (const char of habitRoot(id)) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % FLOWER_COUNT;
}
