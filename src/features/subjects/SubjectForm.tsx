import { useState, type FormEvent } from 'react';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { newId } from '../../lib/ids';
import { subjectSchema, type Subject, type SubjectKind } from '../../lib/schemas';
import { KindToggle } from '../mastery/KindToggle';
import { suggestKind } from '../mastery/mastery';

type Props = {
  initial?: Subject;
  defaultColor: string;
  onSubmit: (subject: Subject) => void;
  onCancel: () => void;
};

type Errors = Partial<Record<'name' | 'color' | 'coef', string>>;

export function SubjectForm({ initial, defaultColor, onSubmit, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? '');
  const [color, setColor] = useState(initial?.color ?? defaultColor);
  const [coef, setCoef] = useState(String(initial?.coef ?? 1));
  const [kindChoice, setKindChoice] = useState<SubjectKind | undefined>(initial?.kind);
  const [errors, setErrors] = useState<Errors>({});
  // Until a choice is made, the kind suggested by the name is pre-ticked; saving the form confirms it.
  const suggested = suggestKind(name);
  const kind = kindChoice ?? suggested;
  const prefix = initial ? `subject-${initial.id}` : 'subject-new';

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const candidate = {
      id: initial?.id ?? newId(name),
      name,
      color,
      coef: coef.trim() === '' ? Number.NaN : Number(coef.replace(',', '.')),
      ...(initial?.teacherId ? { teacherId: initial.teacherId } : {}),
      ...(kind ? { kind } : {}),
    };
    const result = subjectSchema.safeParse(candidate);
    if (!result.success) {
      const next: Errors = {};
      for (const issue of result.error.issues) next[issue.path[0] as keyof Errors] ??= issue.message;
      setErrors(next);
      return;
    }
    onSubmit(result.data);
  }

  return (
    <form className="grid gap-4 sm:grid-cols-[1fr_auto_8rem]" onSubmit={handleSubmit} noValidate>
      <Field label="Nom" htmlFor={`${prefix}-name`} error={errors.name}>
        <input
          id={`${prefix}-name`}
          className={inputClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Histoire-Géo"
          autoFocus
        />
      </Field>
      <Field label="Couleur" htmlFor={`${prefix}-color`} error={errors.color}>
        <input
          id={`${prefix}-color`}
          type="color"
          className="h-[38px] w-16 cursor-pointer rounded-control border border-border bg-surface p-1"
          value={color}
          onChange={(e) => setColor(e.target.value)}
        />
      </Field>
      <Field label="Coefficient" htmlFor={`${prefix}-coef`} error={errors.coef}>
        <input
          id={`${prefix}-coef`}
          type="number"
          min={0.5}
          step={0.5}
          className={inputClass}
          value={coef}
          onChange={(e) => setCoef(e.target.value)}
        />
      </Field>
      <div className="sm:col-span-3">
        <p id={`${prefix}-kind-label`} className="mb-1.5 text-sm font-semibold text-text">
          Type de matière
        </p>
        <KindToggle label="Type de matière" value={kind} suggested={kindChoice ? undefined : suggested} onChange={setKindChoice} />
        <p className="mt-1 text-caption text-muted">Les niveaux de maîtrise des chapitres n’ont pas les mêmes mots en sciences et en lettres.</p>
      </div>
      <div className="flex gap-2 sm:col-span-3">
        <Button type="submit">{initial ? 'Enregistrer' : 'Ajouter la matière'}</Button>
        <Button variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </form>
  );
}
