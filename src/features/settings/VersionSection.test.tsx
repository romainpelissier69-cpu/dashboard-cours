import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { VersionSection } from './VersionSection';

describe('VersionSection', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'serviceWorker');
  });

  it('shows the running version and its build date', () => {
    render(<VersionSection />);
    expect(screen.getByRole('heading', { name: 'Version' })).toBeInTheDocument();
    expect(screen.getByText(/^\d+\.\d+\.\d+/)).toBeInTheDocument();
    expect(screen.getByText(/Construite le \d{2}\/\d{2}\/\d{4} à \d{2}:\d{2}/)).toBeInTheDocument();
  });

  it('checks for updates on demand', async () => {
    const container = { getRegistration: async () => ({ installing: null, waiting: null, update: async () => undefined }) };
    Object.defineProperty(navigator, 'serviceWorker', { value: container, configurable: true });
    render(<VersionSection />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Vérifier les mises à jour' }));
    });
    expect(screen.getByRole('status')).toHaveTextContent('Tu as la dernière version.');
  });
});
