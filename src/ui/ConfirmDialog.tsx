import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './Button';
import { useDismiss } from './useDismiss';

type Props = { title: string; message: string; confirmLabel?: string; onConfirm: () => void; onCancel: () => void };

/** In-app confirmation (the cancel button has the focus, so Enter never deletes by accident). */
export function ConfirmDialog({ title, message, confirmLabel = 'Supprimer', onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onCancel, '[data-autofocus]');

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand/30 p-4">
      <div
        ref={ref}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        className="w-full max-w-sm rounded-card border border-border bg-surface p-5 shadow-card"
      >
        <h2 id="confirm-title" className="font-semibold text-brand">
          {title}
        </h2>
        <p id="confirm-message" className="mt-1 text-sm text-muted">
          {message}
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={onCancel} data-autofocus>
            Annuler
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
