import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, BookOpen, ChevronRight, FileText, Maximize2, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/EmptyState';
import { MarkdownPreview } from '../../ui/Markdown';
import { useOpenReader, useRestoreReturn } from '../../ui/readerReturn';
import { NotFoundArt } from '../../ui/illustrations';
import { PageHeader } from '../../ui/PageHeader';
import { useTheme } from '../../ui/useTheme';
import { subjectDisplay } from '../../lib/color';
import { formatShortDate } from '../../lib/dates';
import { excerpt } from '../../lib/excerpt';
import { useAppStore } from '../../store/useAppStore';
import { showToast } from '../../ui/toast';
import { countCards } from '../cards/cardsText';
import { ReviseCards } from '../cards/ReviseCards';
import { useFiches } from '../cards/useFiches';
import { NewFicheForm } from '../fiches/NewFicheForm';
import { NewChapterForm } from '../chapters/NewChapterForm';
import { chapterLabel, sortChapters } from '../chapters/chapters';
import { sortFiches, STATUS_LABELS, STATUS_TONES } from '../fiches/fiches';
import { effectiveLevel, levelBadgeOf } from '../mastery/mastery';
import { StatusRing } from '../fiches/StatusChart';
import { formatDuration, totalMinutes } from '../study/study';
import { SubjectForm } from './SubjectForm';
import { CopiesCard } from '../copies/CopyList';
import { ProfilesCard } from '../copies/ProfilesCard';

