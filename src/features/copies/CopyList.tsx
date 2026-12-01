// Lists of copies on the subject page (P2-M23): « Copies et sujets » (the student's graded copies and practice
// exams) and the reference copies of the teacher's tab. A thumbnail, the title, the kind, the date and the grade.
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Award, FileStack, Plus } from 'lucide-react';
import { Badge } from '../../ui/Badge';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/EmptyState';
import { formatShortDate } from '../../lib/dates';
import type { Copy, CopyKind, Subject } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { COPY_KIND_LABELS, copiesOf, formatGrade, thumbPath } from './copies';
import { CopyThumb } from './CopyThumb';
import { useFileAccess, useSignedUrls } from './fileAccess';

const linkButtonClass =
  'fx-press inline-flex min-h-11 items-center justify-center gap-2 rounded-control border border-border bg-surface px-4 text-sm font-semibold text-text hover:bg-surface-sunken';

/** The first photo of a copy with a preview: shown in the lists. */
function coverOf(copy: Copy) {
  return copy.files?.find((f) => f.thumb) ?? copy.files?.[0];
}

function CopyRows({ copies }: { copies: Copy[] }) {
  const withFiles = copies.some((c) => (c.files?.length ?? 0) > 0);
  const access = useFileAccess(withFiles);
  const covers = useMemo(() => copies.map(coverOf), [copies]);
  const urls = useSignedUrls(access, covers.flatMap((f) => (f?.thumb ? [thumbPath(f.path)] : [])));
  return (
    <ul className="flex flex-col gap-1">
      {copies.map((copy, index) => {
        const cover = covers[index];
        const count = copy.files?.length ?? 0;
        return (
          <li key={copy.id}>
            <Link to={`/copies/${copy.id}`} className="fx-press -mx-2 flex min-h-14 items-center gap-3 rounded-control px-2 py-2 hover:bg-surface-sunken">
              <CopyThumb file={cover} url={cover?.thumb ? urls[thumbPath(cover.path)] : undefined} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{copy.title}</span>
                <span className="block text-xs text-muted">
                  {COPY_KIND_LABELS[copy.kind]} · {formatShortDate(copy.date)}
                  {count > 0 && ` · ${count} fichier${count > 1 ? 's' : ''}`}
                </span>
              </span>
              {copy.grade && <Badge tone="primary">{formatGrade(copy.grade)}</Badge>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

const FILTERS: { id: 'all' | CopyKind; label: string }[] = [
  { id: 'all', label: 'Tout' },
  { id: 'copie', label: 'Copies' },
  { id: 'entrainement', label: 'Entraînements' },
];

/** « Copies et sujets » of a subject: graded copies and practice exams. */
export function CopiesCard({ subject }: { subject: Subject }) {
  const all = useAppStore((s) => s.copies);
  const [filter, setFilter] = useState<'all' | CopyKind>('all');
  const mine = useMemo(() => copiesOf(all, subject.id, ['copie', 'entrainement']), [all, subject.id]);
  const shown = filter === 'all' ? mine : mine.filter((c) => c.kind === filter);
  const newLink = `/matieres/${subject.id}/copies/nouvelle${filter === 'entrainement' ? '?type=entrainement' : ''}`;

  return (
    <Card aria-labelledby="copies-title">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="copies-title" className="text-heading text-brand">
          Copies et sujets
        </h2>
        <Link to={newLink} className={linkButtonClass}>
          <Plus size={16} aria-hidden="true" /> Ajouter
        </Link>
      </div>
      {mine.length > 0 && (
        <div role="group" aria-label="Afficher" className="mb-3 grid grid-cols-3 rounded-control border border-border bg-surface-sunken p-1">
          {FILTERS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
              className={`fx-press min-h-10 rounded-[0.55rem] px-2 text-sm font-semibold ${
                filter === id ? 'border border-border bg-surface-raised text-text shadow-card' : 'text-muted hover:text-text'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {mine.length === 0 ? (
        <EmptyState
          icon={FileStack}
          title="Aucune copie pour l’instant"
          text="Ajoute tes copies corrigées et tes sujets d’entraînement : photos ou PDF, note et analyse."
          action={
            <Link to={newLink} className={linkButtonClass}>
              <Plus size={16} aria-hidden="true" /> Ajouter une copie
            </Link>
          }
        />
      ) : shown.length === 0 ? (
        <p className="py-3 text-sm text-muted">Rien dans cette catégorie.</p>
      ) : (
        <CopyRows copies={shown} />
      )}
    </Card>
  );
}

/** Reference copies of very good students, in the teacher's tab (anonymized). */
export function ReferenceCopies({ subject }: { subject: Subject }) {
  const all = useAppStore((s) => s.copies);
  const references = useMemo(() => copiesOf(all, subject.id, ['reference']), [all, subject.id]);
  return (
    <section aria-labelledby="reference-copies-title" className="mt-5 border-t border-border pt-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 id="reference-copies-title" className="flex items-center gap-1.5 text-sm font-bold text-brand">
          <Award size={16} aria-hidden="true" /> Copies de référence
        </h3>
        <Link to={`/matieres/${subject.id}/copies/nouvelle?type=reference`} className={linkButtonClass} aria-label="Ajouter une copie de référence">
          <Plus size={16} aria-hidden="true" /> Ajouter
        </Link>
      </div>
      {references.length === 0 ? (
        <p className="text-sm text-muted">Les très bonnes copies d’autres élèves, sans leur nom : ce qu’elles réussissent, ce dont t’inspirer.</p>
      ) : (
        <CopyRows copies={references} />
      )}
    </section>
  );
}
