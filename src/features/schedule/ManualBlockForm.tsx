import { useState, type FormEvent } from 'react';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { todayLocal } from '../../lib/dates';
import { newId } from '../../lib/ids';
import { manualBlockSchema, type ManualBlock } from '../../lib/schemas';

type Props = {
  initial?: ManualBlock;
  /** Pre-filled values for a new block (e.g. the day and time clicked in the grid). */
  defaults?: Partial<Omit<ManualBlock, 'id'>>;
  onSubmit: (block: ManualBlock) => void;
  onCancel: () => void;
};

type Errors = Partial<Record<'date' | 'start' | 'end' | 'label', string>>;

export function ManualBlockForm({ initial, defaults, onSubmit, onCancel }: Props) {
  const base = initial ?? defaults;
  const [date, setDate] = useState(base?.date ?? todayLocal());
  const [start, setStart] = useState(base?.start ?? '14:00');
  const [end, setEnd] = useState(base?.end ?? '16:00');
  const [label, setLabel] = useState(base?.label ?? '');
  const [errors, setErrors] = useState<Errors>({});
  const prefix = initial ? `block-${initial.id}` : 'block-new';

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const next: Errors = {};
    if (!label.trim()) next.label = 'Indique un libellé (ex. « Dentiste »).';
    const result = manualBlockSchema.safeParse({
      id: initial?.id ?? newId(`${label}-${date}`),
      date,
      start,
      end,
      label: label.trim(),
    });
    if (!result.success) for (const issue of result.error.issues) next[issue.path[0] as keyof Errors] ??= issue.message;
    if (!result.success || Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }
    onSubmit(result.data);
  }

  return (
    <form className="grid grid-cols-2 gap-3" onSubmit={handleSubmit} noValidate>
      <Field label="Libellé" htmlFor={`${prefix}-label`} error={errors.label} className="col-span-2">
        <input
          id={`${prefix}-label`}
          className={inputClass}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Dentiste, anniversaire…"
        />
      </Field>
      <Field label="Date" htmlFor={`${prefix}-date`} error={errors.date} className="col-span-2">
        <input id={`${prefix}-date`} type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Field label="De" htmlFor={`${prefix}-start`} error={errors.start}>
        <input id={`${prefix}-start`} type="time" className={inputClass} value={start} onChange={(e) => setStart(e.target.value)} />
      </Field>
      <Field label="À" htmlFor={`${prefix}-end`} error={errors.end}>
        <input id={`${prefix}-end`} type="time" className={inputClass} value={end} onChange={(e) => setEnd(e.target.value)} />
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
