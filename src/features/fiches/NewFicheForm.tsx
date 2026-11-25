import { useState, type FormEvent } from 'react';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { todayLocal } from '../../lib/dates';
import { newId } from '../../lib/ids';
import { ficheSchema } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { createFiche } from './fiches';

type Props = {
  subjectId: string;
  /** Chapter the new fiche belongs to (when created from a chapter). */
  chapterId?: string;
  onCreated: (ficheId: string) => void;
  onCancel: () => void;
};

export function NewFicheForm({ subjectId, chapterId, onCreated, onCancel }: Props) {
  const upsertFiche = useAppStore((s) => s.upsertFiche);
  const [title, setTitle] = useState('');
  const [courseDate, setCourseDate] = useState(todayLocal());
  const [errors, setErrors] = useState<{ title?: string; courseDate?: string }>({});

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const fiche = createFiche({ id: newId(title), subjectId, title, courseDate });
    const result = ficheSchema.safeParse(chapterId ? { ...fiche, chapterId } : fiche);
    if (!result.success) {
      const next: typeof errors = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0];
        if (key === 'title' || key === 'courseDate') next[key] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    upsertFiche(result.data);
    onCreated(result.data.id);
  }

  return (
    <form className="grid gap-3 sm:grid-cols-[1fr_11rem]" onSubmit={handleSubmit} noValidate>
      <Field label="Titre de la fiche" htmlFor="new-fiche-title" error={errors.title}>
        <input
          id="new-fiche-title"
          className={inputClass}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="La Chine depuis 1949"
          autoFocus
        />
      </Field>
      <Field label="Date du cours" htmlFor="new-fiche-date" error={errors.courseDate}>
        <input
          id="new-fiche-date"
          type="date"
          className={inputClass}
          value={courseDate}
          onChange={(e) => setCourseDate(e.target.value)}
        />
      </Field>
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit">Créer et rédiger</Button>
        <Button variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </form>
  );
}
