import { Sprout } from 'lucide-react';
import { Card } from '../../ui/Card';
import { HabitsArt } from '../../ui/lifeArt';
import { bodyClass, CardTitle } from './cardParts';

/**
 * Habits of the day. The place is ready for ten cards of 84 px (five columns on a wide screen); until they
 * exist (M30), the body keeps the height of two rows and says what will come.
 */
export function HabitsCard({ className = '' }: { className?: string }) {
  return (
    <Card flush aria-labelledby="habits-title" className={`flex flex-col ${bodyClass} ${className}`}>
      <CardTitle id="habits-title" icon={Sprout} to="/habitudes">
        Habitudes
      </CardTitle>
      <div className="mt-3 flex min-h-[180px] flex-1 flex-col items-center justify-center gap-2 text-center">
        <HabitsArt className="h-28 w-auto" />
        <p className="text-sm text-muted">Tes habitudes arrivent ici.</p>
      </div>
    </Card>
  );
}
