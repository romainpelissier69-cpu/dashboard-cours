import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Pause, Play, Plus, Square } from 'lucide-react';
import { AnimatedRing } from '../../ui/AnimatedRing';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { useTheme } from '../../ui/useTheme';
import { subjectDisplay } from '../../lib/color';
import { STUDY_TYPES, type Subject } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { sortSubjects } from '../subjects/subjects';
import { SessionDialog } from './SessionDialog';
import { decodeTarget, sessionTargetLabel, STUDY_TYPE_LABELS } from './study';
import { TargetSelect } from './TargetSelect';
import { elapsedMs, formatClock, isRunning, type TimerState } from './timer';
import { pauseStudy, resumeStudy, startStudy } from './timerActions';
import { ArtIcon } from '../../ui/ArtIcon';
import { useNow, useStudyTimer } from './useStudyTimer';
import { useStopTimer } from './useStopTimer';

/** One turn of the ring: a visual landmark only, the timer never stops on its own. */
const RING_LAP_MS = 25 * 60_000;

function SubjectDot({ subject }: { subject?: Subject }) {
  const theme = useTheme();
  return <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: subjectDisplay(subject?.color, theme).color }} aria-hidden="true" />;
}

function RunningTimer({ timer }: { timer: TimerState }) {
  const data = useAppStore(useShallow((s) => ({ subjects: s.subjects, fiches: s.fiches, chapters: s.chapters })));
  const running = isRunning(timer);
  const now = useNow(running);
  const spent = elapsedMs(timer, now);
  const { stop, dialog } = useStopTimer();
  const subject = data.subjects.find((s) => s.id === timer.subjectId);
  const target = sessionTargetLabel(timer, data);
  const clock = formatClock(spent);
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-6">
      <AnimatedRing size={148} thickness={10} value={(spent % RING_LAP_MS) / RING_LAP_MS} label={`Chronomètre : ${clock}${running ? '' : ', en pause'}`}>
        <span className="text-[1.9rem] font-extrabold leading-none tabular-nums tracking-tight text-brand" aria-hidden="true">
          {clock}
        </span>
        <span className="mt-1 text-caption font-semibold text-muted" aria-hidden="true">
          {running ? 'en cours' : 'en pause'}
        </span>
      </AnimatedRing>
      <div className="flex w-full min-w-0 flex-1 flex-col gap-3">
        <div className="text-center sm:text-left">
          <p className="flex items-center justify-center gap-2 font-semibold sm:justify-start">
            <SubjectDot subject={subject} />
            <span className="truncate">{subject?.name ?? 'Matière supprimée'}</span>
          </p>
          <p className="truncate text-caption text-muted">{[target, STUDY_TYPE_LABELS[timer.type]].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {running ? (
            <Button round className="min-h-[52px] text-base" onClick={pauseStudy}>
              <Pause size={18} aria-hidden="true" /> Pause
            </Button>
          ) : (
            <Button round className="min-h-[52px] text-base" onClick={resumeStudy}>
              <Play size={18} aria-hidden="true" /> Reprendre
            </Button>
          )}
          <Button round variant="secondary" className="min-h-[52px] text-base" onClick={stop}>
            <Square size={16} aria-hidden="true" /> Arrêter
          </Button>
        </div>
      </div>
      {dialog}
    </div>
  );
}

function StartTimer() {
  const theme = useTheme();
  const subjects = sortSubjects(useAppStore((s) => s.subjects));
  const [subjectId, setSubjectId] = useState<string>();
  const [target, setTarget] = useState('');
  const subject = subjects.find((s) => s.id === subjectId);
  return (
    <div className="flex flex-col gap-4">
      <fieldset>
        <legend className="text-sm font-semibold text-text">1. Matière</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {subjects.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={s.id === subjectId}
              onClick={() => {
                setSubjectId(s.id);
                setTarget('');
              }}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition-colors ${
                s.id === subjectId ? 'border-primary text-text ring-2 ring-primary/40' : 'border-border bg-surface-raised text-text hover:bg-surface-sunken'
              }`}
              style={s.id === subjectId ? { backgroundColor: subjectDisplay(s.color, theme).soft } : undefined}
            >
              <SubjectDot subject={s} />
              {s.name}
            </button>
          ))}
        </div>
      </fieldset>
      {subject && (
        <>
          <TargetSelect id="timer-target" subjectId={subject.id} value={target} onChange={setTarget} />
          <fieldset>
            <legend className="text-sm font-semibold text-text">2. Démarrer</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {STUDY_TYPES.map((type) => (
                <Button
                  key={type}
                  variant={type === 'cours' ? 'primary' : 'secondary'}
                  className="min-h-[52px] text-base"
                  aria-label={`Démarrer : ${STUDY_TYPE_LABELS[type]}`}
                  onClick={() => startStudy({ subjectId: subject.id, type, ...decodeTarget(target) })}
                >
                  <Play size={16} aria-hidden="true" /> {STUDY_TYPE_LABELS[type]}
                </Button>
              ))}
            </div>
          </fieldset>
        </>
      )}
    </div>
  );
}

/** « Chronomètre » card of Aujourd'hui: start in two taps (subject, then type), pause, resume, stop. */
export function TimerCard({ className = '' }: { className?: string }) {
  const timer = useStudyTimer();
  const [manual, setManual] = useState(false);
  return (
    <Card className={className} aria-labelledby="timer-title">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 id="timer-title" className="flex items-center gap-2 text-heading text-brand">
          <ArtIcon name="chrono" />
          Chronomètre
        </h2>
        <Button variant="ghost" className="min-h-[44px] px-2.5" onClick={() => setManual(true)}>
          <Plus size={16} aria-hidden="true" /> Saisir à la main
        </Button>
      </div>
      {timer ? <RunningTimer timer={timer} /> : <StartTimer />}
      {manual && <SessionDialog defaultSubjectId={timer?.subjectId} onClose={() => setManual(false)} />}
    </Card>
  );
}
