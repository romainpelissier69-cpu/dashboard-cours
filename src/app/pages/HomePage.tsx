import { useEffect } from 'react';
import { Link } from 'react-router';
import { motion } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, RefreshCw } from 'lucide-react';
import { AnimatedNumber } from '../../ui/AnimatedNumber';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { APP_NAME } from '../../ui/PageHeader';
import { Pop } from '../../ui/Pop';
import { ProgressBar } from '../../ui/ProgressBar';
import { DeadlinesArt, FreeDayArt, HeroArt } from '../../ui/illustrations';
import { itemVariants } from '../../ui/motion';
import { useTheme } from '../../ui/useTheme';
import { subjectDisplay } from '../../lib/color';
import { addDays, formatLongDate, formatShortDate, todayLocal } from '../../lib/dates';
import { greetingFor, homeStats, type HomeStats } from '../../lib/stats';
import { capitalizeFirst } from '../../lib/text';
import { formatMinutes } from '../../lib/time';
import { pickData, useAppStore } from '../../store/useAppStore';
import { countdown, DEADLINE_TYPE_LABELS, splitDeadlines } from '../../features/deadlines/deadlines';
import { activeAlerts, daySummary, nextSession, planFingerprint } from '../../features/planner/planner';
import { TaskRow } from '../../features/planner/TaskRow';
import { usePlanGenerator } from '../../features/planner/usePlanGenerator';
import { HomeworkCard } from '../../features/agenda/HomeworkCard';
import { revisionTarget } from '../../features/chapters/chapters';
import { CoachCard } from '../../features/importer/CoachCard';

