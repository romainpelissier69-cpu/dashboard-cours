import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { ArrowLeft, FileText, Maximize2, Pencil, Trash2 } from 'lucide-react';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/EmptyState';
import { FichesArt, NotFoundArt } from '../../ui/illustrations';
import { Markdown } from '../../ui/Markdown';
import { PageHeader } from '../../ui/PageHeader';
import { useOpenReader, useRestoreReturn } from '../../ui/readerReturn';
import { formatLongDate } from '../../lib/dates';
import type { Fiche } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { showToast } from '../../ui/toast';
import { CardsSection } from '../cards/CardsSection';
import { countCards } from '../cards/cardsText';
import { ficheStatus, statusSource } from '../cards/ficheStatus';
import { ReviseCards } from '../cards/ReviseCards';
import { chapterLabel } from '../chapters/chapters';
import { ReviewToggle } from '../revisions/ReviewToggle';
import { useReadingTime } from '../study/autoTime';
import { FicheEditor } from './FicheEditor';
import { STATUS_LABELS, STATUS_TONES } from './fiches';
import { StatusPicker } from './StatusPicker';

/** Chosen by hand as long as the fiche has no flashcard; then computed from them, and only shown (P2-M28). */
function FicheStatusField({ fiche }: { fiche: Fiche }) {
  const cards = useAppStore((s) => s.cards);
  const upsertFiche = useAppStore((s) => s.upsertFiche);
  const source = statusSource(fiche.id, cards);
  if (source === 'manual') return <StatusPicker label="Statut de la fiche" value={fiche.status} onChange={(status) => upsertFiche({ ...fiche, status })} />;
  const status = ficheStatus(fiche, cards);
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-muted">
      <Badge tone={STATUS_TONES[status]}>{STATUS_LABELS[status]}</Badge>
      {source === 'cards' ? 'Calculé par tes cartes' : 'Calculé par tes cartes dès que tu en auras vu la moitié'}
    </p>
  );
}

export function FichePage() {
  const { ficheId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const fiche = useAppStore((s) => s.fiches.find((f) => f.id === ficheId));
  const subject = useAppStore((s) => s.subjects.find((x) => x.id === fiche?.subjectId));
  const chapter = useAppStore((s) => s.chapters.find((c) => c.id === fiche?.chapterId));
  const upsertFiche = useAppStore((s) => s.upsertFiche);
  const deleteFiche = useAppStore((s) => s.deleteFiche);
  const allCards = useAppStore((s) => s.cards);
  const cards = useMemo(() => allCards.filter((card) => card.ficheId === ficheId), [allCards, ficheId]);
  const [editing, setEditing] = useState(() => Boolean((location.state as { edit?: boolean } | null)?.edit));
  const openReader = useOpenReader();
  useRestoreReturn();
  useReadingTime(!editing && fiche?.contentMd.trim() ? { subjectId: fiche.subjectId, type: 'fiche', ficheId: fiche.id } : null);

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

  const back = chapter ? (
    <Link to={`/chapitres/${chapter.id}`} className="inline-flex items-center gap-1 text-muted hover:text-text">
      <ArrowLeft size={14} aria-hidden="true" /> {chapterLabel(chapter)}
    </Link>
  ) : subject ? (
    <Link to={`/matieres/${subject.id}`} className="inline-flex items-center gap-1 text-muted hover:text-text">
      <ArrowLeft size={14} aria-hidden="true" /> {subject.name}
    </Link>
  ) : null;

  function handleDelete() {
    const details = cards.length > 0 ? ` et ${cards.length > 1 ? `ses ${countCards(cards.length)}` : 'sa carte'}` : '';
    if (!fiche || !window.confirm(`Supprimer la fiche « ${fiche.title} »${details} ? Tu pourras annuler juste après.`)) return;
    deleteFiche(fiche.id);
    showToast('Fiche supprimée', { label: 'Annuler', run: () => useAppStore.getState().undo() });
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

  return (
    <>
      <PageHeader
        title={fiche.title}
        subtitle={`Cours du ${formatLongDate(fiche.courseDate)}`}
        back={back}
        actions={
          <>
            {fiche.contentMd.trim() && (
              <Button
                id="open-full-screen"
                variant="secondary"
                onClick={() => openReader(`/fiches/${fiche.id}/plein-ecran`, 'open-full-screen')}
              >
                <Maximize2 size={16} aria-hidden="true" /> Plein écran
              </Button>
            )}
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
        <FicheStatusField fiche={fiche} />
        <ReviewToggle kind="fiche" item={fiche} />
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

      <CardsSection key={fiche.id} title="Cartes" cards={cards} owner={{ subjectId: fiche.subjectId, ficheId: fiche.id }} className="mb-6">
        <ReviseCards scope={{ kind: 'fiche', id: fiche.id }} cards={cards} />
      </CardsSection>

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
