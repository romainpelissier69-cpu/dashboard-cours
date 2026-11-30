import type { AgendaLayer } from './agenda';

/** Colors of each agenda layer (text on its soft background, contrast checked in tokens.test.ts). */
export const LAYER_CLASSES: Record<AgendaLayer, string> = {
  echeance: 'bg-danger-soft text-danger',
  revision: 'bg-primary-soft text-primary',
  devoir: 'bg-event-devoir-soft text-event-devoir',
  perso: 'bg-event-perso-soft text-event-perso',
  rdv: 'bg-event-rdv-soft text-event-rdv',
  sortie: 'bg-event-sortie-soft text-event-sortie',
  anniversaire: 'bg-event-anniversaire-soft text-event-anniversaire',
  autre: 'bg-event-autre-soft text-event-autre',
};

/** Solid color of each layer, for the dots of the month. */
export const LAYER_DOT_CLASSES: Record<AgendaLayer, string> = {
  echeance: 'bg-danger',
  revision: 'bg-primary',
  devoir: 'bg-event-devoir',
  perso: 'bg-event-perso',
  rdv: 'bg-event-rdv',
  sortie: 'bg-event-sortie',
  anniversaire: 'bg-event-anniversaire',
  autre: 'bg-event-autre',
};
