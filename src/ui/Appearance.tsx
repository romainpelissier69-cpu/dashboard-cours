import { Check, Palette } from 'lucide-react';
import { create } from 'zustand';
import { STYLE_IDS, STYLES_BY_SCHEME, type LookStyle, type Theme } from '../lib/theme';
import { FloatingPanel, type Point } from './FloatingPanel';
import { brandStops, PALETTE_IDS, paletteMeta, palettes } from './tokens';
import { useThemeStore } from './useTheme';

// Appearance (P2-M26): a palette (colors) and a style (surfaces), chosen by hand, kept per device outside the
// data store. The quick panel opens from the navigation and from the full-screen reader; Paramètres shows a
// larger version with previews.

const STYLE_TEXT: Record<LookStyle, { label: string; description: string }> = {
  standard: { label: 'Standard', description: 'Cartes pleines avec un reflet léger : le rendu de toujours.' },
  verre: { label: 'Verre', description: 'Surfaces translucides sur un fond de couleur flou, façon iPhone.' },
  papier: { label: 'Papier', description: 'Feuilles sur papier crème, surligneur et coches au stylo.' },
};

/** Why a style cannot be chosen with the current palette (« Papier » on a dark palette). */
const PAPER_NEEDS_LIGHT = 'Seulement avec une palette claire.';

/** Palettes drawn for the « Verre » style (image 3 of the mock-ups). */
const GLASS_FIRST: readonly Theme[] = ['glace', 'glace-nuit'];

const GROUPS: { title: string; scheme: 'dark' | 'light' }[] = [
  { title: 'Sombres', scheme: 'dark' },
  { title: 'Claires', scheme: 'light' },
];

function gradientOf(id: Theme): string {
  const [a, b, c] = brandStops[id];
  return `linear-gradient(120deg, ${a} 0%, ${b} 55%, ${c} 100%)`;
}

/** Small preview of a palette, painted with its own colors: page, card, title, text and brand gradient. */
export function PalettePreview({ id, compact = false }: { id: Theme; compact?: boolean }) {
  const colors = palettes[id];
  return (
    <span
      aria-hidden="true"
      className={`relative block overflow-hidden rounded-[0.7rem] border ${compact ? 'h-11' : 'h-[4.5rem]'}`}
      style={{ backgroundColor: colors.background, borderColor: colors.border }}
    >
      <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: gradientOf(id) }} />
      <span
        className={`absolute rounded-[0.45rem] border ${compact ? 'inset-x-1.5 bottom-1.5 top-3 px-1.5 py-1' : 'inset-x-2.5 bottom-2.5 top-4 px-2 py-1.5'}`}
        style={{ backgroundColor: colors.surface, borderColor: colors.border }}
      >
        <span className="block h-1.5 w-3/5 rounded-full" style={{ backgroundColor: colors.brand }} />
        {!compact && <span className="mt-1 block h-1 w-4/5 rounded-full" style={{ backgroundColor: colors.muted }} />}
        <span className={`absolute flex gap-1 ${compact ? 'bottom-1 right-1.5' : 'bottom-1.5 right-2'}`}>
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: colors.primary }} />
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: colors['accent-strong'] }} />
        </span>
      </span>
    </span>
  );
}

