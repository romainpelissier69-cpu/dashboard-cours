import type { Fiche } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { withFicheStatus } from './ficheStatus';

/** All the fiches with their computed status (P2-M28), for the lists and the charts: never to write back in the store. */
export function useFiches(): Fiche[] {
  const fiches = useAppStore((s) => s.fiches);
  const cards = useAppStore((s) => s.cards);
  return withFicheStatus(fiches, cards);
}
