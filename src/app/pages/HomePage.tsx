import { Link } from 'react-router';
import { motion } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { AlertTriangle, CalendarClock, CheckCircle2, ListChecks, RefreshCw } from 'lucide-react';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { PageHeader } from '../../ui/PageHeader';
import { addDays, formatLongDate, formatShortDate, todayLocal } from '../../lib/dates';
import { capitalizeFirst } from '../../lib/text';
import { formatMinutes } from '../../lib/time';
import { pickData, useAppStore } from '../../store/useAppStore';
import { countdown, DEADLINE_TYPE_LABELS, splitDeadlines } from '../../features/deadlines/deadlines';
import { activeAlerts, daySummary, nextSession, planFingerprint } from '../../features/planner/planner';
import { TaskRow } from '../../features/planner/TaskRow';
import { usePlanGenerator } from '../../features/planner/usePlanGenerator';
import { HomeworkCard } from '../../features/agenda/HomeworkCard';

const UPCOMING_LIMIT = 5;

const countdownColors = {
  neutral: 'text-muted',
  primary: 'text-primary',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
} as const;

const FIRST_STEPS: { to: string; label: string; text: string }[] = [
  { to: '/import', label: 'Importer', text: 'Importe tes données (fichier ou bloc préparé avec Claude), ou crée tes matières.' },
  { to: '/agenda?vue=semaine', label: 'Agenda', text: 'Renseigne ta semaine dans l’agenda : cours, sport, trajets.' },
  { to: '/echeances', label: 'Échéances', text: 'Ajoute tes DS, compositions et oraux.' },
  { to: '/planning', label: 'Planning', text: 'Ajoute tes fiches, puis génère ton planning de révision.' },
];

