import { useState, type FormEvent } from 'react';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { newId } from '../../lib/ids';
import { chapterSchema } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { createChapter, nextChapterNumber } from './chapters';

type Props = { subjectId: string; onCreated: (chapterId: string) => void; onCancel: () => void };

export function NewChapterForm({ subjectId, onCreated, onCancel }: Props) {
  const upsertChapter = useAppStore((s) => s.upsertChapter);
  const proposed = useAppStore((s) => nextChapterNumber(s.chapters, subjectId));
  const [number, setNumber] = useState(String(proposed));
  const [title, setTitle] = useState('');
  const [errors, setErrors] = useState<{ title?: string; number?: string }>({});

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const chapter = createChapter({ id: newId(title), subjectId, title, ...(number.trim() ? { number: Number(number) } : {}) });
    const result = chapterSchema.safeParse(chapter);
    if (!result.success) {
      const next: typeof errors = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0];
        if (key === 'title' || key === 'number') next[key] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    upsertChapter(result.data);
    onCreated(result.data.id);
  }

  return (
    <form className="grid gap-3 sm:grid-cols-[6rem_1fr]" onSubmit={handleSubmit} noValidate>
      <Field label="N°" htmlFor="new-chapter-number" error={errors.number}>
        <input id="new-chapter-number" type="number" min={0} className={inputClass} value={number} onChange={(e) => setNumber(e.target.value)} />
      </Field>
      <Field label="Titre du chapitre" htmlFor="new-chapter-title" error={errors.title}>
        <input
          id="new-chapter-title"
          className={inputClass}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Dérivation et convexité"
          autoFocus
        />
      </Field>
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit">Créer et rédiger le cours</Button>
        <Button variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </form>
  );
}
