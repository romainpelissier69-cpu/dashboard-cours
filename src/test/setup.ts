import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Node >= 25 ships its own (file-less, unusable) `localStorage` global, which hides jsdom's.
// Restore jsdom's Storage so the persisted store behaves like in a browser.
const jsdomStorage = (globalThis as { jsdom?: { window: Window } }).jsdom?.window.localStorage;
if (jsdomStorage && globalThis.localStorage !== jsdomStorage) {
  Object.defineProperty(globalThis, 'localStorage', { value: jsdomStorage, configurable: true, writable: true });
}

afterEach(() => {
  cleanup();
});
