import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { AppRoutes } from './AppRoutes';

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('AppRoutes', () => {
  it('renders the home page at /', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { name: 'Hello Dashboard' })).toBeInTheDocument();
  });

  it('renders the about page at /a-propos', () => {
    renderAt('/a-propos');
    expect(screen.getByRole('heading', { name: 'À propos' })).toBeInTheDocument();
  });

  it('redirects unknown routes to the home page', () => {
    renderAt('/inconnu');
    expect(screen.getByRole('heading', { name: 'Hello Dashboard' })).toBeInTheDocument();
  });

  it('shows the main navigation', () => {
    renderAt('/');
    const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
    expect(nav).toHaveTextContent('Accueil');
    expect(nav).toHaveTextContent('À propos');
  });
});
