import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { DialogFrame } from '../../ui/DialogFrame';
import { Markdown } from '../../ui/Markdown';
import { useDismiss } from '../../ui/useDismiss';

/** The fiche (or the course) a card comes from, over the session: closing it goes back to the same card. */
export function SourceDialog({ title, contentMd, onClose }: { title: string; contentMd: string; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onClose, 'button');
  return createPortal(
    <DialogFrame ref={ref} role="dialog" layout="screen" labelledBy="card-source-title">
      <div className="flex shrink-0 items-start gap-3 border-b border-border px-5 pb-3 pt-[max(1rem,env(safe-area-inset-top))]">
        <h2 id="card-source-title" className="min-w-0 flex-1 pt-2 text-heading text-brand">
          {title}
        </h2>
        <button type="button" onClick={onClose} className="back-button min-h-11 shrink-0">
          <X size={18} aria-hidden="true" /> Fermer
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">
        {contentMd.trim() ? <Markdown source={contentMd} size="large" /> : <p className="text-muted">Rien n’est encore rédigé.</p>}
      </div>
    </DialogFrame>,
    document.body,
  );
}
