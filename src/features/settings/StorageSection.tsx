import { useEffect, useState } from 'react';
import { AlertTriangle, Download } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { isStoragePersisted } from '../../lib/backup';
import { formatLongDate } from '../../lib/dates';
import { downloadJson } from '../../lib/download';
import { formatSize, STORAGE_QUOTA, storageEntries, storageUsage } from '../../lib/storage';
import { readMigrationBackup } from '../../store/migrations';
import { formatDateTime, readSyncBackup } from '../account/cloudSync';
import { listSyncSnapshots } from '../account/autoSync';
import type { SyncSnapshot } from '../account/syncStore';
import { useAppStore } from '../../store/useAppStore';
import { formatBytes, totalFileBytes } from '../copies/copies';

export function StorageSection() {
  // Re-render when the data changes, so the figure stays current.
  useAppStore((s) => s);
  const usage = storageUsage(storageEntries(localStorage));
  const percent = Math.min(100, Math.round(usage.ratio * 100));
  const backup = readMigrationBackup(localStorage);
  const syncBackup = readSyncBackup(localStorage);
  const copies = useAppStore((s) => s.copies);
  const fileCount = copies.reduce((sum, c) => sum + (c.files?.length ?? 0), 0);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [snapshots, setSnapshots] = useState<SyncSnapshot[]>([]);

  useEffect(() => {
    let active = true;
    void listSyncSnapshots()
      .then((list) => {
        if (active) setSnapshots(list);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    void isStoragePersisted().then((value) => {
      if (active) setPersisted(value);
    });
    return () => {
      active = false;
    };
  }, []);

  function downloadRaw(fileName: string, raw: string) {
    let content: unknown = raw;
    try {
      content = JSON.parse(raw);
    } catch {
      // Keep the text as it is.
    }
    downloadJson(fileName, content);
  }

  function downloadBackup() {
    if (backup) downloadRaw(`dashboard-copie-avant-mise-a-jour-${backup.savedOn}.json`, backup.raw);
  }

  return (
    <Card aria-labelledby="storage-title">
      <h2 id="storage-title" className="text-heading text-brand">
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
        className="mt-2 h-2 overflow-hidden rounded-full bg-surface-sunken"
      >
        <div className={`h-full ${usage.nearlyFull ? 'bg-warning' : 'bg-primary'}`} style={{ width: `${percent}%` }} />
      </div>
      {persisted !== null && (
        <p className="mt-2 text-sm">
          Protection contre l’effacement automatique : <strong>{persisted ? 'activée' : 'pas encore accordée'}</strong>
          {!persisted && (
            <span className="text-muted"> (sur iPhone, installe l’application sur l’écran d’accueil et utilise-la depuis là)</span>
          )}
        </p>
      )}
      {usage.nearlyFull && (
        <p className="mt-3 flex items-start gap-2 rounded-control bg-warning-soft p-3 text-sm text-warning" role="status">
          <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>
            Le stockage est bientôt plein. Exporte une sauvegarde maintenant ; ensuite, raccourcis ou supprime les fiches
            anciennes dont tu n’as plus besoin.
          </span>
        </p>
      )}

      {fileCount > 0 && (
        <>
          <h3 className="mt-5 text-sm font-bold text-brand">Photos et PDF des copies</h3>
          <p className="mt-1 text-sm">
            {fileCount} fichier{fileCount > 1 ? 's' : ''} dans ton compte en ligne : <strong>{formatBytes(totalFileBytes(copies))}</strong>
          </p>
          <p className="mt-1 text-sm text-muted">
            Ils ne prennent pas de place dans ce navigateur et ne sont pas dans les sauvegardes JSON. La formule gratuite du service garde 1 Go
            de fichiers pour tous les comptes.
          </p>
        </>
      )}

      <h3 className="mt-5 text-sm font-bold text-brand">Copie de sécurité</h3>
      {backup ? (
        <>
          <p className="mt-1 text-sm text-muted">
            Faite le {formatLongDate(backup.savedOn)}, juste avant la mise à jour de tes données (version {backup.fromVersion}{' '}
            vers {backup.toVersion}). Pour la restaurer : télécharge-la, puis Sauvegarde et import → Restaurer ou importer → Charger un fichier.
          </p>
          <Button variant="secondary" className="mt-2" onClick={downloadBackup}>
            <Download size={16} aria-hidden="true" /> Télécharger la copie
          </Button>
        </>
      ) : (
        <p className="mt-1 text-sm text-muted">
          Aucune pour l’instant. L’application en fait une automatiquement avant chaque mise à jour de tes données.
        </p>
      )}

      {syncBackup && (
        <>
          <h3 className="mt-5 text-sm font-bold text-brand">Copie avant synchronisation</h3>
          <p className="mt-1 text-sm text-muted">
            Faite le {formatLongDate(syncBackup.savedOn)} ({syncBackup.reason.charAt(0).toLowerCase() + syncBackup.reason.slice(1)}). Pour
            revenir aux données d’avant : télécharge-la, puis Sauvegarde et import → Restaurer ou importer → Charger un fichier.
          </p>
          <Button
            variant="secondary"
            className="mt-2"
            onClick={() => downloadRaw(`dashboard-copie-avant-synchro-${syncBackup.savedOn}.json`, syncBackup.raw)}
          >
            <Download size={16} aria-hidden="true" /> Télécharger la copie d’avant synchronisation
          </Button>
        </>
      )}
      {snapshots.length > 0 && (
        <>
          <h3 className="mt-5 text-sm font-bold text-brand">Copies des dernières synchronisations</h3>
          <p className="mt-1 text-sm text-muted">
            Les {snapshots.length} dernières versions de ce navigateur, gardées juste avant qu’une synchronisation les modifie.
          </p>
          <ul className="mt-2 flex flex-col gap-1">
            {snapshots.map((snapshot, index) => (
              <li key={`${snapshot.savedAt}-${index}`}>
                <Button
                  variant="ghost"
                  className="px-2"
                  onClick={() => downloadRaw(`dashboard-copie-synchro-${snapshot.savedAt.replace(/[ :]/g, '-')}.json`, snapshot.raw)}
                >
                  <Download size={16} aria-hidden="true" /> {formatDateTime(snapshot.savedAt)}
                  {index === 0 ? ' (la plus récente)' : ''}
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
