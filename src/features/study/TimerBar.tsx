import { useEffect } from 'react';
import { Link } from 'react-router';
import { useShallow } from 'zustand/react/shallow';
import { Pause, Play, Square, Timer } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { STUDY_TYPE_LABELS } from './study';
import { elapsedMs, formatClock, isRunning } from './timer';
import { pauseStudy, resumeStudy } from './timerActions';
import { useNow, useStudyTimer } from './useStudyTimer';
import { useStopTimer } from './useStopTimer';

const iconButton =
  'fx-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface-raised text-text hover:bg-surface-sunken';

/**
 * Thin bar shown on every screen while the timer exists (but on Focus cours, which has the card): above the
 * bottom bar on a phone, at the bottom right on a computer.
 */
export function TimerBar({ hidden = false }: { hidden?: boolean }) {
  const timer = useStudyTimer();
  const subjects = useAppStore(useShallow((s) => s.subjects));
  const running = timer ? isRunning(timer) : false;
  const now = useNow(running && !hidden);
  const { stop, dialog } = useStopTimer();
  const shown = timer !== null && !hidden;
  useEffect(() => {
    // Lets the toast sit above the bar (index.css).
    if (!shown) return;
    document.documentElement.dataset.timer = '';
    return () => {
      delete document.documentElement.dataset.timer;
    };
  }, [shown]);
  if (!timer) return null;
  if (hidden) return dialog;
  const subject = subjects.find((s) => s.id === timer.subjectId)?.name ?? 'Révision';
  const clock = formatClock(elapsedMs(timer, now));
  return (
    <>
      <div
        role="region"
        aria-label="Chronomètre en cours"
        className="timer-bar fixed inset-x-3 z-30 flex items-center gap-2 rounded-full border border-border bg-surface-raised/95 py-1.5 pl-2 pr-1.5 shadow-pop backdrop-blur-xl md:inset-x-auto md:right-5 md:w-[22rem]"
      >
        <Link to="/cours" className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 rounded-full px-2" aria-label={`Chronomètre : ${subject}, ${clock}${running ? '' : ', en pause'}. Ouvrir Focus cours`}>
          <Timer size={18} aria-hidden="true" className={running ? 'shrink-0 text-primary' : 'shrink-0 text-muted'} />
          <span className="text-base font-extrabold tabular-nums text-brand" aria-hidden="true">
            {clock}
          </span>
          <span className="min-w-0 truncate text-caption text-muted" aria-hidden="true">
            {running ? subject : 'en pause'} · {STUDY_TYPE_LABELS[timer.type]}
          </span>
        </Link>
        {running ? (
          <button type="button" className={iconButton} onClick={pauseStudy} aria-label="Mettre en pause">
            <Pause size={17} aria-hidden="true" />
          </button>
        ) : (
          <button type="button" className={iconButton} onClick={resumeStudy} aria-label="Reprendre">
            <Play size={17} aria-hidden="true" />
          </button>
        )}
        <button type="button" className={iconButton} onClick={stop} aria-label="Arrêter et enregistrer">
          <Square size={15} aria-hidden="true" />
        </button>
      </div>
      {/* Room at the end of the page so the bar never hides the last lines. */}
      <div className="h-16 md:h-20" aria-hidden="true" />
      {dialog}
    </>
  );
}
