import { useMemo, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router';
import { useShallow } from 'zustand/react/shallow';
import { Check, CheckCircle2, Copy, FileUp, RefreshCw } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { PageHeader } from '../../ui/PageHeader';
import { ImportArt } from '../../ui/illustrations';
import { inputClass } from '../../ui/styles';
import { copyText } from '../../lib/clipboard';
import { todayLocal } from '../../lib/dates';
import { pickData, useAppStore } from '../../store/useAppStore';
import { usePlanGenerator } from '../planner/usePlanGenerator';
import { ChatContextCard } from './ChatContextCard';
import { CoachCard } from './CoachCard';
import { ImportPreviewCard } from './ImportPreviewCard';
import { formatSummaryLine, MAX_IMPORT_BYTES, parseImport, previewImport } from './importFormat';

const MAX_LISTED_ERRORS = 30;

function errorsForClaude(errors: string[]): string {
  return [
    'Mon Dashboard Cours refuse ce bloc. Corrige-le en gardant le format "dashboard-import" version 1, puis redonne-moi le bloc JSON complet :',
    ...errors.map((error) => `- ${error}`),
  ].join('\n');
}

export function ImportPage() {
  const data = useAppStore(useShallow(pickData));
  const importPayload = useAppStore((s) => s.importPayload);
  const generate = usePlanGenerator();
  const [text, setText] = useState('');
  const [keepProgress, setKeepProgress] = useState(true);
  const [result, setResult] = useState<string[] | null>(null);
  const [copiedErrors, setCopiedErrors] = useState(false);
  const [regenerated, setRegenerated] = useState(false);

  const today = todayLocal();
  const parsed = useMemo(() => (text.trim() ? parseImport(text) : null), [text]);
  const preview = useMemo(
    () => (parsed?.ok ? previewImport(data, parsed.payload, { keepProgress, today }) : null),
    [parsed, data, keepProgress, today],
  );
  const bytes = useMemo(() => new TextEncoder().encode(text).length, [text]);

  function changeText(value: string) {
    setText(value);
    setResult(null);
    setCopiedErrors(false);
    setRegenerated(false);
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) changeText(await file.text());
  }

  function handleApply() {
    if (!parsed?.ok || !preview) return;
    importPayload(parsed.payload, { keepProgress });
    const lines = preview.summary.map(formatSummaryLine);
    if (preview.settingsReplaced) lines.push('Paramètres du planning remplacés');
    changeText('');
    setResult(lines);
  }

  async function handleCopyErrors() {
    if (parsed && !parsed.ok && (await copyText(errorsForClaude(parsed.errors)))) setCopiedErrors(true);
  }

  return (
    <>
      <PageHeader
        title="Importer"
        subtitle="Colle le bloc JSON préparé par Claude, ou charge un fichier (sauvegarde, export)."
      />

      {result && (
        <Card tone="success" className="mb-6" aria-labelledby="import-done-title">
          <h2 id="import-done-title" className="flex items-center gap-2 font-semibold text-success">
            <CheckCircle2 size={18} aria-hidden="true" /> Import terminé
          </h2>
          <ul className="mt-2 list-disc pl-5 text-sm">
            {result.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              onClick={() => {
                generate();
                setRegenerated(true);
              }}
              disabled={regenerated}
            >
              <RefreshCw size={16} aria-hidden="true" /> {regenerated ? 'Planning régénéré' : 'Régénérer le planning'}
            </Button>
            <Link to="/matieres" className="text-sm text-primary hover:underline">
              Voir les matières
            </Link>
            <Link to="/echeances" className="text-sm text-primary hover:underline">
              Voir les échéances
            </Link>
          </div>
        </Card>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <div className="flex items-start gap-4">
              <div className="min-w-0 flex-1">
                <label htmlFor="import-text" className="text-heading text-brand">
                  Bloc à importer
                </label>
                <p className="mt-1 text-sm text-muted">
                  Tu peux coller la réponse du chat telle quelle : le bloc <code>```json</code> est repéré automatiquement.
                </p>
              </div>
              <ImportArt className="-my-2 hidden h-20 w-auto shrink-0 sm:block" />
            </div>
            <textarea
              id="import-text"
              rows={12}
              spellCheck={false}
              className={`${inputClass} mt-3 font-mono text-xs`}
              value={text}
              onChange={(e) => changeText(e.target.value)}
              placeholder={'{\n  "format": "dashboard-import",\n  "version": 1,\n  "fiches": [ … ]\n}'}
            />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <label className="fx-press inline-flex cursor-pointer items-center gap-1.5 rounded-control border border-border bg-surface-raised px-3.5 py-2 text-sm font-semibold hover:bg-surface-sunken focus-within:ring-4 focus-within:ring-primary/20">
                <FileUp size={16} aria-hidden="true" /> Charger un fichier
                <input type="file" accept="application/json,.json,.txt" className="sr-only" onChange={handleFile} />
              </label>
              {text && (
                <Button variant="ghost" onClick={() => changeText('')}>
                  Effacer
                </Button>
              )}
              {text && (
                <span className={`ml-auto text-xs ${bytes > MAX_IMPORT_BYTES ? 'text-danger' : 'text-muted'}`}>
                  {Math.ceil(bytes / 1024)} ko / 5 Mo max.
                </span>
              )}
            </div>
          </Card>

          {parsed && !parsed.ok && (
            <Card tone="danger" aria-labelledby="import-errors-title">
              <div role="alert">
                <h2 id="import-errors-title" className="font-semibold text-danger">
                  Bloc refusé ({parsed.errors.length} problème{parsed.errors.length > 1 ? 's' : ''})
                </h2>
                <ul className="mt-2 list-disc pl-5 text-sm text-danger">
                  {parsed.errors.slice(0, MAX_LISTED_ERRORS).map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
                {parsed.errors.length > MAX_LISTED_ERRORS && (
                  <p className="mt-1 text-sm text-danger">… et {parsed.errors.length - MAX_LISTED_ERRORS} autres.</p>
                )}
              </div>
              <p className="mt-3 text-xs text-muted">Copie ces erreurs et colle-les dans le chat : Claude corrigera le bloc.</p>
              <Button variant="secondary" className="mt-2" onClick={handleCopyErrors}>
                {copiedErrors ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                {copiedErrors ? 'Erreurs copiées' : 'Copier les erreurs pour Claude'}
              </Button>
            </Card>
          )}

          {parsed?.ok && preview && (
            <ImportPreviewCard
              preview={preview}
              payload={parsed.payload}
              keepProgress={keepProgress}
              onKeepProgressChange={setKeepProgress}
              onApply={handleApply}
              onCancel={() => changeText('')}
            />
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <ChatContextCard />
          <CoachCard />
        </div>
      </div>
    </>
  );
}
