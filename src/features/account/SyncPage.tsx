import { useState } from 'react';
import { Link } from 'react-router';
import { AlertTriangle, CheckCircle2, Copy, RefreshCw, Trash2 } from 'lucide-react';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { PageHeader } from '../../ui/PageHeader';
import { formatDateTime } from './cloudSync';
import { choiceLabels, conflictReason, conflictSubjectKind, conflictTitle, fieldLabel, fieldsToShow, formatValue } from './conflictView';
import { describePhase } from './syncStatusText';
import { canKeepBoth, type Conflict, type ConflictChoice, type Item } from './merge';
import { getSyncEngine, useSyncView } from './autoSync';
import { useAppStore } from '../../store/useAppStore';
import type { SubjectKind } from '../../lib/schemas';
import type { MergeScope } from './merge';

function VersionPanel({
  title,
  item,
  fields,
  deletedText,
  scope,
  subjectKind,
}: {
  title: string;
  item: Item | null;
  fields: string[];
  deletedText: string;
  scope: MergeScope;
  subjectKind: SubjectKind | undefined;
}) {
  return (
    <div className="min-w-0 rounded-control border border-border bg-surface-sunken/50 p-3">
      <p className="text-caption font-bold uppercase tracking-wide text-muted">{title}</p>
      {item === null ? (
        <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-danger">
          <Trash2 size={15} aria-hidden="true" /> {deletedText}
        </p>
      ) : (
        <dl className="mt-2 flex flex-col gap-2 text-sm">
          {fields.map((field) => (
            <div key={field} className="min-w-0">
              <dt className="text-caption font-semibold text-muted">{fieldLabel(field, scope)}</dt>
              {/* Shown as plain text, never as HTML. */}
              <dd className="mt-0.5 max-h-48 overflow-y-auto whitespace-pre-wrap break-words rounded bg-warning-soft/60 px-2 py-1 text-text">
                {formatValue(field, item[field], { scope, subjectKind })}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function ConflictCard({ conflict, busy, onChoose }: { conflict: Conflict; busy: boolean; onChoose: (choice: ConflictChoice) => void }) {
  const fields = fieldsToShow(conflict);
  const subjects = useAppStore((s) => s.subjects);
  const subjectKind = conflictSubjectKind(conflict, subjects);
  const labels = choiceLabels(conflict);
  const titleId = `conflict-${conflict.key.replace(/[^a-zA-Z0-9-]/g, '-')}`;
  return (
    <Card aria-labelledby={titleId}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 id={titleId} className="min-w-0 break-words text-heading text-brand">
          {conflictTitle(conflict)}
        </h2>
        <Badge tone="warning">À régler</Badge>
      </div>
      <p className="mt-1 text-sm text-muted">{conflictReason(conflict)}</p>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          <VersionPanel title="Dans ce navigateur" item={conflict.local} fields={fields} deletedText="Supprimé dans ce navigateur" scope={conflict.scope} subjectKind={subjectKind} />
          <Button variant="secondary" disabled={busy} onClick={() => onChoose('local')}>
            {labels.local}
          </Button>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <VersionPanel title="Sur un autre appareil" item={conflict.remote} fields={fields} deletedText="Supprimé sur un autre appareil" scope={conflict.scope} subjectKind={subjectKind} />
          <Button variant="secondary" disabled={busy} onClick={() => onChoose('remote')}>
            {labels.remote}
          </Button>
        </div>
      </div>
      {canKeepBoth(conflict) && (
        <Button variant="ghost" className="mt-2" disabled={busy} onClick={() => onChoose('both')}>
          <Copy size={16} aria-hidden="true" /> Garder les deux (copie « autre appareil »)
        </Button>
      )}
    </Card>
  );
}

/** Synchronisation: state, items to settle (both versions, a choice per item), large deletions to confirm. */
export function SyncPage() {
  const view = useSyncView();
  const [busy, setBusy] = useState(false);

  async function act(work: () => Promise<void>) {
    setBusy(true);
    try {
      await work();
    } finally {
      setBusy(false);
    }
  }

  const engine = getSyncEngine();
  const ok = view.phase === 'idle';
  return (
    <>
      <PageHeader title="Synchronisation" subtitle="Tes données entre ce navigateur et ton compte en ligne. Rien n’est écrasé sans ton choix." />
      <div className="flex flex-col gap-6">
        <Card aria-labelledby="sync-state-title">
          <h2 id="sync-state-title" className="flex items-center gap-2 text-heading text-brand">
            {ok ? <CheckCircle2 size={20} aria-hidden="true" className="text-success" /> : <AlertTriangle size={20} aria-hidden="true" className="text-warning" />}
            État
          </h2>
          <p className="mt-1 text-sm" role="status">
            {describePhase(view)}
          </p>
          {view.lastSyncedAt && <p className="mt-1 text-sm text-muted">Dernière synchronisation {formatDateTime(view.lastSyncedAt)}{view.email ? ` (${view.email})` : ''}.</p>}
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {view.phase !== 'off' && (
              <Button variant="secondary" disabled={busy || view.phase === 'syncing'} onClick={() => void act(() => engine.syncNow('manual'))}>
                <RefreshCw size={16} aria-hidden="true" /> Synchroniser maintenant
              </Button>
            )}
            {view.phase === 'app-outdated' && (
              <Button onClick={() => window.location.reload()}>
                <RefreshCw size={16} aria-hidden="true" /> Recharger la page
              </Button>
            )}
            <Link to="/parametres" className="inline-flex min-h-[40px] items-center justify-center rounded-control px-3.5 text-sm font-semibold text-primary hover:bg-surface-sunken">
              Compte en ligne (Paramètres)
            </Link>
          </div>
        </Card>

        {view.phase === 'confirm' && (
          <Card tone="warning" aria-labelledby="sync-confirm-title">
            <h2 id="sync-confirm-title" className="text-heading text-brand">
              Beaucoup de suppressions
            </h2>
            <p className="mt-1 text-sm">
              Tes changements suppriment {view.pendingDeletions} éléments de ton compte (par exemple une matière avec ses fiches). Rien n’est
              envoyé avant ta confirmation ; l’ancienne version reste dans l’historique du serveur.
            </p>
            <Button variant="danger" className="mt-3" disabled={busy} onClick={() => void act(() => engine.confirmDeletions())}>
              <Trash2 size={16} aria-hidden="true" /> Confirmer et synchroniser
            </Button>
          </Card>
        )}

        {view.notices.length > 0 && (
          <Card aria-labelledby="sync-notices-title">
            <h2 id="sync-notices-title" className="text-heading text-brand">
              Gardé automatiquement
            </h2>
            <ul className="mt-2 list-disc pl-5 text-sm text-muted">
              {view.notices.map((notice) => (
                <li key={notice}>{notice}</li>
              ))}
            </ul>
          </Card>
        )}

        {view.conflicts.map((conflict) => (
          <ConflictCard key={conflict.key} conflict={conflict} busy={busy} onChoose={(choice) => void act(() => engine.resolve(conflict.key, choice))} />
        ))}
      </div>
    </>
  );
}
