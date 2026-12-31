// State of the side menu (V4): open or folded, and which groups are unfolded. It belongs to this device, like the
// palette: its own localStorage key, never in the store, the exports nor the synchronisation.
import { create } from 'zustand';
import type { NavGroupId } from './navigation';

export const MENU_KEY = 'dashboard-cours:menu';

export type MenuState = { open: boolean; groups: Record<NavGroupId, boolean> };

/** From this width on, a first visit gets the open menu. */
export const OPEN_FROM_WIDTH = 1280;

export function defaultMenuState(width: number): MenuState {
  return { open: width >= OPEN_FROM_WIDTH, groups: { cours: true, corps: false, vie: false } };
}

type Readable = Pick<Storage, 'getItem'>;
type Writable = Pick<Storage, 'setItem'>;

function deviceStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

const screenWidth = () => (typeof window === 'undefined' ? OPEN_FROM_WIDTH : window.innerWidth);

/** What was kept on this device; anything missing or unreadable takes its default value. */
export function readMenuState(width = screenWidth(), storage: Readable | undefined = deviceStorage()): MenuState {
  const fallback = defaultMenuState(width);
  try {
    const stored: unknown = JSON.parse(storage?.getItem(MENU_KEY) ?? 'null');
    if (typeof stored !== 'object' || stored === null) return fallback;
    const { open, groups } = stored as { open?: unknown; groups?: unknown };
    const known = (typeof groups === 'object' && groups !== null ? groups : {}) as Record<string, unknown>;
    const flag = (id: NavGroupId) => (typeof known[id] === 'boolean' ? (known[id] as boolean) : fallback.groups[id]);
    return {
      open: typeof open === 'boolean' ? open : fallback.open,
      groups: { cours: flag('cours'), corps: flag('corps'), vie: flag('vie') },
    };
  } catch {
    return fallback;
  }
}

export function writeMenuState({ open, groups }: MenuState, storage: Writable | undefined = deviceStorage()): void {
  try {
    storage?.setItem(MENU_KEY, JSON.stringify({ open, groups }));
  } catch {
    // Private browsing or full storage: the menu simply starts from its default next time.
  }
}

type MenuStore = MenuState & {
  /** Groups unfolded because the current page is in them: shown, never saved. */
  revealed: readonly NavGroupId[];
  setOpen: (open: boolean) => void;
  toggleGroup: (id: NavGroupId) => void;
  reveal: (id: NavGroupId) => void;
};

export const isGroupOpen = (state: Pick<MenuStore, 'groups' | 'revealed'>, id: NavGroupId) => state.groups[id] || state.revealed.includes(id);

export const useMenuStore = create<MenuStore>((set, get) => ({
  ...readMenuState(),
  revealed: [],
  setOpen: (open) => {
    set({ open });
    writeMenuState(get());
  },
  toggleGroup: (id) => {
    const state = get();
    set({ groups: { ...state.groups, [id]: !isGroupOpen(state, id) }, revealed: state.revealed.filter((other) => other !== id) });
    writeMenuState(get());
  },
  reveal: (id) => {
    if (!isGroupOpen(get(), id)) set({ revealed: [...get().revealed, id] });
  },
}));
