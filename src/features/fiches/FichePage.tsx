import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { ArrowLeft, CheckCircle2, FileText, Pencil, Trash2 } from 'lucide-react';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/EmptyState';
import { FichesArt, NotFoundArt } from '../../ui/illustrations';
import { Markdown } from '../../ui/Markdown';
import { PageHeader } from '../../ui/PageHeader';
import { formatLongDate, todayLocal } from '../../lib/dates';
import { FICHE_STATUSES } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { FicheEditor } from './FicheEditor';
import { STATUS_LABELS } from './fiches';

const statusActive: Record<(typeof FICHE_STATUSES)[number], string> = {
  a_revoir: 'bg-danger-soft text-danger border-danger/40',
  moyen: 'bg-warning-soft text-warning border-warning/40',
  maitrise: 'bg-success-soft text-success border-success/40',
};

export function FichePage() {
  const { ficheId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const fiche = useAppStore((s) => s.fiches.find((f) => f.id === ficheId));
  const subject = useAppStore((s) => s.subjects.find((x) => x.id === fiche?.subjectId));
  const upsertFiche = useAppStore((s) => s.upsertFiche);
  const deleteFiche = useAppStore((s) => s.deleteFiche);
  const [editing, setEditing] = useState(() => Boolean((location.state as { edit?: boolean } | null)?.edit));

  // Also clears the "open in edit mode" navigation state, so a reload shows the fiche.
  const stopEditing = () => {
    setEditing(false);
    navigate(location.pathname, { replace: true });
  };

  if (!fiche) {
    return (
      <>
        <PageHeader
          title="Fiche introuvable"
          back={
            <Link to="/matieres" className="inline-flex items-center gap-1 text-muted hover:text-text">
              <ArrowLeft size={14} aria-hidden="true" /> Matières
            </Link>
          }
        />
        <EmptyState
          icon={FileText}
          art={<NotFoundArt className="h-28 w-auto" />}
          title="Cette fiche n’existe pas ou a été supprimée."
          action={
            <Link to="/matieres" className="font-medium text-primary hover:underline">
              Revenir aux matières
            </Link>
          }
        />
      </>
    );
  }

  const back = subject ? (
    <Link to={`/matieres/${subject.id}`} className="inline-flex items-center gap-1 text-muted hover:text-text">
      <ArrowLeft size={14} aria-hidden="true" /> {subject.name}
    </Link>
  ) : null;

  function handleDelete() {
    if (!fiche || !window.confirm(`Supprimer la fiche « ${fiche.title} » ? Cette action est définitive.`)) return;
    deleteFiche(fiche.id);
    navigate(subject ? `/matieres/${subject.id}` : '/matieres');
  }

  if (editing) {
    return (
      <>
        <PageHeader title="Modifier la fiche" back={back} />
        <Card>
          <FicheEditor
            fiche={fiche}
            onSave={(next) => {
              upsertFiche(next);
              stopEditing();
            }}
            onCancel={stopEditing}
          />
        </Card>
      </>
    );
  }

  const today = todayLocal();

  return (
    <>
      <PageHeader
        title={fiche.title}
        subtitle={`Cours du ${formatLongDate(fiche.courseDate)}`}
        back={back}
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <Pencil size={16} aria-hidden="true" /> Modifier
            </Button>
            <Button variant="danger" onClick={handleDelete}>
              <Trash2 size={16} aria-hidden="true" /> Supprimer
            </Button>
          </>
        }
      />

      <Card className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div role="group" aria-label="Statut de la fiche" className="flex flex-wrap gap-1.5">
          {FICHE_STATUSES.map((status) => {
            const active = fiche.status === status;
            return (
              <button
                key={status}
                type="button"
                aria-pressed={active}
                onClick={() => upsertFiche({ ...fiche, status })}
                className={`fx-press rounded-full border px-3.5 py-1.5 text-caption font-semibold ${
                  active ? statusActive[status] : 'border-border text-muted hover:border-border-strong/60 hover:text-text'
                }`}
              >
                {STATUS_LABELS[status]}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">
            Dernière révision : {fiche.lastReviewedAt ? formatLongDate(fiche.lastReviewedAt) : 'jamais'}
          </span>
          <Button
            variant="secondary"
            onClick={() => upsertFiche({ ...fiche, lastReviewedAt: today })}
            disabled={fiche.lastReviewedAt === today}
          >
            <CheckCircle2 size={16} aria-hidden="true" /> Révisée aujourd’hui
          </Button>
        </div>
        {fiche.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {fiche.tags.map((tag) => (
              <Badge key={tag} tone="primary">
                {tag}
              </Badge>
            ))}
          </div>
        )}
      </Card>

      <Card className="sm:p-8">
        {fiche.contentMd.trim() ? (
          <article className="max-w-[72ch]">
            <Markdown source={fiche.contentMd} />
          </article>
        ) : (
          <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted">
            <FichesArt className="mb-1 h-24 w-auto" />
            <p>Cette fiche est vide.</p>
            <Button onClick={() => setEditing(true)}>
              <Pencil size={16} aria-hidden="true" /> Rédiger la fiche
            </Button>
          </div>
        )}
      </Card>
    </>
  );
}
