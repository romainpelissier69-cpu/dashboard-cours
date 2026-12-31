import { Link } from 'react-router';
import { Pencil, Trash2 } from 'lucide-react';
import { AnimatedNumber } from '../../ui/AnimatedNumber';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Pop } from '../../ui/Pop';
import { ProgressBar } from '../../ui/ProgressBar';
import { SubjectChip } from '../../ui/SubjectChip';
import { useSubjectDisplay, useSubjectWash } from '../../ui/subjectStyle';
import { formatLongDate } from '../../lib/dates';
import type { Deadline, Flashcard, Subject } from '../../lib/schemas';
import { deadlineReadiness, readinessText } from '../../lib/stats';
import { programCards } from '../cards/cardScope';
import { ReviseCards } from '../cards/ReviseCards';
import type { RevisionData } from '../revisions/revisions';
import { AutoProgramNote } from './AutoProgramNote';
import { countdown, deadlineCardId, DEADLINE_TYPE_LABELS, describeScope, formatTimeAndDuration, WEIGHT_LABELS } from './deadlines';
import { deadlineProgram, describeProgram, emptyAutoText, hasAutoProgram, thisExam } from './program';

const countdownStyles = {
  neutral: 'bg-surface-sunken text-muted',
  primary: 'bg-primary-soft text-primary',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
} as const;

type Props = {
  deadline: Deadline;
  subject?: Subject;
  /** Where the program and the preparation are read. */
  data: RevisionData;
  cards: readonly Flashcard[];
  today: string;
  onEdit: () => void;
  /** Opens the form on the program (« Corriger »). */
  onEditProgram: () => void;
  onDelete: () => void;
};

/** Countdown tile: « J- » and a number that counts up, or « Demain », « Aujourd'hui », « Passée ». */
function CountdownTile({ date, today }: { date: string; today: string }) {
  const remaining = countdown(date, today);
  return (
    <div
      className={`flex h-[4.25rem] w-[4.25rem] shrink-0 flex-col items-center justify-center rounded-[1rem] sm:h-20 sm:w-20 ${countdownStyles[remaining.tone]}`}
      aria-hidden="true"
    >
      {remaining.days >= 2 ? (
        <Pop popKey={remaining.days} className="flex flex-col items-center leading-none">
          <span className="text-caption font-bold opacity-80">J-</span>
          <span className="text-[1.65rem] font-extrabold tracking-tight sm:text-[1.9rem]">
            <AnimatedNumber value={remaining.days} />
          </span>
        </Pop>
      ) : (
        <Pop popKey={remaining.label} className="px-1 text-center text-caption font-extrabold leading-tight">
          {remaining.label}
        </Pop>
      )}
    </div>
  );
}

export function DeadlineCard({ deadline, subject, data, cards, today, onEdit, onEditProgram, onDelete }: Props) {
  const remaining = countdown(deadline.date, today);
  const timing = formatTimeAndDuration(deadline);
  const past = remaining.days < 0;
  const readiness = deadlineReadiness(deadline, data, today);
  const program = deadlineProgram(deadline, data, today);
  const auto = program.source === 'auto';
  const byChapters = readiness.unit === 'chapitre';
  const display = useSubjectDisplay(subject?.color);
  const subjectWash = useSubjectWash();

  return (
    <article
      id={deadlineCardId(deadline.id)}
      tabIndex={-1}
      className={`surface-card fx-lift flex flex-wrap gap-4 rounded-card border p-4 sm:p-5 ${
        deadline.type === 'composition'
          ? 'border-accent-strong/30 bg-accent/60 hover:border-accent-strong/50'
          : 'border-border hover:border-border-strong/40'
      } ${past ? 'opacity-70' : ''}`}
      style={{ backgroundImage: subjectWash(display.soft) }}
      aria-label={`${deadline.title}, ${remaining.label}`}
    >
      <CountdownTile date={deadline.date} today={today} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-heading text-brand">{deadline.title}</h3>
          <Badge tone="primary">{DEADLINE_TYPE_LABELS[deadline.type]}</Badge>
          {deadline.weight === 3 && <Badge tone="danger">{WEIGHT_LABELS[3]}</Badge>}
        </div>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-muted">
          {subject ? (
            <Link to={`/matieres/${subject.id}`} className="min-w-0 max-w-full rounded-full hover:underline">
              <SubjectChip color={subject.color}>{subject.name}</SubjectChip>
            </Link>
          ) : (
            <SubjectChip color={undefined}>Matière inconnue</SubjectChip>
          )}
          <span>{formatLongDate(deadline.date)}</span>
          {timing && ` · ${timing}`}
        </p>
        <p className="mt-1 text-caption text-muted">
          {auto && program.empty
            ? emptyAutoText(deadline, program)
            : `${byChapters || auto ? 'Programme' : 'Périmètre'} : ${auto ? describeProgram(program) : describeScope(deadline, data.fiches, data.chapters)}`}
        </p>
        <AutoProgramNote deadline={deadline} program={program} today={today} onCorrect={onEditProgram} />
        {readiness.total > 0 && (
          <div className="mt-3 flex max-w-sm flex-col gap-1.5">
            <ProgressBar
              className="h-1.5 w-full"
              value={readiness.ratio}
              tone={readiness.ratio === 1 ? 'success' : 'primary'}
              color={readiness.ratio === 1 ? undefined : display.color}
              label={`Préparation de ${deadline.title}`}
              delay={0.3}
            />
            <p className="text-caption font-semibold tabular-nums text-muted">{readinessText(readiness)}</p>
          </div>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-end justify-start gap-1">
        <Button variant="ghost" className="px-2 py-2" onClick={onEdit} aria-label={`Modifier ${deadline.title}`}>
          <Pencil size={16} aria-hidden="true" />
        </Button>
        <Button variant="ghost" className="px-2 py-2" onClick={onDelete} aria-label={`Supprimer ${deadline.title}`}>
          <Trash2 size={16} aria-hidden="true" />
        </Button>
      </div>
      {hasAutoProgram(deadline.type) && (
        <ReviseCards
          className="w-full border-t border-border pt-3"
          scope={{ kind: 'ds', id: deadline.id }}
          cards={programCards(program, cards, data.fiches)}
          label={`Réviser ${thisExam(deadline.type)}`}
          name={deadline.title}
        />
      )}
    </article>
  );
}
