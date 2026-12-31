import { useEffect } from 'react';
import { Link } from 'react-router';
import { motion } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { ArrowLeft, ArrowRight, CalendarClock, CheckCircle2, ListChecks } from 'lucide-react';
import { AnimatedNumber } from '../../ui/AnimatedNumber';
import { Badge } from '../../ui/Badge';
import { Card } from '../../ui/Card';
import { APP_NAME } from '../../ui/PageHeader';
import { Pop } from '../../ui/Pop';
import { ProgressBar } from '../../ui/ProgressBar';
import { DeadlinesArt, FreeDayArt, HeroArt } from '../../ui/illustrations';
import { itemVariants } from '../../ui/motion';
import { useTheme } from '../../ui/useTheme';
import { subjectDisplay } from '../../lib/color';
import { formatLongDate, formatShortDate, todayLocal } from '../../lib/dates';
import { homeStats, type HomeStats } from '../../lib/stats';
import { capitalizeFirst } from '../../lib/text';
import { pickData, useAppStore } from '../../store/useAppStore';
import { CardsTodayCard } from '../cards/CardsTodayCard';
import { withStatuses } from '../cards/ficheStatus';
import { countdown, DEADLINE_TYPE_LABELS, splitDeadlines } from '../deadlines/deadlines';
import { emptyAutoText, programFormPath } from '../deadlines/program';
import { HomeworkCard } from '../agenda/HomeworkCard';
import { RevisionRow } from '../revisions/RevisionRow';
import { toRefresh } from '../revisions/refresh';
import { planningExams, todayRevisions } from '../revisions/revisions';
import { CoachCard } from '../importer/CoachCard';
import { StudyWeekCard } from '../study/StudyWeekCard';
import { TimerCard } from '../study/TimerCard';

const UPCOMING_LIMIT = 5;
const TITLE = 'Focus cours';

const countdownColors = {
  neutral: 'text-muted',
  primary: 'text-primary',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
} as const;

const FIRST_STEPS: { to: string; label: string; text: string }[] = [
  { to: '/import', label: 'Sauvegarde et import', text: 'Reprends une sauvegarde, ou crée tes matières dans l’onglet Matières.' },
  { to: '/agenda?vue=semaine', label: 'Agenda', text: 'Renseigne ta semaine dans l’agenda : cours, sport, trajets.' },
  { to: '/echeances', label: 'Échéances', text: 'Ajoute tes DS, compositions et oraux.' },
  { to: '/planning', label: 'Planning', text: 'Ajoute tes chapitres et tes fiches : le Planning te montre quoi réviser pour chaque DS.' },
];

