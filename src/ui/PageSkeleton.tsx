import { useEffect, useState } from 'react';

/** A page being loaded: two quiet cards, shown after 0.2 s only so a quick load never flickers. */
export function PageSkeleton() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setShown(true), 200);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Chargement…</span>
      {shown && (
        <>
          <div className="h-28 rounded-card bg-surface-sunken motion-safe:animate-pulse" aria-hidden="true" />
          <div className="h-56 rounded-card bg-surface-sunken motion-safe:animate-pulse" aria-hidden="true" />
        </>
      )}
    </div>
  );
}
