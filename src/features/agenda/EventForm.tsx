import { useState, type FormEvent } from 'react';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { todayLocal } from '../../lib/dates';
import { newId } from '../../lib/ids';
import { calendarEventSchema, EVENT_CATEGORIES, type CalendarEvent, type EventCategory, type Subject } from '../../lib/schemas';
import { sortSubjects } from '../subjects/subjects';
import { EVENT_CATEGORY_LABELS, RECURRENCE_LABELS } from './agenda';

type Props = {
  initial?: CalendarEvent;
  /** Pre-filled values for a new event (e.g. the day clicked in the agenda). */
  defaults?: Partial<Omit<CalendarEvent, 'id'>>;
  subjects: Subject[];
  onSubmit: (event: CalendarEvent) => void;
  onCancel: () => void;
};

type Freq = '' | NonNullable<CalendarEvent['recurrence']>['freq'];
type Errors = Partial<Record<'title' | 'date' | 'start' | 'end' | 'until', string>>;

/** Creation and edition of an agenda event (one-off or recurring, all day or timed). */
export function EventForm({ initial, defaults, subjects, onSubmit, onCancel }: Props) {
  const base = initial ?? defaults;
  const [title, setTitle] = useState(base?.title ?? '');
  const [category, setCategory] = useState<EventCategory>(base?.category ?? 'perso');
  const [date, setDate] = useState(base?.date ?? todayLocal());
  const [allDay, setAllDay] = useState(base ? base.start === undefined : true);
  const [start, setStart] = useState(base?.start ?? '18:00');
  const [end, setEnd] = useState(base?.end ?? '19:00');
  const [freq, setFreq] = useState<Freq>(base?.recurrence?.freq ?? '');
  const [until, setUntil] = useState(base?.recurrence?.until ?? '');
  const [blocksRevision, setBlocksRevision] = useState(base?.blocksRevision ?? true);
  const [subjectId, setSubjectId] = useState(base?.subjectId ?? '');
  const [notes, setNotes] = useState(base?.notes ?? '');
  const [errors, setErrors] = useState<Errors>({});
  const prefix = initial ? `event-${initial.id}` : 'event-new';

  function changeCategory(next: EventCategory) {
    setCategory(next);
    // A birthday comes back every year.
    if (!initial && next === 'anniversaire' && freq === '') setFreq('yearly');
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const candidate = {
      id: initial?.id ?? newId(title),
      title: title.trim(),
      date,
      ...(allDay ? {} : { start, end }),
      category,
      ...(freq ? { recurrence: { freq, ...(until ? { until } : {}) } } : {}),
      blocksRevision: !allDay && blocksRevision,
      ...(subjectId && category === 'devoir' ? { subjectId } : {}),
      ...(initial?.done !== undefined ? { done: initial.done } : category === 'devoir' ? { done: false } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    };
    const result = calendarEventSchema.safeParse(candidate);
    if (!result.success) {
      const next: Errors = {};
      for (const issue of result.error.issues) {
        const key = (issue.path[0] === 'recurrence' ? 'until' : issue.path[0]) as keyof Errors;
        next[key] ??= issue.path[0] === 'title' ? 'Indique un titre.' : issue.message;
      }
      setErrors(next);
      return;
    }
    onSubmit(result.data);
  }

  return (
    <form className="grid grid-cols-2 gap-3" onSubmit={handleSubmit} noValidate>
      <Field label="Titre" htmlFor={`${prefix}-title`} error={errors.title} className="col-span-2">
        <input
          id={`${prefix}-title`}
          className={inputClass}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Dentiste, anniversaire de Léa…"
        />
      </Field>
      <Field label="Catégorie" htmlFor={`${prefix}-category`}>
        <select
          id={`${prefix}-category`}
          className={inputClass}
          value={category}
          onChange={(e) => changeCategory(e.target.value as EventCategory)}
        >
          {EVENT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {EVENT_CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Date" htmlFor={`${prefix}-date`} error={errors.date}>
        <input id={`${prefix}-date`} type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      {category === 'devoir' && subjects.length > 0 && (
        <Field label="Matière" htmlFor={`${prefix}-subject`} className="col-span-2">
          <select id={`${prefix}-subject`} className={inputClass} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            <option value="">Aucune</option>
            {sortSubjects(subjects).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      <label className="col-span-2 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
        Toute la journée (sans horaire)
      </label>
      {!allDay && (
        <>
          <Field label="Début" htmlFor={`${prefix}-start`} error={errors.start}>
            <input id={`${prefix}-start`} type="time" className={inputClass} value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="Fin" htmlFor={`${prefix}-end`} error={errors.end}>
            <input id={`${prefix}-end`} type="time" className={inputClass} value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
          <label className="col-span-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={blocksRevision} onChange={(e) => setBlocksRevision(e.target.checked)} />
            Bloque ce temps (pas de révision prévue pendant l’événement)
          </label>
        </>
      )}
      <Field label="Répétition" htmlFor={`${prefix}-freq`}>
        <select id={`${prefix}-freq`} className={inputClass} value={freq} onChange={(e) => setFreq(e.target.value as Freq)}>
          <option value="">Ne se répète pas</option>
          {(Object.keys(RECURRENCE_LABELS) as Exclude<Freq, ''>[]).map((f) => (
            <option key={f} value={f}>
              {RECURRENCE_LABELS[f]}
            </option>
          ))}
        </select>
      </Field>
      {freq && (
        <Field label="Jusqu’au (facultatif)" htmlFor={`${prefix}-until`} error={errors.until}>
          <input id={`${prefix}-until`} type="date" className={inputClass} value={until} onChange={(e) => setUntil(e.target.value)} />
        </Field>
      )}
      <Field label="Notes (facultatif)" htmlFor={`${prefix}-notes`} className="col-span-2">
        <textarea id={`${prefix}-notes`} className={`${inputClass} min-h-16`} value={notes} onChange={(e) => setNotes(e.target.value)} />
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
