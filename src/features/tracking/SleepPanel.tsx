import { useState } from 'react';
import { Moon, Pencil, Plus } from 'lucide-react';
import { AnimatedBars } from '../../ui/AnimatedBars';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/EmptyState';
import { formatLongDate, todayLocal, weekdayOf } from '../../lib/dates';
import type { SleepLog } from '../../lib/schemas';
import { capitalizeFirst } from '../../lib/text';
import { useAppStore } from '../../store/useAppStore';
import { WEEKDAY_SHORT } from '../schedule/schedule';
import { SleepDialog } from './SleepDialog';
import { dayMonth, formatDecimal, formatHours, nightLabel, nightWindow, NIGHT_AXIS, SLEEP_QUALITY_LABELS, sleepDuration, sleepStats } from './tracking';
import { PeriodToggle, Stat, type Period } from './trackingUi';

/** Hours written under the regularity chart (minutes since 20:00). */
const AXIS_TICKS = [
  { at: 2 * 60, label: '22 h' },
  { at: 4 * 60, label: '0 h' },
  { at: 6 * 60, label: '2 h' },
  { at: 8 * 60, label: '4 h' },
  { at: 10 * 60, label: '6 h' },
  { at: 12 * 60, label: '8 h' },
  { at: 14 * 60, label: '10 h' },
  { at: 16 * 60, label: '12 h' },
];