export function SubjectPage() {
  const { subjectId } = useParams();
  const navigate = useNavigate();
  const subject = useAppStore((s) => s.subjects.find((x) => x.id === subjectId));
  const allFiches = useFiches();
  const allCards = useAppStore((s) => s.cards);
  const cards = useMemo(() => allCards.filter((card) => card.subjectId === subjectId), [allCards, subjectId]);
  const allChapters = useAppStore((s) => s.chapters);
  const deadlineCount = useAppStore((s) => s.deadlines.filter((d) => d.subjectId === subjectId).length);
  const timedMinutes = useAppStore((s) => totalMinutes(s.studySessions.filter((x) => x.subjectId === subjectId)));
  const upsertSubject = useAppStore((s) => s.upsertSubject);
  const deleteSubject = useAppStore((s) => s.deleteSubject);
  const [editing, setEditing] = useState(false);
  const [creatingFiche, setCreatingFiche] = useState(false);
  const [creatingChapter, setCreatingChapter] = useState(false);
  const theme = useTheme();
  const openReader = useOpenReader();
  useRestoreReturn();

  const back = (
    <Link to="/matieres" className="inline-flex items-center gap-1 font-medium text-muted hover:text-text">
      <ArrowLeft size={14} aria-hidden="true" /> Matières
    </Link>
  );

  if (!subject) {
    return (
      <>
        <PageHeader title="Matière introuvable" back={back} />
        <EmptyState icon={BookOpen} art={<NotFoundArt className="h-28 w-auto" />} title="Cette matière n’existe pas ou a été supprimée." />
      </>
    );
  }

  const fiches = sortFiches(allFiches.filter((f) => f.subjectId === subject.id));
  const chapters = sortChapters(allChapters.filter((c) => c.subjectId === subject.id));
  const chapterById = new Map(chapters.map((c) => [c.id, c]));

  function handleDelete() {
    if (!subject) return;
    const parts = [
      fiches.length > 0 && `${fiches.length} fiche${fiches.length > 1 ? 's' : ''}`,
      cards.length > 0 && countCards(cards.length),
      timedMinutes > 0 && `${formatDuration(timedMinutes)} de temps chronométré`,
      deadlineCount > 0 && `${deadlineCount} échéance${deadlineCount > 1 ? 's' : ''}`,
      subject.teacherId && 'le profil du prof',
    ].filter(Boolean);
    const details = parts.length > 0 ? ` avec ${parts.join(', ')}` : '';
    if (!window.confirm(`Supprimer « ${subject.name} »${details} ? Tu pourras annuler juste après.`)) return;
    deleteSubject(subject.id);
    showToast('Matière supprimée', { label: 'Annuler', run: () => useAppStore.getState().undo() });
    navigate('/matieres');
  }

  return (
    <>
      <PageHeader
        title={subject.name}
        subtitle={
          <span className="inline-flex items-center gap-2">
            <span className="h-3 w-3 rounded-full" style={{ backgroundColor: subjectDisplay(subject.color, theme).color }} aria-hidden="true" />
            Coefficient {subject.coef}
            {timedMinutes > 0 && ` · ${formatDuration(timedMinutes)} chronométrée${timedMinutes > 1 ? 's' : ''}`}
          </span>
        }
        back={back}
        actions={
          !editing && (
            <>
              <Button variant="secondary" onClick={() => setEditing(true)}>
                <Pencil size={16} aria-hidden="true" /> Modifier
              </Button>
              <Button variant="danger" onClick={handleDelete}>
                <Trash2 size={16} aria-hidden="true" /> Supprimer
              </Button>
            </>
          )
        }
      />

      {editing && (
        <Card className="mb-6" aria-label="Modifier la matière">
          <SubjectForm
            initial={subject}
            defaultColor={subject.color}
            onSubmit={(next) => {
              upsertSubject(next);
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
        </Card>
      )}

      {cards.some((card) => !card.suspended) && (
        <Card className="mb-6" aria-label="Flashcards de la matière">
          <ReviseCards scope={{ kind: 'matiere', id: subject.id }} cards={cards} />
        </Card>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="flex min-w-0 flex-col gap-6">
        <Card aria-labelledby="chapters-title">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="chapters-title" className="text-heading text-brand">
              Chapitres
            </h2>
            {!creatingChapter && (
              <Button variant="secondary" onClick={() => setCreatingChapter(true)}>
                <Plus size={16} aria-hidden="true" /> Nouveau chapitre
              </Button>
            )}
          </div>
          {creatingChapter && (
            <div className="mb-4 rounded-control border border-border bg-surface-sunken/50 p-3">
              <NewChapterForm
                subjectId={subject.id}
                onCreated={(chapterId) => navigate(`/chapitres/${chapterId}`, { state: { edit: true } })}
                onCancel={() => setCreatingChapter(false)}
              />
            </div>
          )}
          {chapters.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted">
              Aucun chapitre. Un chapitre contient le cours complet ; tes fiches s’y rangent ensuite.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {chapters.map((chapter) => {
                const count = allFiches.filter((f) => f.chapterId === chapter.id).length;
                const { level } = effectiveLevel(chapter, subject.kind, allFiches);
                return (
                  <li key={chapter.id} className="py-1.5">
                    <div className="flex items-center gap-1">
                      <Link
                        to={`/chapitres/${chapter.id}`}
                        className="group -ml-2 flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 rounded-control sm:flex-nowrap px-2 py-1.5 transition-colors hover:bg-surface-sunken"
                      >
                        <BookOpen size={16} className="shrink-0 text-primary" aria-hidden="true" />
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 text-sm font-semibold">{chapterLabel(chapter)}</span>
                          <span className="block text-caption text-muted">
                            {chapter.contentMd.trim() ? 'Cours rédigé' : 'Cours à rédiger'} · {count} fiche{count > 1 ? 's' : ''}
                          </span>
                        </span>
                        <span className="order-last w-full pl-7 sm:order-none sm:w-auto sm:pl-0">
                          <Badge tone={level === undefined ? 'neutral' : 'primary'}>{levelBadgeOf(level)}</Badge>
                        </span>
                        <ChevronRight size={16} className="text-muted transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                      </Link>
                      {chapter.contentMd.trim() && (
                        <FullScreenButton
                          id={`open-chapter-${chapter.id}`}
                          label={chapterLabel(chapter)}
                          onClick={() => openReader(`/chapitres/${chapter.id}/plein-ecran`, `open-chapter-${chapter.id}`)}
                        />
                      )}
                    </div>
                    <ItemPreview source={chapter.contentMd} />
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card aria-labelledby="fiches-title">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 id="fiches-title" className="text-heading text-brand">
              Fiches
            </h2>
            {!creatingFiche && (
              <Button variant="secondary" onClick={() => setCreatingFiche(true)}>
                <Plus size={16} aria-hidden="true" /> Nouvelle fiche
              </Button>
            )}
          </div>

          {creatingFiche && (
            <div className="mb-4 rounded-control border border-border bg-surface-sunken/50 p-3">
              <NewFicheForm
                subjectId={subject.id}
                onCreated={(ficheId) => navigate(`/fiches/${ficheId}`, { state: { edit: true } })}
                onCancel={() => setCreatingFiche(false)}
              />
            </div>
          )}

          {fiches.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">
              Aucune fiche. Crée-en une avec « Nouvelle fiche » ou{' '}
              <Link to="/import" className="font-medium text-primary hover:underline">
                importe celles rédigées avec Claude
              </Link>
              .
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {fiches.map((fiche) => (
                <li key={fiche.id} className="py-1.5">
                  <div className="flex items-center gap-1">
                    <Link
                      to={`/fiches/${fiche.id}`}
                      className="fx-icon -ml-2 flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 rounded-control sm:flex-nowrap px-2 py-1.5 transition-colors hover:bg-surface-sunken"
                    >
                      <FileText size={16} className="shrink-0 text-muted" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-sm font-semibold">{fiche.title}</span>
                        {fiche.chapterId && chapterById.get(fiche.chapterId) && (
                          <span className="block truncate text-caption text-muted">{chapterLabel(chapterById.get(fiche.chapterId)!)}</span>
                        )}
                      </span>
                      <span className="hidden text-caption tabular-nums text-muted sm:inline">{formatShortDate(fiche.courseDate)}</span>
                      <span className="order-last w-full pl-7 sm:order-none sm:w-auto sm:pl-0">
                        <Badge tone={STATUS_TONES[fiche.status]}>{STATUS_LABELS[fiche.status]}</Badge>
                      </span>
                    </Link>
                    {fiche.contentMd.trim() && (
                      <FullScreenButton
                        id={`open-fiche-${fiche.id}`}
                        label={fiche.title}
                        onClick={() => openReader(`/fiches/${fiche.id}/plein-ecran`, `open-fiche-${fiche.id}`)}
                      />
                    )}
                  </div>
                  <ItemPreview source={fiche.contentMd} />
                </li>
              ))}
            </ul>
          )}
        </Card>
        </div>

        <div className="flex flex-col gap-6">
          {fiches.length > 0 && (
            <Card aria-labelledby="subject-status-title">
              <h2 id="subject-status-title" className="mb-4 text-heading text-brand">
                Avancement
              </h2>
              <StatusRing fiches={fiches} size={116} />
            </Card>
          )}
          <ProfilesCard subject={subject} />
          <CopiesCard subject={subject} />
        </div>
      </div>
    </>
  );
}

/** First lines of a course or a fiche (P2-M21), never cut inside a formula, a table or a block of code. */
function ItemPreview({ source }: { source: string }) {
  const { blocks } = useMemo(() => excerpt(source), [source]);
  if (blocks.length === 0) return null;
  return <MarkdownPreview blocks={blocks} className="ml-7 mr-2 mb-1" />;
}

/** « Plein écran » button of a chapter or a fiche: an icon on a phone, the icon and the word on a computer. */
function FullScreenButton({ id, label, onClick }: { id: string; label: string; onClick: () => void }) {
  return (
    <Button id={id} variant="ghost" className="min-h-11 min-w-11 shrink-0" onClick={onClick} aria-label={`Ouvrir en plein écran : ${label}`} title="Ouvrir en plein écran">
      <Maximize2 size={16} aria-hidden="true" />
      <span className="hidden lg:inline">Plein écran</span>
    </Button>
  );
}
