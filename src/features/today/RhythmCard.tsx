import { CalendarRange } from 'lucide-react';
import { Card } from '../../ui/Card';
import type { LifeIndex } from '../habits/habits';
import { RhythmPanel } from '../habits/RhythmPanel';
import { bodyClass, CardTitle } from './cardParts';

/** The last weeks at a glance: how full each day was. */
export function RhythmCard({ index, now }: { index: LifeIndex; now: Date }) {
  return (
    <Card flush aria-labelledby="rhythm-title" className={`flex flex-col ${bodyClass}`}>
      <CardTitle id="rhythm-title" icon={CalendarRange}>
        Mon rythme
      </CardTitle>
      <RhythmPanel index={index} now={now} />
    </Card>
  );
}
