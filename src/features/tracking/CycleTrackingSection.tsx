import { Card } from '../../ui/Card';
import { useAppStore } from '../../store/useAppStore';

/**
 * Turns the private « Cycle et suivi » module on or off (P2-M10). The setting is in the account's document:
 * each account has its own, and it follows the account on every device. Turned off, the module appears
 * nowhere and its data is kept.
 */
export function CycleTrackingSection() {
  const enabled = useAppStore((s) => s.settings.cycleTracking === true);
  const updateSettings = useAppStore((s) => s.updateSettings);
  return (
    <Card aria-labelledby="cycle-tracking-title">
      <h2 id="cycle-tracking-title" className="text-heading text-brand">
        Cycle et suivi
      </h2>
      <label className="mt-3 flex min-h-[44px] cursor-pointer items-start gap-3 rounded-control bg-surface-sunken p-3 text-sm">
        <input
          type="checkbox"
          role="switch"
          className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
          checked={enabled}
          onChange={(event) => updateSettings({ cycleTracking: event.target.checked })}
        />
        <span>
          <strong>Afficher l’onglet « Cycle et suivi »</strong>
          <span className="block text-muted">
            Affiche l’onglet Cycle et suivi : notes, courbes et croisements. Désactivé, tes données sont gardées ; le sommeil et l’écran se
            saisissent toujours dans Aujourd’hui. Ce réglage suit ton compte en ligne : chaque compte a le sien.
          </span>
        </span>
      </label>
    </Card>
  );
}
