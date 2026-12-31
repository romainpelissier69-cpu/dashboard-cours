import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import { MoreHorizontal, X } from 'lucide-react';
import { AppearanceButton } from '../ui/Appearance';
import { pillSpring } from '../ui/motion';
import { motionTokens } from '../ui/tokens';
import { useDismiss } from '../ui/useDismiss';
import { bottomBarEntries, isNavActive, SETTINGS_ITEM, type NavEntry, type NavItem } from './navigation';

/** How far down the sheet has to be dragged to close. */
const CLOSE_DRAG_PX = 80;

const sheetRow = 'flex min-h-[48px] w-full items-center gap-3 rounded-control px-3 py-1.5 text-left text-sm font-semibold';

function SheetLink({ item, pathname, onClose }: { item: NavItem; pathname: string; onClose: () => void }) {
  const Icon = item.icon;
  const active = isNavActive(item, pathname);
  return (
    <Link
      to={item.to}
      onClick={onClose}
      aria-current={active ? 'page' : undefined}
      className={`${sheetRow} ${active ? 'bg-primary-soft text-primary' : 'text-text hover:bg-surface-sunken'}`}
    >
      <Icon size={18} aria-hidden="true" className={`shrink-0 ${active ? '' : 'text-primary'}`} />
      <span className="min-w-0 leading-tight">
        <span className="block">{item.label}</span>
        {item.soon && <span className="mt-0.5 block text-[0.6875rem] font-medium text-muted">Bientôt</span>}
      </span>
    </Link>
  );
}

function MoreSheet({ pathname, entries, onClose }: { pathname: string; entries: NavEntry[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useDragControls();
  useDismiss(ref, onClose);
  /** Tab stays inside the sheet. */
  const trap = (event: KeyboardEvent) => {
    if (event.key !== 'Tab') return;
    const items = [...(ref.current?.querySelectorAll<HTMLElement>('a[href], button') ?? [])];
    const edge = event.shiftKey ? items[0] : items.at(-1);
    if (document.activeElement !== edge) return;
    event.preventDefault();
    (event.shiftKey ? items.at(-1) : items[0])?.focus();
  };
  return (
    <motion.div
      className="fixed inset-0 z-40 bg-scrim/45 md:hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <motion.div
        ref={ref}
        id="nav-plus"
        role="dialog"
        aria-modal="true"
        aria-label="Plus"
        onKeyDown={trap}
        className="absolute inset-x-0 bottom-0 flex max-h-[80dvh] flex-col rounded-t-[1.5rem] border-t border-border bg-surface-raised shadow-pop"
        drag="y"
        dragControls={drag}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.9 }}
        onDragEnd={(_event, info) => {
          if (info.offset.y > CLOSE_DRAG_PX) onClose();
        }}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ duration: 0.3, ease: motionTokens.easeOut }}
      >
        {/* The sheet is dragged by its top only: below, the finger scrolls the list. */}
        <div className="shrink-0 cursor-grab touch-none pb-1 pl-6 pr-4 pt-2" onPointerDown={(event) => drag.start(event)}>
          <span className="mx-auto block h-1 w-9 rounded-full bg-border-strong/60" aria-hidden="true" />
          <div className="flex items-center justify-between">
            <p className="text-heading text-brand" aria-hidden="true">
              Menu
            </p>
            <button
              type="button"
              onClick={onClose}
              onPointerDown={(event) => event.stopPropagation()}
              aria-label="Fermer"
              className="fx-press -mr-2 flex h-11 w-11 items-center justify-center rounded-control text-muted hover:bg-surface-sunken hover:text-text"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3">
          {entries.map(
            (entry) =>
              entry.kind === 'group' && (
                <section key={entry.group.id} aria-labelledby={`plus-${entry.group.id}`} className="mb-3">
                  <h2 id={`plus-${entry.group.id}`} className="mb-1 px-3 text-overline uppercase text-muted">
                    {entry.group.label}
                  </h2>
                  <ul className="grid grid-cols-2 gap-x-1">
                    {entry.group.items.map((item) => (
                      <li key={item.to} className="min-w-0">
                        <SheetLink item={item} pathname={pathname} onClose={onClose} />
                      </li>
                    ))}
                  </ul>
                </section>
              ),
          )}
        </div>
        <div
          className="grid shrink-0 grid-cols-2 gap-x-1 border-t border-border px-3 pt-2"
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 0.5rem)' }}
        >
          <AppearanceButton withLabel onOpen={onClose} className="min-h-[48px] w-full gap-3 px-3 font-semibold text-text" />
          <SheetLink item={SETTINGS_ITEM} pathname={pathname} onClose={onClose} />
        </div>
      </motion.div>
    </motion.div>
  );
}

