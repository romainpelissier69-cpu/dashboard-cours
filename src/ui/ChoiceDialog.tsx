import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './Button';
import { useDismiss } from './useDismiss';

export type Choice = { label: string; variant?: 'primary' | 'secondary' | 'danger'; onSelect: () => void };

type Props = { title: string; message: string; choices: Choice[]; onCancel: () => void };

/** In-app question with several answers (e.g. « Cette fois seulement » / « Toutes les semaines »). Esc cancels. */
export function ChoiceDialog({ title, message, choices, onCancel }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onCancel, '[data-autofocus]');

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand/30 p-4">
      <div
        ref={ref}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="choice-title"
        aria-describedby="choice-message"
        className="w-full max-w-sm rounded-card border border-border bg-surface p-5 shadow-card"
      >
        <h2 id="choice-title" className="font-semibold text-brand">
          {title}
        </h2>
        <p id="choice-message" className="mt-1 text-sm text-muted">
          {message}
        </p>
        <div className="mt-4 flex flex-col gap-2">
          {choices.map((choice, index) => (
            <Button
              key={choice.label}
              variant={choice.variant ?? 'secondary'}
              onClick={choice.onSelect}
              {...(index === 0 ? { 'data-autofocus': true } : {})}
            >
              {choice.label}
            </Button>
          ))}
          <Button variant="ghost" onClick={onCancel}>
            Annuler
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
