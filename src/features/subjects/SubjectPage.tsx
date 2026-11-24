import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, BookOpen, FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/EmptyState';
import { NotFoundArt } from '../../ui/illustrations';
import { PageHeader } from '../../ui/PageHeader';
import { useTheme } from '../../ui/useTheme';
import { subjectDisplay } from '../../lib/color';
import { formatShortDate } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import { NewFicheForm } from '../fiches/NewFicheForm';
import { sortFiches, STATUS_LABELS, STATUS_TONES } from '../fiches/fiches';
import { StatusRing } from '../fiches/StatusChart';
import { SubjectForm } from './SubjectForm';
import { TeacherSection } from './TeacherSection';

export function SubjectPage() {
  const { subjectId } = useParams();
  const navigate = useNavigate();
  const subject = useAppStore((s) => s.subjects.find((x) => x.id === subjectId));
  const allFiches = useAppStore((s) => s.fiches);
  const deadlineCount = useAppStore((s) => s.deadlines.filter((d) => d.subjectId === subjectId).length);
  const upsertSubject = useAppStore((s) => s.upsertSubject);
  const deleteSubject = useAppStore((s) => s.deleteSubject);
  const [editing, setEditing] = useState(false);
  const [creatingFiche, setCreatingFiche] = useState(false);
  const theme = useTheme();

  const back = (
    <Link to="/matieres" className="inline-flex items-center gap-1 font-medium text-muted hover:text-text">
      <ArrowLeft size={14} aria-hidden="true" /> Matières
    </Link>
  );

  if (!subject) {
    return (
      <>
        <PageHeader title="Matière introuvable" back={back} />
        <EmptyState icon={BookOpen} art={<NotFoundArt className="h-28 w-auto" />} title="Cette matière n'existe pas ou a été supprimée." />
      </>
    );
  }

  const fiches = sortFiches(allFiches.filter((f) => f.subjectId === subject.id));

  function handleDelete() {
    if (!subject) return;
    const parts = [
      fiches.length > 0 && `${fiches.length} fiche${fiches.length > 1 ? 's' : ''}`,
      deadlineCount > 0 && `${deadlineCount} échéance${deadlineCount > 1 ? 's' : ''}`,
      subject.teacherId && 'le profil du prof',
    ].filter(Boolean);
    const details = parts.length > 0 ? ` avec ${parts.join(', ')}` : '';
    if (!window.confirm(`Supprimer « ${subject.name} »${details} ? Cette action est définitive.`)) return;
    deleteSubject(subject.id);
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

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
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
                <li key={fiche.id}>
                  <Link
                    to={`/fiches/${fiche.id}`}
                    className="fx-icon -mx-2 flex items-center gap-3 rounded-control px-2 py-2.5 transition-colors hover:bg-surface-sunken"
                  >
                    <FileText size={16} className="shrink-0 text-muted" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{fiche.title}</span>
                    <span className="hidden text-caption tabular-nums text-muted sm:inline">{formatShortDate(fiche.courseDate)}</span>
                    <Badge tone={STATUS_TONES[fiche.status]}>{STATUS_LABELS[fiche.status]}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="flex flex-col gap-6">
          {fiches.length > 0 && (
            <Card aria-labelledby="subject-status-title">
              <h2 id="subject-status-title" className="mb-4 text-heading text-brand">
                Avancement
              </h2>
              <StatusRing fiches={fiches} size={116} />
            </Card>
          )}
          <TeacherSection subject={subject} />
        </div>
      </div>
    </>
  );
}
