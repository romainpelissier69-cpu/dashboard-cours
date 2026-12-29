import { Layers } from 'lucide-react';
import { Button } from '../../ui/Button';
import { useOpenReader } from '../../ui/readerReturn';
import type { Flashcard } from '../../lib/schemas';
import { countKnown, scopePath, type CardScope } from './cardScope';
import { knownText } from './cardsText';

type Props = {
  scope: CardScope;
  /** The cards of this scope. */
  cards: readonly Flashcard[];
  label?: string;
  /** What is revised, for screen readers (« Réviser ce DS : DS de maths »). */
  name?: string;
  className?: string;
};

/**
 * « 34 cartes sues sur 60 » and the button that revises them (P2-M28): on a DS, a fiche, a chapter, a subject. Nothing
 * when there is no card to show. The page calls `useRestoreReturn` to come back to the same place.
 */
export function ReviseCards({ scope, cards, label = 'Réviser ces cartes', name, className = '' }: Props) {
  const openReader = useOpenReader();
  const count = countKnown(cards);
  if (count.total === 0) return null;
  const id = `revise-${scope.kind}-${scope.id}`;
  return (
    <div className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 ${className}`}>
      <p className="text-sm font-semibold tabular-nums text-muted">{knownText(count)}</p>
      <Button id={id} variant="secondary" className="min-h-[44px]" aria-label={name && `${label} : ${name}`} onClick={() => openReader(scopePath(scope), id)}>
        <Layers size={16} className="text-primary" aria-hidden="true" /> {label}
      </Button>
    </div>
  );
}