function FirstSteps() {
  return (
    <Card className="mb-6" aria-labelledby="first-steps-title">
      <h2 id="first-steps-title" className="text-lg font-semibold text-brand">
        Premiers pas
      </h2>
      <p className="mt-1 text-sm text-muted">Quatre étapes pour que l'application organise tes révisions.</p>
      <ol className="mt-3 flex flex-col gap-2">
        {FIRST_STEPS.map((step, index) => (
          <li key={step.to} className="flex items-start gap-3 text-sm">
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary"
              aria-hidden="true"
            >
              {index + 1}
            </span>
            <span className="flex-1">
              {step.text}{' '}
              <Link to={step.to} className="font-medium text-primary underline-offset-2 hover:underline">
                {step.label} →
              </Link>
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

export function HomePage() {
  const data = useAppStore(useShallow(pickData));
  const planMeta = useAppStore((s) => s.planMeta);
  const setTaskDone = useAppStore((s) => s.setTaskDone);
  const generate = usePlanGenerator();

  const today = todayLocal();
  const { tasks, minutes, doneMinutes } = daySummary(data.revisionTasks, today);
  const next = nextSession(data.revisionTasks, today);
  const upcoming = splitDeadlines(data.deadlines, today).upcoming;
  const alerts = activeAlerts(planMeta?.alerts ?? [], data.deadlines, today);
  const missingMinutes = alerts.reduce((sum, a) => sum + a.missingMin, 0);
  const stale = planMeta !== null && planMeta.fingerprint !== planFingerprint(data);
  const subjectById = new Map(data.subjects.map((s) => [s.id, s]));
  const ficheById = new Map(data.fiches.map((f) => [f.id, f]));
  const deadlineById = new Map(data.deadlines.map((d) => [d.id, d]));
  const progress = minutes > 0 ? Math.round((doneMinutes / minutes) * 100) : 0;

  return (
    <>
      <PageHeader title="Aujourd'hui" subtitle={capitalizeFirst(formatLongDate(today))} />

      {data.subjects.length === 0 && <FirstSteps />}

      {alerts.length > 0 && (
        <div role="alert" className="mb-4 flex flex-wrap items-center gap-2 rounded-card bg-danger-soft px-4 py-3 text-sm text-danger">
          <AlertTriangle size={16} className="shrink-0" aria-hidden="true" />
          <span>
            Surcharge : il manque <strong>{formatMinutes(missingMinutes)}</strong> de révision avant{' '}
            {alerts.length > 1 ? `${alerts.length} échéances` : `« ${deadlineById.get(alerts[0].deadlineId)?.title} »`}.
          </span>
          <Link to="/planning" className="font-semibold underline">
            Voir le planning
          </Link>
        </div>
      )}

      {stale && (
        <div role="status" className="mb-4 flex flex-wrap items-center gap-2 rounded-card bg-warning-soft px-4 py-3 text-sm text-warning">
          <RefreshCw size={16} className="shrink-0" aria-hidden="true" />
          <span>Tes données ont changé depuis le dernier planning.</span>
          <button type="button" className="font-semibold underline" onClick={generate}>
            Régénérer maintenant
          </button>
        </div>
      )}

      <HomeworkCard today={today} />

      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <Card flush aria-labelledby="today-tasks-title">
          <div className="border-b border-border px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <h2 id="today-tasks-title" className="font-semibold">
                Révisions du jour
              </h2>
              {minutes > 0 && (
                <span className="text-sm text-muted">
                  {formatMinutes(minutes)} prévues · {formatMinutes(doneMinutes)} faites
                </span>
              )}
            </div>
            {minutes > 0 && (
              <div
                className="mt-2 h-2 overflow-hidden rounded-full bg-background"
                role="progressbar"
                aria-label="Révisions faites aujourd'hui"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
              >
                <motion.div
                  className="h-full rounded-full bg-primary"
                  initial={false}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.4 }}
                />
              </div>
            )}
          </div>

          {tasks.length > 0 ? (
            <>
              <ul className="divide-y divide-border">
                {tasks.map((task) => {
                  const fiche = ficheById.get(task.ficheId);
                  return (
                    <TaskRow
                      key={task.id}
                      task={task}
                      fiche={fiche}
                      subject={fiche ? subjectById.get(fiche.subjectId) : undefined}
                      deadline={deadlineById.get(task.deadlineId)}
                      onToggle={(done) => setTaskDone(task.id, done)}
                    />
                  );
                })}
              </ul>
              {progress === 100 && (
                <p className="flex items-center gap-2 px-4 py-3 text-sm text-success">
                  <CheckCircle2 size={16} aria-hidden="true" /> Tout est fait pour aujourd'hui, bravo !
                </p>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-sm text-muted">
              <ListChecks size={28} className="text-primary" aria-hidden="true" />
              {planMeta ? (
                <>
                  <p className="font-medium text-text">Rien de prévu aujourd'hui.</p>
                  {next && (
                    <p>
                      Prochaine séance : {next.date === addDays(today, 1) ? 'demain' : formatShortDate(next.date)} à {next.start}.
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className="font-medium text-text">Pas encore de planning de révision.</p>
                  <p>Il se calcule à partir de tes échéances, de tes fiches et de ta semaine.</p>
                  <Button className="mt-2" onClick={generate}>
                    <RefreshCw size={16} aria-hidden="true" /> Générer le planning
                  </Button>
                </>
              )}
            </div>
          )}
        </Card>

        <Card flush aria-labelledby="upcoming-title">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <h2 id="upcoming-title" className="font-semibold">
              Prochaines échéances
            </h2>
            <Link to="/echeances" className="text-sm text-primary hover:underline">
              Tout voir
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-sm text-muted">
              <CalendarClock size={28} className="text-primary" aria-hidden="true" />
              <p>Aucune échéance à venir.</p>
              <Link to="/echeances" className="font-medium text-primary hover:underline">
                Ajouter une échéance
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {upcoming.slice(0, UPCOMING_LIMIT).map((deadline, index) => {
                const remaining = countdown(deadline.date, today);
                const subject = subjectById.get(deadline.subjectId);
                return (
                  <motion.li
                    key={deadline.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="flex items-center gap-3 px-4 py-3"
                    aria-label={`${deadline.title}, ${remaining.label}`}
                  >
                    <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: subject?.color ?? '#cbd5e1' }} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{deadline.title}</p>
                      <p className="truncate text-xs text-muted">
                        {subject?.name ?? 'Matière inconnue'} · {formatShortDate(deadline.date)}
                        {deadline.startTime && ` · ${deadline.startTime}`}
                      </p>
                    </div>
                    <Badge tone="neutral">{DEADLINE_TYPE_LABELS[deadline.type]}</Badge>
                    <span className={`w-20 shrink-0 text-right text-lg font-bold tabular-nums ${countdownColors[remaining.tone]}`}>
                      {remaining.label}
                    </span>
                  </motion.li>
                );
              })}
            </ul>
          )}
          {upcoming.length > UPCOMING_LIMIT && (
            <p className="border-t border-border px-4 py-2 text-xs text-muted">
              + {upcoming.length - UPCOMING_LIMIT} autre{upcoming.length - UPCOMING_LIMIT > 1 ? 's' : ''} échéance
              {upcoming.length - UPCOMING_LIMIT > 1 ? 's' : ''} à venir
            </p>
          )}
        </Card>
      </div>
    </>
  );
}
