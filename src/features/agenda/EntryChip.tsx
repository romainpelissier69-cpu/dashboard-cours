import { AGENDA_LAYER_LABELS, type AgendaEntry } from './agenda';
import { LAYER_CLASSES } from './layerStyles';
import { useTheme } from '../../ui/useTheme';
import { subjectDisplay } from '../../lib/color';

type Props = { entry: AgendaEntry; onOpen: (element: HTMLElement) => void; compact?: boolean; showLayer?: boolean };

/** One agenda entry as a small colored button. */
export function EntryChip({ entry, onOpen, compact = false, showLayer = false }: Props) {
  const label = [entry.time, entry.title, showLayer ? `(${AGENDA_LAYER_LABELS[entry.layer]})` : undefined]
    .filter(Boolean)
    .join(' ');
  const theme = useTheme();
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onOpen(event.currentTarget);
      }}
      title={label}
      aria-label={`${label}${entry.done ? ', fait' : ''}`}
      className={`flex w-full min-w-0 items-center gap-1.5 rounded-md px-1.5 text-left font-semibold transition hover:brightness-[0.97] ${
        compact ? 'py-0 text-[11px]' : 'py-1 text-sm'
      } ${LAYER_CLASSES[entry.layer]} ${entry.done ? 'line-through opacity-60' : ''}`}
    >
      {entry.subjectColor && (
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: subjectDisplay(entry.subjectColor, theme).color }}
          aria-hidden="true"
        />
      )}
      {entry.time && !compact && <span className="shrink-0 tabular-nums opacity-80">{entry.time}</span>}
      {entry.time && compact && <span className="shrink-0 tabular-nums opacity-80">{entry.time.slice(0, 5)}</span>}
      <span className="truncate">{entry.title}</span>
      {showLayer && <span className="ml-auto shrink-0 text-[11px] font-normal opacity-80">{AGENDA_LAYER_LABELS[entry.layer]}</span>}
    </button>
  );
}
