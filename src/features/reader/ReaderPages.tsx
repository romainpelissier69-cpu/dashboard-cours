// Full-screen pages (P2-M21): a chapter's course or a fiche, read in a wide column; and the full teacher profile
// (P2-M22). No new data.
import { useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { BookOpen, FileText, UserRound } from 'lucide-react';
import { EmptyState } from '../../ui/EmptyState';
import { FullScreenReader } from '../../ui/FullScreenReader';
import { FichesArt, NotFoundArt } from '../../ui/illustrations';
import { Markdown } from '../../ui/Markdown';
import { formatLongDate } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import { chapterLabel } from '../chapters/chapters';
import { copiesOf, formatGrade } from '../copies/copies';
import { useReadingTime } from '../study/autoTime';
import { COUNT_FULL_SCREEN } from '../study/autoTimer';

const linkClass = 'font-medium text-primary hover:underline';
/** Same size as a heading of the notes (`##`), so the sections stay above them. */
const sectionTitleClass = 'mb-3 text-xl font-bold tracking-tight text-brand';

export function ChapterReaderPage() {
  const { chapterId } = useParams();
  const chapter = useAppStore((s) => s.chapters.find((c) => c.id === chapterId));
  const subject = useAppStore((s) => s.subjects.find((x) => x.id === chapter?.subjectId));
  useReadingTime(COUNT_FULL_SCREEN && chapter?.contentMd.trim() ? { subjectId: chapter.subjectId, type: 'cours', chapterId: chapter.id } : null);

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
  useReadingTime(COUNT_FULL_SCREEN && fiche?.contentMd.trim() ? { subjectId: fiche.subjectId, type: 'fiche', ficheId: fiche.id } : null);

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

export function TeacherProfilePage() {
  const { subjectId } = useParams();
  const subject = useAppStore((s) => s.subjects.find((x) => x.id === subjectId));
  const teacher = useAppStore((s) => s.teachers.find((t) => t.subjectId === subjectId));
  const copies = useAppStore((s) => s.copies);
  // Reference copies of very good students (P2-M23), with what they do well.
  const references = useMemo(() => (subjectId ? copiesOf(copies, subjectId, ['reference']) : []), [copies, subjectId]);
  const fallback = subject ? `/matieres/${subject.id}` : '/matieres';

  if (!subject || !teacher) {
    return (
      <FullScreenReader title="Profil du prof" fallback={fallback}>
        <EmptyState
          icon={UserRound}
          art={<NotFoundArt className="h-28 w-auto" />}
          title={subject ? `Aucun profil de prof pour ${subject.name}.` : 'Cette matière n’existe pas ou a été supprimée.'}
          action={
            subject && (
              <Link to={fallback} className={linkClass}>
                Créer le profil depuis la page {subject.name}
              </Link>
            )
          }
        />
      </FullScreenReader>
    );
  }

  return (
    <FullScreenReader title={`Profil de ${teacher.name}`} subtitle={`${subject.name} · mis à jour le ${formatLongDate(teacher.updatedAt)}`} fallback={fallback}>
      <div className="grid gap-6 md:grid-cols-2">
        <PointList id="teacher-expectations-title" title="Ce qu’il valorise" items={teacher.expectations} />
        <PointList id="teacher-pitfalls-title" title="Ce qu’il sanctionne" items={teacher.pitfalls} />
      </div>
      <section aria-labelledby="teacher-notes-title" className="mt-8">
        <h2 id="teacher-notes-title" className={sectionTitleClass}>
          Notes de méthode
        </h2>
        {teacher.methodNotes.trim() ? (
          <div className="rounded-card border border-border bg-surface p-4 sm:p-6">
            <Markdown source={teacher.methodNotes} size="large" />
          </div>
        ) : (
          <p className="text-muted">Pas encore de notes de méthode. Ajoute-les avec « Modifier » dans la carte du profil.</p>
        )}
      </section>
      {references.length > 0 && (
        <section aria-labelledby="teacher-references-title" className="mt-8">
          <h2 id="teacher-references-title" className={sectionTitleClass}>
            Copies de référence
          </h2>
          <ul className="flex flex-col gap-4">
            {references.map((copy) => (
              <li key={copy.id} className="rounded-card border border-border bg-surface p-4 sm:p-6">
                <Link to={`/copies/${copy.id}`} className="text-lg font-semibold text-primary hover:underline">
                  {copy.title}
                </Link>
                <p className="mb-3 text-sm text-muted">
                  {formatLongDate(copy.date)}
                  {copy.grade ? ` · ${formatGrade(copy.grade)}` : ''}
                  {copy.files?.length ? ` · ${copy.files.length} fichier${copy.files.length > 1 ? 's' : ''}` : ''}
                </p>
                {copy.analysisMd.trim() ? <Markdown source={copy.analysisMd} /> : <p className="text-muted">Pas encore d’analyse.</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </FullScreenReader>
  );
}

function PointList({ id, title, items }: { id: string; title: string; items: string[] }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className={sectionTitleClass}>
        {title}
      </h2>
      {items.length === 0 ? (
        <p className="text-muted">Rien de noté pour l’instant.</p>
      ) : (
        <ul className="list-disc pl-5 text-base leading-relaxed marker:text-primary">
          {items.map((item, index) => (
            <li key={index} className="my-1">
              {item}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
