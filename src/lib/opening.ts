// Steps of the opening animation (V4), shared by the layer that plays it, the banner it becomes and the menu.
import { create } from 'zustand';

/** `hold`: the greeting alone; `shrink`: it becomes the banner; `leave`: plain fade (skipped, or nothing to land on). */
export type OpeningPhase = 'hold' | 'shrink' | 'leave' | 'done';

export const HOLD_MS = 1750;
export const SHRINK_MS = 1250;
export const SKIP_MS = 200;
export const FALLBACK_MS = 300;
/** Whatever happens, the layer is gone after this long. */
export const LIMIT_MS = 4000;

type Opening = { phase: OpeningPhase; leaveMs: number; go: (phase: OpeningPhase, leaveMs?: number) => void };

const root = () => (typeof document === 'undefined' ? undefined : document.documentElement);

export const useOpening = create<Opening>((set, get) => ({
  phase: 'done',
  leaveMs: SKIP_MS,
  go: (phase, leaveMs = SKIP_MS) => {
    // Once over, only a new opening of the app can play it again.
    if (get().phase === 'done') return;
    if (phase === 'done') root()?.removeAttribute('data-opening');
    else root()?.setAttribute('data-opening', phase);
    set({ phase, leaveMs });
  },
}));

export function startOpening(): void {
  useOpening.setState({ phase: 'hold' });
  root()?.setAttribute('data-opening', 'hold');
  setTimeout(() => useOpening.getState().go('done'), LIMIT_MS);
}

// Decided by the script of index.html (openingConfig.ts), before the first paint.
if (root()?.dataset.opening === 'hold') startOpening();
