import { NavLink, Outlet } from 'react-router';
import { Home, Info, type LucideIcon } from 'lucide-react';

type NavItem = { to: string; label: string; icon: LucideIcon };

// Navigation is data-driven so future modules can register their own entries.
const navItems: NavItem[] = [
  { to: '/', label: 'Accueil', icon: Home },
  { to: '/a-propos', label: 'À propos', icon: Info },
];

export function Layout() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-border bg-surface">
        <nav className="mx-auto flex max-w-4xl items-center gap-2 px-4 py-3" aria-label="Navigation principale">
          <span className="mr-4 font-semibold text-primary">Dashboard Cours</span>
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end
              className={({ isActive }) =>
                `flex items-center gap-1.5 rounded-control px-3 py-1.5 text-sm transition-colors ${
                  isActive ? 'bg-primary-soft text-primary' : 'text-muted hover:text-text'
                }`
              }
            >
              <Icon size={16} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
