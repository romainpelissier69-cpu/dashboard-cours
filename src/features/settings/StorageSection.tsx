import { AlertTriangle } from 'lucide-react';
import { Card } from '../../ui/Card';
import { formatSize, STORAGE_QUOTA, storageEntries, storageUsage } from '../../lib/storage';
import { useAppStore } from '../../store/useAppStore';

export function StorageSection() {
  // Re-render when the data changes, so the figure stays current.
  useAppStore((s) => s);
  const usage = storageUsage(storageEntries(localStorage));
  const percent = Math.min(100, Math.round(usage.ratio * 100));

  return (
    <Card aria-labelledby="storage-title">
      <h2 id="storage-title" className="text-lg font-semibold">
        Stockage
      </h2>
      <p className="mt-1 text-sm text-muted">
        Le navigateur garde environ {formatSize(STORAGE_QUOTA)} de données pour cette application.
      </p>
      <p className="mt-2 text-sm">
        Espace utilisé : <strong>{formatSize(usage.used)}</strong> ({percent} %)
      </p>
      <div
        role="progressbar"
        aria-label="Espace de stockage utilisé"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="mt-2 h-2 overflow-hidden rounded-full bg-background"
      >
        <div className={`h-full ${usage.nearlyFull ? 'bg-warning' : 'bg-primary'}`} style={{ width: `${percent}%` }} />
      </div>
      {usage.nearlyFull && (
        <p className="mt-3 flex items-start gap-2 rounded-control bg-warning-soft p-3 text-sm text-warning" role="status">
          <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>
            Le stockage est bientôt plein. Exporte une sauvegarde maintenant ; ensuite, raccourcis ou supprime les fiches
            anciennes dont tu n’as plus besoin.
          </span>
        </p>
      )}
    </Card>
  );
}
