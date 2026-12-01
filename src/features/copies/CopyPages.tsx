// Screens of a copy (P2-M23), loaded on demand: adding a copy, a copy with its files, note and analysis, and its
// files in full screen. Files are shown through short-lived addresses only (fileAccess.ts).
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { ArrowLeft, ExternalLink, FileStack, FileText, Maximize2, Pencil, Trash2, X } from 'lucide-react';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { EmptyState } from '../../ui/EmptyState';
import { FullScreenReader } from '../../ui/FullScreenReader';
import { NotFoundArt } from '../../ui/illustrations';
import { Markdown } from '../../ui/Markdown';
import { PageHeader } from '../../ui/PageHeader';
import { useOpenReader, useRestoreReturn } from '../../ui/readerReturn';
import { showToast } from '../../ui/toast';
import { formatLongDate } from '../../lib/dates';
import { COPY_KINDS, type Copy, type CopyKind, type FileRef } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { chapterLabel } from '../chapters/chapters';
import { COPY_KIND_LABELS, formatBytes, formatGrade, thumbPath } from './copies';
import { CopyForm } from './CopyForm';
import { CopyThumb } from './CopyThumb';
import { accessMessage, useFileAccess, useSignedUrls } from './fileAccess';

const undoAction = { label: 'Annuler', run: () => useAppStore.getState().undo() };
const backLinkClass = 'inline-flex items-center gap-1 font-medium text-muted hover:text-text';

function reportProblems(problems: string[]) {
  if (problems.length === 0) return;
  // Short enough for the toast: the reason without the file name.
  const reason = problems[0].replace(/^« [^»]* » : /, '');
  showToast(problems.length === 1 ? `Copie enregistrée, fichier non envoyé : ${reason}` : `Copie enregistrée, ${problems.length} fichiers non envoyés : ${reason}`);
}

function NotFound({ back }: { back: string }) {
  return (
    <>
      <PageHeader
        title="Copie introuvable"
        back={
          <Link to={back} className={backLinkClass}>
            <ArrowLeft size={14} aria-hidden="true" /> Retour
          </Link>
        }
      />
      <EmptyState icon={FileStack} art={<NotFoundArt className="h-28 w-auto" />} title="Cette copie n’existe pas ou a été supprimée." />
    </>
  );
}

