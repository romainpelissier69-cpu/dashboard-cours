import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { ChevronDown, Pause, Pencil, Play, Plus, Square } from 'lucide-react';
import { AnimatedRing } from '../../ui/AnimatedRing';
import { ArtIcon } from '../../ui/ArtIcon';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { currentTimeLocal, todayLocal } from '../../lib/dates';
import type { StudySession } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { sortSubjects } from '../subjects/subjects';
import { lastWorkOf, startingSubject } from './quickStart';
import { SessionDialog } from './SessionDialog';
import { decodeTarget, encodeTarget, MANUAL_STUDY_TYPES, sessionLine, sessionTargetLabel, STUDY_TYPE_LABELS } from './study';
import { SubjectPicker } from './SubjectPicker';
import { TargetSelect } from './TargetSelect';
import { elapsedMs, formatClock, isRunning, type TimerState, type TimerTarget } from './timer';
import { changeStudy, pauseStudy, resumeStudy, startStudy } from './timerActions';
import { useStopTimer } from './useStopTimer';
import { useNow, useStudyTimer } from './useStudyTimer';

/** One turn of the ring: a visual landmark only, the timer never stops on its own. */
const RING_LAP_MS = 25 * 60_000;

type DetailsProps = { value: TimerTarget; onChange: (value: TimerTarget) => void; className?: string };

/** « Préciser »: the type and the chapter, folded. Nobody has to open it. */
function Details({ value, onChange, className = '' }: DetailsProps) {
  const data = useAppStore(useShallow((s) => ({ fiches: s.fiches, chapters: s.chapters })));
  const [open, setOpen] = useState(false);
  const { subjectId, type } = value;
  const chosen = [type !== 'exercices' && STUDY_TYPE_LABELS[type], sessionTargetLabel(value, data)].filter(Boolean).join(' · ');
  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((shown) => !shown)}
        className="-ml-2 inline-flex min-h-[44px] max-w-full items-center gap-1 rounded-control px-2 text-sm font-semibold text-muted hover:text-text"
      >
        <span className="min-w-0 truncate">Préciser{chosen && ` : ${chosen}`}</span>
        <ChevronDown size={16} aria-hidden="true" className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="mt-1 flex flex-col gap-4 text-left">
          <fieldset>
            <legend className="text-sm font-semibold text-text">Type</legend>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {MANUAL_STUDY_TYPES.map((other) => (
                <button
                  key={other}
                  type="button"
                  aria-pressed={type === other}
                  onClick={() => onChange({ ...value, type: other })}
                  className={`min-h-[44px] rounded-control border text-sm font-semibold ${
                    type === other ? 'border-primary/40 bg-primary-soft text-primary' : 'border-border text-text hover:bg-surface-sunken'
                  }`}
                >
                  {STUDY_TYPE_LABELS[other]}
                </button>
              ))}
            </div>
          </fieldset>
          <TargetSelect id="timer-target" subjectId={subjectId} value={encodeTarget(value)} onChange={(target) => onChange({ subjectId, type, ...decodeTarget(target) })} />
        </div>
      )}
    </div>
  );
}

function RunningTimer({ timer }: { timer: TimerState }) {
  const subjects = sortSubjects(useAppStore((s) => s.subjects));
  const running = isRunning(timer);
  const now = useNow(running);
  const spent = elapsedMs(timer, now);
  const { stop, dialog } = useStopTimer();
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
        {/* A fiche or a chapter belongs to its subject: it does not follow to another one. */}
        <SubjectPicker className="self-center sm:self-start" subjects={subjects} value={timer.subjectId} onChange={(subjectId) => changeStudy({ subjectId, type: timer.type })} />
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
        <Details className="-my-1.5 text-center sm:text-left" value={timer} onChange={changeStudy} />
      </div>
      {dialog}
    </div>
  );
}

function StartTimer() {
  const data = useAppStore(
    useShallow((s) => ({
      subjects: s.subjects,
      studySessions: s.studySessions,
      deadlines: s.deadlines,
      busySlots: s.busySlots,
      slotExceptions: s.slotExceptions,
      holidays: s.holidays,
      settings: s.settings,
    })),
  );
  /** What was chosen before starting; nothing most of the time. */
  const [choice, setChoice] = useState<TimerTarget>();
  const kept = choice && data.subjects.some((s) => s.id === choice.subjectId) ? choice : undefined;
  const target: TimerTarget = kept ?? { subjectId: startingSubject(data, todayLocal(), currentTimeLocal()) ?? '', type: 'exercices' };
  return (
    <div>
      <div className="flex items-center gap-2.5">
        <Button round className="min-h-[64px] flex-[5] whitespace-nowrap px-2 text-[1.25rem]" onClick={() => startStudy(target)}>
          <Play size={20} aria-hidden="true" /> Je bosse
        </Button>
        <SubjectPicker
          className="min-h-[52px] flex-[6] sm:flex-none"
          subjects={sortSubjects(data.subjects)}
          value={target.subjectId}
          onChange={(subjectId) => setChoice({ subjectId, type: target.type })}
        />
      </div>
      <Details className="mt-1.5" value={target} onChange={setChoice} />
    </div>
  );
}

/** The last work of the day, to say afterwards what it was. */
function LastSession({ today }: { today: string }) {
  const data = useAppStore(useShallow((s) => ({ subjects: s.subjects, fiches: s.fiches, chapters: s.chapters, studySessions: s.studySessions })));
  const [editing, setEditing] = useState<StudySession>();
  const last = lastWorkOf(today, data.studySessions);
  return (
    <>
      {last && (
        <button
          type="button"
          onClick={() => setEditing(last)}
          className="-mb-2 mt-1 flex min-h-[44px] w-full items-center gap-2 border-t border-border py-2 text-left text-caption text-muted hover:text-text"
        >
          <span className="line-clamp-2 min-w-0 flex-1 break-words">
            Dernière session : <span className="font-semibold text-text">{sessionLine(last, data)}</span>
          </span>
          <Pencil size={14} aria-hidden="true" className="shrink-0" />
        </button>
      )}
      {editing && <SessionDialog session={editing} onClose={() => setEditing(undefined)} />}
    </>
  );
}

/**
 * « Chronomètre » card of Aujourd'hui, for the work on paper (P2-M28): « Je bosse » starts in one tap, with the last
 * subject. Reading and flashcards are counted by themselves (`autoTime.ts`).
 */
export function TimerCard({ className = '' }: { className?: string }) {
  const timer = useStudyTimer();
  const [manual, setManual] = useState(false);
  return (
    // `min-w-0`: a long line inside is cut, it never widens the card.
    <Card className={`min-w-0 ${className}`} aria-labelledby="timer-title">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="timer-title" className="flex items-center gap-2 text-heading text-brand">
          <ArtIcon name="chrono" />
          Chronomètre
        </h2>
        <Button variant="ghost" className="-mr-2 min-h-[44px] px-2 text-[0.8125rem] font-medium" onClick={() => setManual(true)}>
          <Plus size={15} aria-hidden="true" /> Saisir à la main
        </Button>
      </div>
      {timer ? (
        <RunningTimer timer={timer} />
      ) : (
        <>
          <StartTimer />
          <LastSession today={todayLocal()} />
        </>
      )}
      {manual && <SessionDialog defaultSubjectId={timer?.subjectId} onClose={() => setManual(false)} />}
    </Card>
  );
}
