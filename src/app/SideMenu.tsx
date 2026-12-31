import { useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type PointerEvent } from 'react';
import { Link } from 'react-router';
import { motion, useReducedMotion } from 'framer-motion';
import { ChevronDown, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { SyncIndicator } from '../features/account/SyncIndicator';
import { useSyncView } from '../features/account/autoSync';
import { indicatorView } from '../features/account/syncStatusText';
import { SidebarSearch } from '../features/search/SearchTriggers';
import { AppearanceButton } from '../ui/Appearance';
import { pillSpring } from '../ui/motion';
import { motionTokens } from '../ui/tokens';
import { LogoMark } from './LogoMark';
import { isGroupOpen, useMenuStore } from './menuState';
import { closedEntries, groupOf, isNavActive, SETTINGS_ITEM, type NavEntry, type NavGroup, type NavItem } from './navigation';

/** Delay before the name of an icon shows under the pointer (at once on keyboard focus). */
const TIP_DELAY_MS = 400;
const slide = { duration: motionTokens.base, ease: motionTokens.easeOut } as const;
const SOON = 'Bientôt';

type Tip = { label: string; top: number };
type TipHandlers = {
  onPointerEnter: (event: PointerEvent<HTMLElement>) => void;
  onPointerLeave: () => void;
  onFocus: (event: FocusEvent<HTMLElement>) => void;
  onBlur: () => void;
};

/** Name of a folded icon, beside it: the panel cuts what sticks out, so the label lives next to the panel. */
function useTip() {
  const [tip, setTip] = useState<Tip | null>(null);
  const timer = useRef<number>();
  const hide = () => {
    window.clearTimeout(timer.current);
    setTip(null);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const show = (label: string, element: HTMLElement) => {
    const frame = element.closest('aside')!.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    setTip({ label, top: box.top - frame.top + box.height / 2 });
  };
  const handlers = (label: string): TipHandlers => ({
    onPointerEnter: (event) => {
      if (event.pointerType !== 'mouse') return;
      const element = event.currentTarget;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => show(label, element), TIP_DELAY_MS);
    },
    onPointerLeave: hide,
    onFocus: (event) => {
      if (event.currentTarget.matches(':focus-visible')) show(label, event.currentTarget);
    },
    onBlur: hide,
  });
  return { tip, hide, handlers };
}

const rowText = (active: boolean) =>
  active ? 'font-semibold text-primary' : 'font-medium text-muted hover:bg-surface-sunken/70 hover:text-text';

function Pill() {
  return (
    <motion.span
      layoutId="sidebar-pill"
      className="nav-pill absolute inset-0 rounded-control border border-primary/15 bg-primary-soft"
      transition={pillSpring}
    />
  );
}

type RowProps = { item: NavItem; pathname: string; open: boolean; onChoose: () => void; tips: (label: string) => TipHandlers; note?: string };

/** One entry of the first level. Folded or not, the center of its icon does not move: 36 px from the edge. */
function Row({ item, pathname, open, onChoose, tips, note }: RowProps) {
  const active = isNavActive(item, pathname);
  const Icon = item.icon;
  const name = note ? `${item.label}, ${note}` : item.label;
  return (
    <div className="flex h-12 items-center">
      <Link
        to={item.to}
        onClick={onChoose}
        aria-current={active ? 'page' : undefined}
        aria-label={open && !note ? undefined : name}
        className={`nav-fill relative flex items-center rounded-control text-sm transition-colors ${open ? 'h-10 w-full' : 'h-12 w-12'} ${rowText(active)}`}
        {...(open ? {} : tips(item.label))}
      >
        {active && <Pill />}
        <span className="relative flex w-12 shrink-0 justify-center">
          <Icon size={open ? 18 : 20} aria-hidden="true" />
          {note && <span className="absolute -top-1 right-2 h-2 w-2 rounded-full bg-warning ring-2 ring-surface" aria-hidden="true" />}
        </span>
        {open && <span className="menu-label relative truncate">{item.label}</span>}
      </Link>
    </div>
  );
}

function SubRow({ item, pathname, onChoose }: { item: NavItem; pathname: string; onChoose: () => void }) {
  const active = isNavActive(item, pathname);
  const Icon = item.icon;
  return (
    <li>
      <Link
        to={item.to}
        onClick={onChoose}
        aria-current={active ? 'page' : undefined}
        className={`nav-fill relative flex h-9 items-center gap-2.5 rounded-control px-2.5 text-sm transition-colors ${rowText(active)}`}
      >
        {active && <Pill />}
        <Icon size={16} aria-hidden="true" className="relative shrink-0" />
        <span className="relative min-w-0 flex-1 truncate">{item.label}</span>
        {item.soon && <span className="relative shrink-0 text-[0.6875rem] font-medium text-muted">{SOON}</span>}
      </Link>
    </li>
  );
}

function Group({ group, pathname, onChoose, animate }: { group: NavGroup; pathname: string; onChoose: () => void; animate: boolean }) {
  const expanded = useMenuStore((state) => isGroupOpen(state, group.id));
  const toggle = useMenuStore((state) => state.toggleGroup);
  const holdsPage = group.items.some((item) => isNavActive(item, pathname));
  const listId = `menu-${group.id}`;
  const Icon = group.icon;
  return (
    <>
      <div className="flex h-12 items-center">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          onClick={() => toggle(group.id)}
          className={`nav-fill relative flex h-10 w-full items-center rounded-control pr-3 text-left text-sm transition-colors ${
            holdsPage && !expanded ? 'font-semibold text-primary hover:bg-surface-sunken/70' : 'font-medium text-muted hover:bg-surface-sunken/70 hover:text-text'
          }`}
        >
          <span className="flex w-12 shrink-0 justify-center">
            <Icon size={18} aria-hidden="true" />
          </span>
          <span className="menu-label min-w-0 flex-1 truncate">{group.label}</span>
          {holdsPage && !expanded && (
            <>
              <span className="mr-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
              <span className="sr-only">, page actuelle</span>
            </>
          )}
          <ChevronDown
            size={16}
            aria-hidden="true"
            className={`shrink-0 transition-transform duration-[250ms] ease-out motion-reduce:transition-none ${expanded ? 'rotate-180' : ''}`}
          />
        </button>
      </div>
      {expanded && (
        <motion.ul
          id={listId}
          aria-label={group.label}
          className="relative mb-1.5 flex flex-col gap-0.5 pl-[30px] before:absolute before:inset-y-1 before:left-6 before:w-px before:bg-border"
          // The negative margins leave room for the focus ring.
          initial={animate ? { opacity: 0, y: -4, clipPath: 'inset(-4px -4px 100% -4px)' } : false}
          animate={{ opacity: 1, y: 0, clipPath: 'inset(-4px -4px -4px -4px)' }}
          transition={slide}
        >
          {group.items.map((item) => (
            <SubRow key={item.to} item={item} pathname={pathname} onChoose={onChoose} />
          ))}
        </motion.ul>
      )}
    </>
  );
}

type Props = {
  entries: NavEntry[];
  pathname: string;
  open: boolean;
  /** Under 1024 px the open menu lies over the page, behind a veil. */
  overlay: boolean;
  onToggle: () => void;
  /** An entry was chosen: the menu over the page closes. */
  onChoose: () => void;
};

/**
 * Menu of a computer (V4): a floating panel, folded into icons or open with the names. The panel always has its open
 * width: `clip-path` uncovers it (index.css), and its frame and shadows follow, so nothing is laid out again.
 */
export function SideMenu({ entries, pathname, open, overlay, onToggle, onChoose }: Props) {
  const reduce = useReducedMotion();
  const reveal = useMenuStore((state) => state.reveal);
  const { tip, hide, handlers } = useTip();
  const syncToCheck = indicatorView(useSyncView())?.tone === 'warning';
  const listRef = useRef<HTMLDivElement>(null);
  // Nothing plays on the first display: the menu shows at once in the state it had.
  const [first] = useState(open);
  const [moved, setMoved] = useState(false);
  if (!moved && open !== first) setMoved(true);
  const [settled, setSettled] = useState(false);
  useEffect(() => setSettled(true), []);

  // The entry of the current page is always visible (without saving it).
  const currentGroup = groupOf(pathname)?.id;
  useLayoutEffect(() => {
    if (currentGroup) reveal(currentGroup);
  }, [currentGroup, pathname, reveal]);

  // In a low window the list scrolls inside the panel: the current entry comes into view.
  useLayoutEffect(() => {
    const list = listRef.current;
    const current = list?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!list || !current) return;
    const frame = list.getBoundingClientRect();
    const box = current.getBoundingClientRect();
    if (box.top < frame.top) list.scrollTop += box.top - frame.top - 8;
    else if (box.bottom > frame.bottom) list.scrollTop += box.bottom - frame.bottom + 8;
  }, [pathname, open]);

  const animateGroups = settled && !reduce;
  const ToggleIcon = open ? ChevronsLeft : ChevronsRight;
  const toggleLabel = open ? 'Réduire le menu' : 'Ouvrir le menu';

  return (
    <aside
      aria-label="Menu"
      data-open={open}
      data-moved={moved}
      className={`side-menu opening-fade sticky top-3 z-30 ml-3 hidden h-[calc(100dvh-24px)] w-[72px] shrink-0 self-start md:block ${open && !overlay ? 'lg:w-[248px]' : ''}`}
    >
      {overlay && open && <div className="fixed inset-0 bg-scrim/45" data-testid="menu-veil" onClick={onToggle} aria-hidden="true" />}
      <div className="menu-shadow menu-shadow-closed w-[72px]" aria-hidden="true" />
      <div className="menu-shadow menu-shadow-open w-[248px]" aria-hidden="true" />
      <motion.div layoutRoot className="menu-panel absolute inset-y-0 left-0 w-[248px] rounded-[1.5rem] bg-surface">
        <nav aria-label="Navigation principale" className="flex h-full flex-col">
          <div className="relative h-14 shrink-0">
            {open && (
              <Link to="/" onClick={onChoose} className="menu-label absolute left-[18px] top-2.5 flex items-center gap-3 rounded-control pr-2">
                <LogoMark />
                <span className="text-[0.95rem] font-bold tracking-tight text-brand">Dashboard</span>
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                hide();
                onToggle();
              }}
              aria-expanded={open}
              aria-label={toggleLabel}
              aria-keyshortcuts="Control+B"
              title={open ? 'Réduire (Ctrl B)' : undefined}
              className={`absolute flex items-center justify-center rounded-control text-muted transition-colors after:absolute after:-inset-1 hover:bg-surface-sunken hover:text-text ${
                open ? 'right-3 top-2.5 h-9 w-9' : 'left-3 top-1 h-12 w-12'
              }`}
              {...(open ? {} : handlers('Ouvrir le menu'))}
            >
              <ToggleIcon key={toggleLabel} size={open ? 18 : 20} aria-hidden="true" className="menu-label" />
            </button>
          </div>

          <motion.div ref={listRef} layoutScroll className="menu-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden pl-3 pr-1">
            <ul>
              {open
                ? entries.map((entry) => (
                    <motion.li key={entry.kind === 'item' ? entry.item.to : entry.group.id} layout={animateGroups ? 'position' : false} transition={slide}>
                      {entry.kind === 'item' ? (
                        <Row item={entry.item} pathname={pathname} open onChoose={onChoose} tips={handlers} />
                      ) : (
                        <Group group={entry.group} pathname={pathname} onChoose={onChoose} animate={animateGroups} />
                      )}
                    </motion.li>
                  ))
                : closedEntries.map((item) => (
                    <li key={item.to}>
                      <Row item={item} pathname={pathname} open={false} onChoose={onChoose} tips={handlers} />
                    </li>
                  ))}
            </ul>
          </motion.div>

          <div className="shrink-0 px-3 pb-3">
            {open && (
              <div className="menu-label mb-1 flex flex-col border-t border-border pt-2">
                <SidebarSearch />
                <SyncIndicator className="ml-0.5 self-start" />
                <AppearanceButton withLabel className="h-11 w-full gap-[15px] px-[15px]" />
              </div>
            )}
            <Row
              item={SETTINGS_ITEM}
              pathname={pathname}
              open={open}
              onChoose={onChoose}
              tips={handlers}
              note={!open && syncToCheck ? 'synchronisation à vérifier' : undefined}
            />
          </div>
        </nav>
      </motion.div>
      {/* The outline: a fixed left side, and a right side that follows the edge of the panel. */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-10 rounded-l-[1.5rem] border-y border-l border-border" aria-hidden="true" />
      <div className="menu-edge-line pointer-events-none absolute inset-y-0 left-10 w-[176px] border-y border-border" aria-hidden="true" />
      <div className="menu-edge pointer-events-none absolute inset-y-0 left-0 w-[72px]" aria-hidden="true">
        <div className="absolute inset-y-0 right-0 w-8 rounded-r-[1.5rem] border-y border-r border-border" />
      </div>
      {tip && !open && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-[80px] -translate-y-1/2 whitespace-nowrap rounded-[0.6rem] border border-border bg-surface-raised px-2.5 py-1.5 text-caption font-semibold text-text shadow-pop"
          style={{ top: tip.top }}
        >
          {tip.label}
        </span>
      )}
    </aside>
  );
}
