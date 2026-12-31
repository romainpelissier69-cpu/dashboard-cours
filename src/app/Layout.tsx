import { useCallback, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { motion } from 'framer-motion';
import { GraduationCap, MoreHorizontal } from 'lucide-react';
import { SyncIndicator } from '../features/account/SyncIndicator';
import { SearchHost } from '../features/search/SearchHost';
import { SearchButton, SidebarSearch } from '../features/search/SearchTriggers';
import { TimerBar } from '../features/study/TimerBar';
import { PracticeRatingHost } from '../features/mastery/PracticeRatingDialog';
import { Stagger } from '../ui/Stagger';
import { AppearanceButton, AppearancePanelHost } from '../ui/Appearance';
import { Toaster } from '../ui/Toaster';
import { useDismiss } from '../ui/useDismiss';
import { useAppStore } from '../store/useAppStore';
import { isNavActive, navFor, SETTINGS_ITEM, type NavItem } from './navigation';
import { UpdateNotice } from './UpdateNotice';

const MAIN_ID = 'contenu';
const pillSpring = { type: 'spring', stiffness: 520, damping: 40 } as const;

function LogoMark({ size = 'h-9 w-9' }: { size?: string }) {
  return (
    <span className={`flex ${size} shrink-0 items-center justify-center rounded-[0.8rem] bg-gradient-brand text-primary-foreground shadow-glow`}>
      <GraduationCap size={19} strokeWidth={2.25} aria-hidden="true" />
    </span>
  );
}

function Sidebar({ pathname, items }: { pathname: string; items: NavItem[] }) {
  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border bg-surface px-3 py-5 md:flex">
      <Link to="/" className="mb-7 flex items-center gap-3 rounded-control px-2 py-1">
        <LogoMark />
        <span className="leading-tight">
          <span className="block text-[0.95rem] font-bold tracking-tight text-brand">Dashboard Cours</span>
          <span className="block text-caption text-muted">Terminale</span>
        </span>
      </Link>
      <nav className="flex flex-col gap-1" aria-label="Navigation principale">
        {items.map((item) => {
          const active = isNavActive(item, pathname);
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={active ? 'page' : undefined}
              className={`nav-fill group relative flex items-center gap-3 rounded-control px-3 py-2.5 text-sm transition-colors ${
                active ? 'font-semibold text-primary' : 'font-medium text-muted hover:bg-surface-sunken/70 hover:text-text'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="sidebar-pill"
                  className="nav-pill absolute inset-0 rounded-control border border-primary/15 bg-primary-soft"
                  transition={pillSpring}
                />
              )}
              <Icon
                size={18}
                aria-hidden="true"
                className="relative shrink-0 transition-transform duration-200 ease-out group-hover:scale-110"
              />
              <span className="relative">{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <SidebarSearch className="mb-2 mt-auto shrink-0" />
      <div className="flex flex-col gap-1 border-t border-border pt-4">
        <SyncIndicator className="self-start" />
        <AppearanceButton withLabel className="w-full px-3 py-2.5" />
      </div>
    </aside>
  );
}

function MoreSheet({ pathname, items, onClose }: { pathname: string; items: NavItem[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onClose, 'a[href], button');
  return (
    <motion.div
      ref={ref}
      id="nav-plus"
      role="dialog"
      aria-label="Plus"
      className="fixed inset-x-3 z-40 rounded-card border border-border bg-surface-raised p-2 shadow-pop md:hidden"
      style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 4.75rem)' }}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 520, damping: 38 }}
    >
      {items
        .filter((item) => !item.inBottomBar)
        .map((item) => {
          const Icon = item.icon;
          const active = isNavActive(item, pathname);
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={onClose}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[48px] items-center gap-3 rounded-control px-3 text-sm font-semibold ${
                active ? 'bg-primary-soft text-primary' : 'text-text hover:bg-surface-sunken'
              }`}
            >
              <Icon size={18} aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
      <AppearanceButton withLabel onOpen={onClose} className="min-h-[48px] w-full px-3 font-semibold text-text" />
    </motion.div>
  );
}

function BottomBar({ pathname, items }: { pathname: string; items: NavItem[] }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const closeMore = useCallback(() => setMoreOpen(false), []);
  const moreActive = items.some((item) => !item.inBottomBar && isNavActive(item, pathname));
  return (
    <>
      <nav
        aria-label="Navigation rapide"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface md:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <ul className="mx-auto flex max-w-lg px-1">
          {items
            .filter((item) => item.inBottomBar)
            .map((item) => {
              const active = isNavActive(item, pathname);
              const Icon = item.icon;
              return (
                <li key={item.to} className="flex-auto">
                  <Link
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-[56px] flex-col items-center justify-center gap-1 text-[0.625rem] min-[360px]:text-[0.6875rem] font-semibold ${
                      active ? 'text-primary' : 'text-muted'
                    }`}
                  >
                    <span className="relative flex h-7 w-12 items-center justify-center">
                      {active && (
                        <motion.span layoutId="tab-pill" className="nav-pill absolute inset-0 rounded-full bg-primary-soft" transition={pillSpring} />
                      )}
                      <Icon size={19} aria-hidden="true" className="nav-pill-icon relative" />
                    </span>
                    <span className="max-w-full truncate px-0.5">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          <li className="flex-auto">
            <button
              type="button"
              aria-expanded={moreOpen}
              aria-controls="nav-plus"
              onClick={() => setMoreOpen((open) => !open)}
              className={`flex min-h-[56px] w-full flex-col items-center justify-center gap-1 text-[0.625rem] min-[360px]:text-[0.6875rem] font-semibold ${
                moreActive || moreOpen ? 'text-primary' : 'text-muted'
              }`}
            >
              <span className={`flex h-7 w-12 items-center justify-center rounded-full ${moreActive ? 'bg-primary-soft' : ''}`}>
                <MoreHorizontal size={19} aria-hidden="true" />
              </span>
              Plus
            </button>
          </li>
        </ul>
      </nav>
      {moreOpen && <MoreSheet pathname={pathname} items={items} onClose={closeMore} />}
    </>
  );
}

export function Layout() {
  const { pathname } = useLocation();
  // « Cycle et suivi » (P2-M10) is listed only when the account turned it on.
  const cycleTracking = useAppStore((s) => s.settings.cycleTracking === true);
  // Same screens as before until the new menu takes over (next steps of M29).
  const items = [...navFor({ cycleTracking }).flatMap((entry) => (entry.kind === 'item' ? [entry.item] : entry.group.items)), SETTINGS_ITEM]
    .filter((item) => !item.soon && !item.to.startsWith('/cours'))
    .map((item) => ({ ...item, inBottomBar: ![SETTINGS_ITEM.to, '/suivi'].includes(item.to) }));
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
      <Sidebar pathname={pathname} items={items} />
      <main id={MAIN_ID} tabIndex={-1} className="pb-bottom-nav px-safe min-w-0 flex-1 pt-[max(1.25rem,env(safe-area-inset-top))] focus:outline-none md:pb-12 md:pt-10">
        <div className="mx-auto w-full">
          <div className="mb-5 flex items-center justify-between gap-2 md:hidden">
            <Link to="/" className="flex min-w-0 items-center gap-2.5 rounded-control">
              <LogoMark size="h-8 w-8" />
              <span className="min-w-0 truncate text-[0.95rem] font-bold tracking-tight text-brand">Dashboard Cours</span>
            </Link>
            <div className="flex shrink-0 items-center">
              <SyncIndicator compact />
              <SearchButton />
              <AppearanceButton className="h-11 w-11 justify-center" />
            </div>
          </div>
          <UpdateNotice />
          {/* Remounted on each screen: short page transition, then the blocks in cascade. */}
          <Stagger key={pathname}>
            <Outlet />
          </Stagger>
          <TimerBar hidden={pathname === '/cours'} />
          <PracticeRatingHost />
        </div>
      </main>
      <BottomBar pathname={pathname} items={items} />
      <AppearancePanelHost />
      <SearchHost />
      <Toaster />
    </div>
  );
}
