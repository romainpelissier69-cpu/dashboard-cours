import { useEffect, useId, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { ChevronDown, PauseCircle, Pencil, PlayCircle, Plus, Trash2 } from 'lucide-react';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Markdown } from '../../ui/Markdown';
import { MathTex } from '../../ui/MathTex';
import { showToast } from '../../ui/toast';
import { todayLocal } from '../../lib/dates';
import { plainSegments } from '../../lib/excerpt';
import { newId } from '../../lib/ids';
import type { Flashcard } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { removeCard, setSuspended, suspendCard } from './cardActions';
import { CardForm } from './CardForm';
import { cardStateText, withFixedSpaces } from './cardsText';

/** Id of a card in the list, to scroll to it. */
const rowId = (cardId: string) => `carte-${cardId}`;

/** The question on one line, without its Markdown marks; formulas stay formulas. */
function Question({ text }: { text: string }) {
  return (
    <>
      {plainSegments(withFixedSpaces(text)).map((segment, i) => (
        <span key={i}>
          {i > 0 && ' '}
          {segment.map((piece, j) => (piece.type === 'math' ? <MathTex key={j} tex={piece.tex} /> : piece.text))}
        </span>
      ))}
    </>
  );
}

function CardRow({ card, today, open, onToggle, onEdit }: { card: Flashcard; today: string; open: boolean; onToggle: () => void; onEdit: () => void }) {
  const answerId = useId();
  return (
    <li>
      <button
        id={rowId(card.id)}
        type="button"
        aria-expanded={open}
        aria-controls={answerId}
        onClick={onToggle}
        className="-mx-2 flex min-h-[44px] w-[calc(100%+1rem)] items-start gap-3 rounded-control px-2 py-2.5 text-left hover:bg-surface-sunken/60"
      >
        <span className="min-w-0 flex-1">
          <span className={`block break-words text-sm font-semibold ${card.suspended ? 'text-muted' : ''}`}>
            <Question text={card.front} />
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-2 text-caption text-muted">
            {card.suspended ? <Badge tone="neutral">Mise de côté</Badge> : cardStateText(card, today)}
          </span>
        </span>
        <ChevronDown size={18} className={`mt-0.5 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div id={answerId} className="pb-3">
          <div className="rounded-control border border-border bg-surface-sunken/50 px-3.5 py-1">
            <Markdown source={withFixedSpaces(card.back)} />
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="secondary" className="min-h-[44px]" onClick={onEdit}>
              <Pencil size={16} aria-hidden="true" /> Modifier
            </Button>
            <Button variant="secondary" className="min-h-[44px]" onClick={() => (card.suspended ? setSuspended(card.id, false) : suspendCard(card.id))}>
              {card.suspended ? <PlayCircle size={16} aria-hidden="true" /> : <PauseCircle size={16} aria-hidden="true" />}
              {card.suspended ? 'Remettre' : 'Mettre de côté'}
            </Button>
            <Button variant="danger" className="min-h-[44px]" onClick={() => removeCard(card.id)}>
              <Trash2 size={16} aria-hidden="true" /> Supprimer
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

type Props = {
  title: string;
  cards: readonly Flashcard[];
  /** What a new card is attached to. */
  owner: Pick<Flashcard, 'subjectId'> & ({ ficheId: string } | { chapterId: string });
  /** Shown whether the list is folded or not (`ReviseCards`). */
  children?: ReactNode;
  className?: string;
};

/**
 * « Cartes (12) » (P2-M28), folded: the list, and everything that can be done to one card. `?carte=<id>` (a result of
 * the search) opens the list on that card.
 */
export function CardsSection({ title, cards, owner, children, className = '' }: Props) {
  const upsertCard = useAppStore((s) => s.upsertCard);
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const [openCard, setOpenCard] = useState<string | null>(null);
  const [form, setForm] = useState<{ card: Flashcard; isNew: boolean } | null>(null);
  const listId = useId();
  const today = todayLocal();

  const requested = params.get('carte');
  const wanted = requested !== null && cards.some((card) => card.id === requested) ? requested : null;
  useEffect(() => {
    if (!wanted) return;
    if (!open || openCard !== wanted) {
      setOpen(true);
      setOpenCard(wanted);
      return;
    }
    const row = document.getElementById(rowId(wanted));
    row?.scrollIntoView?.({ block: 'center' });
    row?.focus({ preventScroll: true });
    // Used once: a reload or a « Retour » leaves the list as it is.
    setParams({}, { replace: true });
  }, [wanted, open, openCard, setParams]);

  return (
    <Card className={className} aria-label={title}>
      <h2 className="text-heading text-brand">
        <button type="button" className="flex min-h-[44px] w-full items-center justify-between gap-3 text-left" aria-expanded={open} aria-controls={listId} onClick={() => setOpen(!open)}>
          {title} ({cards.length})
          <ChevronDown size={18} className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      </h2>
      {children}
      {open && (
        <div id={listId} className="mt-3 border-t border-border pt-1">
          {cards.length === 0 ? (
            <p className="py-3 text-sm text-muted">Pas encore de carte. Demande à Claude « Fais les cartes de cette fiche », ou écris-en une ici.</p>
          ) : (
            <ul className="divide-y divide-border">
              {cards.map((card) => (
                <CardRow
                  key={card.id}
                  card={card}
                  today={today}
                  open={openCard === card.id}
                  onToggle={() => setOpenCard(openCard === card.id ? null : card.id)}
                  onEdit={() => setForm({ card, isNew: false })}
                />
              ))}
            </ul>
          )}
          <Button variant="secondary" className="mt-2 min-h-[44px]" onClick={() => setForm({ card: { id: newId('carte'), front: '', back: '', ...owner }, isNew: true })}>
            <Plus size={16} aria-hidden="true" /> Ajouter une carte
          </Button>
        </div>
      )}
      {form && (
        <CardForm
          card={form.card}
          isNew={form.isNew}
          onSave={(next) => {
            upsertCard(next);
            setForm(null);
            if (form.isNew) showToast('Carte ajoutée');
          }}
          onClose={() => setForm(null)}
        />
      )}
    </Card>
  );
}
