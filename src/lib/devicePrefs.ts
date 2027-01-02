// Choices kept on this device only (V4), like the palette: the opening animation, « Non merci » to the first name,
// a day left empty. Their own localStorage keys, never in the store, the exports nor the synchronisation.
import { create } from 'zustand';
import { FIRST_NAME_KEY, LEFT_EMPTY_KEY, NO_NAME_KEY, OPENING_KEY, OPENING_OFF } from './deviceKeys';

export { FIRST_NAME_KEY, NO_NAME_KEY, OPENING_KEY };
export const FIRST_NAME_MAX = 30;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private browsing or full storage: the choice lasts until the app is closed.
  }
}

/** « Léa  Rose » typed with care or not: single spaces, 30 characters at most. */
export function cleanFirstName(text: string): string {
  return text.trim().replace(/\s+/g, ' ').slice(0, FIRST_NAME_MAX).trim();
}

type DevicePrefs = {
  /** « Non merci »: the first name is not asked for again. */
  noName: boolean;
  /** The last day left empty on purpose (P2-M30). */
  leftEmpty: string | null;
  opening: boolean;
  refuseName: () => void;
  setLeftEmpty: (date: string) => void;
  setOpening: (on: boolean) => void;
};

export function readDevicePrefs(): Pick<DevicePrefs, 'noName' | 'leftEmpty' | 'opening'> {
  return { noName: read(NO_NAME_KEY) !== null, leftEmpty: read(LEFT_EMPTY_KEY), opening: read(OPENING_KEY) !== OPENING_OFF };
}

export const useDevicePrefs = create<DevicePrefs>((set) => ({
  ...readDevicePrefs(),
  refuseName: () => {
    write(NO_NAME_KEY, 'oui');
    set({ noName: true });
  },
  setLeftEmpty: (leftEmpty) => {
    write(LEFT_EMPTY_KEY, leftEmpty);
    set({ leftEmpty });
  },
  setOpening: (opening) => {
    write(OPENING_KEY, opening ? 'oui' : OPENING_OFF);
    set({ opening });
  },
}));

/** Takes over the first name of V4.0, kept on the device: returned once, then its key is gone. */
export function takeDeviceName(): string | null {
  const name = read(FIRST_NAME_KEY);
  if (name === null) return null;
  try {
    localStorage.removeItem(FIRST_NAME_KEY);
  } catch {
    // Nothing to keep clean then.
  }
  const clean = cleanFirstName(name);
  if (!clean) useDevicePrefs.getState().refuseName();
  return clean || null;
}