function FirstSteps() {
  return (
    <Card className="mb-6" aria-labelledby="first-steps-title">
      <h2 id="first-steps-title" className="text-heading text-brand">
        Premiers pas
      </h2>
      <p className="mt-1 text-sm text-muted">Quatre étapes pour que l’application te dise quoi réviser.</p>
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

function StatTile({ value, unit, label, detail, prefix, className = '' }: { value: number | null; unit?: string; label: string; detail: string; prefix?: string; className?: string }) {
  return (
    <div className={`min-w-0 rounded-[1rem] border border-[color:var(--hero-edge)] bg-[color:var(--hero-tile)] px-3 py-3 sm:px-4 sm:py-4 ${className}`}>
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
      <p className="mt-1.5 line-clamp-2 text-caption text-muted" title={detail}>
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
      aria-labelledby="course-title"
      className="theme-dark-island relative mb-6 overflow-hidden rounded-[1.75rem] border border-[color:var(--hero-edge)] bg-gradient-hero px-5 pb-5 pt-6 shadow-pop sm:px-8 sm:pb-7 sm:pt-8"
    >
      <div className="pointer-events-none absolute -right-10 -top-6 hidden h-[115%] opacity-90 sm:block lg:hidden" aria-hidden="true">
        <HeroArt />
      </div>
      {/* Wide screens: the statistics sit to the right of the title. */}
      <div className="relative lg:flex lg:items-center lg:justify-between lg:gap-8">
      <div className="relative">
        <p className="text-sm font-semibold text-primary">{capitalizeFirst(formatLongDate(today))}</p>
        <h1 id="course-title" className="text-gradient mt-1 text-[2.5rem] font-extrabold leading-[1.05] tracking-[-0.04em] sm:text-display sm:text-[3rem]">
          {TITLE}
        </h1>
      </div>
      <div className="relative mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:mt-8 sm:max-w-2xl sm:gap-3 lg:mt-0 lg:w-[36rem] lg:max-w-none lg:shrink-0">
        <StatTile
          label="Révisées"
          value={stats.reviewedToday}
          detail={stats.reviewedToday === 0 ? 'aucune aujourd’hui' : 'aujourd’hui'}
        />
        <StatTile
          label="Échéance"
          prefix={stats.nextDeadlineDays === null ? undefined : 'J-'}
          value={stats.nextDeadlineDays}
          detail={next ? next.title : 'aucune à venir'}
        />
        <StatTile className="col-span-2 sm:col-span-1" label="À revoir" value={stats.fichesToReview} unit={stats.fichesToReview > 1 ? 'fiches' : 'fiche'} detail={`sur ${totalFiches}`} />
      </div>
      </div>
    </motion.section>
  );
}

/**
 * « Focus cours » (V4): the home screen of V3.2, unchanged. Nothing about daily life is shown in the course area.
 */
export function CourseHomePage() {
  const data = withStatuses(useAppStore(useShallow(pickData)));
  const setReviewed = useAppStore((s) => s.setReviewed);
  const theme = useTheme();

  useEffect(() => {
    document.title = `${TITLE} · ${APP_NAME}`;
  }, []);

  const today = todayLocal();
  const upcoming = splitDeadlines(data.deadlines, today).upcoming;
  const subjectById = new Map(data.subjects.map((s) => [s.id, s]));
  const exams = planningExams(data, today);
  const list = todayRevisions(data, today);
  const refresh = toRefresh(data, today, new Set(exams.flatMap((exam) => exam.units.map((unit) => `${unit.kind}:${unit.id}`))));
  const total = list.todo + list.done;
  const ratio = total > 0 ? list.done / total : 0;
  const hidden = list.todo - list.items.filter((i) => !i.unit.reviewedToday).length;
  const stats = homeStats(data, today);

  return (
    <>
      <div className="back-slot mb-4">
        <Link to="/">
          <ArrowLeft size={16} aria-hidden="true" /> Aujourd’hui
        </Link>
      </div>
      <Hero today={today} stats={stats} totalFiches={data.fiches.length} />

      {data.subjects.length === 0 && <FirstSteps />}

      {data.subjects.length > 0 && <CardsTodayCard className="mb-6" today={today} />}

      {/* Wide screens: chronomètre and devoirs side by side (the homework card hides itself when empty). */}
      <div className="mb-6 grid items-stretch gap-6 empty:hidden lg:grid-cols-[3fr_2fr] [&>*]:!mb-0 lg:[&>:only-child]:col-span-2">
        {data.subjects.length > 0 && <TimerCard />}
        <HomeworkCard today={today} />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="flex min-w-0 flex-col gap-6">
        <Card flush aria-labelledby="today-tasks-title">
          <div className="border-b border-border px-4 py-3.5 sm:px-5">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h2 id="today-tasks-title" className="text-heading text-brand">
                Révisions du jour
              </h2>
              {exams.length > 0 && (
                <Link to="/planning" className="fx-icon inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
                  Voir tout <ArrowRight size={14} aria-hidden="true" />
                </Link>
              )}
            </div>
            {total > 0 && (
              <>
                <p className="mt-1 text-caption tabular-nums text-muted">
                  {list.done} sur {total} cochée{total > 1 ? 's' : ''} aujourd’hui
                </p>
                <ProgressBar className="mt-2 h-2" value={ratio} label="Révisions cochées aujourd’hui" />
              </>
            )}
          </div>

          {list.items.length > 0 ? (
            <>
              <ul className="divide-y divide-border">
                {list.items.map(({ unit, deadline }) => (
                  <RevisionRow
                    key={`${unit.kind}:${unit.id}`}
                    unit={unit}
                    subject={subjectById.get(unit.subjectId)}
                    context={`pour « ${deadline.title} » · ${countdown(deadline.date, today).label}`}
                    onToggle={(reviewed) => setReviewed(unit.kind, unit.id, reviewed)}
                  />
                ))}
              </ul>
              {hidden > 0 && (
                <p className="border-t border-border px-4 py-2.5 text-caption text-muted sm:px-5">
                  + {hidden} autre{hidden > 1 ? 's' : ''} à faire dans le{' '}
                  <Link to="/planning" className="font-semibold text-primary hover:underline">
                    Planning
                  </Link>
                </p>
              )}
              {list.todo === 0 && (
                <p className="flex items-center gap-2 border-t border-border bg-success-soft/40 px-4 py-3 text-sm font-semibold text-success">
                  <CheckCircle2 size={16} aria-hidden="true" /> Tout est coché pour aujourd’hui, bravo !
                </p>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-sm text-muted">
              <FreeDayArt className="mb-1 h-24 w-auto" />
              {exams.length === 0 ? (
                <>
                  <p className="font-semibold text-text">Pas de DS à venir.</p>
                  <p>Ajoute tes DS, compositions et bacs blancs : les fiches à réviser s’affichent ici.</p>
                  <Link to="/echeances" className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
                    <CalendarClock size={15} aria-hidden="true" /> Ajouter une échéance
                  </Link>
                </>
              ) : (
                <>
                  {exams.map(({ deadline, program, needsProgram }) =>
                    needsProgram ? (
                      <div key={deadline.id} className="flex flex-col items-center gap-2">
                        <p className="font-semibold text-text">Programme à préciser.</p>
                        <p>Choisis les chapitres ou les fiches de « {deadline.title} » pour voir quoi réviser.</p>
                        <Link
                          to={programFormPath(deadline.id)}
                          className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
                        >
                          <ListChecks size={15} aria-hidden="true" /> Préciser le programme
                        </Link>
                      </div>
                    ) : (
                      <p key={deadline.id}>{emptyAutoText(deadline, program, `« ${deadline.title} »`)}</p>
                    ),
                  )}
                </>
              )}
            </div>
          )}
        </Card>

        {refresh.length > 0 && (
          <Card flush aria-labelledby="refresh-title">
            <div className="border-b border-border px-4 py-3.5 sm:px-5">
              <h2 id="refresh-title" className="text-heading text-brand">
                À rafraîchir
              </h2>
              <p className="mt-1 text-caption text-muted">Tu le savais il y a un mois : relis vite, puis coche.</p>
            </div>
            <ul className="divide-y divide-border">
              {refresh.map(({ unit, since, revised }) => (
                <RevisionRow
                  key={`${unit.kind}:${unit.id}`}
                  unit={unit}
                  subject={subjectById.get(unit.subjectId)}
                  context={since && `${revised ? 'dernière révision le' : 'cours du'} ${formatLongDate(since)}`}
                  onToggle={(reviewed) => setReviewed(unit.kind, unit.id, reviewed)}
                />
              ))}
            </ul>
          </Card>
        )}
        </div>

        <Card flush aria-labelledby="upcoming-title">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5 sm:px-5">
            <h2 id="upcoming-title" className="flex items-center gap-2 text-heading text-brand">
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

      {data.subjects.length > 0 && <StudyWeekCard className="mt-6" today={today} />}

      {data.subjects.length > 0 && <CoachCard className="mt-6" foldable />}
    </>
  );
}