const UPCOMING_LIMIT = 5;
const TITLE = "Aujourd’hui";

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
      <h2 id="first-steps-title" className="text-heading text-brand">
        Premiers pas
      </h2>
      <p className="mt-1 text-sm text-muted">Quatre étapes pour que l’application organise tes révisions.</p>
      <ol className="mt-4 flex flex-col gap-3">
        {FIRST_STEPS.map((step, index) => (
          <li key={step.to} className="flex items-start gap-3 text-sm">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-brand text-caption font-bold text-primary-foreground"
              aria-hidden="true"
            >
              {index + 1}
            </span>
            <span className="flex-1 pt-1">
              {step.text}{' '}
              <Link to={step.to} className="fx-icon inline-flex items-center gap-1 font-semibold text-primary underline-offset-2 hover:underline">
                {step.label} <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function StatTile({ value, unit, label, detail, prefix }: { value: number | null; unit?: string; label: string; detail: string; prefix?: string }) {
  return (
    <div className="min-w-0 rounded-[1rem] border border-white/10 bg-white/[0.06] px-3 py-3 sm:px-4 sm:py-4">
      <p className="text-overline uppercase text-muted">{label}</p>
      <p className="mt-1 flex items-baseline gap-1 text-[1.75rem] font-extrabold leading-none tracking-tight text-brand sm:text-[2.25rem]">
        {value === null ? (
          <span aria-label="aucune">—</span>
        ) : (
          <>
            {prefix && <span className="text-[0.6em] font-bold text-primary">{prefix}</span>}
            <AnimatedNumber value={value} />
          </>
        )}
        {unit && value !== null && <span className="text-sm font-semibold text-muted">{unit}</span>}
      </p>
      <p className="mt-1.5 truncate text-caption text-muted" title={detail}>
        {detail}
      </p>
    </div>
  );
}

function Hero({ today, stats, totalFiches }: { today: string; stats: HomeStats; totalFiches: number }) {
  const next = stats.nextDeadline;
  return (
    <motion.section
      variants={itemVariants}
      aria-labelledby="today-title"
      className="theme-dark-island relative mb-6 overflow-hidden rounded-[1.75rem] border border-white/10 bg-gradient-hero px-5 pb-5 pt-6 shadow-pop sm:px-8 sm:pb-7 sm:pt-8"
    >
      <div className="pointer-events-none absolute -right-10 -top-6 hidden h-[115%] opacity-90 sm:block" aria-hidden="true">
        <HeroArt />
      </div>
      <div className="relative">
        <p className="text-sm font-semibold text-primary">{greetingFor(new Date().getHours())}</p>
        <h1 id="today-title" className="text-gradient mt-1 text-[2.5rem] font-extrabold leading-[1.05] tracking-[-0.04em] sm:text-display sm:text-[3rem]">
          {TITLE}
        </h1>
        <p className="mt-2 text-sm text-muted">{capitalizeFirst(formatLongDate(today))}</p>
      </div>
      <div className="relative mt-6 grid grid-cols-3 gap-2 sm:mt-8 sm:max-w-2xl sm:gap-3">
        <StatTile
          label="Séances"
          value={stats.sessionsToday}
          detail={stats.sessionsToday === 0 ? 'aucune aujourd’hui' : `${stats.sessionsDoneToday} faite${stats.sessionsDoneToday > 1 ? 's' : ''}`}
        />
        <StatTile
          label="Échéance"
          prefix={stats.nextDeadlineDays === null ? undefined : 'J-'}
          value={stats.nextDeadlineDays}
          detail={next ? next.title : 'aucune à venir'}
        />
        <StatTile label="À revoir" value={stats.fichesToReview} unit={stats.fichesToReview > 1 ? 'fiches' : 'fiche'} detail={`sur ${totalFiches}`} />
      </div>
    </motion.section>
  );
}

export function HomePage() {
  const data = useAppStore(useShallow(pickData));
  const planMeta = useAppStore((s) => s.planMeta);
  const setTaskDone = useAppStore((s) => s.setTaskDone);
  const generate = usePlanGenerator();
  const theme = useTheme();

  useEffect(() => {
    document.title = `${TITLE} · ${APP_NAME}`;
  }, []);

  const today = todayLocal();
  const { tasks, minutes, doneMinutes } = daySummary(data.revisionTasks, today);
  const next = nextSession(data.revisionTasks, today);
  const upcoming = splitDeadlines(data.deadlines, today).upcoming;
  const alerts = activeAlerts(planMeta?.alerts ?? [], data.deadlines, today);
  const missingMinutes = alerts.reduce((sum, a) => sum + a.missingMin, 0);
  const stale = planMeta !== null && planMeta.fingerprint !== planFingerprint(data);
  const subjectById = new Map(data.subjects.map((s) => [s.id, s]));
  const ficheById = new Map(data.fiches.map((f) => [f.id, f]));
  const chapterById = new Map(data.chapters.map((c) => [c.id, c]));
  const deadlineById = new Map(data.deadlines.map((d) => [d.id, d]));
  const ratio = minutes > 0 ? doneMinutes / minutes : 0;
  const stats = homeStats(data, today);

  return (
    <>
      <Hero today={today} stats={stats} totalFiches={data.fiches.length} />

      {data.subjects.length === 0 && <FirstSteps />}

      {alerts.length > 0 && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center gap-2 rounded-card border border-danger/25 bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
        >
          <AlertTriangle size={16} className="shrink-0" aria-hidden="true" />
          <span>
            Surcharge : il manque <strong>{formatMinutes(missingMinutes)}</strong> de révision avant{' '}
            {alerts.length > 1 ? `${alerts.length} échéances` : `« ${deadlineById.get(alerts[0].deadlineId)?.title} »`}.
          </span>
          <Link to="/planning" className="font-bold underline underline-offset-2">
            Voir le planning
          </Link>
        </div>
      )}

      {stale && (
        <div
          role="status"
          className="mb-4 flex flex-wrap items-center gap-2 rounded-card border border-warning/25 bg-warning-soft px-4 py-3 text-sm font-medium text-warning"
        >
          <RefreshCw size={16} className="shrink-0" aria-hidden="true" />
          <span>Tes données ont changé depuis le dernier planning.</span>
          <button type="button" className="font-bold underline underline-offset-2" onClick={generate}>
            Régénérer maintenant
          </button>
        </div>
      )}

      <HomeworkCard today={today} />

      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <Card flush aria-labelledby="today-tasks-title">
          <div className="border-b border-border px-4 py-3.5 sm:px-5">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h2 id="today-tasks-title" className="text-heading text-brand">
                Révisions du jour
              </h2>
              {minutes > 0 && (
                <span className="text-caption tabular-nums text-muted">
                  {formatMinutes(minutes)} prévues · {formatMinutes(doneMinutes)} faites
                </span>
              )}
            </div>
            {minutes > 0 && <ProgressBar className="mt-3 h-2" value={ratio} label="Révisions faites aujourd’hui" />}
          </div>

          {tasks.length > 0 ? (
            <>
              <ul className="divide-y divide-border">
                {tasks.map((task) => {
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
                })}
              </ul>
              {ratio === 1 && (
                <p className="flex items-center gap-2 border-t border-border bg-success-soft/40 px-4 py-3 text-sm font-semibold text-success">
                  <CheckCircle2 size={16} aria-hidden="true" /> Tout est fait pour aujourd’hui, bravo !
                </p>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-sm text-muted">
              <FreeDayArt className="mb-1 h-24 w-auto" />
              {planMeta ? (
                <>
                  <p className="font-semibold text-text">Rien de prévu aujourd’hui.</p>
                  {next && (
                    <p>
                      Prochaine séance : {next.date === addDays(today, 1) ? 'demain' : formatShortDate(next.date)} à {next.start}.
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className="font-semibold text-text">Pas encore de planning de révision.</p>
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
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5 sm:px-5">
            <h2 id="upcoming-title" className="text-heading text-brand">
              Prochaines échéances
            </h2>
            <Link to="/echeances" className="fx-icon inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
              Tout voir <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-sm text-muted">
              <DeadlinesArt className="mb-1 h-24 w-auto" />
              <p>Aucune échéance à venir.</p>
              <Link to="/echeances" className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
                <CalendarClock size={15} aria-hidden="true" /> Ajouter une échéance
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {upcoming.slice(0, UPCOMING_LIMIT).map((deadline) => {
                const remaining = countdown(deadline.date, today);
                const subject = subjectById.get(deadline.subjectId);
                const display = subjectDisplay(subject?.color, theme);
                return (
                  <li
                    key={deadline.id}
                    className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-sunken/60 sm:px-5"
                    aria-label={`${deadline.title}, ${remaining.label}`}
                  >
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: display.color }} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{deadline.title}</p>
                      <p className="truncate text-caption text-muted">
                        {subject?.name ?? 'Matière inconnue'} · {formatShortDate(deadline.date)}
                        {deadline.startTime && ` · ${deadline.startTime}`}
                      </p>
                    </div>
                    <Badge tone="neutral">{DEADLINE_TYPE_LABELS[deadline.type]}</Badge>
                    <Pop className={`w-16 shrink-0 text-right text-lg font-extrabold tabular-nums ${countdownColors[remaining.tone]}`}>
                      {remaining.label}
                    </Pop>
                  </li>
                );
              })}
            </ul>
          )}
          {upcoming.length > UPCOMING_LIMIT && (
            <p className="border-t border-border px-4 py-2.5 text-caption text-muted sm:px-5">
              + {upcoming.length - UPCOMING_LIMIT} autre{upcoming.length - UPCOMING_LIMIT > 1 ? 's' : ''} échéance
              {upcoming.length - UPCOMING_LIMIT > 1 ? 's' : ''} à venir
            </p>
          )}
        </Card>
      </div>

      {data.subjects.length > 0 && <CoachCard className="mt-6" />}
    </>
  );
}
