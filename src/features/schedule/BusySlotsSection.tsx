import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge, type BadgeTone } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import type { BusySlot } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { BusySlotForm } from './BusySlotForm';
import { BUSY_KIND_LABELS, sortBusySlots, WEEK_PARITY_LABELS, WEEKDAY_LABELS, WEEKDAYS } from './schedule';

const kindTones: Record<BusySlot['kind'], BadgeTone> = { cours: 'primary', sport: 'success', autre: 'neutral' };

export function BusySlotsSection() {
  const slots = useAppStore((s) => s.busySlots);
  const subjects = useAppStore((s) => s.subjects);
  const upsertBusySlots = useAppStore((s) => s.upsertBusySlots);
  const deleteBusySlot = useAppStore((s) => s.deleteBusySlot);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const sorted = sortBusySlots(slots);
  const subjectName = (id?: string) => subjects.find((s) => s.id === id)?.name;

  function handleDelete(slot: BusySlot) {
    if (window.confirm(`Supprimer le créneau « ${slot.label} » du ${WEEKDAY_LABELS[slot.weekday].toLowerCase()} ?`)) {
      deleteBusySlot(slot.id);
    }
  }

  return (
    <Card aria-labelledby="busy-slots-title">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 id="busy-slots-title" className="text-heading text-brand">
            Créneaux fixes
          </h2>
          <p className="text-xs text-muted">Chaque semaine : cours, sport, trajets…</p>
        </div>
        {!creating && (
          <Button variant="secondary" onClick={() => setCreating(true)}>
            <Plus size={16} aria-hidden="true" /> Ajouter un créneau
          </Button>
        )}
      </div>

      {creating && (
        <div className="mb-4 rounded-control border border-border p-3">
          <BusySlotForm
            subjects={subjects}
            onSubmit={(created) => {
              upsertBusySlots(created);
              setCreating(false);
            }}
            onCancel={() => setCreating(false)}
          />
        </div>
      )}

      {sorted.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted">
          Aucun créneau. Ajoute tes cours, ton sport et tes trajets pour que le planning ne tombe pas dessus.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {WEEKDAYS.filter((day) => sorted.some((s) => s.weekday === day)).map((day) => (
            <div key={day}>
              <h3 className="mb-1 text-xs font-semibold uppercase text-muted">{WEEKDAY_LABELS[day]}</h3>
              <ul className="divide-y divide-border rounded-control border border-border">
                {sorted
                  .filter((slot) => slot.weekday === day)
                  .map((slot) =>
                    editingId === slot.id ? (
                      <li key={slot.id} className="p-3">
                        <BusySlotForm
                          initial={slot}
                          subjects={subjects}
                          onSubmit={(updated) => {
                            upsertBusySlots(updated);
                            setEditingId(null);
                          }}
                          onCancel={() => setEditingId(null)}
                        />
                      </li>
                    ) : (
                      <li key={slot.id} className="flex items-center gap-2 px-2 py-1.5 text-sm">
                        <span className="w-24 shrink-0 tabular-nums text-muted">
                          {slot.start}–{slot.end}
                        </span>
                        <span className="min-w-0 flex-1 truncate">
                          {slot.label}
                          {subjectName(slot.subjectId) && <span className="text-muted"> · {subjectName(slot.subjectId)}</span>}
                        </span>
                        {slot.weeks && <Badge>{WEEK_PARITY_LABELS[slot.weeks]}</Badge>}
                        {slot.kind !== 'cours' && slot.schoolDaysOnly && <Badge>Jours de cours</Badge>}
                        <Badge tone={kindTones[slot.kind]}>{BUSY_KIND_LABELS[slot.kind]}</Badge>
                        <Button variant="ghost" className="px-2 py-1" onClick={() => setEditingId(slot.id)} aria-label={`Modifier ${slot.label} (${WEEKDAY_LABELS[slot.weekday]})`}>
                          <Pencil size={14} aria-hidden="true" />
                        </Button>
                        <Button variant="ghost" className="px-2 py-1" onClick={() => handleDelete(slot)} aria-label={`Supprimer ${slot.label} (${WEEKDAY_LABELS[slot.weekday]})`}>
                          <Trash2 size={14} aria-hidden="true" />
                        </Button>
                      </li>
                    ),
                  )}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
