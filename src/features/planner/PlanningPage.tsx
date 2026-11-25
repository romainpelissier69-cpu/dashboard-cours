import { useState } from 'react';
import { Link } from 'react-router';
import { useShallow } from 'zustand/react/shallow';
import { AlertTriangle, ChevronDown, ChevronRight, Info, ListChecks, RefreshCw } from 'lucide-react';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/EmptyState';
import { PageHeader } from '../../ui/PageHeader';
import { addDays, formatDateTime, formatLongDate, formatShortDate, todayLocal } from '../../lib/dates';
import type { RevisionTask } from '../../lib/schemas';
import { capitalizeFirst } from '../../lib/text';
import { formatMinutes } from '../../lib/time';
import { pickData, useAppStore } from '../../store/useAppStore';
import { activeAlerts, deadlinesWithoutFiches, groupByDate, pinnedConflicts, planFingerprint } from './planner';
import { TaskRow } from './TaskRow';
import { revisionTarget } from '../chapters/chapters';
import { WeekChart } from './WeekChart';
import { FreeDayArt } from '../../ui/illustrations';
import { usePlanGenerator } from './usePlanGenerator';

function dayTitle(date: string, today: string): string {
  const capitalized = capitalizeFirst(formatLongDate(date));
  if (date === today) return `Aujourd’hui · ${capitalized}`;
  if (date === addDays(today, 1)) return `Demain · ${capitalized}`;
  return capitalized;
}

