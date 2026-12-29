import type { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { CheckCircle2, Layers, Play } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { ProgressBar } from '../../ui/ProgressBar';
import { useAppStore } from '../../store/useAppStore';
import { CardsRequest } from './CardsRequest';
import { countCards, nextCardsText, postponedText } from './cardsText';
import { estimatedMinutes, readPace } from './pace';
import { dailyPlan, extraCards } from './spacing';

/** « Flashcards », first card of Aujourd'hui (P2-M28): what is left today, and one big button. */
export function CardsTodayCard({ today, className = '' }: { today: string; className?: string }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const data = useAppStore(useShallow((s) => ({ cards: s.cards, fiches: s.fiches, chapters: s.chapters, deadlines: s.deadlines })));
  const { queue, done, postponed, nextOn } = dailyPlan(data, today);
  const start = (extra = false) => navigate('/cartes', { state: { from: pathname, extra } });

  let content: ReactNode;
  if (data.cards.length === 0) {
    content = <CardsRequest className="mt-1" />;
  } else if (queue.length > 0) {
    const minutes = `environ ${estimatedMinutes(queue.length, readPace())} min`;
    content = (
      <div className="mt-1 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{done > 0 ? `${done} sur ${countCards(done + queue.length)}, encore ${minutes}` : `${countCards(queue.length)}, ${minutes}`}</p>
          {done > 0 && <ProgressBar className="mt-2 h-2" value={done / (done + queue.length)} label="Cartes vues aujourd’hui" />}
          {postponed > 0 && <p className="mt-1.5 text-caption text-muted">{postponedText(postponed)}</p>}
        </div>
        <Button className="min-h-[56px] w-full text-[1.0625rem] sm:w-auto sm:min-w-[15rem]" onClick={() => start()}>
          <Play size={20} aria-hidden="true" /> {done > 0 ? `Continuer (${queue.length} restante${queue.length > 1 ? 's' : ''})` : 'Commencer'}
        </Button>
      </div>
    );
  } else {
    const extra = extraCards(data, today).length;
    content = (
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          {done > 0 ? (
            <p className="flex items-center gap-2 font-semibold text-success">
              <CheckCircle2 size={18} className="shrink-0" aria-hidden="true" /> C’est fait pour aujourd’hui
            </p>
          ) : (
            <p className="font-semibold">Aucune carte à voir aujourd’hui</p>
          )}
          {nextOn && <p className="mt-0.5 text-sm text-muted">{nextCardsText(nextOn, today)}</p>}
        </div>
        {extra > 0 && (
          <Button variant="ghost" className="min-h-[44px]" onClick={() => start(true)}>
            Encore {extra}
          </Button>
        )}
      </div>
    );
  }

  return (
    <Card className={className} aria-labelledby="cards-today-title">
      <h2 id="cards-today-title" className="flex items-center gap-2 text-heading text-brand">
        <Layers size={20} className="shrink-0 text-primary" aria-hidden="true" /> Flashcards
      </h2>
      {content}
    </Card>
  );
}
