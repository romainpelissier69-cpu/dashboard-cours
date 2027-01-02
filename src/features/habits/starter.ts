// The ten habits Romain chose (P2-M30, V4 reference §6). Fixed ids, so that two devices create the same ones.
import type { Habit } from '../../lib/schemas';

export const HOMEWORK_HABIT_ID = 'habitude-devoirs';
export const SNACK_HABIT_ID = 'habitude-gouter';
export const DEFAULT_SCREEN_TARGET = 180;
export const DEFAULT_BEDTIME_TARGET = '23:30';

const STARTER: Omit<Habit, 'from'>[] = [
  { id: 'habitude-lit', name: 'Faire mon lit', icon: 'bed', moment: 'reveil', order: 0 },
  { id: 'habitude-petit-dejeuner', name: 'Petit-déjeuner sain', icon: 'apple', moment: 'reveil', order: 1 },
  { id: 'habitude-dents-matin', name: 'Me brosser les dents', icon: 'sparkles', moment: 'reveil', order: 2 },
  { id: SNACK_HABIT_ID, name: 'Un petit goûter sain', icon: 'cookie', moment: 'retour', order: 0 },
  { id: 'habitude-cours-du-jour', name: 'Remplir les cours du jour', icon: 'notebook', moment: 'soir', order: 0, auto: 'cours' },
  { id: HOMEWORK_HABIT_ID, name: 'Devoirs', icon: 'book-check', moment: 'soir', order: 1 },
  { id: 'habitude-entrainement', name: 'Entraînement', icon: 'dumbbell', moment: 'soir', order: 2, auto: 'sport', bonus: true },
  { id: 'habitude-dents-soir', name: 'Me brosser les dents', icon: 'sparkles', moment: 'soir', order: 3 },
  { id: 'habitude-ecran', name: 'Moins de 3 h d’écran', icon: 'smartphone', moment: 'objectif', order: 0, auto: 'ecran', target: DEFAULT_SCREEN_TARGET },
  { id: 'habitude-coucher', name: 'Au lit avant 23 h 30', icon: 'moon', moment: 'objectif', order: 1, auto: 'coucher', target: DEFAULT_BEDTIME_TARGET },
];

export const starterHabits = (from: string): Habit[] => STARTER.map((habit) => ({ ...habit, from }));
