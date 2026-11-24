import { useState, type FormEvent } from 'react';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { Markdown } from '../../ui/Markdown';
import { inputClass } from '../../ui/styles';
import { ficheSchema, type Fiche } from '../../lib/schemas';
import { parseTags } from '../../lib/text';

type Props = { fiche: Fiche; onSave: (fiche: Fiche) => void; onCancel: () => void };

type Errors = Partial<Record<'title' | 'courseDate' | 'contentMd', string>>;

export function FicheEditor({ fiche, onSave, onCancel }: Props) {
  const [title, setTitle] = useState(fiche.title);
  const [courseDate, setCourseDate] = useState(fiche.courseDate);
  const [tags, setTags] = useState(fiche.tags.join(', '));
  const [contentMd, setContentMd] = useState(fiche.contentMd);
  const [errors, setErrors] = useState<Errors>({});

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = ficheSchema.safeParse({ ...fiche, title, courseDate, tags: parseTags(tags), contentMd });
    if (!result.success) {
      const next: Errors = {};
      for (const issue of result.error.issues) next[issue.path[0] as keyof Errors] ??= issue.message;
      setErrors(next);
      return;
    }
    onSave(result.data);
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
      <div className="grid gap-3 sm:grid-cols-[1fr_11rem]">
        <Field label="Titre" htmlFor="fiche-title" error={errors.title}>
          <input id="fiche-title" className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Date du cours" htmlFor="fiche-date" error={errors.courseDate}>
          <input
            id="fiche-date"
            type="date"
            className={inputClass}
            value={courseDate}
            onChange={(e) => setCourseDate(e.target.value)}
          />
        </Field>
      </div>
      <Field label="Mots-clés" htmlFor="fiche-tags" hint="Séparés par des virgules">
        <input
          id="fiche-tags"
          className={inputClass}
          value={tags}
          onChange={(e) => setTags(e.target.value)}
          placeholder="guerre froide, dates clés"
        />
      </Field>
      <div className="grid gap-4 lg:grid-cols-2">
        <Field label="Contenu (Markdown)" htmlFor="fiche-content" error={errors.contentMd}>
          <textarea
            id="fiche-content"
            rows={20}
            className={`${inputClass} font-mono`}
            value={contentMd}
            onChange={(e) => setContentMd(e.target.value)}
            placeholder={'# Titre\n\n- point clé\n- **notion importante**'}
          />
        </Field>
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium">Aperçu</p>
          <div className="min-h-40 flex-1 overflow-auto rounded-control border border-border bg-surface-sunken/50 p-3" aria-live="polite">
            {contentMd.trim() ? <Markdown source={contentMd} /> : <p className="text-sm text-muted">L’aperçu s’affiche ici.</p>}
          </div>
        </div>
      </div>
      <div className="flex gap-2">
        <Button type="submit">Enregistrer</Button>
        <Button variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </form>
  );
}
