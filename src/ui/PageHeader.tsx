import { useEffect, type ReactNode } from 'react';

type Props = { title: string; subtitle?: ReactNode; actions?: ReactNode; back?: ReactNode };

export const APP_NAME = 'Dashboard Cours';

export function PageHeader({ title, subtitle, actions, back }: Props) {
  // Each screen gets its own browser tab / screen reader title.
  useEffect(() => {
    document.title = `${title} · ${APP_NAME}`;
  }, [title]);

  return (
    <header className="mb-6 md:mb-8">
      {/* `back-slot`: the link inside looks like the « Retour » button (index.css), with a 44 px target on a phone. */}
      {back && <div className="back-slot mb-4 text-sm text-muted">{back}</div>}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-title text-brand">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}
