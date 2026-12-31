import { Dumbbell } from 'lucide-react';
import { SmallCard } from './SmallCard';

/** Training of the day (M30). */
export function SportCard() {
  return <SmallCard id="sport-card-title" icon={Dumbbell} title="Sport" value="—" caption="Bientôt" />;
}
