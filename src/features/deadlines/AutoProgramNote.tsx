import { Link } from 'react-router';
import { Pencil } from 'lucide-react';
import type { Deadline } from '../../lib/schemas';
import { autoProgramRule, programFormPath, type DeadlineProgram } from './program';

type Props = {
  deadline: Deadline;
  program: DeadlineProgram;
  today: string;
  /** Opens the form in place (Échéances); without it, a link leads to the form. */
  onCorrect?: () => void;
};

/** « Programme automatique : chapitres depuis le DS du 7 décembre » and « Corriger »; nothing for a chosen program. */
export function AutoProgramNote({ deadline, program, today, onCorrect }: Props) {
  if (program.source !== 'auto') return null;
  const className =
    '-my-2 inline-flex min-h-[44px] items-center gap-1 font-semibold text-primary underline-offset-2 hover:underline md:my-0 md:min-h-0';
  const label = `Corriger le programme de ${deadline.title}`;
  const content = (
    <>
      <Pencil size={13} aria-hidden="true" /> Corriger
    </>
  );
  return (
    <p className="flex flex-wrap items-center gap-x-2 text-caption text-muted">
      <span>Programme automatique : {autoProgramRule(program, today)}</span>
      {onCorrect ? (
        <button type="button" className={className} aria-label={label} onClick={onCorrect}>
          {content}
        </button>
      ) : (
        <Link to={programFormPath(deadline.id)} className={className} aria-label={label}>
          {content}
        </Link>
      )}
    </p>
  );
}
