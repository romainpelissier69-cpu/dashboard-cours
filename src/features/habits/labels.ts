// Words of daily life (P2-M30), in one place.
import type { HabitMoment, Rating, TrainingKind } from '../../lib/schemas';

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