export function PlanningPage() {
  const data = useAppStore(useShallow(pickData));
  const planMeta = useAppStore((s) => s.planMeta);
  const setTaskDone = useAppStore((s) => s.setTaskDone);
  const generate = usePlanGenerator();
  const [showPast, setShowPast] = useState(false);

  const today = todayLocal();
  const fingerprint = planFingerprint(data);
  const stale = planMeta !== null && planMeta.fingerprint !== fingerprint;
  const deadlineById = new Map(data.deadlines.map((d) => [d.id, d]));
  const subjectById = new Map(data.subjects.map((s) => [s.id, s]));
  const ficheById = new Map(data.fiches.map((f) => [f.id, f]));
  const chapterById = new Map(data.chapters.map((c) => [c.id, c]));
  const alerts = activeAlerts(planMeta?.alerts ?? [], data.deadlines, today);
  const withoutFiches = deadlinesWithoutFiches(data.deadlines, data.fiches, today, data.chapters);
  const conflicts = pinnedConflicts(data, today);
  const upcomingDays = groupByDate(data.revisionTasks.filter((t) => t.date >= today));
  const pastDays = groupByDate(data.revisionTasks.filter((t) => t.date < today)).reverse();
  const pastCount = pastDays.reduce((sum, day) => sum + day.tasks.length, 0);
  const upcomingMinutes = upcomingDays.reduce((sum, day) => sum + day.minutes, 0);

  const generateButton = (
    <Button onClick={generate}>
      <RefreshCw size={16} aria-hidden="true" /> {planMeta ? 'Régénérer le planning' : 'Générer le planning'}
    </Button>
  );

  const renderTask = (task: RevisionTask) => {
    const target = revisionTarget(task, ficheById, chapterById);
    return (
      <TaskRow
        key={task.id}
        task={task}
        target={target}
        subject={target ? subjectById.get(target.subjectId) : undefined}
        deadline={deadlineById.get(task.deadlineId)}
        onToggle={(done) => setTaskDone(task.id, done)}
      />
    );
  };

  const s = data.settings;

  return (
    <>
      <PageHeader
        title="Planning"
        subtitle="Tes séances de révision, calculées à partir de tes échéances, de tes fiches et de ton temps libre."
        actions={generateButton}
      />

      {planMeta && (
        <p className="-mt-3 mb-5 text-caption text-muted">
          Généré le {formatDateTime(planMeta.generatedAt)}
          {upcomingMinutes > 0 && ` · ${formatMinutes(upcomingMinutes)} de révision à venir`}
        </p>
      )}

      {stale && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2 rounded-card border border-warning/25 bg-warning-soft px-4 py-3 text-sm font-medium text-warning"
        >
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>Tes échéances, fiches, créneaux ou réglages ont changé : régénère le planning pour en tenir compte.</span>
        </div>
      )}

      {alerts.length > 0 && (
        <Card tone="danger" className="mb-4" aria-labelledby="alerts-title">
          <h2 id="alerts-title" className="flex items-center gap-2 font-semibold text-danger">
            <AlertTriangle size={16} aria-hidden="true" /> Pas assez de temps
          </h2>
          <ul className="mt-2 list-disc pl-5 text-sm">
            {alerts.map((alert) => {
              const deadline = deadlineById.get(alert.deadlineId)!;
              const subject = subjectById.get(deadline.subjectId);
              return (
                <li key={alert.deadlineId}>
                  Il manque <strong>{formatMinutes(alert.missingMin)}</strong> de révision avant « {deadline.title} »
                  {subject && ` (${subject.name}, ${formatShortDate(deadline.date)})`}.
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-muted">
            Libère des créneaux dans l’Agenda, augmente le temps maximal par jour dans Paramètres, ou passe les fiches déjà sues en
            « Maîtrisée ».
          </p>
        </Card>
      )}

      {conflicts.length > 0 && (
        <Card tone="danger" className="mb-4" aria-labelledby="conflicts-title">
          <h2 id="conflicts-title" className="flex items-center gap-2 font-semibold text-danger">
            <AlertTriangle size={16} aria-hidden="true" /> Séances épinglées en conflit
          </h2>
          <ul className="mt-2 list-disc pl-5 text-sm">
            {conflicts.map(({ task, reason }) => (
              <li key={task.id}>
                « {revisionTarget(task, ficheById, chapterById)?.title ?? 'Séance'} » le {formatShortDate(task.date)} à {task.start} : {reason}.
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">
            Déplace-les dans l'<Link to="/agenda?vue=semaine" className="font-medium text-primary hover:underline">Agenda</Link>, ou libère-les
            pour que le planificateur les replace.
          </p>
        </Card>
      )}

      {withoutFiches.length > 0 && (
        <Card className="mb-4" aria-labelledby="no-fiche-title">
          <h2 id="no-fiche-title" className="flex items-center gap-2 font-semibold">
            <Info size={16} className="text-primary" aria-hidden="true" /> Rien à réviser pour l’instant
          </h2>
          <p className="mt-1 text-sm text-muted">Ces échéances n’ont rien à réviser : ajoute des fiches à leur matière, ou des chapitres à leur programme.</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {withoutFiches.map((deadline) => (
              <li key={deadline.id}>
                <Badge>
                  {deadline.title} · {formatShortDate(deadline.date)}
                </Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {data.revisionTasks.length > 0 && <WeekChart tasks={data.revisionTasks} today={today} />}

      {upcomingDays.length === 0 ? (
        planMeta ? (
          <EmptyState
            icon={ListChecks}
            art={<FreeDayArt className="h-28 w-auto" />}
            title="Aucune séance à venir"
            text="Ajoute des échéances et des fiches, puis régénère le planning."
          />
        ) : (
          <EmptyState
            icon={ListChecks}
            title="Pas encore de planning"
            text="Ajoute tes échéances, tes fiches et tes créneaux fixes, puis génère le planning : les révisions seront placées sur ton temps libre."
            action={generateButton}
          />
        )
      ) : (
        <div className="flex flex-col gap-4">
          {upcomingDays.map((day) => (
            <Card key={day.date} flush aria-label={dayTitle(day.date, today)}>
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <h2 className={`text-heading ${day.date === today ? 'text-primary' : 'text-brand'}`}>{dayTitle(day.date, today)}</h2>
                <span className="rounded-full bg-surface-sunken px-2 py-0.5 text-caption font-semibold tabular-nums text-muted">
                  {formatMinutes(day.minutes)}
                </span>
              </div>
              <ul className="divide-y divide-border">{day.tasks.map(renderTask)}</ul>
            </Card>
          ))}
        </div>
      )}

      {pastCount > 0 && (
        <section className="mt-6">
          <button
            type="button"
            className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-text"
            aria-expanded={showPast}
            onClick={() => setShowPast((v) => !v)}
          >
            {showPast ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
            Séances passées ({pastCount})
          </button>
          {showPast && (
            <div className="flex flex-col gap-3">
              {pastDays.map((day) => (
                <Card key={day.date} flush className="opacity-80" aria-label={dayTitle(day.date, today)}>
                  <h3 className="border-b border-border px-4 py-2.5 text-sm font-semibold text-brand">{dayTitle(day.date, today)}</h3>
                  <ul className="divide-y divide-border">{day.tasks.map(renderTask)}</ul>
                </Card>
              ))}
            </div>
          )}
        </section>
      )}

      <p className="mt-6 text-caption text-muted">
        Réglages : séances de {s.sessionMinMin} à {s.sessionMaxMin} min entre {s.dayStart} et {s.dayEnd}, jusqu’à{' '}
        {formatMinutes(s.maxMinutesPerDayWeek)} par jour en semaine et {formatMinutes(s.maxMinutesPerDayWeekend)} le week-end.{' '}
        <Link to="/parametres" className="underline">
          Modifier
        </Link>
      </p>
    </>
  );
}