/** Sleep (P2-M10): one night per wake-up day, entered by hand; duration and regularity over 7 or 30 days. */
export function SleepPanel() {
  const logs = useAppStore((s) => s.sleepLogs);
  const today = todayLocal();
  const [period, setPeriod] = useState<Period>(7);
  const [editing, setEditing] = useState<SleepLog | 'new'>();
  const stats = sleepStats(logs, today, period);
  const byDate = new Map(logs.map((log) => [log.date, log]));
  const todayLog = byDate.get(today);
  const recent = [...logs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, period);
  const maxMinutes = Math.max(10 * 60, ...stats.series.map((d) => d.minutes ?? 0));

  return (
    <>
      <Card aria-labelledby="sleep-panel-title">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="sleep-panel-title" className="text-heading text-brand">
              Sommeil
            </h2>
            <p className="mt-0.5 text-caption text-muted">
              {todayLog ? `${nightLabel(today)} : ${formatHours(sleepDuration(todayLog))}${todayLog.estimated ? ' (estimé)' : ''}.` : 'La nuit dernière n’est pas encore saisie.'}
            </p>
          </div>
          <Button onClick={() => setEditing(todayLog ?? 'new')} className="min-h-[44px]">
            {todayLog ? <Pencil size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
            {todayLog ? 'Corriger la nuit dernière' : 'Saisir la nuit dernière'}
          </Button>
        </div>
      </Card>

      {logs.length === 0 ? (
        <EmptyState
          icon={Moon}
          title="Aucune nuit saisie"
          text="Chaque matin, note l’heure de ton coucher et de ton lever (et la qualité si tu veux) : durée et régularité apparaissent ici."
        />
      ) : (
        <>
          <Card aria-labelledby="sleep-stats-title">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="sleep-stats-title" className="text-heading text-brand">
                Durée et régularité
              </h2>
              <PeriodToggle value={period} onChange={setPeriod} label="Période du sommeil" />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Durée moyenne" value={stats.averageMin === null ? '—' : formatHours(stats.averageMin)} hint={`${stats.nights} nuit${stats.nights > 1 ? 's' : ''} saisie${stats.nights > 1 ? 's' : ''}`} />
              <Stat label="Coucher" value={stats.bedtimeSpread === null ? '—' : `± ${formatHours(stats.bedtimeSpread)}`} hint="écart habituel" />
              <Stat label="Lever" value={stats.wakeSpread === null ? '—' : `± ${formatHours(stats.wakeSpread)}`} hint="écart habituel" />
              <Stat label="Qualité moyenne" value={stats.averageQuality === null ? '—' : `${formatDecimal(stats.averageQuality, 1)}/5`} />
            </dl>
            <p className="mt-2 text-caption text-muted">
              Régularité : plus l’écart est petit, plus tes heures de coucher et de lever se ressemblent d’un jour à l’autre (calculée à partir de 3
              nuits).
            </p>
            <AnimatedBars
              className="mt-5"
              height={130}
              dense={period === 30}
              max={maxMinutes}
              replayKey={period}
              label={`Durée de sommeil par nuit, ${period} derniers jours`}
              data={stats.series.map((day, index) => ({
                label: period === 7 ? WEEKDAY_SHORT[weekdayOf(day.date)] : index % 7 === 6 ? dayMonth(day.date) : '',
                value: day.minutes ?? 0,
                valueLabel: day.minutes === null ? 'non saisie' : `${formatHours(day.minutes)}${day.estimated ? ' (estimé)' : ''}`,
                title: `${nightLabel(day.date)}${day.quality ? `, ${SLEEP_QUALITY_LABELS[day.quality].toLowerCase()}` : ''}`,
                highlight: day.date === today,
              }))}
            />
            <NightWindows days={stats.series.map((d) => d.date)} byDate={byDate} />
          </Card>

          <Card aria-labelledby="sleep-list-title" flush>
            <h2 id="sleep-list-title" className="px-5 pt-5 text-heading text-brand">
              Dernières nuits
            </h2>
            <ul className="mt-2 divide-y divide-border">
              {recent.map((log) => (
                <li key={log.id}>
                  <button
                    type="button"
                    onClick={() => setEditing(log)}
                    className="flex min-h-[52px] w-full items-center gap-3 px-5 py-2.5 text-left text-sm hover:bg-surface-sunken/60"
                    aria-label={`Corriger : ${nightLabel(log.date)}, ${log.bedtime} à ${log.wakeTime}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{nightLabel(log.date)}</span>
                      <span className="block truncate text-caption text-muted">
                        {log.bedtime} → {log.wakeTime}
                        {log.estimated ? ' · estimé' : ''}
                        {log.quality ? ` · ${SLEEP_QUALITY_LABELS[log.quality]}` : ''}
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums">{formatHours(sleepDuration(log))}</span>
                    <Pencil size={14} aria-hidden="true" className="shrink-0 text-muted" />
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
      {editing && <SleepDialog log={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />}
    </>
  );
}

/** One line per night, from bedtime to wake-up time on a 20 h → 13 h axis: regular nights line up. */
function NightWindows({ days, byDate }: { days: string[]; byDate: Map<string, SleepLog> }) {
  const dense = days.length > 7;
  const percent = (minutes: number) => `${(minutes / NIGHT_AXIS.length) * 100}%`;
  return (
    <figure className="mt-6">
      <figcaption className="text-overline uppercase text-muted">Heures de coucher et de lever</figcaption>
      <ul className={`relative mt-2 flex flex-col ${dense ? 'gap-[3px]' : 'gap-1.5'}`} aria-label="Heures de coucher et de lever par nuit">
        {AXIS_TICKS.map((tick) => (
          <li key={tick.at} aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-px bg-border/70" style={{ left: percent(tick.at) }} />
        ))}
        {days.map((date) => {
          const log = byDate.get(date);
          const night = log ? nightWindow(log) : null;
          return (
            <li
              key={date}
              className={`relative rounded-full bg-surface-sunken/60 ${dense ? 'h-1.5' : 'h-3'}`}
              aria-label={log ? `${capitalizeFirst(formatLongDate(date))} : coucher ${log.bedtime}, lever ${log.wakeTime}` : `${capitalizeFirst(formatLongDate(date))} : non saisie`}
            >
              {night && (
                <span
                  className="absolute inset-y-0 rounded-full bg-gradient-brand"
                  style={{ left: percent(night.start), width: percent(Math.max(night.end - night.start, 8)) }}
                />
              )}
            </li>
          );
        })}
      </ul>
      <div className="relative mt-1.5 h-4 text-caption text-muted" aria-hidden="true">
        {AXIS_TICKS.filter((_, index) => !dense || index % 2 === 1).map((tick) => (
          <span key={tick.at} className="absolute -translate-x-1/2 whitespace-nowrap tabular-nums" style={{ left: percent(tick.at) }}>
            {tick.label}
          </span>
        ))}
      </div>
    </figure>
  );
}
