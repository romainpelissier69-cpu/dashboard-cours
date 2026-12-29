import { Check, Moon, Palette, Sun } from 'lucide-react';
import { motion } from 'framer-motion';
import { useRef } from 'react';
import { create } from 'zustand';
import { FloatingPanel, type Point } from './FloatingPanel';
import { brandStops, COLOR_FAMILIES, familyOf, paletteScheme, palettes } from './tokens';
import { useThemeStore } from './useTheme';

// Appearance: a color and a light/dark mode chosen by hand, kept per device outside the data store. The quick
// panel opens from the navigation and from the full-screen reader; Paramètres shows the same controls.

const spring = { type: 'spring', stiffness: 420, damping: 30 } as const;

/** Light/dark switch: the knob slides while the sun turns into a moon (framer-motion, so the color fade of a palette change does not cancel it). */
function ModeSwitch() {
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);
  const dark = paletteScheme(theme) === 'dark';
  const track = useRef<HTMLSpanElement>(null);
  const toggle = () => {
    // Named only on the switch being used: two elements with one name would cancel the cross-fade.
    for (const other of document.querySelectorAll<HTMLElement>('[data-mode-track]')) other.style.removeProperty('view-transition-name');
    track.current?.style.setProperty('view-transition-name', 'mode-switch');
    setTheme(familyOf(theme)[dark ? 'light' : 'dark']);
  };
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Mode sombre"
      onClick={toggle}
      className="fx-press flex min-h-[48px] w-full items-center justify-between gap-3 rounded-control bg-surface-sunken px-3 text-sm font-semibold text-text"
    >
      <span>{dark ? 'Mode sombre' : 'Mode clair'}</span>
      <span ref={track} data-mode-track aria-hidden="true" className="flex h-9 w-16 shrink-0 items-center rounded-full bg-primary/25 px-1">
        <motion.span
          className="relative flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground"
          initial={false}
          animate={{ x: dark ? 28 : 0 }}
          transition={spring}
        >
          <motion.span className="absolute" initial={false} animate={{ rotate: dark ? 90 : 0, scale: dark ? 0.3 : 1, opacity: dark ? 0 : 1 }} transition={spring}>
            <Sun size={16} />
          </motion.span>
          <motion.span className="absolute" initial={false} animate={{ rotate: dark ? 0 : -90, scale: dark ? 1 : 0.3, opacity: dark ? 1 : 0 }} transition={spring}>
            <Moon size={16} />
          </motion.span>
        </motion.span>
      </span>
    </button>
  );
}

/** One round swatch per color, painted as it looks in the current mode. */
function ColorSwatches({ compact }: { compact: boolean }) {
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);
  const scheme = paletteScheme(theme);
  return (
    <div role="group" aria-label="Couleur" className={`grid grid-cols-4 gap-1 ${compact ? '' : 'sm:grid-cols-6'}`}>
      {COLOR_FAMILIES.map((family) => {
        const id = family[scheme];
        const active = theme === id;
        const [a, b, c] = brandStops[id];
        return (
          <button
            key={family.label}
            type="button"
            aria-pressed={active}
            onClick={() => {
              for (const track of document.querySelectorAll<HTMLElement>('[data-mode-track]')) track.style.removeProperty('view-transition-name');
              setTheme(id);
            }}
            className="fx-press flex min-h-[72px] flex-col items-center gap-1 rounded-control px-0.5 py-1.5 hover:bg-surface-sunken"
          >
            {/* The ring and the gradient are on two elements: a gradient under a border leaves a seam. */}
            <span className={`flex h-11 w-11 items-center justify-center rounded-full border-2 ${active ? 'border-primary' : 'border-transparent'}`}>
              <span
                aria-hidden="true"
                className="flex h-8 w-8 items-center justify-center rounded-full"
                style={{ background: `linear-gradient(120deg, ${a} 0%, ${b} 55%, ${c} 100%)`, color: palettes[id]['primary-foreground'] }}
              >
                {active && <Check size={16} strokeWidth={3} />}
              </span>
            </span>
            <span className={`text-center text-caption font-semibold leading-tight ${active ? 'text-primary' : 'text-muted'}`}>{family.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function AppearanceControls({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <ModeSwitch />
      <ColorSwatches compact={compact} />
    </div>
  );
}

/** Controls of Paramètres → Apparence: every change shows at once on the whole app. */
export function AppearanceSettings() {
  return <AppearanceControls />;
}

// The quick panel lives in its own tiny store, so it survives the phone's « Plus » sheet that opened it.
type PanelState = { anchor: Point | null; closedAt: number; open: (anchor: Point) => void; close: () => void };

const useAppearancePanel = create<PanelState>((set, get) => ({
  anchor: null,
  closedAt: 0,
  // A press on the button while the panel is open first closes it (outside press): do not reopen it at once.
  open: (anchor) => {
    if (Date.now() - get().closedAt > 300) set({ anchor });
  },
  close: () => set({ anchor: null, closedAt: Date.now() }),
}));

/** Opens the quick panel next to an element (used by the phone's « Plus » sheet). */
function openAppearancePanel(element: HTMLElement): void {
  const rect = element.getBoundingClientRect();
  useAppearancePanel.getState().open({ x: rect.left, y: rect.bottom + 6 });
}

/** Quick panel: the same controls, rendered once by the shell (Layout) and the full-screen reader. */
export function AppearancePanelHost() {
  const anchor = useAppearancePanel((s) => s.anchor);
  const close = useAppearancePanel((s) => s.close);
  if (!anchor) return null;
  return (
    <FloatingPanel anchor={anchor} title="Apparence" onClose={close} width={340}>
      <AppearanceControls compact />
    </FloatingPanel>
  );
}

type ButtonProps = { className?: string; withLabel?: boolean; onOpen?: () => void };

/** « Apparence » button of the navigation (palette icon): opens the quick panel. */
export function AppearanceButton({ className = '', withLabel = false, onOpen }: ButtonProps) {
  const opened = useAppearancePanel((s) => s.anchor !== null);
  return (
    <button
      type="button"
      onClick={(event) => {
        openAppearancePanel(event.currentTarget);
        onOpen?.();
      }}
      aria-haspopup="dialog"
      aria-expanded={opened}
      aria-label={withLabel ? undefined : 'Apparence'}
      title="Apparence : couleur, clair ou sombre"
      className={`fx-press inline-flex items-center gap-2.5 rounded-control text-sm font-medium text-muted hover:bg-surface-sunken hover:text-text ${className}`}
    >
      <Palette size={18} aria-hidden="true" />
      {withLabel && <span>Apparence</span>}
    </button>
  );
}
