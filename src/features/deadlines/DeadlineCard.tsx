import { Link } from 'react-router';
import { motion } from 'framer-motion';
import { Pencil, Trash2 } from 'lucide-react';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { formatLongDate } from '../../lib/dates';
import type { Deadline, Fiche, Subject } from '../../lib/schemas';
import { countdown, DEADLINE_TYPE_LABELS, describeScope, formatTimeAndDuration, WEIGHT_LABELS } from './deadlines';

const countdownColors = {
  neutral: 'text-muted',
  primary: 'text-primary',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
} as const;

type Props = {
  deadline: Deadline;
  subject?: Subject;
  fiches: Fiche[];
  today: string;
  onEdit: () => void;
  onDelete: () => void;
};

export function DeadlineCard({ deadline, subject, fiches, today, onEdit, onDelete }: Props) {
  const remaining = countdown(deadline.date, today);
  const timing = formatTimeAndDuration(deadline);
  const past = remaining.days < 0;

  return (
    <article
      className={`flex gap-4 rounded-card border border-border bg-surface p-4 shadow-card ${past ? 'opacity-70' : ''}`}
      aria-label={`${deadline.title}, ${remaining.label}`}
    >
      <span className="w-1.5 shrink-0 rounded-full" style={{ backgroundColor: subject?.color ?? '#cbd5e1' }} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold">{deadline.title}</h3>
          <Badge tone="primary">{DEADLINE_TYPE_LABELS[deadline.type]}</Badge>
          {deadline.weight === 3 && <Badge tone="danger">{WEIGHT_LABELS[3]}</Badge>}
        </div>
        <p className="mt-0.5 text-sm text-muted">
          {subject ? (
            <Link to={`/matieres/${subject.id}`} className="hover:underline">
              {subject.name}
            </Link>
          ) : (
            'Matière inconnue'
          )}
          {' · '}
          <span className="first-letter:uppercase">{formatLongDate(deadline.date)}</span>
          {timing && ` · ${timing}`}
        </p>
        <p className="mt-1 text-xs text-muted">Périmètre : {describeScope(deadline, fiches)}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end justify-between gap-2">
        <motion.span
          key={remaining.label}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className={`text-xl font-bold tabular-nums ${countdownColors[remaining.tone]}`}
        >
          {remaining.label}
        </motion.span>
        <div className="flex gap-1">
          <Button variant="ghost" onClick={onEdit} aria-label={`Modifier ${deadline.title}`}>
            <Pencil size={16} aria-hidden="true" />
          </Button>
          <Button variant="ghost" onClick={onDelete} aria-label={`Supprimer ${deadline.title}`}>
            <Trash2 size={16} aria-hidden="true" />
          </Button>
        </div>
      </div>
    </article>
  );
}
