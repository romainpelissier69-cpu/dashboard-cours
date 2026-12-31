import type { ComponentType } from 'react';
import { Link } from 'react-router';
import { DoorOpen } from 'lucide-react';
import { Card } from '../../ui/Card';
import { HouseArt, SelfCareArt, SportArt, type LifeArtProps } from '../../ui/lifeArt';
import { bodyClass, CardTitle } from './cardParts';

const ROOMS: { to: string; label: string; Art: ComponentType<LifeArtProps> }[] = [
  { to: '/soin-de-soi', label: 'Soin de soi', Art: SelfCareArt },
  { to: '/sport', label: 'Corps', Art: SportArt },
  { to: '/maison', label: 'Maison', Art: HouseArt },
];

/** Three doors to the rest of life. */
export function RoomsCard({ className = '' }: { className?: string }) {
  return (
    <Card flush aria-labelledby="rooms-title" className={`flex flex-col ${bodyClass} ${className}`}>
      <CardTitle id="rooms-title" icon={DoorOpen}>
        Les pièces de ta vie
      </CardTitle>
      <ul className="mt-3 grid flex-1 auto-rows-fr grid-cols-2 gap-3 lg:max-xl:grid-cols-[repeat(auto-fit,minmax(116px,1fr))]">
        {ROOMS.map(({ to, label, Art }) => (
          <li key={to} className="last:col-[1/-1]">
            <Link
              to={to}
              className="fx-lift flex h-full min-h-[72px] items-center gap-2 rounded-[1rem] border border-border bg-surface-sunken/60 px-2.5 py-2 text-sm font-semibold leading-tight text-text hover:bg-surface-sunken"
            >
              <Art compact className="h-11 w-11 shrink-0 [--art-stroke:3]" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
