import { useState, type FormEvent } from 'react';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { dateSchema, timeSchema, type RevisionTask } from '../../lib/schemas';
import type { MoveTarget } from './gridActions';

type Props = { task: RevisionTask; onSubmit: (target: MoveTarget) => void };

/** Day and hours of a revision session, changed by hand (the session then becomes pinned). */
export function TaskMoveForm({ task, onSubmit }: Props) {
  const [date, setDate] = useState(task.date);
  const [start, setStart] = useState(task.start);
  const [end, setEnd] = useState(task.end);
  const [error, setError] = useState<string>();
  const prefix = `task-${task.id}`;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!dateSchema.safeParse(date).success) return setError('Date invalide.');
    if (!timeSchema.safeParse(start).success || !timeSchema.safeParse(end).success) return setError('Heure invalide.');
    if (start >= end) return setError('La fin doit être après le début.');
    setError(undefined);
    onSubmit({ date, start, end });
  }

  return (
    <form className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-3" onSubmit={handleSubmit} noValidate>
      <Field label="Jour" htmlFor={`${prefix}-date`} className="col-span-2">
        <input id={`${prefix}-date`} type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Field label="Début" htmlFor={`${prefix}-start`}>
        <input id={`${prefix}-start`} type="time" className={inputClass} value={start} onChange={(e) => setStart(e.target.value)} />
      </Field>
      <Field label="Fin" htmlFor={`${prefix}-end`} error={error}>
        <input id={`${prefix}-end`} type="time" className={inputClass} value={end} onChange={(e) => setEnd(e.target.value)} />
      </Field>
      <div className="col-span-2">
        <Button type="submit" variant="secondary">
          Déplacer et épingler
        </Button>
      </div>
    </form>
  );
}
