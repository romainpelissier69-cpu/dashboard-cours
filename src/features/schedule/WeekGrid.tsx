import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { useNavigate } from 'react-router';
import { useShallow } from 'zustand/react/shallow';
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  MoreHorizontal,
  Move,
  Pencil,
  PinOff,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { Button } from '../../ui/Button';
import { ChoiceDialog } from '../../ui/ChoiceDialog';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { ContextMenu, type MenuItem } from '../../ui/ContextMenu';
import { FloatingPanel, type Point } from '../../ui/FloatingPanel';
import { useTheme } from '../../ui/useTheme';
import { subjectDisplay } from '../../lib/color';
import type { Theme } from '../../lib/theme';
import { formatLongDate, formatShortDate, weekdayOf } from '../../lib/dates';
import { fromMinutes } from '../../lib/time';
import { useAppStore } from '../../store/useAppStore';
import { CreateEditor, type CreateKind } from './CreateEditor';
import {
  duplicateItem,
  itemName,
  moveItem,
  moveSlot,
  removeItem,
  restoreSlot,
  skipSlot,
  toggleTaskDone,
  unpinTask,
  type MoveTarget,
} from './gridActions';
import { ItemEditor } from './ItemEditor';
import { LAYER_CLASSES } from '../agenda/layerStyles';
import type { AgendaLayer } from '../agenda/agenda';
import { toggleEventDone } from '../agenda/eventActions';
import {
  dayItems,
  GRID_SNAP_MIN,
  gridRange,
  holidayOn,
  layoutLanes,
  minuteAtOffset,
  movedPosition,
  WEEKDAY_LABELS,
  WEEKDAY_SHORT,
  type DayItem,
  type DayItemKind,
  type DayItemRef,
} from './schedule';

export const PX_PER_MIN = 0.8;
const LONG_PRESS_MS = 550;
const DEFAULT_CREATE_MINUTE = 18 * 60;
/** Pointer travel (px) before a press becomes a drag. */
const DRAG_THRESHOLD_PX = 4;
/** Finer step while Alt is held. */
const FINE_STEP_MIN = 5;

const kindClasses: Record<DayItemKind, string> = {
  cours: 'bg-primary-soft/80 text-text border-primary/25',
  sport: 'bg-accent text-text border-accent-strong/35',
  autre: 'bg-surface-sunken text-muted border-border',
  indispo: 'bg-warning-soft text-warning border-warning/30',
  echeance: 'bg-danger-soft text-danger border-danger/60 font-semibold',
  revision: 'bg-surface-raised text-primary border-primary/70 shadow-card',
  evenement: 'border-transparent',
};

type Entry = DayItem & { lane: number; lanes: number; date: string };

type PanelState =
  | { mode: 'edit'; entry: Entry; anchor: Point }
  | { mode: 'create'; date: string; startMinute: number; anchor: Point }
  | null;

/** Item being moved or resized, with where it would land. */
type Ghost = { entry: Entry; date: string; start: number; end: number; mode: 'move' | 'resize'; via: 'pointer' | 'keyboard' };

const isMovable = (entry: Entry) => entry.ref.type !== 'deadline';

function anchorBeside(element: Element): Point {
  const rect = element.getBoundingClientRect();
  return { x: rect.right + 6, y: rect.top };
}

function itemStyle(item: Entry, rangeStart: number): CSSProperties {
  return {
    top: (item.start - rangeStart) * PX_PER_MIN,
    height: Math.max(14, (item.end - item.start) * PX_PER_MIN - 1),
    left: `calc(${(item.lane / item.lanes) * 100}% + 2px)`,
    width: `calc(${100 / item.lanes}% - 4px)`,
  };
}

/** Subject colors (adjusted to the theme): tinted fill for a lesson, colored outline for a session. */
function colorStyle(item: Entry, theme: Theme): CSSProperties {
  if (!item.color) return {};
  const display = subjectDisplay(item.color, theme);
  if (item.kind === 'cours') return { backgroundColor: display.soft, borderColor: display.color };
  if (item.kind === 'revision') return { borderColor: display.color };
  return {};
}

