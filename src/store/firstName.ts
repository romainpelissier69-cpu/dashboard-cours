// The first name of the greeting, in the data since P2-M30: it follows the account.
import { cleanFirstName, takeDeviceName, useDevicePrefs } from '../lib/devicePrefs';
import { useAppStore } from './useAppStore';

/** The name; empty when none is wanted; null when it was never asked for. */
export function useFirstName(): string | null {
  const name = useAppStore((s) => s.settings.firstName);
  const refused = useDevicePrefs((s) => s.noName);
  return name ?? (refused ? '' : null);
}

/** Typed letter by letter: not a step to undo. */
export function setFirstName(text: string): void {
  const firstName = cleanFirstName(text);
  useAppStore.getState().amend((data) => {
    const { firstName: _old, ...settings } = data.settings;
    void _old;
    return { ...data, settings: firstName ? { ...settings, firstName } : settings };
  });
}

/** Once, when the app starts: the name kept on this device by V4.0 goes into the data, unless there is one. */
export function adoptDeviceName(): void {
  const name = takeDeviceName();
  if (name && useAppStore.getState().settings.firstName === undefined) setFirstName(name);
}
