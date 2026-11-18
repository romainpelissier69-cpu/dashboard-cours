import { Home, Settings, type LucideIcon } from 'lucide-react';

export type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean };

// Data-driven so future modules can register their own entries.
export const navItems: NavItem[] = [
  { to: '/', label: "Aujourd'hui", icon: Home, end: true },
  { to: '/parametres', label: 'Paramètres', icon: Settings },
];
