import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { motion } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { CalendarArrowDown, CheckCircle2, ChevronLeft, ChevronRight, Ellipsis, NotebookPen, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { ChoiceDialog } from '../../ui/ChoiceDialog';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { ContextMenu, type MenuItem } from '../../ui/ContextMenu';
import { FloatingPanel, type Point } from '../../ui/FloatingPanel';
import { PageHeader } from '../../ui/PageHeader';
import { showToast } from '../../ui/toast';
import { COMPACT_QUERY, useMediaQuery } from '../../ui/useMediaQuery';
import { useSwipe } from '../../ui/useTouchGestures';
import { saveTextFile } from '../../lib/download';
import {
  addDays,
  formatMonthYear,
  formatShortDate,
  formatWeekRange,
  startOfWeek,
  todayLocal,
  weekDates,
  weekParity,
} from '../../lib/dates';
import { dateSchema } from '../../lib/schemas';
import { capitalizeFirst } from '../../lib/text';
import { useAppStore } from '../../store/useAppStore';
import { itemName, removeItem, skipSlot } from '../schedule/gridActions';
import type { DayItemRef } from '../schedule/schedule';
import { BusySlotsSection } from '../schedule/BusySlotsSection';
import { ManualBlocksSection } from '../schedule/ManualBlocksSection';
import { useUndoShortcut } from '../schedule/useUndoShortcut';
import { WeekGrid } from '../schedule/WeekGrid';
import {
  AGENDA_LAYER_LABELS,
  AGENDA_LAYERS,
  agendaEntries,
  agendaList,
  dayTitle,
  shiftMonth,
  type AgendaEntry,
  type AgendaLayer,
} from './agenda';
import { courseOnly } from './courseAgenda';
import { DayPanel, EntryEditor, EventCreator, type DeleteRequest } from './AgendaPanels';
import { LAYER_CLASSES } from './layerStyles';
import { buildCalendarFile, calendarFileName } from './calendarExport';
import { removeEvent, toggleEventDone } from './eventActions';
import { EveningReview } from './EveningReview';
import { DayStudyTime } from '../study/DayStudyTime';
import { ListView } from './ListView';
import { MonthCompact } from './MonthCompact';
import { MonthView } from './MonthView';
import { dayRows, selectedDay, weekRows, type DayRow } from './phoneAgenda';
import { WeekList } from './WeekList';

export type AgendaView = 'jour' | 'semaine' | 'mois' | 'liste';

const VIEWS: { id: AgendaView; label: string }[] = [
  { id: 'jour', label: 'Jour' },
  { id: 'semaine', label: 'Semaine' },
  { id: 'mois', label: 'Mois' },
  { id: 'liste', label: 'Liste' },
];

/** Labels of the navigation buttons for each view. */
const NAV_LABELS: Record<AgendaView, { previous: string; next: string; current: string }> = {
  jour: { previous: 'Jour précédent', next: 'Jour suivant', current: "Aujourd’hui" },
  semaine: { previous: 'Semaine précédente', next: 'Semaine suivante', current: 'Cette semaine' },
  mois: { previous: 'Mois précédent', next: 'Mois suivant', current: 'Ce mois-ci' },
  liste: { previous: 'Période précédente', next: 'Période suivante', current: "Aujourd’hui" },
};

const TOUCH_GRID_HINT = 'Touche un élément pour le modifier, appui long pour ses actions, touche une case vide pour ajouter.';
const TOUCH_LIST_HINT =
  'Touche une ligne pour la modifier, appui long pour ses actions. Balaye vers la gauche ou la droite pour changer de période.';

const GRID_HINT =
  'Clique sur un élément pour le modifier, clic droit (ou appui long) pour ses actions, clic sur une case vide pour ajouter. Fais glisser pour déplacer, tire le bord bas pour changer la durée. Ctrl+Z annule.';

/** Days covered by the list view. */
const LIST_DAYS = 60;

type Panel =
  | { mode: 'entry'; title: string; itemRef: DayItemRef; date: string; anchor: Point }
  | { mode: 'day'; date: string; anchor: Point }
  | { mode: 'create'; date: string; anchor: Point }
  | null;

function anchorOf(element: Element): Point {
  const rect = element.getBoundingClientRect();
  return { x: rect.right + 6, y: rect.top };
}

/** The day view by default on a phone, where seven columns do not fit; the week view elsewhere. */
function defaultView(): AgendaView {
  const narrow = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 639px)').matches === true;
  return narrow ? 'jour' : 'semaine';
}

