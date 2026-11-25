import { useState, type FormEvent } from 'react';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { Markdown } from '../../ui/Markdown';
import { inputClass } from '../../ui/styles';
import { chapterSchema, type Chapter } from '../../lib/schemas';

type Props = { chapter: Chapter; onSave: (chapter: Chapter) => void; onCancel: () => void };

type Errors = Partial<Record<'title' | 'number' | 'startDate' | 'contentMd', string>>;

/** Number, title, first lesson and the whole course in Markdown (formulas in LaTeX), with a live preview. */
export function ChapterEditor({ chapter, onSave, onCancel }: Props) {
  const [title, setTitle] = useState(chapter.title);
  const [number, setNumber] = useState(chapter.number?.toString() ?? '');
  const [startDate, setStartDate] = useState(chapter.startDate ?? '');
  const [contentMd, setContentMd] = useState(chapter.contentMd);
  const [errors, setErrors] = useState<Errors>({});

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const { number: _n, startDate: _d, ...rest } = chapter;
    void _n;
    void _d;
    const result = chapterSchema.safeParse({
      ...rest,
      title,
      contentMd,
      ...(number.trim() ? { number: Number(number) } : {}),
      ...(startDate ? { startDate } : {}),
    });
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
      <div className="grid gap-3 sm:grid-cols-[6rem_1fr_11rem]">
        <Field label="N°" htmlFor="chapter-number" error={errors.number}>
          <input id="chapter-number" type="number" min={0} className={inputClass} value={number} onChange={(e) => setNumber(e.target.value)} />
        </Field>
        <Field label="Titre du chapitre" htmlFor="chapter-title" error={errors.title}>
          <input id="chapter-title" className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Premier cours" htmlFor="chapter-start" error={errors.startDate}>
          <input id="chapter-start" type="date" className={inputClass} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </Field>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Field
          label="Cours complet (Markdown)"
          htmlFor="chapter-content"
          error={errors.contentMd}
          hint="Formules en LaTeX : $\frac{a}{b}$ dans le texte, $$…$$ pour une formule centrée, \ce{H2O} en chimie."
        >
          <textarea
            id="chapter-content"
            rows={24}
            className={`${inputClass} font-mono`}
            value={contentMd}
            onChange={(e) => setContentMd(e.target.value)}
            placeholder={'## I. Définitions\n\n**Définition** : …\n\n## II. Propriétés\n\n$$f\'(x) = \\lim_{h \\to 0} \\frac{f(x+h) - f(x)}{h}$$'}
          />
        </Field>
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold">Aperçu</p>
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
