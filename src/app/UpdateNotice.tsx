import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';

/**
 * Tells the user that a new version was installed in the background (the service worker is in
 * `autoUpdate` mode: it activates at once but the open page keeps the old code). The page is never
 * reloaded automatically, so nothing typed is lost: the user reloads when ready.
 */
export function UpdateNotice() {
  const [updated, setUpdated] = useState(false);

  useEffect(() => {
    const container = typeof navigator === 'undefined' ? undefined : navigator.serviceWorker;
    // No controller yet means a first install: the new worker taking control is not an update.
    if (!container?.controller) return;
    const onChange = () => setUpdated(true);
    container.addEventListener('controllerchange', onChange);
    return () => container.removeEventListener('controllerchange', onChange);
  }, []);

  if (!updated) return null;

  return (
    <div
      role="status"
      className="mb-6 flex flex-wrap items-center gap-2 rounded-card border border-primary/20 bg-primary-soft px-4 py-3 text-sm font-medium text-primary"
    >
      <RefreshCw size={16} aria-hidden="true" />
      <span>Nouvelle version disponible. Termine ta saisie, puis recharge pour en profiter.</span>
      <button type="button" onClick={() => window.location.reload()} className="ml-auto font-bold underline underline-offset-2">
        Recharger
      </button>
    </div>
  );
}
