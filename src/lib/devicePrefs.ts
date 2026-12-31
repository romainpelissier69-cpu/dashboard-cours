// Two choices kept on this device only (V4), like the palette: the first name of the greeting and the opening
// animation. Their own localStorage keys, never in the store, the exports nor the synchronisation.
import { create } from 'zustand';

/** Absent: never asked. Empty: no name wanted. Moves into the data with M30. */
export const FIRST_NAME_KEY = 'dashboard-cours:prenom';
export const OPENING_KEY = 'dashboard-cours:ouverture';
export const FIRST_NAME_MAX = 30;

const OPENING_OFF = 'non';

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
  firstName: string | null;
  opening: boolean;
  setFirstName: (text: string) => void;
  setOpening: (on: boolean) => void;
};

export function readDevicePrefs(): Pick<DevicePrefs, 'firstName' | 'opening'> {
  const name = read(FIRST_NAME_KEY);
  return { firstName: name === null ? null : cleanFirstName(name), opening: read(OPENING_KEY) !== OPENING_OFF };
}

export const useDevicePrefs = create<DevicePrefs>((set) => ({
  ...readDevicePrefs(),
  setFirstName: (text) => {
    const firstName = cleanFirstName(text);
    write(FIRST_NAME_KEY, firstName);
    set({ firstName });
  },
  setOpening: (opening) => {
    write(OPENING_KEY, opening ? 'oui' : OPENING_OFF);
    set({ opening });
  },
}));
