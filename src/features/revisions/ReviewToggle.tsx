import { CheckCircle2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { formatLongDate, todayLocal } from '../../lib/dates';
import type { Chapter, Fiche } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { isReviewedOn, reviewCountLabel } from './revisions';

/** « Dernière révision », « révisée N fois » and a button to check (or uncheck) the fiche or chapter for today. */
export function ReviewToggle({ kind, item }: { kind: 'fiche' | 'chapter'; item: Fiche | Chapter }) {
  const setReviewed = useAppStore((s) => s.setReviewed);
  const today = todayLocal();
  const done = isReviewedOn(item, today);
  const feminine = kind === 'fiche';
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
      <span className="text-muted">
        Dernière révision : {item.lastReviewedAt ? formatLongDate(item.lastReviewedAt) : 'jamais'} · {reviewCountLabel(item, feminine)}
      </span>
      <Button variant={done ? 'primary' : 'secondary'} aria-pressed={done} onClick={() => setReviewed(kind, item.id, !done)}>
        <CheckCircle2 size={16} aria-hidden="true" /> {feminine ? 'Révisée' : 'Révisé'} aujourd’hui
      </Button>
    </div>
  );
}
