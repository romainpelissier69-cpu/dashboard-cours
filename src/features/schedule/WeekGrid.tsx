import { useCallback, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { useNavigate } from 'react-router';
import { useShallow } from 'zustand/react/shallow';
import { CheckCircle2, Copy, ExternalLink, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { ContextMenu, type MenuItem } from '../../ui/ContextMenu';
import { FloatingPanel, type Point } from '../../ui/FloatingPanel';
import { formatLongDate, formatShortDate, weekdayOf } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import { CreateEditor } from './CreateEditor';
import { duplicateItem, itemName, removeItem, toggleTaskDone } from './gridActions';
import { ItemEditor } from './ItemEditor';
import {
  dayItems,
  gridRange,
  layoutLanes,
  minuteAtOffset,
  WEEKDAY_LABELS,
  WEEKDAY_SHORT,
  type DayItem,
  type DayItemKind,
  type DayItemRef,
} from './schedule';

export const PX_PER_MIN = 0.8;
const LONG_PRESS_MS = 550;
const DEFAULT_CREATE_MINUTE = 18 * 60;

const kindClasses: Record<DayItemKind, string> = {
  cours: 'bg-primary-soft/70 text-text border-primary-soft',
  sport: 'bg-accent/70 text-text border-accent',
  autre: 'bg-background text-muted border-border',
  indispo: 'bg-warning-soft text-warning border-warning-soft',
  echeance: 'bg-danger-soft text-danger border-danger font-semibold',
  revision: 'bg-surface text-primary border-primary shadow-card',
};

type Entry = DayItem & { lane: number; lanes: number; date: string };

type PanelState =
  | { mode: 'edit'; entry: Entry; anchor: Point }
  | { mode: 'create'; date: string; startMinute: number; anchor: Point }
  | null;

function anchorBeside(element: Element): Point {
  const rect = element.getBoundingClientRect();
  return { x: rect.right + 6, y: rect.top };
}

function itemStyle(item: Entry, rangeStart: number): CSSProperties {
  const style: CSSProperties = {
    top: (item.start - rangeStart) * PX_PER_MIN,
    height: Math.max(14, (item.end - item.start) * PX_PER_MIN - 1),
    left: `calc(${(item.lane / item.lanes) * 100}% + 2px)`,
    width: `calc(${100 / item.lanes}% - 4px)`,
  };
  return style;
}

function colorStyle(item: Entry): CSSProperties {
  if (item.color && item.kind === 'cours') return { backgroundColor: `${item.color}40`, borderColor: item.color };
  if (item.color && (item.kind === 'revision' || item.kind === 'echeance')) {
    return { borderLeftColor: item.color, borderLeftWidth: 3 };
  }
  return {};
}

type ItemProps = {
  entry: Entry;
  rangeStart: number;
  onOpen: (entry: Entry, anchor: Point) => void;
  onMenu: (entry: Entry, anchor: Point) => void;
};

function GridItem({ entry, rangeStart, onOpen, onMenu }: ItemProps) {
  const pressTimer = useRef<number | null>(null);
  const tall = (entry.end - entry.start) * PX_PER_MIN >= 30;

  const cancelPress = () => {
    if (pressTimer.current !== null) window.clearTimeout(pressTimer.current);
    pressTimer.current = null;
  };

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType !== 'touch') return;
    const point = { x: event.clientX, y: event.clientY };
    cancelPress();
    pressTimer.current = window.setTimeout(() => {
      pressTimer.current = null;
      onMenu(entry, point);
    }, LONG_PRESS_MS);
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      event.preventDefault();
      onMenu(entry, anchorBeside(event.currentTarget));
    }
  }

  return (
    <div className="group absolute" style={itemStyle(entry, rangeStart)} data-grid-item>
      <button
        type="button"
        aria-label={`${entry.label}, ${entry.detail}`}
        title={`${entry.label} — ${entry.detail}`}
        onClick={(event) => {
          event.stopPropagation();
          onOpen(entry, anchorBeside(event.currentTarget));
        }}
        onContextMenu={(event) => {
          event.preventDefault();
          event.stopPropagation();
          cancelPress();
          onMenu(entry, { x: event.clientX, y: event.clientY });
        }}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerUp={cancelPress}
        onPointerLeave={cancelPress}
        onPointerCancel={cancelPress}
        className={`h-full w-full overflow-hidden rounded border px-1 py-0.5 text-left text-[11px] leading-tight transition hover:z-10 hover:brightness-95 ${
          kindClasses[entry.kind]
        } ${entry.done ? 'opacity-60' : ''}`}
        style={colorStyle(entry)}
      >
        <span className={`block truncate font-medium ${entry.done ? 'line-through' : ''}`}>{entry.label}</span>
        {tall && <span className="block truncate opacity-80">{entry.detail}</span>}
      </button>
      {tall && (
        <button
          type="button"
          aria-label={`Actions pour ${entry.label}`}
          onClick={(event) => {
            event.stopPropagation();
            onMenu(entry, anchorBeside(event.currentTarget));
          }}
          className="absolute right-0.5 top-0.5 hidden rounded bg-surface/90 px-0.5 text-muted hover:text-text focus:block group-hover:block group-focus-within:block"
        >
          <MoreHorizontal size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

type Props = { dates: string[]; today: string };

/** Interactive time grid: click to edit, right-click / long-press / Menu key for actions, click an empty spot to add. */
export function WeekGrid({ dates, today }: Props) {
  const navigate = useNavigate();
  const data = useAppStore(
    useShallow((s) => ({
      busySlots: s.busySlots,
      manualBlocks: s.manualBlocks,
      deadlines: s.deadlines,
      revisionTasks: s.revisionTasks,
      subjects: s.subjects,
      fiches: s.fiches,
      settings: s.settings,
    })),
  );
  const [panel, setPanel] = useState<PanelState>(null);
  const [menu, setMenu] = useState<{ entry: Entry; anchor: Point } | null>(null);
  const [toDelete, setToDelete] = useState<DayItemRef | null>(null);
  const closePanel = useCallback(() => setPanel(null), []);
  const closeMenu = useCallback(() => setMenu(null), []);

  const days = dates.map((date) => ({ date, ...dayItems(date, data) }));
  const range = gridRange(
    days.flatMap((d) => d.timed),
    data.settings,
  );
  const height = (range.end - range.start) * PX_PER_MIN;
  const hours: number[] = [];
  for (let minute = range.start; minute <= range.end; minute += 60) hours.push(minute);

  const openEditor = (entry: Entry, anchor: Point) => setPanel({ mode: 'edit', entry, anchor });
  const openMenu = (entry: Entry, anchor: Point) => setMenu({ entry, anchor });

  function menuItems(entry: Entry): MenuItem[] {
    const edit = { label: 'Modifier', icon: Pencil, onSelect: () => openEditor(entry, menu?.anchor ?? { x: 0, y: 0 }) };
    const remove = { label: 'Supprimer', icon: Trash2, danger: true, onSelect: () => setToDelete(entry.ref) };
    const duplicate = { label: 'Dupliquer sur le jour suivant', icon: Copy, onSelect: () => duplicateItem(entry.ref) };
    switch (entry.ref.type) {
      case 'busy':
      case 'block':
        return [edit, duplicate, remove];
      case 'deadline':
        return [edit, remove];
      case 'task':
        return [
          {
            label: entry.done ? 'Marquer à faire' : 'Marquer faite',
            icon: CheckCircle2,
            onSelect: () => toggleTaskDone(entry.ref.id),
          },
          { label: 'Ouvrir la fiche', icon: ExternalLink, onSelect: () => entry.ficheId && navigate(`/fiches/${entry.ficheId}`) },
          edit,
        ];
    }
  }

  function onColumnClick(date: string, event: MouseEvent<HTMLElement>) {
    if ((event.target as HTMLElement).closest('[data-grid-item]')) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const startMinute = minuteAtOffset(event.clientY - rect.top, range.start, PX_PER_MIN);
    setPanel({ mode: 'create', date, startMinute, anchor: { x: event.clientX, y: event.clientY } });
  }

  const columns = `3rem repeat(${dates.length}, minmax(0, 1fr))`;

  return (
    <>
      <div className="overflow-x-auto rounded-card border border-border bg-surface shadow-card">
        <div className={`grid ${dates.length > 1 ? 'min-w-[760px]' : ''}`} style={{ gridTemplateColumns: columns }}>
          <div className="border-b border-border" />
          {days.map(({ date, allDay }) => (
            <div
              key={date}
              className={`relative border-b border-l border-border px-1.5 py-2 text-center ${date === today ? 'bg-accent/50' : ''}`}
            >
              <p className={`text-xs uppercase ${date === today ? 'font-semibold text-primary' : 'text-muted'}`}>
                {WEEKDAY_SHORT[weekdayOf(date)]}
              </p>
              <p className="text-sm font-semibold">{formatShortDate(date).split(' ').slice(1).join(' ')}</p>
              {allDay.map((deadline) => (
                <p
                  key={deadline.id}
                  className="mt-1 truncate rounded bg-danger-soft px-1 text-[11px] font-semibold text-danger"
                  title={deadline.title}
                >
                  {deadline.title}
                </p>
              ))}
              <button
                type="button"
                aria-label={`Ajouter le ${formatLongDate(date)}`}
                onClick={(event) =>
                  setPanel({ mode: 'create', date, startMinute: DEFAULT_CREATE_MINUTE, anchor: anchorBeside(event.currentTarget) })
                }
                className="absolute right-1 top-1 rounded p-0.5 text-muted hover:bg-background hover:text-text"
              >
                <Plus size={14} aria-hidden="true" />
              </button>
            </div>
          ))}

          <div className="relative" style={{ height }} aria-hidden="true">
            {hours.map((minute) => (
              <span
                key={minute}
                className="absolute right-1.5 -translate-y-1/2 text-[10px] text-muted"
                style={{ top: (minute - range.start) * PX_PER_MIN }}
              >
                {minute / 60}h
              </span>
            ))}
          </div>

          {days.map(({ date, timed }) => (
            <section
              key={date}
              aria-label={`${WEEKDAY_LABELS[weekdayOf(date)]} ${formatShortDate(date)}`}
              className={`relative cursor-cell border-l border-border ${date === today ? 'bg-accent/15' : ''}`}
              style={{ height }}
              onClick={(event) => onColumnClick(date, event)}
            >
              {hours.map((minute) => (
                <div
                  key={minute}
                  className="pointer-events-none absolute inset-x-0 border-t border-border/70"
                  style={{ top: (minute - range.start) * PX_PER_MIN }}
                  aria-hidden="true"
                />
              ))}
              {layoutLanes(timed).map((item) => (
                <GridItem key={item.key} entry={{ ...item, date }} rangeStart={range.start} onOpen={openEditor} onMenu={openMenu} />
              ))}
            </section>
          ))}
        </div>
      </div>

      {menu && (
        <ContextMenu anchor={menu.anchor} label={`Actions pour ${menu.entry.label}`} items={menuItems(menu.entry)} onClose={closeMenu} />
      )}

      {panel?.mode === 'edit' && (
        <FloatingPanel anchor={panel.anchor} title={panel.entry.label} onClose={closePanel}>
          <ItemEditor itemRef={panel.entry.ref} onClose={closePanel} onDelete={(ref) => setToDelete(ref)} />
        </FloatingPanel>
      )}

      {panel?.mode === 'create' && (
        <FloatingPanel anchor={panel.anchor} title={`Ajouter le ${formatLongDate(panel.date)}`} onClose={closePanel}>
          <CreateEditor date={panel.date} startMinute={panel.startMinute} onClose={closePanel} />
        </FloatingPanel>
      )}

      {toDelete && (
        <ConfirmDialog
          title="Supprimer cet élément ?"
          message={`« ${itemName(toDelete)} » sera supprimé. Tu pourras annuler juste après.`}
          onCancel={() => setToDelete(null)}
          onConfirm={() => {
            removeItem(toDelete);
            setToDelete(null);
            setPanel(null);
          }}
        />
      )}
    </>
  );
}
