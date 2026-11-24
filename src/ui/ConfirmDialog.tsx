import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './Button';
import { DialogFrame } from './DialogFrame';
import { useDismiss } from './useDismiss';

type Props = { title: string; message: string; confirmLabel?: string; onConfirm: () => void; onCancel: () => void };

/** In-app confirmation (the cancel button has the focus, so Enter never deletes by accident). */
export function ConfirmDialog({ title, message, confirmLabel = 'Supprimer', onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onCancel, '[data-autofocus]');

  return createPortal(
    <DialogFrame ref={ref} labelledBy="confirm-title" describedBy="confirm-message">
      <h2 id="confirm-title" className="text-heading text-brand">
        {title}
      </h2>
      <p id="confirm-message" className="mt-1.5 text-sm text-muted">
        {message}
      </p>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel} data-autofocus>
          Annuler
        </Button>
        <Button variant="danger" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </DialogFrame>,
    document.body,
  );
}
