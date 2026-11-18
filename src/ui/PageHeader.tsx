import { useEffect, type ReactNode } from 'react';

type Props = { title: string; subtitle?: ReactNode; actions?: ReactNode; back?: ReactNode };

export const APP_NAME = 'Dashboard Cours';

export function PageHeader({ title, subtitle, actions, back }: Props) {
  // Each screen gets its own browser tab / screen reader title.
  useEffect(() => {
    document.title = `${title} · ${APP_NAME}`;
  }, [title]);

  return (
    <header className="mb-6">
      {back && <div className="mb-2 text-sm">{back}</div>}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-brand">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}
