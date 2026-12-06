import { useEffect, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { APP_NAME } from './PageHeader';
import { AppearanceButton, AppearancePanelHost } from './Appearance';
import type { ReaderState } from './readerReturn';

type Props = {
  title: string;
  /** Small line under the title (subject, chapter, date…). */
  subtitle?: ReactNode;
  /** Page to go back to when the reader was not opened from inside the app (a reload keeps the origin). */
  fallback: string;
  children: ReactNode;
};

/**
 * Full-screen reading (P2-M21, also the full teacher profile of P2-M22): no side bar nor bottom bar, a bar with
 * « Retour » and the theme, then a wide reading column (edge to edge on a phone). « Retour » (or Échap) goes
 * back to the page that opened it, which scrolls back to where it was (`useRestoreReturn`).
 */
export function FullScreenReader({ title, subtitle, fallback, children }: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as ReaderState | null)?.from;

  useEffect(() => {
    document.title = `${title} · ${APP_NAME}`;
  }, [title]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  // Back to the opening page: one step back in the history when it opened the reader (so the phone's « back »
  // gesture and this button agree), otherwise to the fallback page.
  const goBack = () => {
    if (from) navigate(-1);
    else navigate(fallback);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) goBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="min-h-screen bg-background">
      <div className="sticky top-0 z-20 border-b border-border bg-surface/90 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="px-safe mx-auto flex max-w-5xl items-center gap-2 py-2">
          <button type="button" onClick={goBack} className="back-button min-h-11 shrink-0">
            <ArrowLeft size={18} aria-hidden="true" /> Retour
          </button>
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-muted" aria-hidden="true">
            {title}
          </span>
          <AppearanceButton className="h-11 w-11 shrink-0 justify-center" />
        </div>
      </div>
      <main id="lecture" tabIndex={-1} className="px-safe mx-auto max-w-5xl pb-[max(3rem,env(safe-area-inset-bottom))] pt-6 focus:outline-none md:pt-10">
        <header className="mb-6 md:mb-8">
          <h1 className="text-title text-brand">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
        </header>
        {children}
      </main>
      <AppearancePanelHost />
    </div>
  );
}
