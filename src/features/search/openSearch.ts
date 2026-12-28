// Opens the search from any screen. A plain function rather than a state: the panel and its field must exist, and
// the field take the focus, inside the tap itself (an iPhone shows its keyboard only then).
import type { SearchFilter } from './search';

type Opener = (filter: SearchFilter, from: HTMLElement | null) => void;

let opener: Opener | null = null;

/** Called by the one `SearchHost` of the shell; returns the cleanup. */
export function registerSearch(next: Opener): () => void {
  opener = next;
  return () => {
    if (opener === next) opener = null;
  };
}

/** `from`: the button pressed, which gets the focus back when the search closes. */
export function openSearch(filter: SearchFilter, from: HTMLElement | null): void {
  opener?.(filter, from);
}

/** « ⌘K » on an Apple keyboard, « Ctrl K » elsewhere. */
export function shortcutLabel(): string {
  return typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform) ? '⌘K' : 'Ctrl K';
}