/** What the course agenda keeps: classes, homework and deadlines. */
const COURSE_LAYERS: AgendaLayer[] = ['echeance', 'devoir'];

/**
 * Agenda: every dated thing in one place (day, week, month and list views), with filters per category.
 * `cours` (« Focus cours », V4): the same screen with the classes, the homework and the deadlines only.
 */
export function AgendaPage({ scope = 'tout' }: { scope?: 'tout' | 'cours' }) {
  const course = scope === 'cours';
  const layers = course ? COURSE_LAYERS : AGENDA_LAYERS;
  const today = todayLocal();
  const [params, setParams] = useSearchParams();
  const view: AgendaView = VIEWS.find((v) => v.id === params.get('vue'))?.id ?? defaultView();
  const dateParam = params.get('date');
  const anchor = dateParam && dateSchema.safeParse(dateParam).success ? dateParam : today;
  const [visible, setVisible] = useState<Set<AgendaLayer>>(() => new Set(layers));
  const [panel, setPanel] = useState<Panel>(null);
  const [toDelete, setToDelete] = useState<DeleteRequest | null>(null);
  const [menu, setMenu] = useState<{ anchor: Point; label: string; items: MenuItem[] } | null>(null);
  const [chosenDay, setChosenDay] = useState<string>();
  const compact = useMediaQuery(COMPACT_QUERY);
  // « Bilan du soir » opened from Aujourd'hui.
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === '#bilan-du-soir') document.getElementById('bilan-du-soir')?.scrollIntoView?.({ block: 'start' });
  }, [hash]);
  const closePanel = useCallback(() => setPanel(null), []);
  useUndoShortcut();

  const reference = useAppStore((s) => s.settings.referenceEvenWeek);
  const byWeekNumber = useAppStore((s) => s.settings.parityByWeekNumber);
  const usesParity = useAppStore((s) => s.busySlots.some((slot) => slot.weeks !== undefined));
  const stored = useAppStore(
    useShallow((s) => ({
      events: s.events,
      deadlines: s.deadlines,
      fiches: s.fiches,
      chapters: s.chapters,
      subjects: s.subjects,
      holidays: s.holidays,
      busySlots: s.busySlots,
      manualBlocks: s.manualBlocks,
      slotExceptions: s.slotExceptions,
    })),
  );
  const data = course ? courseOnly(stored) : stored;
  const dayData = { ...data, referenceEvenWeek: reference, parityByWeekNumber: byWeekNumber };

  const go = (next: { vue?: AgendaView; date?: string }) => {
    const nextParams = new URLSearchParams(params);
    if (next.vue) nextParams.set('vue', next.vue);
    if (next.date) nextParams.set('date', next.date);
    setParams(nextParams, { replace: true });
  };

  const step = (direction: -1 | 1) => {
    const days = { jour: 1, semaine: 7, mois: 0, liste: LIST_DAYS }[view];
    go({ date: view === 'mois' ? shiftMonth(anchor, direction) : addDays(anchor, direction * days) });
  };

  const toggleLayer = (layer: AgendaLayer) =>
    setVisible((current) => {
      const next = new Set(current);
      if (next.has(layer)) next.delete(layer);
      else next.add(layer);
      return next;
    });

  const exportCalendar = async () => {
    const { text, count } = buildCalendarFile(data, today);
    const result = await saveTextFile(calendarFileName(today), text, 'text/calendar');
    if (result !== 'cancelled') showToast(`Fichier calendrier prêt : ${count} élément${count > 1 ? 's' : ''}`);
  };

  const entriesOf = (date: string) => agendaEntries(date, data, visible);
  const openEntry = (entry: AgendaEntry, date: string, element: Element) =>
    setPanel({ mode: 'entry', title: entry.title, itemRef: { type: entry.ref.type, id: entry.ref.id }, date, anchor: anchorOf(element) });
  const openRow = (row: DayRow, element: Element) =>
    setPanel({ mode: 'entry', title: row.label, itemRef: row.ref, date: row.date, anchor: anchorOf(element) });
  const createOn = (date: string, element: Element) => setPanel({ mode: 'create', date, anchor: anchorOf(element) });

  /** Long-press menu of a row: edit, tick (homework), delete. */
  const openRowMenu = (row: DayRow, point: Point) => {
    const items: MenuItem[] = [{ label: 'Modifier', icon: Pencil, onSelect: () => setPanel({ mode: 'entry', title: row.label, itemRef: row.ref, date: row.date, anchor: point }) }];
    if (row.ref.type === 'event' && row.category === 'devoir') {
      items.push({ label: row.done ? 'Marquer à faire' : 'Marquer fait', icon: CheckCircle2, onSelect: () => toggleEventDone(row.ref.id) });
    }
    items.push({
      label: 'Supprimer',
      icon: Trash2,
      danger: true,
      onSelect: () => setToDelete(row.ref.type === 'event' ? { type: 'event', id: row.ref.id } : { type: 'item', ref: row.ref, date: row.date }),
    });
    setMenu({ anchor: point, label: row.label, items });
  };

  const swipe = useSwipe((direction) => step(direction === 'next' ? 1 : -1));
  const rowsOf = (date: string) => dayRows(date, dayData, visible);

  const monday = startOfWeek(anchor);
  const subtitle = {
    jour: dayTitle(anchor),
    semaine: `Semaine ${formatWeekRange(monday)}${usesParity ? ` · semaine ${weekParity(monday, reference, byWeekNumber)}` : ''}`,
    mois: capitalizeFirst(formatMonthYear(anchor)),
    liste: `Du ${formatShortDate(anchor)} au ${formatShortDate(addDays(anchor, LIST_DAYS - 1))}`,
  }[view];
  const isCurrent = {
    jour: anchor === today,
    semaine: monday === startOfWeek(today),
    mois: anchor.slice(0, 7) === today.slice(0, 7),
    liste: anchor === today,
  }[view];
  const nav = NAV_LABELS[view];

  let content: ReactNode;
  if (compact && view === 'semaine') {
    content = (
      <>
        <p className="mb-2 text-xs text-muted">{TOUCH_LIST_HINT}</p>
        <WeekList
          days={weekRows(weekDates(monday), dayData, visible)}
          today={today}
          holidays={data.holidays}
          onOpen={openRow}
          onMenu={openRowMenu}
          onCreate={createOn}
        />
      </>
    );
  } else if (view === 'jour' || view === 'semaine') {
    content = (
      <>
        {view === 'jour' && <DayStudyTime date={anchor} today={today} />}
        <p className="mb-2 text-xs text-muted">{compact ? TOUCH_GRID_HINT : GRID_HINT}</p>
        <WeekGrid dates={view === 'jour' ? [anchor] : weekDates(monday)} today={today} visible={visible} createKind="event" coursesOnly={course} />
        {view === 'jour' ? (
          <div className="mt-6">
            <EveningReview key={anchor} date={anchor} />
          </div>
        ) : course ? null : (
          <details className="mt-6">
            <summary className="cursor-pointer select-none text-sm font-medium text-muted hover:text-text">
              Voir tous les créneaux fixes et indisponibilités en liste
            </summary>
            <div className="mt-4 grid items-start gap-6 lg:grid-cols-2">
              <BusySlotsSection />
              <ManualBlocksSection />
            </div>
          </details>
        )}
      </>
    );
  } else if (view === 'mois' && compact) {
    content = (
      <MonthCompact
        anchor={anchor}
        today={today}
        selected={selectedDay(anchor.slice(0, 7), chosenDay, today)}
        holidays={data.holidays}
        entriesOf={entriesOf}
        rowsOf={rowsOf}
        onSelect={setChosenDay}
        onOpen={openRow}
        onMenu={openRowMenu}
        onCreate={createOn}
        onOpenDay={(date) => go({ vue: 'jour', date })}
      />
    );
  } else if (view === 'mois') {
    content = (
      <MonthView
        anchor={anchor}
        today={today}
        holidays={data.holidays}
        entriesOf={entriesOf}
        onOpenDay={(date, element) => setPanel({ mode: 'day', date, anchor: anchorOf(element) })}
        onOpenEntry={openEntry}
      />
    );
  } else {
    content = <ListView days={agendaList(anchor, LIST_DAYS, data, visible)} today={today} onOpenEntry={openEntry} />;
  }

  if (compact && view !== 'jour') {
    content = (
      <div {...swipe} className="touch-pan-y">
        {content}
      </div>
    );
  }

  const hiddenLayers = layers.filter((layer) => !visible.has(layer)).length;
  const layerFilters = (
    <div role="group" aria-label="Afficher" className="flex flex-wrap gap-1.5">
      {layers.map((layer) => (
        <button
          key={layer}
          type="button"
          aria-pressed={visible.has(layer)}
          onClick={() => toggleLayer(layer)}
          className={`fx-press rounded-full border px-2.5 text-caption font-semibold ${compact ? 'min-h-9' : 'py-1'} ${
            visible.has(layer) ? `border-transparent ${LAYER_CLASSES[layer]}` : 'border-border text-muted line-through'
          }`}
        >
          {AGENDA_LAYER_LABELS[layer]}
        </button>
      ))}
    </div>
  );

  const moreActions = (event: { currentTarget: Element }) =>
    setMenu({
      anchor: { x: event.currentTarget.getBoundingClientRect().left, y: event.currentTarget.getBoundingClientRect().bottom + 4 },
      label: 'Plus d’actions',
      items: [
        { label: 'Bilan du soir', icon: NotebookPen, onSelect: () => go({ vue: 'jour', date: today }) },
        { label: 'Exporter .ics', icon: CalendarArrowDown, onSelect: () => void exportCalendar() },
      ],
    });
  const newEvent = (element: Element) =>
    setPanel({ mode: 'create', date: anchor < today && view === 'mois' ? today : anchor, anchor: anchorOf(element) });
  const touchButton = 'min-h-11 min-w-11';

  return (
    <>
      <PageHeader
        title={course ? 'Agenda des cours' : 'Agenda'}
        subtitle={subtitle}
        actions={
          compact ? (
            <>
              <Button variant="secondary" className={touchButton} onClick={() => step(-1)} aria-label={nav.previous}>
                <ChevronLeft size={18} aria-hidden="true" />
              </Button>
              <Button variant="secondary" className="min-h-11" onClick={() => go({ date: today })} disabled={isCurrent}>
                {nav.current}
              </Button>
              <Button variant="secondary" className={touchButton} onClick={() => step(1)} aria-label={nav.next}>
                <ChevronRight size={18} aria-hidden="true" />
              </Button>
              <Button className={touchButton} onClick={(event) => newEvent(event.currentTarget)} aria-label="Nouvel événement">
                <Plus size={18} aria-hidden="true" />
              </Button>
              <Button variant="secondary" className={touchButton} onClick={moreActions} aria-label="Plus d’actions" aria-haspopup="menu">
                <Ellipsis size={18} aria-hidden="true" />
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={() => step(-1)} aria-label={nav.previous}>
                <ChevronLeft size={16} aria-hidden="true" />
              </Button>
              <Button variant="secondary" onClick={() => go({ date: today })} disabled={isCurrent}>
                {nav.current}
              </Button>
              <Button variant="secondary" onClick={() => step(1)} aria-label={nav.next}>
                <ChevronRight size={16} aria-hidden="true" />
              </Button>
              <Button variant="secondary" onClick={() => go({ vue: 'jour', date: today })}>
                <NotebookPen size={16} aria-hidden="true" /> Bilan du soir
              </Button>
              <Button variant="secondary" onClick={() => void exportCalendar()}>
                <CalendarArrowDown size={16} aria-hidden="true" /> Exporter .ics
              </Button>
              <Button onClick={(event) => newEvent(event.currentTarget)}>
                <Plus size={16} aria-hidden="true" /> Nouvel événement
              </Button>
            </>
          )
        }
      />

      <div className={`mb-3 flex flex-wrap items-center gap-3 ${compact ? 'flex-col items-stretch' : ''}`}>
        <div
          role="group"
          aria-label="Vue"
          className={`rounded-control border border-border bg-surface-sunken p-1 ${compact ? 'grid grid-cols-4' : 'inline-flex'}`}
        >
          {VIEWS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => go({ vue: id })}
              className={`fx-press relative rounded-[0.55rem] px-3.5 text-sm font-semibold ${compact ? 'min-h-11' : 'py-1.5'} ${
                view === id ? 'text-text' : 'text-muted hover:text-text'
              }`}
            >
              {view === id && (
                <motion.span
                  layoutId="agenda-view-pill"
                  className="absolute inset-0 rounded-[0.55rem] border border-border bg-surface-raised shadow-card"
                  transition={{ type: 'spring', stiffness: 520, damping: 40 }}
                />
              )}
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>
        {compact ? (
          <details className="group">
            <summary className="flex min-h-9 cursor-pointer select-none items-center text-sm font-medium text-muted">
              Filtres{hiddenLayers > 0 ? ` · ${hiddenLayers} masqué${hiddenLayers > 1 ? 's' : ''}` : ''}
            </summary>
            {layerFilters}
          </details>
        ) : (
          layerFilters
        )}
      </div>

      {content}

      {panel?.mode === 'entry' && (
        <FloatingPanel anchor={panel.anchor} title={panel.title} onClose={closePanel} width={400}>
          <EntryEditor itemRef={panel.itemRef} date={panel.date} onClose={closePanel} onDelete={setToDelete} />
        </FloatingPanel>
      )}

      {menu && <ContextMenu anchor={menu.anchor} label={menu.label} items={menu.items} onClose={() => setMenu(null)} />}

      {panel?.mode === 'day' && (
        <FloatingPanel anchor={panel.anchor} title={dayTitle(panel.date)} onClose={closePanel}>
          <DayPanel
            date={panel.date}
            entries={entriesOf(panel.date)}
            onOpen={(entry) => setPanel({ mode: 'entry', title: entry.title, itemRef: { type: entry.ref.type, id: entry.ref.id }, date: panel.date, anchor: panel.anchor })}
            onCreate={() => setPanel({ mode: 'create', date: panel.date, anchor: panel.anchor })}
            extra={
              <Button
                variant="ghost"
                onClick={() => {
                  setPanel(null);
                  go({ vue: 'jour', date: panel.date });
                }}
              >
                Voir la journée
              </Button>
            }
          />
        </FloatingPanel>
      )}

      {panel?.mode === 'create' && (
        <FloatingPanel anchor={panel.anchor} title="Nouvel événement" onClose={closePanel} width={400}>
          <EventCreator date={panel.date} category={course ? 'devoir' : undefined} onClose={closePanel} />
        </FloatingPanel>
      )}

      {toDelete?.type === 'event' && (
        <ConfirmDialog
          title="Supprimer cet événement ?"
          message={`« ${data.events.find((e) => e.id === toDelete.id)?.title ?? 'Événement'} » sera supprimé${
            data.events.find((e) => e.id === toDelete.id)?.recurrence ? ', à toutes ses dates' : ''
          }. Tu pourras annuler juste après.`}
          onCancel={() => setToDelete(null)}
          onConfirm={() => {
            removeEvent(toDelete.id);
            setToDelete(null);
            setPanel(null);
          }}
        />
      )}

      {toDelete?.type === 'item' && toDelete.ref.type === 'busy' && (
        <ChoiceDialog
          title="Supprimer ce créneau ?"
          message={`« ${itemName(toDelete.ref)} » revient chaque semaine.`}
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

      {toDelete?.type === 'item' && toDelete.ref.type !== 'busy' && (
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
    </>
  );
}
