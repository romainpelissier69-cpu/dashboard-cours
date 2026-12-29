// Texts of the synchronisation indicator and state (P2-M15), pure and tested. Part of the first load
// (the indicator is on every screen), so kept apart from the longer texts of the conflicts.
import type { SyncPhase, SyncView } from './syncEngine';

export type IndicatorView = { label: string; tone: 'success' | 'muted' | 'primary' | 'warning'; spinning: boolean };

export function indicatorView(view: Pick<SyncView, 'phase' | 'conflicts' | 'late'>): IndicatorView | null {
  const phase: SyncPhase = view.phase;
  switch (phase) {
    case 'off':
      return null;
    case 'idle':
      return { label: 'À jour', tone: 'success', spinning: false };
    case 'pending':
    case 'syncing':
      // Nothing moves on the screen while the changes wait on purpose.
      return { label: 'Synchro…', tone: 'primary', spinning: !(phase === 'pending' && view.late) };
    case 'offline':
      return { label: 'Hors-ligne', tone: 'muted', spinning: false };
    case 'paused':
      return { label: 'En pause', tone: 'muted', spinning: false };
    case 'conflicts': {
      const count = view.conflicts.length;
      return { label: `${count} à régler`, tone: 'warning', spinning: false };
    }
    case 'confirm':
      return { label: 'À confirmer', tone: 'warning', spinning: false };
    case 'signed-out':
      return { label: 'Reconnexion', tone: 'warning', spinning: false };
    case 'app-outdated':
      return { label: 'Mise à jour', tone: 'warning', spinning: false };
    case 'error':
      return { label: 'Erreur', tone: 'warning', spinning: false };
  }
}

/** Sentence for the synchronisation screen and the account card. */
export function describePhase(view: Pick<SyncView, 'phase' | 'conflicts' | 'message' | 'late'>): string {
  switch (view.phase) {
    case 'off':
      return 'La synchronisation automatique démarre une fois ce navigateur relié à ton compte (Paramètres → Compte en ligne).';
    case 'idle':
      return 'Ce navigateur et ton compte sont à jour. Tes changements partent tout seuls, quelques secondes après.';
    case 'pending':
      return view.late
        ? 'Changements enregistrés ici : ils partent tout seuls d’ici deux minutes, ou quand tu quittes l’app.'
        : 'Changements enregistrés ici : envoi dans quelques secondes.';
    case 'syncing':
      return 'Synchronisation en cours…';
    case 'paused':
      return 'La synchronisation automatique est arrêtée dans ce navigateur. Tes données restent ici ; tu peux synchroniser à la main.';
    case 'conflicts': {
      const count = view.conflicts.length;
      return `${count} élément${count > 1 ? 's ont' : ' a'} été modifié${count > 1 ? 's' : ''} des deux côtés : choisis la version à garder. Le reste est synchronisé.`;
    }
    default:
      return view.message ?? '';
  }
}
