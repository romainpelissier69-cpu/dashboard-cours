import { NavLink, Outlet, useLocation } from 'react-router';
import { GraduationCap } from 'lucide-react';
import { BackupReminder } from '../features/settings/BackupReminder';
import { navItems } from './navigation';

export function Layout() {
  const { pathname } = useLocation();
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-16 shrink-0 flex-col border-r border-border bg-surface md:w-56">
        <div className="flex items-center gap-2 px-4 py-5 text-primary">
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
                `flex items-center gap-3 rounded-control px-3 py-2 text-sm transition-colors ${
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
      <main className="min-w-0 flex-1 px-4 py-6 md:px-8">
        <div className="mx-auto max-w-5xl">
          <BackupReminder />
          <Outlet />
        </div>
      </main>
    </div>
  );
}