function focusItem(key: string) {
  window.setTimeout(() => document.querySelector<HTMLElement>(`[data-grid-key="${key}"] > button`)?.focus(), 0);
}

type ItemProps = {
  entry: Entry;
  rangeStart: number;
  dimmed: boolean;
  onOpen: (entry: Entry, anchor: Point) => void;
  onMenu: (entry: Entry, anchor: Point) => void;
  onDragStart: (entry: Entry, event: PointerEvent<HTMLElement>, mode: Ghost['mode']) => void;
  shouldIgnoreClick: () => boolean;
};

function GridItem({ entry, rangeStart, dimmed, onOpen, onMenu, onDragStart, shouldIgnoreClick }: ItemProps) {
  const pressTimer = useRef<number | null>(null);
  const tall = (entry.end - entry.start) * PX_PER_MIN >= 30;
  const movable = isMovable(entry);
  const theme = useTheme();

  const cancelPress = () => {
    if (pressTimer.current !== null) window.clearTimeout(pressTimer.current);
    pressTimer.current = null;
  };

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType !== 'touch') {
      if (movable) onDragStart(entry, event, 'move');
      return;
    }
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
    <div
      className={`group absolute ${dimmed ? 'opacity-40' : ''}`}
      style={itemStyle(entry, rangeStart)}
      data-grid-item
      data-grid-key={entry.key}
    >
      <button
        type="button"
        aria-label={`${entry.label}, ${entry.detail}`}
        title={`${entry.label} — ${entry.detail}`}
        onClick={(event) => {
          event.stopPropagation();
          if (shouldIgnoreClick()) return;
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
        className={`h-full w-full overflow-hidden rounded-md border px-1.5 py-0.5 text-left text-[11px] leading-tight transition hover:z-10 hover:brightness-[0.97] ${
          kindClasses[entry.kind]
        } ${entry.category ? LAYER_CLASSES[entry.category] : ''} ${entry.done ? 'opacity-60' : ''} ${entry.overridden ? 'border-dashed' : ''} ${movable ? 'cursor-grab active:cursor-grabbing' : ''}`}
        style={colorStyle(entry, theme)}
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
          className="absolute right-0.5 top-0.5 hidden rounded bg-surface-raised/90 px-0.5 text-muted hover:text-text focus:block group-hover:block group-focus-within:block"
        >
          <MoreHorizontal size={14} aria-hidden="true" />
        </button>
      )}
      {movable && (
        <div
          aria-hidden="true"
          title="Tirer pour changer la durée"
          onPointerDown={(event) => {
            if (event.pointerType === 'touch') return;
            event.stopPropagation();
            onDragStart(entry, event, 'resize');
          }}
          onClick={(event) => event.stopPropagation()}
          className="absolute inset-x-1 bottom-0 h-1.5 cursor-ns-resize rounded-b"
        />
      )}
    </div>
  );
}

type Props = {
  dates: string[];
  today: string;
  /** Type pre-selected when creating from an empty spot. */
  createKind?: CreateKind;
  /** Agenda layers to show (all when undefined): event categories, deadlines, revision sessions. */
  visible?: ReadonlySet<AgendaLayer>;
};

/** Agenda layer of a grid item, or undefined for slots and blocks (always shown). */
function layerOf(item: DayItem): AgendaLayer | undefined {
  if (item.kind === 'echeance') return 'echeance';
  if (item.kind === 'revision') return 'revision';
  return item.category;
}

/**
 * Interactive time grid: click to edit, right-click / long-press / Menu key for actions, click an
 * empty spot to add, drag to move, pull the bottom edge to resize, « Déplacer » for keyboard and touch.
 */
