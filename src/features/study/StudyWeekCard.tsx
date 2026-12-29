import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import { AnimatedBars } from '../../ui/AnimatedBars';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { ProgressBar } from '../../ui/ProgressBar';
import { useTheme } from '../../ui/useTheme';
import { subjectDisplay } from '../../lib/color';
import { addDays, formatLongDate, formatWeekRange, startOfWeek, weekdayOf } from '../../lib/dates';
import type { StudySession } from '../../lib/schemas';
import { capitalizeFirst } from '../../lib/text';
import { useAppStore } from '../../store/useAppStore';
import { WEEKDAY_SHORT } from '../schedule/schedule';
import { useAutoTimeOn } from './autoTime';
import { SessionDialog } from './SessionDialog';
import { formatDuration, sessionLine, sessionsOn, weekMinutes, weekSummary } from './study';
import { weekReviewLines } from './weekReview';

/**
 * Time really spent revising: minutes per day of the week (« Cette semaine »), time per subject, the summary
 * of the week and today's sessions. Durations only, never a time of day.
 */
export function StudyWeekCard({ today, className = '' }: { today: string; className?: string }) {
  const data = useAppStore(useShallow((s) => ({ subjects: s.subjects, fiches: s.fiches, chapters: s.chapters, studySessions: s.studySessions })));
  const theme = useTheme();
  const autoTime = useAutoTimeOn();
  const [monday, setMonday] = useState(() => startOfWeek(today));
  const [editing, setEditing] = useState<StudySession>();
  const thisWeek = monday === startOfWeek(today);
  const days = weekMinutes(data.studySessions, monday);
  const summary = weekSummary(data.studySessions, monday);
  const maxSubject = summary.bySubject[0]?.minutes ?? 0;
  const todaySessions = sessionsOn(data.studySessions, today);
  const todayTotal = todaySessions.reduce((sum, s) => sum + s.durationMin, 0);

  return (
    <Card className={className} aria-labelledby="study-week-title">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="study-week-title" className="text-heading text-brand">
            {thisWeek ? 'Cette semaine' : 'Semaine'}
          </h2>
          <p className="mt-0.5 text-caption text-muted">
            {formatWeekRange(monday)} · <span className="font-semibold text-text">{formatDuration(summary.total)}</span> de révision
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" className="h-11 w-11 px-0" onClick={() => setMonday((m) => addDays(m, -7))} aria-label="Semaine précédente">
            <ChevronLeft size={18} aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            className="h-11 w-11 px-0"
            onClick={() => setMonday((m) => addDays(m, 7))}
            disabled={thisWeek}
            aria-label="Semaine suivante"
          >
            <ChevronRight size={18} aria-hidden="true" />
          </Button>
        </div>
      </div>

      <AnimatedBars
        className="mt-4"
        height={130}
        replayKey={monday}
        label={`Temps de révision par jour, ${formatWeekRange(monday)}`}
        data={days.map((day) => ({
          label: WEEKDAY_SHORT[weekdayOf(day.date)],
          value: day.minutes,
          valueLabel: formatDuration(day.minutes),
          title: capitalizeFirst(formatLongDate(day.date)),
          highlight: day.date === today,
        }))}
      />

      {summary.total === 0 ? (
        <p className="mt-4 text-sm text-muted">
          {!thisWeek
            ? 'Aucun temps compté cette semaine-là.'
            : autoTime
              ? 'Pas encore de temps cette semaine. Tes cartes et tes lectures se comptent toutes seules ; pour le travail sur papier, appuie sur « Je bosse ».'
              : 'Pas encore de temps cette semaine. Appuie sur « Je bosse », ou saisis du temps oublié.'}
        </p>
      ) : (
        <>
          <section aria-labelledby="study-subjects-title" className="mt-5">
            <h3 id="study-subjects-title" className="text-overline uppercase text-muted">
              Par matière
            </h3>
            <ul className="mt-2 flex flex-col gap-2.5">
              {summary.bySubject.map(({ subjectId, minutes }) => {
                const subject = data.subjects.find((s) => s.id === subjectId);
                return (
                  <li key={subjectId} className="text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: subjectDisplay(subject?.color, theme).color }} aria-hidden="true" />
                        <span className="truncate">{subject?.name ?? 'Matière supprimée'}</span>
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums">{formatDuration(minutes)}</span>
                    </div>
                    <ProgressBar
                      className="mt-1 h-1.5"
                      value={maxSubject > 0 ? minutes / maxSubject : 0}
                      label={`${subject?.name ?? 'Matière'} : ${formatDuration(minutes)}`}
                      color={subjectDisplay(subject?.color, theme).color}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
          <section aria-labelledby="study-review-title" className="mt-5 rounded-control bg-surface-sunken/60 px-3.5 py-3">
            <h3 id="study-review-title" className="text-overline uppercase text-muted">
              Bilan de la semaine
            </h3>
            <ul className="mt-1.5 flex flex-col gap-1 text-sm">
              {weekReviewLines(summary, data.subjects, thisWeek).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
        </>
      )}

      {thisWeek && (
        <section aria-labelledby="study-today-title" className="mt-5 border-t border-border pt-4">
          <h3 id="study-today-title" className="flex items-baseline justify-between gap-2 text-sm font-semibold">
            <span>Temps révisé aujourd’hui</span>
            <span className="tabular-nums text-brand">{formatDuration(todayTotal)}</span>
          </h3>
          {todaySessions.length > 0 && (
            <ul className="mt-2 divide-y divide-border">
              {todaySessions.map((session) => (
                <li key={session.id}>
                  <button
                    type="button"
                    onClick={() => setEditing(session)}
                    className="flex min-h-[44px] w-full items-center gap-2 py-2 text-left text-sm hover:text-primary"
                    aria-label={`Corriger : ${sessionLine(session, data)}`}
                  >
                    <span className="min-w-0 flex-1 truncate">{sessionLine(session, data)}</span>
                    <Pencil size={14} aria-hidden="true" className="shrink-0 text-muted" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {editing && <SessionDialog session={editing} onClose={() => setEditing(undefined)} />}
    </Card>
  );
}
