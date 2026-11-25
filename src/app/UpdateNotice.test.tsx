import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { UpdateNotice } from './UpdateNotice';

class FakeServiceWorkerContainer extends EventTarget {
  constructor(public controller: object | null) {
    super();
  }
}

function installContainer(controller: object | null): FakeServiceWorkerContainer {
  const container = new FakeServiceWorkerContainer(controller);
  Object.defineProperty(navigator, 'serviceWorker', { value: container, configurable: true });
  return container;
}

describe('UpdateNotice', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'serviceWorker');
  });

  it('announces a new version when the service worker is replaced', () => {
    const container = installContainer({});
    render(<UpdateNotice />);
    expect(screen.queryByText(/Nouvelle version disponible/)).not.toBeInTheDocument();
    act(() => {
      container.dispatchEvent(new Event('controllerchange'));
    });
    expect(screen.getByText(/Nouvelle version disponible/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Recharger' })).toBeInTheDocument();
  });

  it('asks the browser for a new version when the app opens and when it comes back to the foreground', async () => {
    const container = installContainer({});
    let checks = 0;
    Object.assign(container, {
      getRegistration: async () => ({ installing: null, waiting: null, update: async () => void checks++ }),
    });
    render(<UpdateNotice />);
    await act(async () => {});
    expect(checks).toBe(1);
    // Back to the foreground right away: no second request within 5 minutes.
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(checks).toBe(1);
  });

  it('stays silent on the first install', () => {
    const container = installContainer(null);
    render(<UpdateNotice />);
    act(() => {
      container.dispatchEvent(new Event('controllerchange'));
    });
    expect(screen.queryByText(/Nouvelle version disponible/)).not.toBeInTheDocument();
  });
});
