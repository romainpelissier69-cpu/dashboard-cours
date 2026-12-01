// Full-screen pages (P2-M21): a chapter's course or a fiche, read in a wide column. No new data.
import { Link, useParams } from 'react-router';
import { BookOpen, FileText } from 'lucide-react';
import { EmptyState } from '../../ui/EmptyState';
import { FullScreenReader } from '../../ui/FullScreenReader';
import { FichesArt, NotFoundArt } from '../../ui/illustrations';
import { Markdown } from '../../ui/Markdown';
import { formatLongDate } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import { chapterLabel } from '../chapters/chapters';

const linkClass = 'font-medium text-primary hover:underline';

export function ChapterReaderPage() {
  const { chapterId } = useParams();
  const chapter = useAppStore((s) => s.chapters.find((c) => c.id === chapterId));
  const subject = useAppStore((s) => s.subjects.find((x) => x.id === chapter?.subjectId));

  if (!chapter) {
    return (
      <FullScreenReader title="Chapitre introuvable" fallback="/matieres">
        <EmptyState icon={BookOpen} art={<NotFoundArt className="h-28 w-auto" />} title="Ce chapitre n’existe pas ou a été supprimé." />
      </FullScreenReader>
    );
  }

  return (
    <FullScreenReader
      title={chapterLabel(chapter)}
      subtitle={[subject?.name, 'cours complet'].filter(Boolean).join(' · ')}
      fallback={subject ? `/matieres/${subject.id}` : `/chapitres/${chapter.id}`}
    >
      {chapter.contentMd.trim() ? (
        <article>
          <Markdown source={chapter.contentMd} size="large" />
        </article>
      ) : (
        <EmptyState
          icon={BookOpen}
          art={<FichesArt className="h-24 w-auto" />}
          title="Le cours de ce chapitre n’est pas encore rédigé."
          action={
            <Link to={`/chapitres/${chapter.id}`} state={{ edit: true }} className={linkClass}>
              Rédiger le cours
            </Link>
          }
        />
      )}
    </FullScreenReader>
  );
}

export function FicheReaderPage() {
  const { ficheId } = useParams();
  const fiche = useAppStore((s) => s.fiches.find((f) => f.id === ficheId));
  const subject = useAppStore((s) => s.subjects.find((x) => x.id === fiche?.subjectId));
  const chapter = useAppStore((s) => s.chapters.find((c) => c.id === fiche?.chapterId));

  if (!fiche) {
    return (
      <FullScreenReader title="Fiche introuvable" fallback="/matieres">
        <EmptyState icon={FileText} art={<NotFoundArt className="h-28 w-auto" />} title="Cette fiche n’existe pas ou a été supprimée." />
      </FullScreenReader>
    );
  }

  const subtitle = [subject?.name, chapter && chapterLabel(chapter), `cours du ${formatLongDate(fiche.courseDate)}`].filter(Boolean).join(' · ');
  return (
    <FullScreenReader title={fiche.title} subtitle={subtitle} fallback={subject ? `/matieres/${subject.id}` : `/fiches/${fiche.id}`}>
      {fiche.contentMd.trim() ? (
        <article>
          <Markdown source={fiche.contentMd} size="large" />
        </article>
      ) : (
        <EmptyState
          icon={FileText}
          art={<FichesArt className="h-24 w-auto" />}
          title="Cette fiche est vide."
          action={
            <Link to={`/fiches/${fiche.id}`} state={{ edit: true }} className={linkClass}>
              Rédiger la fiche
            </Link>
          }
        />
      )}
    </FullScreenReader>
  );
}
