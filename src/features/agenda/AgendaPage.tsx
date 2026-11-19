import { useCallback, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { useShallow } from 'zustand/react/shallow';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { Button } from '../../ui/Button';
import { ChoiceDialog } from '../../ui/ChoiceDialog';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { FloatingPanel, type Point } from '../../ui/FloatingPanel';
import { PageHeader } from '../../ui/PageHeader';
import { addDays, formatMonthYear, formatShortDate, todayLocal } from '../../lib/dates';
import { dateSchema } from '../../lib/schemas';
import { capitalizeFirst } from '../../lib/text';
import { useAppStore } from '../../store/useAppStore';
import { itemName, removeItem, skipSlot } from '../schedule/gridActions';
import { useUndoShortcut } from '../schedule/useUndoShortcut';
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
import { DayPanel, EntryEditor, EventCreator, type DeleteRequest } from './AgendaPanels';
import { LAYER_CLASSES } from './layerStyles';
import { removeEvent } from './eventActions';
import { ListView } from './ListView';
import { MonthView } from './MonthView';

export type AgendaView = 'mois' | 'liste';

const VIEWS: { id: AgendaView; label: string }[] = [
  { id: 'mois', label: 'Mois' },
  { id: 'liste', label: 'Liste' },
];

/** Days covered by the list view. */
const LIST_DAYS = 60;

type Panel =
  | { mode: 'entry'; entry: AgendaEntry; date: string; anchor: Point }
  | { mode: 'day'; date: string; anchor: Point }
  | { mode: 'create'; date: string; anchor: Point }
  | null;

function anchorOf(element: Element): Point {
  const rect = element.getBoundingClientRect();
  return { x: rect.right + 6, y: rect.top };
}

/** Agenda: every dated thing in one place (month and list views), with filters per category. */
export function AgendaPage() {
  const today = todayLocal();
  const [params, setParams] = useSearchParams();
  const view: AgendaView = params.get('vue') === 'liste' ? 'liste' : 'mois';
  const dateParam = params.get('date');
  const anchor = dateParam && dateSchema.safeParse(dateParam).success ? dateParam : today;
  const [visible, setVisible] = useState<Set<AgendaLayer>>(() => new Set(AGENDA_LAYERS));
  const [panel, setPanel] = useState<Panel>(null);
  const [toDelete, setToDelete] = useState<DeleteRequest | null>(null);
  const closePanel = useCallback(() => setPanel(null), []);
  useUndoShortcut();

  const data = useAppStore(
    useShallow((s) => ({
      events: s.events,
      deadlines: s.deadlines,
      revisionTasks: s.revisionTasks,
      fiches: s.fiches,
      subjects: s.subjects,
      holidays: s.holidays,
    })),
  );

  const go = (next: { vue?: AgendaView; date?: string }) => {
    const nextParams = new URLSearchParams(params);
    if (next.vue) nextParams.set('vue', next.vue);
    if (next.date) nextParams.set('date', next.date);
    setParams(nextParams, { replace: true });
  };

  const step = (direction: -1 | 1) =>
    go({ date: view === 'mois' ? shiftMonth(anchor, direction) : addDays(anchor, direction * LIST_DAYS) });

  const toggleLayer = (layer: AgendaLayer) =>
    setVisible((current) => {
      const next = new Set(current);
      if (next.has(layer)) next.delete(layer);
      else next.add(layer);
      return next;
    });

  const entriesOf = (date: string) => agendaEntries(date, data, visible);
  const openEntry = (entry: AgendaEntry, date: string, element: Element) =>
    setPanel({ mode: 'entry', entry, date, anchor: anchorOf(element) });

  const subtitle =
    view === 'mois'
      ? capitalizeFirst(formatMonthYear(anchor))
      : `Du ${formatShortDate(anchor)} au ${formatShortDate(addDays(anchor, LIST_DAYS - 1))}`;
  const isCurrent = view === 'mois' ? anchor.slice(0, 7) === today.slice(0, 7) : anchor === today;

  let content: ReactNode;
  if (view === 'mois') {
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

  return (
    <>
      <PageHeader
        title="Agenda"
        subtitle={subtitle}
        actions={
          <>
            <Button variant="secondary" onClick={() => step(-1)} aria-label="Période précédente">
              <ChevronLeft size={16} aria-hidden="true" />
            </Button>
            <Button variant="secondary" onClick={() => go({ date: today })} disabled={isCurrent}>
              Aujourd'hui
            </Button>
            <Button variant="secondary" onClick={() => step(1)} aria-label="Période suivante">
              <ChevronRight size={16} aria-hidden="true" />
            </Button>
            <Button onClick={(event) => setPanel({ mode: 'create', date: anchor < today && view === 'mois' ? today : anchor, anchor: anchorOf(event.currentTarget) })}>
              <Plus size={16} aria-hidden="true" /> Nouvel événement
            </Button>
          </>
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Vue" className="inline-flex rounded-control border border-border bg-surface p-0.5">
          {VIEWS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => go({ vue: id })}
              className={`rounded-[0.5rem] px-3 py-1 text-sm font-medium transition ${
                view === id ? 'bg-primary text-primary-foreground' : 'text-muted hover:text-text'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Afficher" className="flex flex-wrap gap-1.5">
          {AGENDA_LAYERS.map((layer) => (
            <button
              key={layer}
              type="button"
              aria-pressed={visible.has(layer)}
              onClick={() => toggleLayer(layer)}
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition ${
                visible.has(layer) ? `border-transparent ${LAYER_CLASSES[layer]}` : 'border-border text-muted line-through'
              }`}
            >
              {AGENDA_LAYER_LABELS[layer]}
            </button>
          ))}
        </div>
      </div>

      {content}

      {panel?.mode === 'entry' && (
        <FloatingPanel anchor={panel.anchor} title={panel.entry.title} onClose={closePanel} width={400}>
          <EntryEditor entry={panel.entry} date={panel.date} onClose={closePanel} onDelete={setToDelete} />
        </FloatingPanel>
      )}

      {panel?.mode === 'day' && (
        <FloatingPanel anchor={panel.anchor} title={dayTitle(panel.date)} onClose={closePanel}>
          <DayPanel
            date={panel.date}
            entries={entriesOf(panel.date)}
            onOpen={(entry) => setPanel({ mode: 'entry', entry, date: panel.date, anchor: panel.anchor })}
            onCreate={() => setPanel({ mode: 'create', date: panel.date, anchor: panel.anchor })}
          />
        </FloatingPanel>
      )}

      {panel?.mode === 'create' && (
        <FloatingPanel anchor={panel.anchor} title="Nouvel événement" onClose={closePanel} width={400}>
          <EventCreator date={panel.date} onClose={closePanel} />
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
