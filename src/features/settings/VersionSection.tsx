import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { BUILD_INFO, builtAtLabel, versionLabel } from '../../lib/appVersion';
import { checkForUpdate, type UpdateCheckResult } from '../../lib/serviceWorkerUpdate';

const RESULT_MESSAGES: Record<UpdateCheckResult, string> = {
  'up-to-date': 'Tu as la dernière version.',
  updating: 'Nouvelle version en cours d’installation : le bandeau « Nouvelle version disponible » va apparaître, puis recharge.',
  unsupported: 'Vérification impossible ici (mode hors application ou navigateur sans service worker). Recharge la page.',
  error: 'Vérification impossible (pas de réseau ?). Réessaie plus tard.',
};

export function VersionSection() {
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<UpdateCheckResult | null>(null);

  async function check() {
    setChecking(true);
    setResult(null);
    setResult(await checkForUpdate());
    setChecking(false);
  }

  return (
    <Card aria-labelledby="version-title">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="version-title" className="text-heading text-brand">
            Version
          </h2>
          <p className="mt-1 text-sm">
            Version <strong className="tabular-nums">{versionLabel(BUILD_INFO)}</strong>
          </p>
          <p className="mt-0.5 text-caption text-muted">Construite le {builtAtLabel(BUILD_INFO.builtAt)}</p>
        </div>
        <Button variant="secondary" onClick={() => void check()} disabled={checking}>
          <RefreshCw size={16} aria-hidden="true" className={checking ? 'animate-spin' : undefined} />
          {checking ? 'Vérification…' : 'Vérifier les mises à jour'}
        </Button>
      </div>
      {result && (
        <p role="status" className="mt-3 text-sm text-muted">
          {RESULT_MESSAGES[result]}
        </p>
      )}
    </Card>
  );
}
