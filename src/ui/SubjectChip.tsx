import type { ReactNode } from 'react';
import { useSubjectDisplay } from './subjectStyle';

type Props = { color: string | undefined; children: ReactNode; className?: string };

/** Subject name in a pill tinted with its color, with a dot: the same mark on every screen. */
export function SubjectChip({ color, children, className = '' }: Props) {
  const display = useSubjectDisplay(color);
  return (
    <span
      className={`inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 text-caption font-semibold text-text ${className}`}
      style={{ backgroundColor: display.soft }}
    >
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: display.color }} aria-hidden="true" />
      <span className="min-w-0 truncate">{children}</span>
    </span>
  );
}
