import { useState } from 'react';
import { Link } from 'react-router';
import { useShallow } from 'zustand/react/shallow';
import { AlertTriangle, ChevronDown, ChevronRight, Info, ListChecks, RefreshCw } from 'lucide-react';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/EmptyState';
import { PageHeader } from '../../ui/PageHeader';
import { addDays, currentTimeLocal, formatDateTime, formatLongDate, formatShortDate, todayLocal } from '../../lib/dates';
import type { RevisionTask } from '../../lib/schemas';
import { formatMinutes } from '../../lib/time';
import { pickData, useAppStore } from '../../store/useAppStore';
import { PASS_LABELS } from '../schedule/schedule';
import { buildPlanInput, deadlinesWithoutFiches, generatePlan, groupByDate, planFingerprint } from './planner';

function dayTitle(date: string, today: string): string {
  const long = formatLongDate(date);
  const capitalized = long.charAt(0).toUpperCase() + long.slice(1);
  if (date === today) return `Aujourd'hui · ${capitalized}`;
  if (date === addDays(today, 1)) return `Demain · ${capitalized}`;
  return capitalized;
}

export function PlanningPage() {
  const data = useAppStore(useShallow(pickData));
  const planMeta = useAppStore((s) => s.planMeta);
  const applyPlan = useAppStore((s) => s.applyPlan);
  const setTaskDone = useAppStore((s) => s.setTaskDone);
  const [showPast, setShowPast] = useState(false);

  const today = todayLocal();
  const fingerprint = planFingerprint(data);
  const stale = planMeta !== null && planMeta.fingerprint !== fingerprint;
  const deadlineById = new Map(data.deadlines.map((d) => [d.id, d]));
  const subjectById = new Map(data.subjects.map((s) => [s.id, s]));
  const ficheById = new Map(data.fiches.map((f) => [f.id, f]));
  const alerts = (planMeta?.alerts ?? []).filter((a) => (deadlineById.get(a.deadlineId)?.date ?? '') >= today);
  const withoutFiches = deadlinesWithoutFiches(data.deadlines, data.fiches, today);
  const upcomingDays = groupByDate(data.revisionTasks.filter((t) => t.date >= today));
  const pastDays = groupByDate(data.revisionTasks.filter((t) => t.date < today)).reverse();
  const pastCount = pastDays.reduce((sum, day) => sum + day.tasks.length, 0);
  const upcomingMinutes = upcomingDays.reduce((sum, day) => sum + day.minutes, 0);

  function handleGenerate() {
    const now = new Date();
    const result = generatePlan(buildPlanInput(data, todayLocal(now), currentTimeLocal(now)));
    applyPlan(result.tasks, { generatedAt: now.toISOString(), alerts: result.alerts, fingerprint });
  }

  const generateButton = (
    <Button onClick={handleGenerate}>
      <RefreshCw size={16} aria-hidden="true" /> {planMeta ? 'Régénérer le planning' : 'Générer le planning'}
    </Button>
  );

  const renderTask = (task: RevisionTask) => {
    const fiche = ficheById.get(task.ficheId);
    const deadline = deadlineById.get(task.deadlineId);
    const subject = fiche ? subjectById.get(fiche.subjectId) : undefined;
    const title = fiche?.title ?? 'Fiche supprimée';
    return (
      <li key={task.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
        <input
          type="checkbox"
          className="h-4 w-4 accent-primary"
          checked={task.done}
          onChange={(e) => setTaskDone(task.id, e.target.checked)}
          aria-label={`${title}, ${task.start}–${task.end} : faite`}
        />
        <span className="w-24 shrink-0 tabular-nums text-muted">
          {task.start}–{task.end}
        </span>
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: subject?.color ?? '#cbd5e1' }} aria-hidden="true" />
        <span className={`min-w-0 flex-1 ${task.done ? 'text-muted line-through' : ''}`}>
          {fiche ? (
            <Link to={`/fiches/${fiche.id}`} className="font-medium hover:underline">
              {title}
            </Link>
          ) : (
            title
          )}
          {deadline && (
            <span className="text-muted">
              {' '}
              · pour « {deadline.title} » ({formatShortDate(deadline.date)})
            </span>
          )}
        </span>
        <Badge tone={task.pass === 1 ? 'primary' : 'neutral'}>{PASS_LABELS[task.pass]}</Badge>
      </li>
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
        <p className="-mt-3 mb-4 text-xs text-muted">
          Généré le {formatDateTime(planMeta.generatedAt)}
          {upcomingMinutes > 0 && ` · ${formatMinutes(upcomingMinutes)} de révision à venir`}
        </p>
      )}

      {stale && (
        <div role="status" className="mb-4 flex items-start gap-2 rounded-card bg-warning-soft px-4 py-3 text-sm text-warning">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>Tes échéances, fiches, créneaux ou réglages ont changé : régénère le planning pour en tenir compte.</span>
        </div>
      )}

      {alerts.length > 0 && (
        <Card className="mb-4 border-danger-soft bg-danger-soft/40" aria-labelledby="alerts-title">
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
            Libère des créneaux dans Semaine, augmente le temps maximal par jour dans Paramètres, ou passe les fiches déjà sues en
            « maîtrisée ».
          </p>
        </Card>
      )}

      {withoutFiches.length > 0 && (
        <Card className="mb-4" aria-labelledby="no-fiche-title">
          <h2 id="no-fiche-title" className="flex items-center gap-2 font-semibold">
            <Info size={16} className="text-primary" aria-hidden="true" /> Rien à réviser pour l'instant
          </h2>
          <p className="mt-1 text-sm text-muted">Ces échéances n'ont aucune fiche : ajoute des fiches à leur matière pour planifier des révisions.</p>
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

      {upcomingDays.length === 0 ? (
        planMeta ? (
          <EmptyState icon={ListChecks} title="Aucune séance à venir" text="Ajoute des échéances et des fiches, puis régénère le planning." />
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
            <Card key={day.date} className="p-0" aria-label={dayTitle(day.date, today)}>
              <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                <h2 className={`font-semibold ${day.date === today ? 'text-primary' : ''}`}>{dayTitle(day.date, today)}</h2>
                <span className="text-xs text-muted">{formatMinutes(day.minutes)}</span>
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
                <Card key={day.date} className="p-0 opacity-80" aria-label={dayTitle(day.date, today)}>
                  <h3 className="border-b border-border px-4 py-2 text-sm font-semibold">{dayTitle(day.date, today)}</h3>
                  <ul className="divide-y divide-border">{day.tasks.map(renderTask)}</ul>
                </Card>
              ))}
            </div>
          )}
        </section>
      )}

      <p className="mt-6 text-xs text-muted">
        Réglages : séances de {s.sessionMinMin} à {s.sessionMaxMin} min entre {s.dayStart} et {s.dayEnd}, jusqu'à{' '}
        {formatMinutes(s.maxMinutesPerDayWeek)} par jour en semaine et {formatMinutes(s.maxMinutesPerDayWeekend)} le week-end.{' '}
        <Link to="/parametres" className="underline">
          Modifier
        </Link>
      </p>
    </>
  );
}
