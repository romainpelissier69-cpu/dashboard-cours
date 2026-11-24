import { useState, type FormEvent } from 'react';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { newId } from '../../lib/ids';
import { busySlotSchema, type BusySlot, type Subject, type Weekday } from '../../lib/schemas';
import { sortSubjects } from '../subjects/subjects';
import { BUSY_KIND_LABELS, BUSY_KINDS, WEEK_PARITY_LABELS, WEEKDAY_LABELS, WEEKDAY_SHORT, WEEKDAYS } from './schedule';

type Props = {
  initial?: BusySlot;
  /** Pre-filled values for a new slot (e.g. the day and time clicked in the grid). */
  defaults?: Partial<Omit<BusySlot, 'id'>>;
  subjects: Subject[];
  onSubmit: (slots: BusySlot[]) => void;
  onCancel: () => void;
};

type Errors = Partial<Record<'days' | 'start' | 'end' | 'label', string>>;

export function BusySlotForm({ initial, defaults, subjects, onSubmit, onCancel }: Props) {
  const base = initial ?? defaults;
  const [days, setDays] = useState<Set<Weekday>>(() => new Set(base?.weekday ? [base.weekday] : []));
  const [start, setStart] = useState(base?.start ?? '08:00');
  const [end, setEnd] = useState(base?.end ?? '09:00');
  const [kind, setKind] = useState<BusySlot['kind']>(base?.kind ?? 'cours');
  const [label, setLabel] = useState(base?.label ?? '');
  const [subjectId, setSubjectId] = useState(base?.subjectId ?? '');
  const [weeks, setWeeks] = useState<'' | NonNullable<BusySlot['weeks']>>(base?.weeks ?? '');
  const [schoolDaysOnly, setSchoolDaysOnly] = useState(base?.schoolDaysOnly ?? false);
  const [errors, setErrors] = useState<Errors>({});
  const prefix = initial ? `slot-${initial.id}` : 'slot-new';

  function toggleDay(day: Weekday) {
    setDays((current) => {
      const next = new Set(current);
      if (next.has(day)) next.delete(day);
      else next.add(day);
      return next;
    });
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const next: Errors = {};
    if (days.size === 0) next.days = 'Choisis au moins un jour.';
    if (!label.trim()) next.label = 'Indique un libellé (ex. « Lycée », « Gym »).';

    const selected = WEEKDAYS.filter((day) => days.has(day));
    const slots: BusySlot[] = [];
    selected.forEach((weekday, index) => {
      const result = busySlotSchema.safeParse({
        // When editing, the first selected day keeps the original slot; other days get copies.
        id: initial && index === 0 ? initial.id : newId(`${label}-${WEEKDAY_SHORT[weekday]}`),
        weekday,
        start,
        end,
        kind,
        label: label.trim(),
        ...(kind === 'cours' && subjectId ? { subjectId } : {}),
        ...(weeks ? { weeks } : {}),
        ...(kind !== 'cours' && schoolDaysOnly ? { schoolDaysOnly: true } : {}),
      });
      if (result.success) slots.push(result.data);
      else for (const issue of result.error.issues) next[issue.path[0] as keyof Errors] ??= issue.message;
    });
    if (selected.length === 0) {
      const probe = busySlotSchema.safeParse({ id: 'x', weekday: 1, start, end, kind, label });
      if (!probe.success) for (const issue of probe.error.issues) next[issue.path[0] as keyof Errors] ??= issue.message;
    }

    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }
    onSubmit(slots);
  }

  return (
    <form className="flex flex-col gap-3" onSubmit={handleSubmit} noValidate>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Jours</legend>
        <div className="flex flex-wrap gap-1.5">
          {WEEKDAYS.map((day) => (
            <label
              key={day}
              className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-soft ${
                days.has(day) ? 'border-primary bg-primary-soft text-primary' : 'border-border text-muted hover:text-text'
              }`}
            >
              <input type="checkbox" className="sr-only" checked={days.has(day)} onChange={() => toggleDay(day)} />
              <span aria-hidden="true">{WEEKDAY_SHORT[day]}</span>
              <span className="sr-only">{WEEKDAY_LABELS[day]}</span>
            </label>
          ))}
        </div>
        {errors.days && (
          <p className="mt-1 text-xs text-danger" role="alert">
            {errors.days}
          </p>
        )}
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Début" htmlFor={`${prefix}-start`} error={errors.start}>
          <input id={`${prefix}-start`} type="time" className={inputClass} value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label="Fin" htmlFor={`${prefix}-end`} error={errors.end}>
          <input id={`${prefix}-end`} type="time" className={inputClass} value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>
        <Field label="Type" htmlFor={`${prefix}-kind`}>
          <select
            id={`${prefix}-kind`}
            className={inputClass}
            value={kind}
            onChange={(e) => setKind(e.target.value as BusySlot['kind'])}
          >
            {BUSY_KINDS.map((k) => (
              <option key={k} value={k}>
                {BUSY_KIND_LABELS[k]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Libellé" htmlFor={`${prefix}-label`} error={errors.label}>
          <input
            id={`${prefix}-label`}
            className={inputClass}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Lycée, Gym, Trajet…"
          />
        </Field>
        {kind === 'cours' && subjects.length > 0 && (
          <Field label="Matière (facultatif)" htmlFor={`${prefix}-subject`} className="col-span-2">
            <select
              id={`${prefix}-subject`}
              className={inputClass}
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
            >
              <option value="">Aucune</option>
              {sortSubjects(subjects).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Fréquence" htmlFor={`${prefix}-weeks`} className="col-span-2">
          <select
            id={`${prefix}-weeks`}
            className={inputClass}
            value={weeks}
            onChange={(e) => setWeeks(e.target.value as typeof weeks)}
          >
            <option value="">Toutes les semaines</option>
            {(['paire', 'impaire'] as const).map((p) => (
              <option key={p} value={p}>
                {WEEK_PARITY_LABELS[p]} seulement
              </option>
            ))}
          </select>
        </Field>
        {kind === 'cours' ? (
          <p className="col-span-2 text-xs text-muted">Un cours n’a pas lieu pendant les vacances scolaires.</p>
        ) : (
          <label className="col-span-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={schoolDaysOnly} onChange={(e) => setSchoolDaysOnly(e.target.checked)} />
            Seulement les jours de cours (pas pendant les vacances), comme un trajet
          </label>
        )}
      </div>
      <div className="flex gap-2">
        <Button type="submit">{initial ? 'Enregistrer' : 'Ajouter'}</Button>
        <Button variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </form>
  );
}
