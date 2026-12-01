import { Link } from 'react-router';
import { BookOpen } from 'lucide-react';
import { Badge } from '../../ui/Badge';
import { useTheme } from '../../ui/useTheme';
import { subjectDisplay } from '../../lib/color';
import type { Subject } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { chapterLevelById, levelBadge } from '../mastery/mastery';
import { STATUS_LABELS, STATUS_TONES } from '../fiches/fiches';
import { countLabel, type RevisionUnit } from './revisions';

type Props = {
  unit: RevisionUnit;
  subject?: Subject;
  /** Small line under the title, e.g. « pour « DS 2 » · J-3 ». */
  context?: string;
  onToggle: (reviewed: boolean) => void;
};

/** A fiche or a chapter to check as revised today: no time, no pass, only « révisée N fois ». */
export function RevisionRow({ unit, subject, context, onToggle }: Props) {
  const color = subjectDisplay(subject?.color, useTheme()).color;
  // Level of mastery (P2-M19), next to the status; the sorting still follows the status.
  const level = useAppStore((s) => (unit.kind === 'chapter' ? chapterLevelById(unit.id, s) : undefined));
  return (
    <li className={`flex items-start gap-3 px-4 py-3 text-sm transition-colors hover:bg-surface-sunken/60 sm:px-5 ${unit.reviewedToday ? 'bg-surface-sunken/30' : ''}`}>
      {/* The padding gives the small checkbox a touch target of about 44 px. */}
      <label className="-m-3.5 flex cursor-pointer items-center p-3.5">
        <input
          type="checkbox"
          className="h-[1.05rem] w-[1.05rem] cursor-pointer accent-primary"
          checked={unit.reviewedToday}
          onChange={(e) => onToggle(e.target.checked)}
          aria-label={`${unit.title} : ${unit.kind === 'fiche' ? 'révisée' : 'révisé'} aujourd’hui`}
        />
      </label>
      <div className="min-w-0 flex-1">
        <p className={unit.reviewedToday ? 'text-muted line-through' : ''}>
          <Link to={unit.href} className="inline-flex items-center gap-1.5 font-semibold hover:text-primary hover:underline">
            {unit.kind === 'chapter' && <BookOpen size={14} className="shrink-0 text-primary" aria-hidden="true" />}
            <span className="break-words">{unit.title}</span>
          </Link>
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-muted">
          {subject && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
              {subject.name}
            </span>
          )}
          <Badge tone={STATUS_TONES[unit.status]}>{STATUS_LABELS[unit.status]}</Badge>
          {level !== undefined && <Badge tone="primary">{levelBadge(level)}</Badge>}
          <span>{countLabel(unit.count, unit.kind === 'fiche')}</span>
        </p>
        {context && <p className="mt-0.5 text-caption text-muted">{context}</p>}
      </div>
    </li>
  );
}
