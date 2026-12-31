import { Smartphone } from 'lucide-react';
import { formatHours } from '../tracking/tracking';
import { SmallCard } from './SmallCard';

type Props = { minutes: number | undefined; enabled: boolean; onOpen: () => void };

/** Screen time of the day: one value, and a tap to enter or correct it. */
export function ScreenCard({ minutes, enabled, onOpen }: Props) {
  if (!enabled) return <SmallCard id="screen-card-title" icon={Smartphone} title="Écran" value="—" caption="Bientôt" />;
  const entered = minutes !== undefined;
  const value = entered ? formatHours(minutes) : '—';
  return (
    <SmallCard
      id="screen-card-title"
      icon={Smartphone}
      title="Écran"
      value={value}
      caption={entered ? undefined : 'À saisir'}
      onOpen={onOpen}
      openLabel={entered ? `Écran, ${value} aujourd’hui, corriger` : 'Écran, à saisir'}
    />
  );
}
