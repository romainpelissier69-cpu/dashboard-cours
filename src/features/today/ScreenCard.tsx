import { Smartphone } from 'lucide-react';
import type { ScreenTimeLog } from '../../lib/schemas';
import { formatMinutes } from '../../lib/time';
import { ProgressBar } from '../../ui/ProgressBar';
import { formatHours } from '../tracking/tracking';
import { SmallCard } from './SmallCard';

type Props = { log: ScreenTimeLog | undefined; /** Minutes not to reach. */ goal: number | undefined; onOpen: () => void };

/** Screen time of the day: one value, and a thin bar against the goal. Beyond it, the bar is only grey. */
export function ScreenCard({ log, goal, onOpen }: Props) {
  const value = log ? formatHours(log.minutes) : '—';
  const under = log !== undefined && !log.estimated && goal !== undefined && log.minutes < goal;
  return (
    <SmallCard
      id="screen-card-title"
      icon={Smartphone}
      title="Écran"
      value={value}
      caption={!log ? 'À saisir' : log.estimated ? 'estimé' : undefined}
      onOpen={onOpen}
      openLabel={log ? `Écran, ${value} aujourd’hui${log.estimated ? ', estimé' : ''}, corriger` : 'Écran, à saisir'}
    >
      {goal !== undefined && (
        <ProgressBar
          className="mt-2 h-1"
          value={log ? log.minutes / goal : 0}
          label={`Par rapport à ton objectif de ${formatMinutes(goal)}`}
          tone="success"
          color={log && !under ? 'rgb(var(--c-muted))' : undefined}
        />
      )}
    </SmallCard>
  );
}
