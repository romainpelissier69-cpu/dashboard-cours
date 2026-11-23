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

  it('stays silent on the first install', () => {
    const container = installContainer(null);
    render(<UpdateNotice />);
    act(() => {
      container.dispatchEvent(new Event('controllerchange'));
    });
    expect(screen.queryByText(/Nouvelle version disponible/)).not.toBeInTheDocument();
  });
});
