import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { showToast } from '../../ui/toast';
import { addDays, formatShortDate, startOfWeek, todayLocal, weekParity } from '../../lib/dates';
import { newId } from '../../lib/ids';
import { holidaySchema, type Holiday } from '../../lib/schemas';
import { deleteHoliday, upsertHoliday } from '../../store/operations';
import { useAppStore } from '../../store/useAppStore';
import { holidayOn, sortHolidays } from './schedule';

type HolidayErrors = Partial<Record<'label' | 'start' | 'end', string>>;

function HolidayForm({ initial, onSubmit, onCancel }: { initial?: Holiday; onSubmit: (h: Holiday) => void; onCancel: () => void }) {
  const today = todayLocal();
  const [label, setLabel] = useState(initial?.label ?? '');
  const [start, setStart] = useState(initial?.start ?? today);
  const [end, setEnd] = useState(initial?.end ?? addDays(today, 14));
  const [errors, setErrors] = useState<HolidayErrors>({});
  const prefix = initial ? `holiday-${initial.id}` : 'holiday-new';

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = holidaySchema.safeParse({ id: initial?.id ?? newId(label), label: label.trim(), start, end });
    if (!result.success) {
      const next: HolidayErrors = {};
      for (const issue of result.error.issues) next[issue.path[0] as keyof HolidayErrors] ??= issue.message;
      setErrors(next);
      return;
    }
    onSubmit(result.data);
  }

  return (
    <form className="grid grid-cols-2 gap-3" onSubmit={handleSubmit} noValidate>
      <Field label="Nom" htmlFor={`${prefix}-label`} error={errors.label} className="col-span-2">
        <input
          id={`${prefix}-label`}
          className={inputClass}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Vacances de Noël"
        />
      </Field>
      <Field label="Premier jour" htmlFor={`${prefix}-start`} error={errors.start}>
        <input id={`${prefix}-start`} type="date" className={inputClass} value={start} onChange={(e) => setStart(e.target.value)} />
      </Field>
      <Field label="Dernier jour" htmlFor={`${prefix}-end`} error={errors.end}>
        <input id={`${prefix}-end`} type="date" className={inputClass} value={end} onChange={(e) => setEnd(e.target.value)} />
      </Field>
      <div className="col-span-2 flex gap-2">
        <Button type="submit">{initial ? 'Enregistrer' : 'Ajouter'}</Button>
        <Button variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </form>
  );
}

const undoAction = { label: 'Annuler', run: () => useAppStore.getState().undo() };

/** School holidays (classes are suspended) and the even-week reference. */
export function SchoolCalendarSection() {
  const holidays = useAppStore((s) => s.holidays);
  const reference = useAppStore((s) => s.settings.referenceEvenWeek);
  const update = useAppStore((s) => s.update);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Holiday | null>(null);

  const today = todayLocal();
  const sorted = sortHolidays(holidays);
  const upcoming = sorted.filter((h) => h.end >= today);
  const pastCount = sorted.length - upcoming.length;
  const current = holidayOn(today, holidays);
  const parity = weekParity(today, reference);

  const save = (holiday: Holiday) => {
    update((d) => upsertHoliday(d, holiday));
    setCreating(false);
    setEditingId(null);
  };

  return (
    <Card aria-labelledby="school-calendar-title">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 id="school-calendar-title" className="text-lg font-semibold">
            Calendrier scolaire
          </h2>
          <p className="text-xs text-muted">
            Pendant les vacances, les cours (et les créneaux « jours de cours seulement », comme le trajet) disparaissent : le
            planning utilise ce temps.
          </p>
        </div>
        {!creating && (
          <Button variant="secondary" onClick={() => setCreating(true)}>
            <Plus size={16} aria-hidden="true" /> Ajouter des vacances
          </Button>
        )}
      </div>

      {current && (
        <p className="mb-3 rounded-control bg-accent/60 px-3 py-2 text-sm">
          En ce moment : <strong>{current.label}</strong>, jusqu'au {formatShortDate(current.end)}.
        </p>
      )}

      {creating && (
        <div className="mb-4 rounded-control border border-border p-3">
          <HolidayForm onSubmit={save} onCancel={() => setCreating(false)} />
        </div>
      )}

      {upcoming.length === 0 ? (
        <p className="py-3 text-center text-sm text-muted">Aucune période de vacances à venir.</p>
      ) : (
        <ul className="divide-y divide-border rounded-control border border-border">
          {upcoming.map((holiday) =>
            editingId === holiday.id ? (
              <li key={holiday.id} className="p-3">
                <HolidayForm initial={holiday} onSubmit={save} onCancel={() => setEditingId(null)} />
              </li>
            ) : (
              <li key={holiday.id} className="flex items-center gap-2 px-2 py-1.5 text-sm">
                <span className="min-w-0 flex-1 truncate font-medium">{holiday.label}</span>
                <span className="shrink-0 tabular-nums text-muted">
                  du {formatShortDate(holiday.start)} au {formatShortDate(holiday.end)}
                </span>
                <Button variant="ghost" className="px-2 py-1" onClick={() => setEditingId(holiday.id)} aria-label={`Modifier ${holiday.label}`}>
                  <Pencil size={14} aria-hidden="true" />
                </Button>
                <Button variant="ghost" className="px-2 py-1" onClick={() => setToDelete(holiday)} aria-label={`Supprimer ${holiday.label}`}>
                  <Trash2 size={14} aria-hidden="true" />
                </Button>
              </li>
            ),
          )}
        </ul>
      )}
      {pastCount > 0 && (
        <p className="mt-2 text-xs text-muted">
          {pastCount} période{pastCount > 1 ? 's' : ''} passée{pastCount > 1 ? 's' : ''} masquée{pastCount > 1 ? 's' : ''}.
        </p>
      )}

      <div className="mt-5 border-t border-border pt-4">
        <h3 className="font-semibold">Semaines paires et impaires</h3>
        <p className="mt-1 text-sm text-muted">
          Cette semaine est une semaine <strong className="text-text">{parity}</strong>
          {reference ? ' (selon ta semaine de référence).' : ' (numéro de semaine officiel).'} Si ton lycée compte autrement,
          indique-le :
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              updateSettings({ referenceEvenWeek: startOfWeek(parity === 'paire' ? addDays(today, 7) : today) });
              showToast('Parité des semaines inversée', undoAction);
            }}
          >
            Cette semaine est {parity === 'paire' ? 'impaire' : 'paire'}
          </Button>
          {reference && (
            <Button
              variant="ghost"
              onClick={() => {
                updateSettings({ referenceEvenWeek: undefined });
                showToast('Parité selon le numéro de semaine officiel', undoAction);
              }}
            >
              Revenir au numéro de semaine officiel
            </Button>
          )}
        </div>
      </div>

      {toDelete && (
        <ConfirmDialog
          title="Supprimer ces vacances ?"
          message={`« ${toDelete.label} » sera supprimé. Tu pourras annuler juste après.`}
          onCancel={() => setToDelete(null)}
          onConfirm={() => {
            update((d) => deleteHoliday(d, toDelete.id));
            showToast(`Supprimé : « ${toDelete.label} »`, undoAction);
            setToDelete(null);
          }}
        />
      )}
    </Card>
  );
}
