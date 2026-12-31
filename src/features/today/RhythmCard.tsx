import { CalendarRange } from 'lucide-react';
import { Card } from '../../ui/Card';
import { bodyClass, CardTitle } from './cardParts';
import { RhythmGrid } from './RhythmGrid';

/** The last twelve weeks at a glance: the squares light up once there are habits to count (M30). */
export function RhythmCard({ today }: { today: string }) {
  return (
    <Card flush aria-labelledby="rhythm-title" className={`flex flex-col ${bodyClass}`}>
      <CardTitle id="rhythm-title" icon={CalendarRange}>
        Mon rythme
      </CardTitle>
      <div className="flex flex-1 flex-col justify-center gap-3 pt-3">
        <RhythmGrid days={[]} today={today} />
        <p className="text-center text-caption text-muted">Tes journées s’allumeront ici.</p>
      </div>
    </Card>
  );
}
