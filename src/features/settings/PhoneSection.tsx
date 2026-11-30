import { Card } from '../../ui/Card';

/** True when the app runs from the home screen (no Safari bars). */
function isInstalled(): boolean {
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return standalone || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

/** Short how-to for the phone: install on the home screen, bring the agenda into Calendar. */
export function PhoneSection() {
  const installed = isInstalled();
  return (
    <Card aria-labelledby="phone-title">
      <h2 id="phone-title" className="text-heading text-brand">
        Sur ton téléphone
      </h2>
      {installed ? (
        <p className="mt-1 text-sm text-muted">L’app est installée sur l’écran d’accueil : tu l’ouvres comme n’importe quelle app.</p>
      ) : (
        <>
          <h3 className="mt-3 text-sm font-semibold">Installer sur l’écran d’accueil (iPhone)</h3>
          <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-sm">
            <li>Ouvre cette page dans <strong>Safari</strong>.</li>
            <li>Touche le bouton <strong>Partager</strong> (le carré avec une flèche).</li>
            <li>Choisis <strong>Sur l’écran d’accueil</strong>, puis <strong>Ajouter</strong>.</li>
          </ol>
          <p className="mt-1 text-caption text-muted">
            L’app installée a son propre stockage : connecte-toi à ton compte en ligne pour y retrouver tes données.
          </p>
        </>
      )}
      <h3 className="mt-3 text-sm font-semibold">Voir l’agenda dans le Calendrier de l’iPhone</h3>
      <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-sm">
        <li>Agenda → bouton <strong>⋯</strong> → <strong>Exporter .ics</strong>.</li>
        <li>Dans le menu de partage, choisis <strong>Calendrier</strong> (ou enregistre le fichier, puis ouvre-le).</li>
        <li>Choisis un calendrier à part (par exemple « Cours »), puis <strong>Ajouter tout</strong>.</li>
      </ol>
      <p className="mt-1 text-caption text-muted">
        Les échéances, événements et devoirs des 30 derniers jours et à venir. Si tu réexportes plus tard dans le même calendrier, les éléments se mettent à jour au lieu de se dupliquer.
      </p>
    </Card>
  );
}
