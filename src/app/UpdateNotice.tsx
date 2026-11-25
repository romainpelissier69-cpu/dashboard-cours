import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { shouldCheckForUpdate } from '../lib/appVersion';
import { checkForUpdate } from '../lib/serviceWorkerUpdate';

const HOURLY = 60 * 60 * 1000;

/**
 * Tells the user that a new version was installed in the background (the service worker is in
 * `autoUpdate` mode: it activates at once but the open page keeps the old code). The page is never
 * reloaded automatically, so nothing typed is lost: the user reloads when ready.
 * It also asks for a new version when the app opens, when it comes back to the foreground (an app
 * installed on the home screen is rarely reloaded) and every hour, at most once every 5 minutes.
 */
export function UpdateNotice() {
  const [updated, setUpdated] = useState(false);

  useEffect(() => {
    let lastCheck: number | undefined;
    const check = () => {
      const now = Date.now();
      if (!shouldCheckForUpdate(lastCheck, now)) return;
      lastCheck = now;
      void checkForUpdate();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') check();
    };
    check();
    document.addEventListener('visibilitychange', onVisibility);
    const timer = window.setInterval(check, HOURLY);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(timer);
    };
  }, []);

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
