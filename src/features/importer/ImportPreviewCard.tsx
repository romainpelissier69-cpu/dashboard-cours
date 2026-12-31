import { CheckCircle2, Info } from 'lucide-react';
import { Badge, type BadgeTone } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Markdown } from '../../ui/Markdown';
import { COLLECTION_KEYS } from '../../store/data';
import {
  COLLECTION_LABELS,
  formatSummaryLine,
  type ImportPayload,
  type ImportPreview,
  type ItemChange,
} from './importFormat';

const changeBadges: Record<ItemChange, { tone: BadgeTone; label: string }> = {
  new: { tone: 'success', label: 'Nouveau' },
  updated: { tone: 'warning', label: 'Mis à jour' },
  unchanged: { tone: 'neutral', label: 'Inchangé' },
};

type Props = {
  preview: ImportPreview;
  payload: ImportPayload;
  keepProgress: boolean;
  onKeepProgressChange: (value: boolean) => void;
  onApply: () => void;
  onCancel: () => void;
};

export function ImportPreviewCard({ preview, payload, keepProgress, onKeepProgressChange, onApply, onCancel }: Props) {
  const ficheById = new Map((payload.fiches ?? []).map((f) => [f.id, f]));
  const blocked = preview.errors.length > 0;

  return (
    <Card aria-labelledby="preview-title">
      <h2 id="preview-title" className="text-heading text-brand">
        Aperçu avant import
      </h2>

      {preview.nothingToDo ? (
        <p className="mt-2 flex items-center gap-2 text-sm text-success">
          <CheckCircle2 size={16} aria-hidden="true" /> Rien à changer : tout est déjà à jour.
        </p>
      ) : (
        <ul className="mt-2 list-disc pl-5 text-sm">
          {preview.summary.map((line) => (
            <li key={line.key}>{formatSummaryLine(line)}</li>
          ))}
          {preview.settingsReplaced && <li>Paramètres du planning remplacés</li>}
        </ul>
      )}

      <div className="mt-3 flex flex-col gap-2">
        {COLLECTION_KEYS.filter((key) => preview.items[key]).map((key) => (
          <details key={key} className="rounded-control border border-border px-3 py-2 text-sm">
            <summary className="cursor-pointer font-medium">
              {COLLECTION_LABELS[key]} ({preview.items[key]!.length})
            </summary>
            <ul className="mt-2 flex flex-col gap-1.5">
              {preview.items[key]!.map((item) => {
                const fiche = key === 'fiches' ? ficheById.get(item.id) : undefined;
                return (
                  <li key={item.id}>
                    <div className="flex items-center gap-2">
                      <Badge tone={changeBadges[item.change].tone}>{changeBadges[item.change].label}</Badge>
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      <code className="hidden max-w-[40%] truncate text-xs text-muted 2xl:inline">{item.id}</code>
                    </div>
                    {fiche && fiche.contentMd.trim() && (
                      <details className="ml-2 mt-1 border-l-2 border-primary-soft pl-3">
                        <summary className="cursor-pointer text-xs text-primary">Lire la fiche</summary>
                        <div className="mt-2 max-h-80 overflow-auto">
                          <Markdown source={fiche.contentMd} />
                        </div>
                      </details>
                    )}
                  </li>
                );
              })}
            </ul>
          </details>
        ))}
      </div>

      {preview.warnings.length > 0 && (
        <div className="mt-3 rounded-control bg-warning-soft p-3 text-sm text-warning">
          <p className="flex items-center gap-1.5 font-semibold">
            <Info size={16} aria-hidden="true" /> À savoir
          </p>
          <ul className="mt-1 list-disc pl-5">
            {preview.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      {preview.progressConflicts > 0 && (
        <label className="mt-3 flex items-start gap-2 rounded-control border border-border p-3 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 accent-primary"
            checked={keepProgress}
            onChange={(e) => onKeepProgressChange(e.target.checked)}
          />
          <span>
            Garder mes statuts de révision actuels
            <span className="block text-xs text-muted">
              {preview.progressConflicts > 1
                ? `${preview.progressConflicts} éléments (fiches, chapitres ou cartes) ont un avancement différent`
                : '1 élément (fiche, chapitre ou carte) a un avancement différent'}{' '}
              dans le bloc importé.
            </span>
          </span>
        </label>
      )}

      {blocked && (
        <div className="mt-3 rounded-control bg-danger-soft p-3 text-sm text-danger" role="alert">
          <p className="font-semibold">Import impossible : des liens sont cassés.</p>
          <ul className="mt-1 list-disc pl-5">
            {preview.errors.slice(0, 30).map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs">
            Ajoute l’élément manquant dans le bloc, ou corrige l’identifiant (voir « Contexte pour Claude »).
          </p>
        </div>
      )}

      <p className="mt-3 text-xs text-muted">L’import ajoute ou met à jour ; il ne supprime jamais rien.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={onApply} disabled={blocked || preview.nothingToDo}>
          Appliquer l’import
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </Card>
  );
}
