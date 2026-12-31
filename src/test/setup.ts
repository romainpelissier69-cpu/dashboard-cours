import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Node >= 25 ships its own (file-less, unusable) `localStorage` global, which hides jsdom's.
// Restore jsdom's Storage so the persisted store behaves like in a browser.
const jsdomStorage = (globalThis as { jsdom?: { window: Window } }).jsdom?.window.localStorage;
if (jsdomStorage && globalThis.localStorage !== jsdomStorage) {
  Object.defineProperty(globalThis, 'localStorage', { value: jsdomStorage, configurable: true, writable: true });
}

// Recent Node versions (26) refuse jsdom's AbortSignal in `new Request(…)`, which react-router does on each
// navigation of a data router. The signal is dropped in that case only: no test depends on it.
const NativeRequest = globalThis.Request;
try {
  new NativeRequest('http://localhost/', { signal: new AbortController().signal });
} catch {
  globalThis.Request = class extends NativeRequest {
    constructor(input: RequestInfo | URL, init: RequestInit = {}) {
      const { signal: _signal, ...rest } = init;
      void _signal;
      super(input, rest);
    }
  };
}

afterEach(() => {
  cleanup();
});
