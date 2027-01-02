import { Button } from '../../ui/Button';
import { startHabits } from './habitActions';
import { HABIT_ICON_CHOICES } from './habitIcons';
import { starterHabits } from './starter';
import { tieHours } from '../../lib/words';

const TEN = starterHabits('2026-01-01');

/** First time: the ten habits as they were chosen, and one button that creates them all. */
export function StarterHabits({ className }: { className: string }) {
  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-sm text-muted">Tes dix habitudes, telles que tu les as choisies.</p>
        <Button className="min-h-[44px]" onClick={() => startHabits()}>
          Commencer
        </Button>
      </div>
      <ul className={className}>
        {TEN.map(({ id, icon, name }) => {
          const { icon: Icon } = HABIT_ICON_CHOICES[icon];
          return (
            <li key={id} className="flex h-[84px] flex-col justify-between rounded-control border border-dashed border-border p-2 text-muted">
              <Icon size={20} aria-hidden="true" />
              <span className="line-clamp-2 text-xs font-medium leading-[1.15]">{tieHours(name)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
