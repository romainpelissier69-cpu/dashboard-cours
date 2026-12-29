import { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { Button } from '../../ui/Button';
import { copyText } from '../../lib/clipboard';
import { CARDS_REQUEST } from './cardsText';

/** No flashcard yet: what they are for, and the request to paste in the Claude project (P2-M28). */
export function CardsRequest({ className = '' }: { className?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  return (
    <div className={className}>
      <p className="text-sm text-muted">
        Des questions courtes, écrites par Claude à partir de tes fiches, qui reviennent juste avant que tu les oublies. Dix minutes par jour au plus.
      </p>
      <Button className="mt-3 min-h-[48px] w-full text-[1rem] sm:w-auto sm:px-6" onClick={async () => setState((await copyText(CARDS_REQUEST)) ? 'copied' : 'failed')}>
        {state === 'copied' ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />} Copier la demande
      </Button>
      <p className="mt-2 text-sm empty:hidden" role="status">
        {state === 'copied' && (
          <span className="text-success">
            Copié. Colle-le dans une conversation de ton Projet Claude.{' '}
            <a href="https://claude.ai" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-2">
              Ouvrir Claude <ExternalLink size={13} aria-hidden="true" />
            </a>
          </span>
        )}
        {state === 'failed' && <span className="text-danger">La copie n’a pas marché : réessaie.</span>}
      </p>
    </div>
  );
}