/** Navigation bar of a phone: the entries of every day, and the whole menu under « Plus ». */
export function BottomBar({ pathname, entries }: { pathname: string; entries: NavEntry[] }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const closeMore = useCallback(() => setMoreOpen(false), []);
  const inBar = bottomBarEntries.some((item) => isNavActive(item, pathname));
  const all = [...entries.flatMap((entry) => (entry.kind === 'item' ? [entry.item] : entry.group.items)), SETTINGS_ITEM];
  const moreActive = !inBar && all.some((item) => isNavActive(item, pathname));
  const cell =
    'flex min-h-[56px] w-full flex-col items-center justify-center gap-1 text-[0.6875rem] font-semibold tracking-[-0.01em]';
  return (
    <>
      <nav
        aria-label="Navigation rapide"
        className="opening-fade fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface md:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <ul className="mx-auto flex max-w-lg px-1">
          {bottomBarEntries.map((item) => {
            const active = isNavActive(item, pathname);
            const Icon = item.icon;
            return (
              <li key={item.to} className="flex-auto">
                <Link to={item.to} aria-current={active ? 'page' : undefined} className={`${cell} ${active ? 'text-primary' : 'text-muted'}`}>
                  <span className="relative flex h-7 w-12 items-center justify-center">
                    {active && (
                      <motion.span layoutId="tab-pill" className="nav-pill absolute inset-0 rounded-full bg-primary-soft" transition={pillSpring} />
                    )}
                    <Icon size={19} aria-hidden="true" className="nav-pill-icon relative" />
                  </span>
                  <span className="whitespace-nowrap">{item.label}</span>
                </Link>
              </li>
            );
          })}
          <li className="flex-auto">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              onClick={(event) => {
                // Safari does not focus a button that is tapped: the sheet gives the focus back to what had it.
                event.currentTarget.focus();
                setMoreOpen(true);
              }}
              className={`${cell} ${moreActive || moreOpen ? 'text-primary' : 'text-muted'}`}
            >
              <span className="relative flex h-7 w-12 items-center justify-center">
                {moreActive && (
                  <motion.span layoutId="tab-pill" className="nav-pill absolute inset-0 rounded-full bg-primary-soft" transition={pillSpring} />
                )}
                <MoreHorizontal size={19} aria-hidden="true" className="relative" />
              </span>
              Plus
            </button>
          </li>
        </ul>
      </nav>
      <AnimatePresence>{moreOpen && <MoreSheet key="plus" pathname={pathname} entries={entries} onClose={closeMore} />}</AnimatePresence>
    </>
  );
}

const FADE = '16px';

/** Row of tabs of the course area on a phone: the menu of « Focus cours », which the bottom bar has no room for. */
export function CourseTabs({ pathname, tabs }: { pathname: string; tabs: NavItem[] }) {
  const ref = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const measure = useCallback(() => {
    const row = ref.current;
    if (!row) return;
    const left = row.scrollLeft > 2;
    const right = row.scrollLeft + row.clientWidth < row.scrollWidth - 2;
    setEdges((now) => (now.left === left && now.right === right ? now : { left, right }));
  }, []);
  useEffect(() => {
    const row = ref.current;
    const current = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (row && current) row.scrollLeft = current.offsetLeft - (row.clientWidth - current.offsetWidth) / 2;
    measure();
  }, [pathname, measure]);
  useEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);
  const mask = `linear-gradient(to right, transparent 0, black ${edges.left ? FADE : '0px'}, black calc(100% - ${edges.right ? FADE : '0px'}), transparent 100%)`;
  return (
    <nav aria-label="Cours" className="-mx-4 mb-4 md:hidden">
      <ul
        ref={ref}
        onScroll={measure}
        className="course-tabs relative flex gap-1.5 overflow-x-auto px-4"
        style={edges.left || edges.right ? { maskImage: mask, WebkitMaskImage: mask } : undefined}
      >
        {tabs.map((item) => {
          const active = isNavActive(item, pathname);
          return (
            <li key={item.to} className="shrink-0">
              <Link
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`flex h-11 items-center rounded-full border px-4 text-sm font-semibold ${
                  active ? 'border-primary/15 bg-primary-soft text-primary' : 'border-border bg-surface text-muted'
                }`}
              >
                {item.shortLabel ?? item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
