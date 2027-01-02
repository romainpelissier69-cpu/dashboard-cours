import { useState } from 'react';
import { Dumbbell, Pencil, Plus } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/EmptyState';
import { PageHeader } from '../../ui/PageHeader';
import { formatWeekdayDate } from '../../lib/dates';
import { lifeDay } from '../../lib/lifeDay';
import type { TrainingLog } from '../../lib/schemas';
import { capitalizeFirst } from '../../lib/text';
import { formatMinutes } from '../../lib/time';
import { useAppStore } from '../../store/useAppStore';
import { INTENSITY_LABELS } from '../habits/labels';
import { useNow } from '../today/useNow';
import { kindLabel, recentTrainings } from './training';
import { TrainingDialog } from './TrainingDialog';

/** Sport, first version (P2-M30): the trainings of the last 30 days. Calendar and load come with M32. */
export function SportPage() {
  const logs = useAppStore((s) => s.trainingLogs);
  const today = lifeDay(useNow());
  const [editing, setEditing] = useState<TrainingLog | 'new'>();
  const recent = recentTrainings(logs, today);
  const add = (
    <Button className="min-h-[44px]" onClick={() => setEditing('new')}>
      <Plus size={16} aria-hidden="true" /> Ajouter un entraînement
    </Button>
  );
  return (
    <>
      <PageHeader title="Sport" subtitle="Tes entraînements des 30 derniers jours." actions={recent.length > 0 && add} />
      {recent.length === 0 ? (
        <EmptyState icon={Dumbbell} title="Aucun entraînement ce mois-ci" text="Un appui après ta séance suffit ; la durée et l’intensité sont facultatives." action={add} />
      ) : (
        <Card flush aria-label="Entraînements">
          <ul className="divide-y divide-border">
            {recent.map((log) => {
              const date = capitalizeFirst(formatWeekdayDate(log.date));
              const details = [log.durationMin && formatMinutes(log.durationMin), log.intensity && INTENSITY_LABELS[log.intensity]].filter(Boolean).join(' · ');
              return (
                <li key={log.id}>
                  <button
                    type="button"
                    onClick={() => setEditing(log)}
                    aria-haspopup="dialog"
                    aria-label={`Corriger : ${kindLabel(log)}, ${date}${details ? `, ${details}` : ''}`}
                    className="flex min-h-[56px] w-full items-center gap-3 px-5 py-2.5 text-left text-sm hover:bg-surface-sunken/60"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{kindLabel(log)}</span>
                      <span className="block truncate text-caption text-muted">{date}</span>
                    </span>
                    {details && <span className="shrink-0 text-caption tabular-nums text-text">{details}</span>}
                    <Pencil size={14} aria-hidden="true" className="shrink-0 text-muted" />
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      <p className="mt-5 text-center text-caption text-muted">Le calendrier et la charge arrivent ensuite.</p>
      {editing && <TrainingDialog date={today} log={editing === 'new' ? undefined : editing} fresh={editing === 'new'} pickDate onClose={() => setEditing(undefined)} />}
    </>
  );
}