/** `/matieres/:subjectId/copies/nouvelle?type=…` */
export function NewCopyPage() {
  const { subjectId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const subject = useAppStore((s) => s.subjects.find((x) => x.id === subjectId));
  const asked = params.get('type');
  const kind: CopyKind = (COPY_KINDS as readonly string[]).includes(asked ?? '') ? (asked as CopyKind) : 'copie';

  if (!subject) return <NotFound back="/matieres" />;
  const back = `/matieres/${subject.id}`;
  return (
    <>
      <PageHeader
        title={kind === 'reference' ? 'Nouvelle copie de référence' : kind === 'entrainement' ? 'Nouveau sujet d’entraînement' : 'Nouvelle copie'}
        subtitle={subject.name}
        back={
          <Link to={back} className={backLinkClass}>
            <ArrowLeft size={14} aria-hidden="true" /> {subject.name}
          </Link>
        }
      />
      <Card aria-label="Nouvelle copie" className="max-w-2xl">
        <CopyForm
          subject={subject}
          initialKind={kind}
          onSaved={(copy, problems) => {
            navigate(`/copies/${copy.id}`, { replace: true });
            reportProblems(problems);
          }}
          onCancel={() => navigate(back)}
        />
      </Card>
    </>
  );
}

/** Files of a copy: a grid of previews that open the full screen, each one removable. */
function FilesSection({ copy, onAdd }: { copy: Copy; onAdd: () => void }) {
  const files = useMemo(() => copy.files ?? [], [copy.files]);
  const access = useFileAccess(files.length > 0);
  const urls = useSignedUrls(access, files.flatMap((f) => (f.thumb ? [thumbPath(f.path)] : [])));
  const openReader = useOpenReader();
  const upsertCopy = useAppStore((s) => s.upsertCopy);
  const [removing, setRemoving] = useState<FileRef | null>(null);
  const message = files.length > 0 ? accessMessage(access) : null;

  function remove(file: FileRef) {
    const rest = files.filter((f) => f.path !== file.path);
    const next = { ...copy };
    if (rest.length) next.files = rest;
    else delete next.files;
    upsertCopy(next);
    setRemoving(null);
    // The file itself is deleted from the account a minute later, unless « Annuler » brings it back.
    showToast('Fichier retiré de la copie.', undoAction);
  }

  return (
    <Card aria-labelledby="copy-files-title">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="copy-files-title" className="text-heading text-brand">
          Fichiers
        </h2>
        {files.length > 0 && (
          <Button id="open-copy-full" variant="secondary" onClick={() => openReader(`/copies/${copy.id}/plein-ecran`, 'open-copy-full')}>
            <Maximize2 size={16} aria-hidden="true" /> Plein écran
          </Button>
        )}
      </div>
      {message && access.status !== 'checking' && (
        <p className="mb-3 text-sm text-muted" role="status">
          {message}
        </p>
      )}
      {files.length === 0 ? (
        <div className="flex flex-col items-start gap-2 text-sm text-muted">
          <p>Pas encore de photo ni de PDF.</p>
          <Button variant="secondary" onClick={onAdd}>
            Ajouter des photos ou un PDF
          </Button>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {files.map((file, index) => (
            <li key={file.path} className="flex min-w-0 flex-col gap-1">
              <div className="relative w-fit">
                <button
                  id={`copy-file-${index}`}
                  type="button"
                  className="fx-press rounded-control"
                  onClick={() => openReader(`/copies/${copy.id}/plein-ecran?f=${index}`, `copy-file-${index}`)}
                  aria-label={`Ouvrir en plein écran : ${file.name}`}
                >
                  <CopyThumb file={file} url={file.thumb ? urls[thumbPath(file.path)] : undefined} size="lg" />
                </button>
                <button
                  type="button"
                  className="fx-press absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface/90 text-muted hover:text-text"
                  onClick={() => setRemoving(file)}
                  aria-label={`Retirer ${file.name}`}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
              <span className="truncate text-xs text-muted">
                {file.name} · {formatBytes(file.size)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {files.length > 0 && (
        <Button variant="ghost" className="mt-3" onClick={onAdd}>
          Ajouter des fichiers
        </Button>
      )}
      {removing && (
        <ConfirmDialog
          title="Retirer ce fichier ?"
          message={`« ${removing.name} » sera effacé de ton compte en ligne.`}
          confirmLabel="Retirer"
          onConfirm={() => remove(removing)}
          onCancel={() => setRemoving(null)}
        />
      )}
    </Card>
  );
}

/** `/copies/:copyId` */
export function CopyPage() {
  const { copyId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const copy = useAppStore((s) => s.copies.find((c) => c.id === copyId));
  const subject = useAppStore((s) => s.subjects.find((x) => x.id === copy?.subjectId));
  const deadline = useAppStore((s) => s.deadlines.find((d) => d.id === copy?.deadlineId));
  const allChapters = useAppStore((s) => s.chapters);
  const deleteCopy = useAppStore((s) => s.deleteCopy);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  useRestoreReturn();

  // A new copy opens on its page: back to the top.
  useEffect(() => {
    if (!(location.state as { keepScroll?: boolean } | null)?.keepScroll) window.scrollTo(0, 0);
  }, [copyId, location.state]);

  if (!copy || !subject) return <NotFound back={subject ? `/matieres/${subject.id}` : '/matieres'} />;
  const back = `/matieres/${subject.id}`;
  const chapters = allChapters.filter((c) => copy.chapterIds?.includes(c.id));
  const count = copy.files?.length ?? 0;

  function remove() {
    if (!copy || !subject) return;
    deleteCopy(copy.id);
    navigate(back);
    showToast(count ? `Copie supprimée. Ses ${count} fichier${count > 1 ? 's' : ''} seront effacés dans une minute.` : 'Copie supprimée.', undoAction);
  }

  return (
    <>
      <PageHeader
        title={copy.title}
        subtitle={`${COPY_KIND_LABELS[copy.kind]} · ${subject.name} · ${formatLongDate(copy.date)}`}
        back={
          <Link to={back} className={backLinkClass}>
            <ArrowLeft size={14} aria-hidden="true" /> {subject.name}
          </Link>
        }
        actions={
          !editing && (
            <div className="flex gap-1">
              <Button variant="secondary" onClick={() => setEditing(true)}>
                <Pencil size={16} aria-hidden="true" /> Modifier
              </Button>
              <Button variant="ghost" onClick={() => setConfirming(true)} aria-label="Supprimer la copie">
                <Trash2 size={16} aria-hidden="true" />
              </Button>
            </div>
          )
        }
      />
      {editing ? (
        <Card aria-label="Modifier la copie" className="max-w-2xl">
          <CopyForm
            subject={subject}
            copy={copy}
            onSaved={(_saved, problems) => {
              setEditing(false);
              reportProblems(problems);
            }}
            onCancel={() => setEditing(false)}
          />
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
          <div className="flex flex-col gap-6 lg:order-1">
            <FilesSection copy={copy} onAdd={() => setEditing(true)} />
            <Card aria-labelledby="copy-analysis-title">
              <h2 id="copy-analysis-title" className="mb-3 text-heading text-brand">
                {copy.kind === 'reference' ? 'Ce qu’elle réussit' : 'Analyse'}
              </h2>
              {copy.analysisMd.trim() ? (
                <Markdown source={copy.analysisMd} />
              ) : (
                <p className="text-sm text-muted">
                  Pas encore d’analyse. Écris-la avec « Modifier », ou demande-la à Claude : le contexte pour Claude contient tes copies (titre, note,
                  analyse), jamais les fichiers.
                </p>
              )}
            </Card>
          </div>
          {/* First on a phone (the grade), in the side column on a computer. */}
          <Card aria-labelledby="copy-details-title" className="-order-1 self-start lg:order-2">
            <h2 id="copy-details-title" className="mb-3 text-heading text-brand">
              Détails
            </h2>
            <dl className="flex flex-col gap-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">Note</dt>
                <dd>{copy.grade ? <Badge tone="primary">{formatGrade(copy.grade)}</Badge> : 'pas de note'}</dd>
              </div>
              {copy.coef !== undefined && (
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Coefficient</dt>
                  <dd>{String(copy.coef).replace('.', ',')}</dd>
                </div>
              )}
              {deadline && (
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Échéance</dt>
                  <dd className="text-right">{deadline.title}</dd>
                </div>
              )}
              {chapters.length > 0 && (
                <div>
                  <dt className="text-muted">Chapitres</dt>
                  <dd>
                    <ul className="mt-1 flex flex-col gap-1">
                      {chapters.map((c) => (
                        <li key={c.id}>
                          <Link to={`/chapitres/${c.id}`} className="font-medium text-primary hover:underline">
                            {chapterLabel(c)}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
              )}
              {copy.kind === 'reference' && copy.anonymized && (
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Anonymisée</dt>
                  <dd>oui (nom masqué)</dd>
                </div>
              )}
            </dl>
          </Card>
        </div>
      )}
      {confirming && (
        <ConfirmDialog
          title="Supprimer cette copie ?"
          message={
            count
              ? `Sa note, son analyse et ses ${count} fichier${count > 1 ? 's' : ''} seront supprimés (les fichiers sont effacés de ton compte une minute plus tard).`
              : 'Sa note et son analyse seront supprimées.'
          }
          onConfirm={() => {
            setConfirming(false);
            remove();
          }}
          onCancel={() => setConfirming(false)}
        />
      )}
    </>
  );
}

/** `/copies/:copyId/plein-ecran?f=N`: every page large, one under the other (pinch to zoom), PDF in the phone's viewer. */
export function CopyViewerPage() {
  const { copyId } = useParams();
  const [params] = useSearchParams();
  const copy = useAppStore((s) => s.copies.find((c) => c.id === copyId));
  const subject = useAppStore((s) => s.subjects.find((x) => x.id === copy?.subjectId));
  const files = useMemo(() => copy?.files ?? [], [copy?.files]);
  const access = useFileAccess(files.length > 0);
  const urls = useSignedUrls(access, files.map((f) => f.path));
  const message = accessMessage(access);
  const start = Number(params.get('f') ?? 0);
  const ready = Object.keys(urls).length > 0;

  // Opened on one page: scroll to it once the addresses are there.
  useEffect(() => {
    if (ready && start > 0) document.getElementById(`page-${start}`)?.scrollIntoView({ block: 'start' });
  }, [ready, start]);

  if (!copy) {
    return (
      <FullScreenReader title="Copie introuvable" fallback="/matieres">
        <EmptyState icon={FileStack} art={<NotFoundArt className="h-28 w-auto" />} title="Cette copie n’existe pas ou a été supprimée." />
      </FullScreenReader>
    );
  }

  return (
    <FullScreenReader
      title={copy.title}
      subtitle={[COPY_KIND_LABELS[copy.kind], subject?.name, copy.grade ? formatGrade(copy.grade) : null].filter(Boolean).join(' · ')}
      fallback={`/copies/${copy.id}`}
    >
      {message && access.status !== 'checking' && (
        <p className="mb-4 text-muted" role="status">
          {message}
        </p>
      )}
      {files.length === 0 && <p className="text-muted">Cette copie n’a pas encore de fichier.</p>}
      <ol className="flex flex-col gap-8">
        {files.map((file, index) => {
          const url = urls[file.path];
          const label = `Page ${index + 1} sur ${files.length}`;
          return (
            <li key={file.path} id={`page-${index}`} className="scroll-mt-20">
              <p className="mb-2 text-sm text-muted">
                {label} · {file.name}
              </p>
              {file.type === 'application/pdf' ? (
                <div className="flex flex-wrap items-center gap-3 rounded-card border border-border bg-surface p-4">
                  <FileText size={28} className="text-primary" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">
                    {file.name} · {formatBytes(file.size)}
                  </span>
                  {url ? (
                    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary hover:underline">
                      <ExternalLink size={16} aria-hidden="true" /> Ouvrir le PDF
                    </a>
                  ) : (
                    <span className="text-sm text-muted">{access.status === 'ready' ? 'Chargement…' : 'Indisponible'}</span>
                  )}
                </div>
              ) : url ? (
                <img src={url} alt={`${label} de « ${copy.title} »`} className="h-auto w-full rounded-card border border-border bg-surface" />
              ) : (
                <div className="flex aspect-[3/4] w-full items-center justify-center rounded-card border border-border bg-surface-sunken text-sm text-muted">
                  {access.status === 'ready' || access.status === 'checking' ? 'Chargement…' : 'Indisponible'}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {copy.analysisMd.trim() && (
        <section aria-labelledby="viewer-analysis-title" className="mt-10">
          <h2 id="viewer-analysis-title" className="mb-3 text-xl font-bold tracking-tight text-brand">
            {copy.kind === 'reference' ? 'Ce qu’elle réussit' : 'Analyse'}
          </h2>
          <div className="rounded-card border border-border bg-surface p-4 sm:p-6">
            <Markdown source={copy.analysisMd} size="large" />
          </div>
        </section>
      )}
    </FullScreenReader>
  );
}
