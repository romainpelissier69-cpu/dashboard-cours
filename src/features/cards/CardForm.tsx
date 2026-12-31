import { useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../ui/Button';
import { DialogFrame } from '../../ui/DialogFrame';
import { Field } from '../../ui/Field';
import { Markdown } from '../../ui/Markdown';
import { inputClass } from '../../ui/styles';
import { useDismiss } from '../../ui/useDismiss';
import { cardSchema, MAX_CARD_BACK, MAX_CARD_FRONT, type Flashcard } from '../../lib/schemas';

type Errors = Partial<Record<'front' | 'back', string>>;

type Props = {
  card: Flashcard;
  /** A card that does not exist yet (« Ajouter une carte »). */
  isNew?: boolean;
  onSave: (card: Flashcard) => void;
  onClose: () => void;
};

/** Question and answer of a flashcard (P2-M28), over the page or the session. Its progress is never touched here. */
export function CardForm({ card, isNew = false, onSave, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [front, setFront] = useState(card.front);
  const [back, setBack] = useState(card.back);
  const [errors, setErrors] = useState<Errors>({});
  const changed = front !== card.front || back !== card.back;
  // Pressing next to the window (or Échap) never loses what was typed.
  useDismiss(ref, () => !changed && onClose(), 'textarea');

  function save(event: FormEvent) {
    event.preventDefault();
    const result = cardSchema.safeParse({ ...card, front, back });
    if (result.success) return onSave(result.data);
    const next: Errors = {};
    for (const issue of result.error.issues) next[issue.path[0] as keyof Errors] ??= issue.message;
    setErrors(next);
  }

  // Shown only when there is a formula to check: the rest reads as it is typed.
  const preview = [front, back].filter((text) => text.includes('$'));

  return createPortal(
    <DialogFrame ref={ref} role="dialog" layout="screen" labelledBy="card-form-title">
      <form onSubmit={save} noValidate className="flex min-h-0 flex-1 flex-col pt-[env(safe-area-inset-top)] md:pt-0">
        <h2 id="card-form-title" className="px-5 pb-2 pt-5 text-heading text-brand">
          {isNew ? 'Nouvelle carte' : 'Modifier la carte'}
        </h2>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-2">
          <Field label="Question" htmlFor="card-front" error={errors.front} hint={`${front.length} / ${MAX_CARD_FRONT} caractères`}>
            <textarea id="card-front" rows={3} className={inputClass} value={front} onChange={(e) => setFront(e.target.value)} />
          </Field>
          <Field label="Réponse" htmlFor="card-back" error={errors.back} hint={`${back.length} / ${MAX_CARD_BACK} caractères. Une formule s’écrit entre deux $.`}>
            <textarea id="card-back" rows={5} className={inputClass} value={back} onChange={(e) => setBack(e.target.value)} />
          </Field>
          {preview.length > 0 && (
            <div>
              <p className="text-sm font-semibold text-text">Aperçu</p>
              <div className="mt-1.5 rounded-control border border-border bg-surface-sunken/50 px-3 py-1" aria-live="polite">
                {preview.map((text, index) => (
                  <Markdown key={index} source={text} />
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="flex justify-end gap-2 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
          <Button variant="secondary" className="min-h-[44px]" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" className="min-h-[44px]">
            Enregistrer
          </Button>
        </div>
      </form>
    </DialogFrame>,
    document.body,
  );
}
