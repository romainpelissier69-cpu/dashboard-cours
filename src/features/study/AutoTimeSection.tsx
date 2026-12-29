import { Card } from '../../ui/Card';
import { setAutoTimeOn, useAutoTimeOn } from './autoTime';

/** « Compter le temps tout seul » (P2-M28): on by default, and kept on the device like the theme. */
export function AutoTimeSection() {
  const on = useAutoTimeOn();
  return (
    <Card aria-labelledby="auto-time-title">
      <h2 id="auto-time-title" className="text-heading text-brand">
        Temps de travail
      </h2>
      <label className="mt-3 flex min-h-[44px] cursor-pointer items-start gap-3 rounded-control bg-surface-sunken p-3 text-sm">
        <input
          type="checkbox"
          role="switch"
          className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
          checked={on}
          onChange={(event) => setAutoTimeOn(event.target.checked)}
        />
        <span>
          <strong>Compter le temps tout seul</strong>
          <span className="block text-muted">
            Quand tu fais tes cartes, ou que tu lis une fiche ou un cours. Le compte s’arrête après 3 minutes sans un geste, et dès que le
            téléphone est verrouillé. Pour le travail sur papier, il y a « Je bosse ». Ce réglage reste sur cet appareil.
          </span>
        </span>
      </label>
    </Card>
  );
}
