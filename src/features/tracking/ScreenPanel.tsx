import { useState } from 'react';
import { Pencil, Plus, Smartphone } from 'lucide-react';
import { AnimatedBars } from '../../ui/AnimatedBars';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/EmptyState';
import { addDays, formatLongDate, formatShortDate, todayLocal, weekdayOf } from '../../lib/dates';
import type { ScreenTimeLog } from '../../lib/schemas';
import { capitalizeFirst } from '../../lib/text';
import { useAppStore } from '../../store/useAppStore';
import { WEEKDAY_SHORT } from '../schedule/schedule';
import { ScreenDialog } from './ScreenDialog';
import { dayMonth, formatHours, screenStats } from './tracking';
import { PeriodToggle, Stat, type Period } from './trackingUi';

/** Where to read the number on an iPhone: a PWA cannot read it (decision of 2026-11-29), it is typed by hand. */
function ScreenHelp() {
  return (
    <details className="group mt-3 rounded-control bg-surface-sunken/60 px-3.5 py-2.5 text-sm">
      <summary className="flex min-h-[36px] cursor-pointer items-center font-semibold text-text">Où lire le chiffre sur l’iPhone ?</summary>
      <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-muted">
        <li>
          Ouvre <strong className="text-text">Réglages › Temps d’écran</strong>.
        </li>
        <li>Touche le graphique (ou « Afficher toute l’activité ») et choisis l’onglet « Jour ».</li>
        <li>Recule d’un jour avec la flèche pour voir la journée d’hier, complète : le total est en haut, les apps les plus utilisées en dessous.</li>
      </ol>
      <p className="mt-2 text-caption text-muted">
        L’app ne peut pas lire ce chiffre toute seule (une app web n’y a pas accès) : saisis-le le matin, pour la veille.
      </p>
    </details>
  );
}

/** Screen time (P2-M10): one total per day, typed by hand from the phone's settings; 7 or 30 days. */
export function ScreenPanel() {
  const logs = useAppStore((s) => s.screenTimeLogs);
  const today = todayLocal();
  const yesterday = addDays(today, -1);
  const [period, setPeriod] = useState<Period>(7);
  const [editing, setEditing] = useState<{ log?: ScreenTimeLog; date?: string }>();
  const stats = screenStats(logs, today, period);
  const byDate = new Map(logs.map((log) => [log.date, log]));
  const yesterdayLog = byDate.get(yesterday);
  const recent = [...logs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, period);
  const top = stats.topApps[0];

  return (
    <>
      <Card aria-labelledby="screen-panel-title">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="screen-panel-title" className="text-heading text-brand">
              Temps d’écran
            </h2>
            <p className="mt-0.5 text-caption text-muted">
              {yesterdayLog ? `Hier : ${formatHours(yesterdayLog.minutes)}${yesterdayLog.estimated ? ' (estimé)' : ''}.` : 'Le temps d’écran d’hier n’est pas encore saisi.'}
            </p>
          </div>
          <Button onClick={() => setEditing(yesterdayLog ? { log: yesterdayLog } : { date: yesterday })} className="min-h-[44px]">
            {yesterdayLog ? <Pencil size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
            {yesterdayLog ? 'Corriger hier' : 'Saisir hier'}
          </Button>
        </div>
        <ScreenHelp />
      </Card>

      {logs.length === 0 ? (
        <EmptyState
          icon={Smartphone}
          title="Aucun temps d’écran saisi"
          text="Une fois par jour, recopie le total lu sur ton iPhone : la moyenne et le graphique apparaissent ici."
          action={
            <Button variant="secondary" onClick={() => setEditing({ date: today })} className="min-h-[44px]">
              Saisir un autre jour
            </Button>
          }
        />
      ) : (
        <>
          <Card aria-labelledby="screen-stats-title">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="screen-stats-title" className="text-heading text-brand">
                Par jour
              </h2>
              <PeriodToggle value={period} onChange={setPeriod} label="Période du temps d’écran" />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Stat label="Moyenne par jour" value={stats.averageMin === null ? '—' : formatHours(stats.averageMin)} hint={`${stats.days} jour${stats.days > 1 ? 's' : ''} saisi${stats.days > 1 ? 's' : ''}`} />
              <Stat label="Appli la plus utilisée" value={top ? <span className="block truncate text-base">{top.name}</span> : '—'} hint={top ? `en tête ${top.days} jour${top.days > 1 ? 's' : ''}` : undefined} />
            </dl>
            <AnimatedBars
              className="mt-5"
              height={130}
              dense={period === 30}
              replayKey={period}
              label={`Temps d’écran par jour, ${period} derniers jours`}
              data={stats.series.map((day, index) => ({
                label: period === 7 ? WEEKDAY_SHORT[weekdayOf(day.date)] : index % 7 === 6 ? dayMonth(day.date) : '',
                value: day.minutes ?? 0,
                valueLabel: day.minutes === null ? 'non saisi' : `${formatHours(day.minutes)}${day.estimated ? ' (estimé)' : ''}`,
                title: `${capitalizeFirst(formatLongDate(day.date))}${day.topApp ? `, surtout ${day.topApp}` : ''}`,
                highlight: day.date === today,
              }))}
            />
          </Card>

          <Card aria-labelledby="screen-list-title" flush>
            <h2 id="screen-list-title" className="px-5 pt-5 text-heading text-brand">
              Derniers jours
            </h2>
            <ul className="mt-2 divide-y divide-border">
              {recent.map((log) => (
                <li key={log.id}>
                  <button
                    type="button"
                    onClick={() => setEditing({ log })}
                    className="flex min-h-[52px] w-full items-center gap-3 px-5 py-2.5 text-left text-sm hover:bg-surface-sunken/60"
                    aria-label={`Corriger : ${formatLongDate(log.date)}, ${formatHours(log.minutes)}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{capitalizeFirst(formatShortDate(log.date))}</span>
                      {log.estimated && <span className="block text-caption text-muted">Estimé</span>}
                      {log.topApp && <span className="block truncate text-caption text-muted">Surtout {log.topApp}</span>}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums">{formatHours(log.minutes)}</span>
                    <Pencil size={14} aria-hidden="true" className="shrink-0 text-muted" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="px-5 pb-4 pt-2">
              <Button variant="ghost" onClick={() => setEditing({ date: today })} className="min-h-[44px] px-2">
                <Plus size={16} aria-hidden="true" /> Saisir un autre jour
              </Button>
            </div>
          </Card>
        </>
      )}
      {editing && <ScreenDialog log={editing.log} defaultDate={editing.date} onClose={() => setEditing(undefined)} />}
    </>
  );
}
