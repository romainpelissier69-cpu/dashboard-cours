import { NavLink, Outlet, useLocation } from 'react-router';
import { GraduationCap } from 'lucide-react';
import { BackupReminder } from '../features/settings/BackupReminder';
import { Toaster } from '../ui/Toaster';
import { navItems } from './navigation';
import { UpdateNotice } from './UpdateNotice';

const MAIN_ID = 'contenu';

export function Layout() {
  const { pathname } = useLocation();
  return (
    <div className="flex min-h-screen">
      {/* A button rather than a "#contenu" link: with HashRouter, a hash link would change the route. */}
      <button
        type="button"
        onClick={() => document.getElementById(MAIN_ID)?.focus()}
        className="sr-only rounded-control bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50"
      >
        Aller au contenu
      </button>
      <aside className="sticky top-0 flex h-screen w-16 shrink-0 flex-col border-r border-border bg-surface md:w-56">
        <div className="flex items-center gap-2 px-4 py-5 text-brand">
          <GraduationCap size={24} aria-hidden="true" />
          <span className="hidden font-semibold md:inline">Dashboard Cours</span>
        </div>
        <nav className="flex flex-col gap-1 px-2" aria-label="Navigation principale">
          {navItems.map(({ to, label, icon: Icon, end, alsoActiveOn }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={label}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-control px-3 py-3 text-sm transition-colors md:py-2 ${
                  isActive || alsoActiveOn?.some((prefix) => pathname.startsWith(prefix))
                    ? 'bg-primary-soft font-medium text-primary'
                    : 'text-muted hover:bg-background hover:text-text'
                }`
              }
            >
              <Icon size={18} aria-hidden="true" className="shrink-0" />
              <span className="sr-only md:not-sr-only">{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
      <main id={MAIN_ID} tabIndex={-1} className="min-w-0 flex-1 px-4 py-6 focus:outline-none md:px-8">
        <div className="mx-auto max-w-5xl">
          <UpdateNotice />
          <BackupReminder />
          <Outlet />
        </div>
      </main>
      <Toaster />
    </div>
  );
}
