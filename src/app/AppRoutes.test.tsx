import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyData } from '../store/data';
import { useAppStore } from '../store/useAppStore';
import { makeSubject } from '../test/fixtures';
import { AppRoutes } from './AppRoutes';

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('AppRoutes', () => {
  beforeEach(() => {
    localStorage.clear();
    useAppStore.setState(createEmptyData());
  });

  it('renders the today page at /', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { level: 1, name: "Aujourd’hui" })).toBeInTheDocument();
  });

  it('renders the settings page', () => {
    renderAt('/parametres');
    expect(screen.getByRole('heading', { level: 1, name: 'Paramètres' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Exporter/ })).toBeInTheDocument();
  });

  it('redirects unknown routes to the home page', () => {
    renderAt('/inconnu');
    expect(screen.getByRole('heading', { level: 1, name: "Aujourd’hui" })).toBeInTheDocument();
  });

  it('shows the main navigation', () => {
    renderAt('/');
    const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
    expect(nav).toHaveTextContent("Aujourd’hui");
    expect(nav).toHaveTextContent('Paramètres');
  });

  it('never shows a backup banner, even with data that was never exported (Romain, V3.1.1)', () => {
    useAppStore.getState().upsertSubject(makeSubject());
    renderAt('/');
    expect(screen.queryByText(/Pense à sauvegarder/)).not.toBeInTheDocument();
  });

  it('gives each screen its own document title', () => {
    renderAt('/parametres');
    expect(document.title).toBe('Paramètres · Dashboard Cours');
  });

  it('lets keyboard users jump to the content', () => {
    renderAt('/');
    fireEvent.click(screen.getByRole('button', { name: 'Aller au contenu' }));
    expect(screen.getByRole('main')).toHaveFocus();
  });
});
