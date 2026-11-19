import { AGENDA_LAYER_LABELS, type AgendaEntry } from './agenda';
import { LAYER_CLASSES } from './layerStyles';


type Props = { entry: AgendaEntry; onOpen: (element: HTMLElement) => void; compact?: boolean; showLayer?: boolean };

/** One agenda entry as a small colored button. */
export function EntryChip({ entry, onOpen, compact = false, showLayer = false }: Props) {
  const label = [entry.time, entry.title, showLayer ? `(${AGENDA_LAYER_LABELS[entry.layer]})` : undefined]
    .filter(Boolean)
    .join(' ');
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onOpen(event.currentTarget);
      }}
      title={label}
      aria-label={`${label}${entry.done ? ', fait' : ''}`}
      className={`flex w-full min-w-0 items-center gap-1 rounded px-1.5 text-left font-medium transition hover:brightness-95 ${
        compact ? 'py-0 text-[11px]' : 'py-1 text-sm'
      } ${LAYER_CLASSES[entry.layer]} ${entry.done ? 'line-through opacity-60' : ''}`}
      style={entry.subjectColor ? { borderLeft: `3px solid ${entry.subjectColor}` } : undefined}
    >
      {entry.time && !compact && <span className="shrink-0 tabular-nums opacity-80">{entry.time}</span>}
      {entry.time && compact && <span className="shrink-0 tabular-nums opacity-80">{entry.time.slice(0, 5)}</span>}
      <span className="truncate">{entry.title}</span>
      {showLayer && <span className="ml-auto shrink-0 text-[11px] font-normal opacity-80">{AGENDA_LAYER_LABELS[entry.layer]}</span>}
    </button>
  );
}