export function WeekGrid({ dates, today, visible, createKind }: Props) {
  const navigate = useNavigate();
  const data = useAppStore(
    useShallow((s) => ({
      busySlots: s.busySlots,
      slotExceptions: s.slotExceptions,
      holidays: s.holidays,
      referenceEvenWeek: s.settings.referenceEvenWeek,
      parityByWeekNumber: s.settings.parityByWeekNumber,
      events: s.events,
      manualBlocks: s.manualBlocks,
      deadlines: s.deadlines,
      revisionTasks: s.revisionTasks,
      subjects: s.subjects,
      fiches: s.fiches,
      chapters: s.chapters,
      settings: s.settings,
    })),
  );
  const [panel, setPanel] = useState<PanelState>(null);
  const [menu, setMenu] = useState<{ entry: Entry; anchor: Point } | null>(null);
  const [toDelete, setToDelete] = useState<{ ref: DayItemRef; date: string } | null>(null);
  const [ghost, setGhostState] = useState<Ghost | null>(null);
  const ghostRef = useRef<Ghost | null>(null);
  const [slotMove, setSlotMove] = useState<{ entry: Entry; target: MoveTarget } | null>(null);
  const ignoreClick = useRef(false);
  const gridRef = useRef<HTMLDivElement>(null);

  /** Date of the day column under a horizontal position. */
  const columnAt = (clientX: number): string | undefined => {
    const sections = gridRef.current?.querySelectorAll<HTMLElement>('[data-grid-date]') ?? [];
    for (const section of sections) {
      const rect = section.getBoundingClientRect();
      if (clientX >= rect.left && clientX < rect.right) return section.dataset.gridDate;
    }
    return undefined;
  };
  const closePanel = useCallback(() => setPanel(null), []);
  const closeMenu = useCallback(() => setMenu(null), []);

  const setGhost = useCallback((next: Ghost | null) => {
    ghostRef.current = next;
    setGhostState(next);
  }, []);

  const shown = (layer: AgendaLayer | undefined) => !visible || layer === undefined || visible.has(layer);
  const days = dates.map((date) => {
    const items = dayItems(date, data);
    return {
      date,
      holiday: holidayOn(date, data.holidays),
      timed: items.timed.filter((item) => shown(layerOf(item))),
      allDay: shown('echeance') ? items.allDay : [],
      allDayEvents: items.allDayEvents.filter((event) => shown(event.category)),
    };
  });
  const range = gridRange(
    days.flatMap((d) => d.timed),
    data.settings,
  );
  const height = (range.end - range.start) * PX_PER_MIN;
  const hours: number[] = [];
  for (let minute = range.start; minute <= range.end; minute += 60) hours.push(minute);

  const openEditor = (entry: Entry, anchor: Point) => setPanel({ mode: 'edit', entry, anchor });
  const openMenu = (entry: Entry, anchor: Point) => setMenu({ entry, anchor });

  const commit = useCallback((g: Ghost) => {
    if (g.date === g.entry.date && g.start === g.entry.start && g.end === g.entry.end) return;
    const target = { date: g.date, start: fromMinutes(g.start), end: fromMinutes(g.end) };
    if (g.entry.ref.type === 'busy') setSlotMove({ entry: g.entry, target });
    else moveItem(g.entry.ref, target, g.entry.date);
  }, []);

  function startPointerDrag(entry: Entry, event: PointerEvent<HTMLElement>, mode: Ghost['mode']) {
    if (event.button !== 0 || ghostRef.current) return;
    const origin = { x: event.clientX, y: event.clientY };
    let active = false;
    const onMove = (e: globalThis.PointerEvent) => {
      const dy = e.clientY - origin.y;
      if (!active && Math.hypot(e.clientX - origin.x, dy) < DRAG_THRESHOLD_PX) return;
      active = true;
      const position = movedPosition(entry, dy / PX_PER_MIN, e.altKey ? FINE_STEP_MIN : GRID_SNAP_MIN, mode === 'resize');
      const column = mode === 'resize' ? undefined : columnAt(e.clientX);
      setGhost({ entry, ...position, date: column ?? ghostRef.current?.date ?? entry.date, mode, via: 'pointer' });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      if (!active) return;
      ignoreClick.current = true;
      window.setTimeout(() => (ignoreClick.current = false), 0);
      const g = ghostRef.current;
      setGhost(null);
      if (g) commit(g);
    };
    const onCancel = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      setGhost(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  }

  const startKeyboardMove = (entry: Entry) =>
    setGhost({ entry, date: entry.date, start: entry.start, end: entry.end, mode: 'move', via: 'keyboard' });

  const finishKeyboardMove = useCallback(
    (validate: boolean) => {
      const g = ghostRef.current;
      setGhost(null);
      if (!g) return;
      if (validate) commit(g);
      focusItem(g.entry.key);
    },
    [commit, setGhost],
  );

  // « Déplacer » mode: arrows move (Shift: resize, Alt: 5 min), Enter validates, Esc cancels.
  const keyboardMove = ghost?.via === 'keyboard';
  useEffect(() => {
    if (!keyboardMove) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      const g = ghostRef.current;
      if (!g) return;
      if ((event.target as HTMLElement | null)?.closest('input, textarea, select')) return;
      const step = event.altKey ? FINE_STEP_MIN : GRID_SNAP_MIN;
      let next: Ghost | null = null;
      if (event.key === 'Enter') {
        event.preventDefault();
        finishKeyboardMove(true);
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        finishKeyboardMove(false);
        return;
      }
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        const delta = event.key === 'ArrowUp' ? -step : step;
        next = { ...g, ...movedPosition(g, delta, step, event.shiftKey) };
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        const index = dates.indexOf(g.date) + (event.key === 'ArrowLeft' ? -1 : 1);
        if (index >= 0 && index < dates.length) next = { ...g, date: dates[index] };
        else next = g;
      }
      if (next) {
        event.preventDefault();
        setGhost(next);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [keyboardMove, dates, finishKeyboardMove, setGhost]);

  function menuItems(entry: Entry): MenuItem[] {
    const edit = { label: 'Modifier', icon: Pencil, onSelect: () => openEditor(entry, menu?.anchor ?? { x: 0, y: 0 }) };
    const remove = {
      label: 'Supprimer',
      icon: Trash2,
      danger: true,
      onSelect: () => setToDelete({ ref: entry.ref, date: entry.date }),
    };
    const duplicate = { label: 'Dupliquer sur le jour suivant', icon: Copy, onSelect: () => duplicateItem(entry.ref) };
    const move = { label: 'Déplacer', icon: Move, onSelect: () => startKeyboardMove(entry) };
    switch (entry.ref.type) {
      case 'busy':
        return [
          edit,
          move,
          duplicate,
          ...(entry.overridden
            ? [{ label: 'Rétablir l’horaire habituel', icon: RotateCcw, onSelect: () => restoreSlot(entry.ref.id, entry.date) }]
            : []),
          remove,
        ];
      case 'block':
        return [edit, move, duplicate, remove];
      case 'event':
        return [
          edit,
          ...(entry.category === 'devoir'
            ? [{ label: entry.done ? 'Marquer à faire' : 'Marquer fait', icon: CheckCircle2, onSelect: () => toggleEventDone(entry.ref.id) }]
            : []),
          move,
          duplicate,
          remove,
        ];
      case 'deadline':
        return [edit, remove];
      case 'task':
        return [
          {
            label: entry.done ? 'Marquer à faire' : 'Marquer faite',
            icon: CheckCircle2,
            onSelect: () => toggleTaskDone(entry.ref.id),
          },
          {
            label: entry.target?.kind === 'chapter' ? 'Ouvrir le chapitre' : 'Ouvrir la fiche',
            icon: ExternalLink,
            onSelect: () => entry.target && navigate(entry.target.href),
          },
          move,
          ...(entry.pinned
            ? [{ label: 'Laisser le planificateur la placer', icon: PinOff, onSelect: () => unpinTask(entry.ref.id) }]
            : []),
          edit,
        ];
    }
  }

  function onColumnClick(date: string, event: MouseEvent<HTMLElement>) {
    if (ignoreClick.current) return;
    if ((event.target as HTMLElement).closest('[data-grid-item]')) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const startMinute = minuteAtOffset(event.clientY - rect.top, range.start, PX_PER_MIN);
    const g = ghostRef.current;
    if (g?.via === 'keyboard') {
      // In « Déplacer » mode, a click (or tap) on the grid puts the item there.
      const duration = g.end - g.start;
      const start = Math.min(startMinute, 24 * 60 - 1 - duration);
      setGhost({ ...g, date, start, end: start + duration });
      return;
    }
    setPanel({ mode: 'create', date, startMinute, anchor: { x: event.clientX, y: event.clientY } });
  }

  const columns = `3rem repeat(${dates.length}, minmax(0, 1fr))`;
  const ghostText = ghost
    ? `${formatLongDate(ghost.date)}, ${fromMinutes(ghost.start)}–${fromMinutes(ghost.end)}`
    : '';

  return (
    <>
      {keyboardMove && ghost && (
        <div className="mb-2 flex flex-wrap items-center gap-2 rounded-card border border-primary bg-primary-soft/40 px-3 py-2 text-sm">
          <p className="flex-1">
            <strong>Déplacer « {ghost.entry.label} »</strong> : {ghostText}. Flèches pour déplacer (Maj : durée, Alt : 5 min),
            ou touche la grille ; Entrée valide, Échap annule.
          </p>
          <Button onClick={() => finishKeyboardMove(true)}>Valider</Button>
          <Button variant="secondary" onClick={() => finishKeyboardMove(false)}>
            Annuler
          </Button>
        </div>
      )}
      <p className="sr-only" role="status" aria-live="polite">
        {ghost ? `Nouvelle place : ${ghostText}` : ''}
      </p>
      <div className="surface-card select-none overflow-x-auto rounded-card border border-border">
        <div ref={gridRef} className={`grid ${dates.length > 1 ? 'min-w-[760px]' : ''}`} style={{ gridTemplateColumns: columns }}>
          <div className="border-b border-border" />
          {days.map(({ date, allDay, allDayEvents, holiday }) => (
            <div
              key={date}
              className={`relative border-b border-l border-border px-1.5 py-2 text-center ${date === today ? 'bg-accent/50' : ''}`}
            >
              <p className={`text-overline uppercase ${date === today ? 'text-primary' : 'text-muted'}`}>
                {WEEKDAY_SHORT[weekdayOf(date)]}
              </p>
              <p className={`text-sm font-bold tabular-nums ${date === today ? 'text-primary' : 'text-brand'}`}>
                {formatShortDate(date).split(' ').slice(1).join(' ')}
              </p>
              {holiday && (
                <p className="mt-1 truncate rounded bg-accent px-1 text-[11px] font-medium text-text" title={holiday.label}>
                  Vacances
                </p>
              )}
              {allDay.map((deadline) => (
                <p
                  key={deadline.id}
                  className="mt-1 truncate rounded bg-danger-soft px-1 text-[11px] font-semibold text-danger"
                  title={deadline.title}
                >
                  {deadline.title}
                </p>
              ))}
              {allDayEvents.map((event) => (
                <button
                  key={event.id}
                  type="button"
                  title={event.title}
                  onClick={(e) =>
                    setPanel({
                      mode: 'edit',
                      entry: {
                        key: `event-${event.id}`,
                        ref: { type: 'event', id: event.id },
                        kind: 'evenement',
                        category: event.category,
                        start: 0,
                        end: 0,
                        label: event.title,
                        detail: '',
                        done: event.done,
                        lane: 0,
                        lanes: 1,
                        date,
                      },
                      anchor: anchorBeside(e.currentTarget),
                    })
                  }
                  className={`mt-1 block w-full truncate rounded px-1 text-left text-[11px] font-medium ${LAYER_CLASSES[event.category]} ${
                    event.done ? 'line-through opacity-60' : ''
                  }`}
                >
                  {event.title}
                </button>
              ))}
              <button
                type="button"
                aria-label={`Ajouter le ${formatLongDate(date)}`}
                onClick={(event) =>
                  setPanel({ mode: 'create', date, startMinute: DEFAULT_CREATE_MINUTE, anchor: anchorBeside(event.currentTarget) })
                }
                className="absolute right-1 top-1 rounded p-0.5 text-muted hover:bg-surface-sunken hover:text-text"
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
              data-grid-date={date}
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
                <GridItem
                  key={item.key}
                  entry={{ ...item, date }}
                  rangeStart={range.start}
                  dimmed={ghost !== null && ghost.entry.key === item.key && ghost.entry.date === date}
                  onOpen={openEditor}
                  onMenu={openMenu}
                  onDragStart={startPointerDrag}
                  shouldIgnoreClick={() => ignoreClick.current}
                />
              ))}
              {ghost && ghost.date === date && (
                <div
                  aria-hidden="true"
                  data-testid="grid-ghost"
                  className="pointer-events-none absolute inset-x-0.5 z-20 rounded border-2 border-dashed border-primary bg-primary-soft/60 px-1 text-[11px] font-medium text-primary"
                  style={{
                    top: (ghost.start - range.start) * PX_PER_MIN,
                    height: Math.max(14, (ghost.end - ghost.start) * PX_PER_MIN - 1),
                  }}
                >
                  {fromMinutes(ghost.start)}–{fromMinutes(ghost.end)}
                </div>
              )}
            </section>
          ))}
        </div>
      </div>

      {menu && (
        <ContextMenu anchor={menu.anchor} label={`Actions pour ${menu.entry.label}`} items={menuItems(menu.entry)} onClose={closeMenu} />
      )}

      {panel?.mode === 'edit' && (
        <FloatingPanel anchor={panel.anchor} title={panel.entry.label} onClose={closePanel}>
          <ItemEditor
            itemRef={panel.entry.ref}
            date={panel.entry.date}
            onClose={closePanel}
            onDelete={(ref) => setToDelete({ ref, date: panel.entry.date })}
          />
        </FloatingPanel>
      )}

      {panel?.mode === 'create' && (
        <FloatingPanel anchor={panel.anchor} title={`Ajouter le ${formatLongDate(panel.date)}`} onClose={closePanel}>
          <CreateEditor date={panel.date} startMinute={panel.startMinute} onClose={closePanel} initialKind={createKind} />
        </FloatingPanel>
      )}

      {toDelete && toDelete.ref.type === 'busy' && (
        <ChoiceDialog
          title="Supprimer ce créneau ?"
          message={`« ${itemName(toDelete.ref)} » revient chaque semaine. Tu pourras annuler juste après.`}
          onCancel={() => setToDelete(null)}
          choices={[
            {
              label: `Le ${formatShortDate(toDelete.date)} seulement`,
              onSelect: () => {
                skipSlot(toDelete.ref.id, toDelete.date);
                setToDelete(null);
                setPanel(null);
              },
            },
            {
              label: 'Toutes les semaines',
              variant: 'danger',
              onSelect: () => {
                removeItem(toDelete.ref);
                setToDelete(null);
                setPanel(null);
              },
            },
          ]}
        />
      )}

      {toDelete && toDelete.ref.type !== 'busy' && (
        <ConfirmDialog
          title="Supprimer cet élément ?"
          message={`« ${itemName(toDelete.ref)} » sera supprimé. Tu pourras annuler juste après.`}
          onCancel={() => setToDelete(null)}
          onConfirm={() => {
            removeItem(toDelete.ref);
            setToDelete(null);
            setPanel(null);
          }}
        />
      )}

      {slotMove && (
        <ChoiceDialog
          title="Déplacer ce créneau ?"
          message={`« ${slotMove.entry.label} » vers ${formatLongDate(slotMove.target.date)}, ${slotMove.target.start}–${slotMove.target.end}.`}
          onCancel={() => setSlotMove(null)}
          choices={[
            {
              label: 'Cette fois seulement',
              variant: 'primary',
              onSelect: () => {
                moveSlot(slotMove.entry.ref.id, slotMove.entry.date, slotMove.target, 'once');
                setSlotMove(null);
              },
            },
            {
              label: 'Toutes les semaines',
              onSelect: () => {
                moveSlot(slotMove.entry.ref.id, slotMove.entry.date, slotMove.target, 'always');
                setSlotMove(null);
              },
            },
          ]}
        />
      )}
    </>
  );
}
