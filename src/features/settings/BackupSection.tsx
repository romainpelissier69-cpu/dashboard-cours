import { useState, type ChangeEvent } from 'react';
import { Download, Upload } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { downloadJson } from '../../lib/download';
import { formatLongDate, todayLocal } from '../../lib/dates';
import { pickData, useAppStore } from '../../store/useAppStore';
import {
  buildExport,
  exportFileName,
  formatSummaryLine,
  parseImport,
  previewImport,
  type ImportPayload,
  type ImportPreview,
} from '../importer/importFormat';

type Pending = { fileName: string; payload: ImportPayload; preview: ImportPreview };

export function BackupSection() {
  const lastExportAt = useAppStore((s) => s.settings.lastExportAt);
  const markExported = useAppStore((s) => s.markExported);
  const importPayload = useAppStore((s) => s.importPayload);
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function handleExport() {
    const today = todayLocal();
    markExported(today);
    downloadJson(exportFileName(today), buildExport(pickData(useAppStore.getState()), new Date().toISOString()));
    setMessage('Sauvegarde téléchargée.');
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    setMessage(null);
    setPending(null);
    if (!file) return;
    const result = parseImport(await file.text());
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors([]);
    setPending({
      fileName: file.name,
      payload: result.payload,
      preview: previewImport(pickData(useAppStore.getState()), result.payload),
    });
  }

  function handleApply() {
    if (!pending) return;
    importPayload(pending.payload);
    setPending(null);
    setMessage('Import terminé.');
  }

  const nothingToImport = pending && pending.preview.summary.length === 0 && !pending.preview.settingsReplaced;

  return (
    <Card aria-labelledby="backup-title">
      <h2 id="backup-title" className="text-lg font-semibold">
        Sauvegarde
      </h2>
      <p className="mt-1 text-sm text-muted">
        Tes données restent dans ce navigateur. Exporte-les régulièrement dans un fichier pour ne rien perdre.
      </p>
      <p className="mt-2 text-sm">
        Dernière sauvegarde : <strong>{lastExportAt ? formatLongDate(lastExportAt) : 'jamais'}</strong>
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={handleExport}>
          <Download size={16} aria-hidden="true" /> Exporter (JSON)
        </Button>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-control border border-border bg-surface px-3 py-2 text-sm font-medium hover:bg-background focus-within:ring-2 focus-within:ring-primary-soft">
          <Upload size={16} aria-hidden="true" /> Importer un fichier
          <input type="file" accept="application/json,.json" className="sr-only" onChange={handleFile} />
        </label>
      </div>

      {message && (
        <p className="mt-3 text-sm text-success" role="status">
          {message}
        </p>
      )}

      {errors.length > 0 && (
        <div className="mt-4 rounded-control bg-danger-soft p-3 text-sm text-danger" role="alert">
          <p className="font-semibold">Fichier refusé :</p>
          <ul className="mt-1 list-disc pl-5">
            {errors.slice(0, 20).map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
          {errors.length > 20 && <p className="mt-1">… et {errors.length - 20} autres erreurs.</p>}
        </div>
      )}

      {pending && (
        <div className="mt-4 rounded-control border border-border p-3 text-sm">
          <p className="font-semibold">Aperçu de « {pending.fileName} »</p>
          {nothingToImport ? (
            <p className="mt-1 text-muted">Ce fichier ne contient aucune donnée.</p>
          ) : (
            <ul className="mt-1 list-disc pl-5">
              {pending.preview.summary.map((line) => (
                <li key={line.key}>{formatSummaryLine(line)}</li>
              ))}
              {pending.preview.settingsReplaced && <li>Paramètres du planning remplacés</li>}
            </ul>
          )}
          {pending.preview.errors.length > 0 && (
            <div className="mt-2 text-danger" role="alert">
              <p className="font-semibold">Import impossible, liens cassés :</p>
              <ul className="list-disc pl-5">
                {pending.preview.errors.slice(0, 20).map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </div>
          )}
          <p className="mt-2 text-xs text-muted">L'import ajoute ou met à jour ; il ne supprime jamais rien.</p>
          <div className="mt-3 flex gap-2">
            <Button onClick={handleApply} disabled={pending.preview.errors.length > 0 || Boolean(nothingToImport)}>
              Appliquer l'import
            </Button>
            <Button variant="secondary" onClick={() => setPending(null)}>
              Annuler
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
