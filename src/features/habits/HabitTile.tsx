import { useState, type KeyboardEvent, type MouseEvent } from 'react';
import { CalendarClock, EllipsisVertical, MinusCircle, Pencil, Undo2, Zap } from 'lucide-react';
import { motion } from 'framer-motion';
import { ContextMenu, type MenuItem } from '../../ui/ContextMenu';
import type { Point } from '../../ui/FloatingPanel';
import { tieHours } from '../../lib/words';
import { motionTokens } from '../../ui/tokens';
import { useLongPress } from '../../ui/useTouchGestures';
import type { HabitItem } from './habits';
import { HABIT_MOMENT_LABELS, habitLabel } from './labels';
import { PlantArt } from './PlantArt';

/** Round of 24 px: empty, then filled with a tick that draws itself. */
function Round({ done }: { done: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true" className="shrink-0">
      <circle cx="12" cy="12" r="10.5" strokeWidth="1.5" className="stroke-border-strong" />
      <motion.g initial={false} animate={{ opacity: done ? 1 : 0 }} transition={{ duration: motionTokens.fast }}>
        <circle cx="12" cy="12" r="11.25" className="fill-primary" />
        <motion.path
          d="M7.2 12.4l3.2 3.2 6.4-7"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-primary-foreground"
          initial={false}
          animate={{ pathLength: done ? 1 : 0 }}
          transition={{ duration: done ? 0.2 : 0 }}
        />
      </motion.g>
    </svg>
  );
}

type Props = {
  item: HabitItem;
  /** A tap on the card: checks it, or opens what it is computed from. */
  onPress: () => void;
  /** The tap opens a dialog or a page instead of checking. */
  opens?: boolean;
  onSkip: () => void;
  onEdit: () => void;
  onHistory: () => void;
  /** Keeps « … » in sight, where there is room for it. */
  showMenu?: boolean;
};

/** One habit of a day: the whole card is the button, a long press or « … » opens the rest. */
export function HabitTile({ item, onPress, opens = false, onSkip, onEdit, onHistory, showMenu = false }: Props) {
  const { habit, done, skipped, upcoming } = item;
  const [menu, setMenu] = useState<Point>();
  const press = useLongPress(setMenu);
  const items: MenuItem[] = [
    ...(done ? [] : [{ label: skipped ? 'Remettre aujourd’hui' : 'Pas aujourd’hui', icon: skipped ? Undo2 : MinusCircle, onSelect: onSkip }]),
    { label: 'Modifier', icon: Pencil, onSelect: onEdit },
    { label: 'Voir l’historique', icon: CalendarClock, onSelect: onHistory },
  ];
  const openFrom = (element: HTMLElement) => {
    const box = element.getBoundingClientRect();
    setMenu({ x: box.left, y: box.bottom + 4 });
  };
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ContextMenu' && !(event.key === 'F10' && event.shiftKey)) return;
    event.preventDefault();
    openFrom(event.currentTarget);
  };

  return (
    <div className="group/habit relative" data-habit={habit.id}>
      <button
        type="button"
        aria-pressed={opens ? undefined : done}
        aria-label={habitLabel(item)}
        title={habit.name}
        onClick={onPress}
        onKeyDown={onKeyDown}
        {...press}
        className={`fx-lift flex h-[84px] w-full select-none flex-col justify-between overflow-hidden rounded-control border p-2 text-left [-webkit-touch-callout:none] ${
          done ? 'border-primary/25 bg-primary-soft' : 'border-border bg-surface-sunken/60'
        }`}
      >
        <span className={`flex w-full items-start justify-between ${skipped || upcoming ? 'opacity-60' : ''}`}>
          <span className="flex items-center gap-1">
            <Round done={done} />
            {habit.auto && <Zap size={12} className="text-primary" aria-hidden="true" />}
            {habit.bonus && <span className="text-caption leading-none text-muted">Bonus</span>}
          </span>
          <PlantArt id={habit.id} open={done} className="-mr-0.5 -mt-1 shrink-0" />
        </span>
        <span className={`line-clamp-2 w-full ${showMenu ? 'pr-7' : ''} text-xs font-semibold leading-[1.15] ${skipped ? 'text-muted line-through' : done ? 'text-text' : upcoming ? 'text-muted' : 'text-text'}`}>{tieHours(habit.name)}</span>
      </button>
      <button
        type="button"
        aria-label={`Options de ${habit.name}, ${HABIT_MOMENT_LABELS[habit.moment].toLowerCase()}`}
        aria-haspopup="menu"
        onClick={(event: MouseEvent<HTMLButtonElement>) => openFrom(event.currentTarget)}
        className={`absolute bottom-0.5 right-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-surface-raised text-muted shadow-sm hover:text-text focus-visible:pointer-events-auto focus-visible:opacity-100 ${
          showMenu
            ? 'after:absolute after:-inset-1'
            : 'pointer-events-none opacity-0 group-hover/habit:pointer-events-auto group-hover/habit:opacity-100 [@media(hover:none)]:hidden'
        }`}
      >
        <EllipsisVertical size={15} aria-hidden="true" />
      </button>
      {menu && <ContextMenu anchor={menu} label={habit.name} items={items} onClose={() => setMenu(undefined)} />}
    </div>
  );
}
