import { useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { ArrowLeft, BookOpen, ChevronDown, ChevronUp, FileText, Maximize2, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { EmptyState } from '../../ui/EmptyState';
import { FichesArt, NotFoundArt } from '../../ui/illustrations';
import { Markdown } from '../../ui/Markdown';
import { PageHeader } from '../../ui/PageHeader';
import { useOpenReader, useRestoreReturn } from '../../ui/readerReturn';
import { formatLongDate, formatShortDate } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import { showToast } from '../../ui/toast';
import { cardsOfChapters } from '../cards/cardScope';
import { CardsSection } from '../cards/CardsSection';
import { countCards } from '../cards/cardsText';
import { ReviseCards } from '../cards/ReviseCards';
import { useFiches } from '../cards/useFiches';
import { NewFicheForm } from '../fiches/NewFicheForm';
import { ReviewToggle } from '../revisions/ReviewToggle';
import { useReadingTime } from '../study/autoTime';
import { STATUS_LABELS, STATUS_TONES } from '../fiches/fiches';
import { ChapterMastery } from '../mastery/ChapterMastery';
import { ChapterPractices } from '../mastery/ChapterPractices';
import { ChapterEditor } from './ChapterEditor';
import { chapterLabel, fichesOfChapter } from './chapters';

/** Past this many fiches, the list scrolls instead of growing the page. */
const FICHES_SCROLL_THRESHOLD = 5;
const FICHES_SCROLL_STEP = 168;

/** One chapter: the complete course, its mastery, and the fiches attached to it. */
export function ChapterPage() {
  const { chapterId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const chapter = useAppStore((s) => s.chapters.find((c) => c.id === chapterId));
  const subject = useAppStore((s) => s.subjects.find((x) => x.id === chapter?.subjectId));
  const allFiches = useFiches();
  const allCards = useAppStore((s) => s.cards);
  const cards = useMemo(() => (chapterId === undefined ? [] : cardsOfChapters([chapterId], allCards, allFiches)), [chapterId, allCards, allFiches]);
  const upsertChapter = useAppStore((s) => s.upsertChapter);
  const deleteChapter = useAppStore((s) => s.deleteChapter);
  const [editing, setEditing] = useState(() => Boolean((location.state as { edit?: boolean } | null)?.edit));
  const openReader = useOpenReader();
  useRestoreReturn();
  useReadingTime(!editing && chapter?.contentMd.trim() ? { subjectId: chapter.subjectId, type: 'cours', chapterId: chapter.id } : null);
  const [creatingFiche, setCreatingFiche] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fichesListRef = useRef<HTMLUListElement>(null);
  const scrollFiches = (direction: 1 | -1) => fichesListRef.current?.scrollBy?.({ top: direction * FICHES_SCROLL_STEP, behavior: 'smooth' });

  const stopEditing = () => {
    setEditing(false);
    navigate(location.pathname, { replace: true });
  };

  if (!chapter) {
    return (
      <>
        <PageHeader
          title="Chapitre introuvable"
          back={
            <Link to="/matieres" className="inline-flex items-center gap-1 text-muted hover:text-text">
              <ArrowLeft size={14} aria-hidden="true" /> Matières
            </Link>
          }
        />
        <EmptyState icon={BookOpen} art={<NotFoundArt className="h-28 w-auto" />} title="Ce chapitre n’existe pas ou a été supprimé." />
      </>
    );
  }

  const label = chapterLabel(chapter);
  const fiches = fichesOfChapter(allFiches, chapter.id);
  /** Attached to the chapter itself: they go with it. The others belong to its fiches. */
  const ownCards = cards.filter((card) => card.ficheId === undefined);
  const back = subject ? (
    <Link to={`/matieres/${subject.id}`} className="inline-flex items-center gap-1 font-medium text-muted hover:text-text">
      <ArrowLeft size={14} aria-hidden="true" /> {subject.name}
    </Link>
  ) : null;

  if (editing) {
    return (
      <>
        <PageHeader title="Modifier le chapitre" back={back} />
        <Card>
          <ChapterEditor
            chapter={chapter}
            onSave={(next) => {
              upsertChapter(next);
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
        title={label}
        subtitle={chapter.startDate ? `Depuis le ${formatLongDate(chapter.startDate)}` : subject?.name}
        back={back}
        actions={
          <>
            {chapter.contentMd.trim() && (
              <Button
                id="open-full-screen"
                variant="secondary"
                onClick={() => openReader(`/chapitres/${chapter.id}/plein-ecran`, 'open-full-screen')}
              >
                <Maximize2 size={16} aria-hidden="true" /> Plein écran
              </Button>
            )}
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <Pencil size={16} aria-hidden="true" /> Modifier
            </Button>
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={16} aria-hidden="true" /> Supprimer
            </Button>
          </>
        }
      />

      <Card className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <ReviewToggle kind="chapter" item={chapter} />
        <ReviseCards scope={{ kind: 'chapitre', id: chapter.id }} cards={cards} />
      </Card>
      {ownCards.length > 0 && (
        <CardsSection key={chapter.id} title="Cartes sans fiche" cards={ownCards} owner={{ subjectId: chapter.subjectId, chapterId: chapter.id }} className="mb-6" />
      )}

      <ChapterMastery chapter={chapter} subject={subject} />
      <ChapterPractices chapter={chapter} subject={subject} />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <Card className="sm:p-8" aria-labelledby="course-title">
          <h2 id="course-title" className="sr-only">
            Cours
          </h2>
          {chapter.contentMd.trim() ? (
            <article className="max-w-[72ch]">
              <Markdown source={chapter.contentMd} />
            </article>
          ) : (
            <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted">
              <FichesArt className="mb-1 h-24 w-auto" />
              <p className="font-semibold text-text">Le cours n’est pas encore rédigé.</p>
              <p className="max-w-sm">Rédige-le ici, ou demande au chat Claude le cours complet de ce chapitre et importe-le.</p>
              <Button className="mt-2" onClick={() => setEditing(true)}>
                <Pencil size={16} aria-hidden="true" /> Rédiger le cours
              </Button>
            </div>
          )}
        </Card>

        <Card flush aria-labelledby="chapter-fiches-title">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <h2 id="chapter-fiches-title" className="text-heading text-brand">
              Fiches
            </h2>
            <div className="flex items-center gap-1">
              {fiches.length > FICHES_SCROLL_THRESHOLD && (
                <>
                  <Button variant="ghost" className="px-2 py-1.5" onClick={() => scrollFiches(-1)} aria-label="Faire défiler les fiches vers le haut">
                    <ChevronUp size={16} aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" className="px-2 py-1.5" onClick={() => scrollFiches(1)} aria-label="Faire défiler les fiches vers le bas">
                    <ChevronDown size={16} aria-hidden="true" />
                  </Button>
                </>
              )}
              {!creatingFiche && (
                <Button variant="ghost" className="px-2 py-1.5" onClick={() => setCreatingFiche(true)} aria-label="Nouvelle fiche dans ce chapitre">
                  <Plus size={16} aria-hidden="true" />
                </Button>
              )}
            </div>
          </div>
          {creatingFiche && (
            <div className="border-b border-border bg-surface-sunken/50 p-3">
              <NewFicheForm
                subjectId={chapter.subjectId}
                chapterId={chapter.id}
                onCreated={(ficheId) => navigate(`/fiches/${ficheId}`, { state: { edit: true } })}
                onCancel={() => setCreatingFiche(false)}
              />
            </div>
          )}
          {fiches.length === 0 ? (
            <p className="px-4 py-5 text-sm text-muted">Aucune fiche dans ce chapitre. Une fiche résume un point précis du cours.</p>
          ) : (
            <ul
              ref={fichesListRef}
              className={`divide-y divide-border ${fiches.length > FICHES_SCROLL_THRESHOLD ? 'max-h-80 overflow-y-auto' : ''}`}
            >
              {fiches.map((fiche) => (
                <li key={fiche.id}>
                  <Link to={`/fiches/${fiche.id}`} className="flex items-center gap-2.5 px-4 py-2.5 transition-colors hover:bg-surface-sunken">
                    <FileText size={15} className="shrink-0 text-muted" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-sm font-semibold">{fiche.title}</span>
                      <span className="block text-caption text-muted">{formatShortDate(fiche.courseDate)}</span>
                    </span>
                    <Badge tone={STATUS_TONES[fiche.status]}>{STATUS_LABELS[fiche.status]}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {confirmDelete && (
        <ConfirmDialog
          title="Supprimer ce chapitre ?"
          message={`« ${label} » et son cours seront supprimés${ownCards.length > 0 ? `, avec ${countCards(ownCards.length)} sans fiche` : ''}. Ses fiches sont gardées (elles ne seront plus rangées dans un chapitre). Tu pourras annuler juste après.`}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            deleteChapter(chapter.id);
            showToast('Chapitre supprimé', { label: 'Annuler', run: () => useAppStore.getState().undo() });
            navigate(subject ? `/matieres/${subject.id}` : '/matieres');
          }}
        />
      )}
    </>
  );
}
