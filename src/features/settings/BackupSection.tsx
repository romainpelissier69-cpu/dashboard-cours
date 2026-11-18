import { useState } from 'react';
import { Link } from 'react-router';
import { ClipboardPaste, Download } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { downloadJson } from '../../lib/download';
import { formatLongDate, todayLocal } from '../../lib/dates';
import { pickData, useAppStore } from '../../store/useAppStore';
import { buildExport, exportFileName } from '../importer/importFormat';

export function BackupSection() {
  const lastExportAt = useAppStore((s) => s.settings.lastExportAt);
  const markExported = useAppStore((s) => s.markExported);
  const [message, setMessage] = useState<string | null>(null);

  function handleExport() {
    const today = todayLocal();
    markExported(today);
    downloadJson(exportFileName(today), buildExport(pickData(useAppStore.getState()), new Date().toISOString()));
    setMessage('Sauvegarde téléchargée.');
  }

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

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button onClick={handleExport}>
          <Download size={16} aria-hidden="true" /> Exporter (JSON)
        </Button>
        <Link
          to="/import"
          className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface px-3 py-2 text-sm font-medium hover:bg-background"
        >
          <ClipboardPaste size={16} aria-hidden="true" /> Restaurer ou importer…
        </Link>
      </div>

      {message && (
        <p className="mt-3 text-sm text-success" role="status">
          {message}
        </p>
      )}
    </Card>
  );
}