function PaletteGrid({ compact = false }: { compact?: boolean }) {
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);
  const style = useThemeStore((s) => s.style);
  const setStyle = useThemeStore((s) => s.setStyle);
  const choose = (id: Theme) => {
    setTheme(id);
    // « Glace liquide » palettes are made for the glass: picking one from « Standard » turns « Verre » on.
    if (GLASS_FIRST.includes(id) && style === 'standard') setStyle('verre');
  };
  return (
    <div className="flex flex-col gap-3">
      {GROUPS.map((group) => (
        <div key={group.scheme} role="group" aria-label={`Palettes ${group.title.toLowerCase()}`}>
          <p className="mb-1.5 text-overline uppercase text-muted">{group.title}</p>
          <div className={`grid gap-2 ${compact ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'}`}>
            {PALETTE_IDS.filter((id) => paletteMeta[id].scheme === group.scheme).map((id) => {
              const active = theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => choose(id)}
                  className={`fx-press group flex min-h-[44px] flex-col gap-1.5 rounded-control border p-1.5 text-left ${
                    active ? 'border-primary bg-primary-soft ring-2 ring-primary/40' : 'border-border hover:border-border-strong/60 hover:bg-surface-sunken'
                  }`}
                >
                  <PalettePreview id={id} compact={compact} />
                  <span className={`flex items-center gap-1 px-0.5 font-semibold leading-tight ${compact ? 'text-caption' : 'text-sm'} ${active ? 'text-primary' : 'text-text'}`}>
                    {active && <Check size={13} strokeWidth={3} className="shrink-0" aria-hidden="true" />}
                    <span className="min-w-0 break-words">{paletteMeta[id].label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function StyleChoice({ compact = false }: { compact?: boolean }) {
  const theme = useThemeStore((s) => s.theme);
  const style = useThemeStore((s) => s.style);
  const setStyle = useThemeStore((s) => s.setStyle);
  const offered = STYLES_BY_SCHEME[paletteMeta[theme].scheme];
  return (
    <div role="group" aria-label="Style des surfaces">
      <p className="mb-1.5 text-overline uppercase text-muted">Style</p>
      <div className={`grid gap-2 ${compact ? 'grid-cols-3' : 'sm:grid-cols-3'}`}>
        {STYLE_IDS.map((id) => {
          const available = offered.includes(id);
          const active = style === id;
          const { label, description } = STYLE_TEXT[id];
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              disabled={!available}
              aria-describedby={compact ? undefined : `style-${id}-text`}
              title={available ? description : `${label} : ${PAPER_NEEDS_LIGHT.toLowerCase()}`}
              onClick={() => setStyle(id)}
              className={`fx-press flex min-h-[44px] flex-col rounded-control border text-left disabled:cursor-not-allowed disabled:opacity-50 ${compact ? 'items-center justify-center px-1 py-2' : 'gap-1 p-3'} ${
                active ? 'border-primary bg-primary-soft text-primary ring-2 ring-primary/40' : 'border-border text-text enabled:hover:border-border-strong/60 enabled:hover:bg-surface-sunken'
              }`}
            >
              <span className="flex items-center gap-1.5 text-sm font-semibold">
                {active && <Check size={14} strokeWidth={3} aria-hidden="true" />}
                {label}
              </span>
              {!compact && (
                <span id={`style-${id}-text`} className="text-caption font-normal text-muted">
                  {available ? description : `${description} ${PAPER_NEEDS_LIGHT}`}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {compact && !offered.includes('papier') && <p className="mt-1.5 text-caption text-muted">Papier : {PAPER_NEEDS_LIGHT.toLowerCase()}</p>}
    </div>
  );
}

/** Palette grid and style choice of Paramètres → Apparence: every change shows at once on the whole app. */
export function AppearanceSettings() {
  return (
    <div className="flex flex-col gap-5">
      <PaletteGrid />
      <StyleChoice />
    </div>
  );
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

/** Quick panel: palettes and styles, rendered once by the shell (Layout) and the full-screen reader. */
export function AppearancePanelHost() {
  const anchor = useAppearancePanel((s) => s.anchor);
  const close = useAppearancePanel((s) => s.close);
  if (!anchor) return null;
  return (
    <FloatingPanel anchor={anchor} title="Apparence" onClose={close} width={340}>
      <div className="flex flex-col gap-4">
        <PaletteGrid compact />
        <StyleChoice compact />
      </div>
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
      title="Apparence : palette et style"
      className={`fx-press inline-flex items-center gap-2.5 rounded-control text-sm font-medium text-muted hover:bg-surface-sunken hover:text-text ${className}`}
    >
      <Palette size={18} aria-hidden="true" />
      {withLabel && <span>Apparence</span>}
    </button>
  );
}
