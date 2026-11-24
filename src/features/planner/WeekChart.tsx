import { useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { AnimatedBars } from '../../ui/AnimatedBars';
import { AnimatedNumber } from '../../ui/AnimatedNumber';
import { AnimatedRing } from '../../ui/AnimatedRing';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { addDays, formatLongDate, formatWeekRange, startOfWeek, weekdayOf } from '../../lib/dates';
import type { RevisionTask } from '../../lib/schemas';
import { weekLoad } from '../../lib/stats';
import { capitalizeFirst } from '../../lib/text';
import { formatMinutes } from '../../lib/time';
import { WEEKDAY_SHORT } from '../schedule/schedule';

/** Planned revision time per day of a week (bars that rise, replayable) and the share of sessions done. */
export function WeekChart({ tasks, today }: { tasks: RevisionTask[]; today: string }) {
  const [monday, setMonday] = useState(() => startOfWeek(today));
  const [replay, setReplay] = useState(0);
  const load = weekLoad(tasks, monday);
  const total = load.reduce((sum, day) => sum + day.minutes, 0);
  const sessions = load.reduce((sum, day) => sum + day.sessions, 0);
  const done = load.reduce((sum, day) => sum + day.doneSessions, 0);
  const thisWeek = monday === startOfWeek(today);

  const goTo = (offset: number) => {
    setMonday((current) => addDays(current, offset * 7));
    setReplay((n) => n + 1);
  };

  return (
    <Card className="mb-6" aria-labelledby="week-chart-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="week-chart-title" className="text-heading text-brand">
            {thisWeek ? 'Cette semaine' : 'Semaine'}
          </h2>
          <p className="mt-0.5 text-caption text-muted">{formatWeekRange(monday)}</p>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" className="px-2" onClick={() => goTo(-1)} aria-label="Semaine précédente">
            <ChevronLeft size={18} aria-hidden="true" />
          </Button>
          <Button variant="ghost" className="px-2" onClick={() => goTo(1)} aria-label="Semaine suivante">
            <ChevronRight size={18} aria-hidden="true" />
          </Button>
          <Button variant="ghost" className="px-2.5" onClick={() => setReplay((n) => n + 1)} title="Rejouer l’animation">
            <RotateCcw size={15} aria-hidden="true" /> <span className="hidden sm:inline">Rejouer</span>
            <span className="sr-only sm:hidden">Rejouer l’animation</span>
          </Button>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-6 sm:flex-row sm:items-end">
        <AnimatedBars
          className="min-w-0 flex-1"
          height={150}
          replayKey={`${monday}-${replay}`}
          label={`Révision planifiée par jour, ${formatWeekRange(monday)}`}
          data={load.map((day) => ({
            label: WEEKDAY_SHORT[weekdayOf(day.date)],
            value: day.minutes,
            valueLabel: formatMinutes(day.minutes),
            title: `${capitalizeFirst(formatLongDate(day.date))}${day.sessions > 0 ? `, ${day.doneSessions}/${day.sessions} séance${day.sessions > 1 ? 's' : ''} faite${day.doneSessions > 1 ? 's' : ''}` : ''}`,
            highlight: day.date === today,
          }))}
        />
        <div className="flex items-center gap-4 sm:w-48 sm:flex-col sm:items-start sm:border-l sm:border-border sm:pl-6">
          <AnimatedRing
            key={`${monday}-${replay}`}
            size={92}
            thickness={9}
            value={done}
            max={Math.max(1, sessions)}
            label={`${done} séance${done > 1 ? 's' : ''} faite${done > 1 ? 's' : ''} sur ${sessions}`}
          >
            <span className="text-lg font-extrabold leading-none text-brand">
              <AnimatedNumber value={sessions > 0 ? Math.round((done / sessions) * 100) : 0} />
              <span className="text-caption font-bold text-muted">%</span>
            </span>
          </AnimatedRing>
          <div className="text-sm">
            <p className="font-bold text-brand">
              <AnimatedNumber value={done} />/{sessions} séances faites
            </p>
            <p className="mt-0.5 text-caption text-muted">{formatMinutes(total)} de révision planifiée</p>
          </div>
        </div>
      </div>
    </Card>
  );
}
