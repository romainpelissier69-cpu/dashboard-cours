// Texts of the account card for each situation (pure, so the wording is tested and kept in one place).
import { COLLECTION_KEYS, type AppData } from '../../store/data';
import { COLLECTION_LABELS } from '../importer/importFormat';
import type { SyncStatus } from './cloudSync';

export type StatusView = { tone: 'success' | 'info' | 'warning'; title: string; text: string };

export function describeStatus(status: SyncStatus, otherEmail?: string): StatusView {
  switch (status) {
    case 'empty':
      return { tone: 'info', title: 'Rien à envoyer pour l’instant', text: 'Ce navigateur et ton compte sont vides.' };
    case 'in-sync':
      return { tone: 'success', title: 'À jour', text: 'Ce navigateur et ton compte contiennent les mêmes données.' };
    case 'first-upload':
      return {
        tone: 'info',
        title: 'Ton compte est vide',
        text: 'Envoie les données de ce navigateur vers ton compte pour les retrouver sur tes autres ordinateurs. Elles restent aussi ici.',
      };
    case 'first-download':
      return {
        tone: 'info',
        title: 'Ton compte contient des données',
        text: 'Ce navigateur est vide : récupère les données de ton compte pour travailler ici.',
      };
    case 'local-ahead':
      return {
        tone: 'warning',
        title: 'Changements pas encore envoyés',
        text: 'Tu as modifié des données dans ce navigateur depuis le dernier envoi. Envoie-les pour les retrouver ailleurs.',
      };
    case 'remote-ahead':
      return {
        tone: 'warning',
        title: 'Ton compte a été modifié ailleurs',
        text: 'Des changements ont été envoyés depuis un autre navigateur. Récupère-les ici (rien n’a changé dans ce navigateur depuis).',
      };
    case 'diverged':
      return {
        tone: 'warning',
        title: 'Données différentes ici et sur ton compte',
        text: 'Les deux ont changé, ou n’ont jamais été reliés. Rien n’a été remplacé : choisis lesquelles garder. L’autre version est mise de côté.',
      };
    case 'other-account':
      return {
        tone: 'warning',
        title: 'Données d’un autre compte',
        text: `Les données de ce navigateur sont reliées à un autre compte${otherEmail ? ` (${otherEmail})` : ''}. Pour ne pas les mélanger, l’envoi est bloqué.`,
      };
    case 'app-outdated':
      return {
        tone: 'warning',
        title: 'Mise à jour nécessaire',
        text: 'Ton compte a été enregistré par une version plus récente de l’application. Recharge la page avant tout échange.',
      };
  }
}

/** « 3 matières, 42 fiches, 5 échéances » (main collections only, empty ones left out). */
export function describeContent(data: AppData): string {
  const main = COLLECTION_KEYS.filter((key) => ['subjects', 'chapters', 'fiches', 'deadlines', 'events'].includes(key));
  const parts = main.filter((key) => data[key].length > 0).map((key) => `${COLLECTION_LABELS[key]} : ${data[key].length}`);
  return parts.length ? parts.join(' · ') : 'aucune donnée';
}
