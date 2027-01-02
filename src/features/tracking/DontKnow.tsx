import { Button } from '../../ui/Button';

/** « Je ne sais plus » (P2-M30): puts the average of the last days, marked « estimé ». Absent without enough of them. */
export function DontKnow({ onClick }: { onClick?: () => void }) {
  if (!onClick) return <span />;
  return (
    <Button variant="ghost" onClick={onClick} className="-ml-2 min-h-[44px] px-2" title="Met la moyenne de tes derniers jours, marquée « estimé »">
      Je ne sais plus
    </Button>
  );
}
