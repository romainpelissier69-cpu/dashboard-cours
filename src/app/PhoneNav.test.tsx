// Navigation of a phone (V4): bottom bar, « Plus » sheet and the tabs of the course area.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from '../store/useAppStore';
import { resetStore } from '../test/store';
import { AppRoutes } from './AppRoutes';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

const bar = () => screen.getByRole('navigation', { name: 'Navigation rapide' });
const plus = () => within(bar()).getByRole('button', { name: 'Plus' });
const sheet = () => screen.getByRole('dialog', { name: 'Plus' });

describe('phone navigation', () => {
  beforeEach(() => resetStore());

  it('has four entries and « Plus », and « Cours » is active in the whole course area', () => {
    renderAt('/planning');
    expect(within(bar()).getAllByRole('link').map((link) => link.textContent)).toEqual(['Aujourd’hui', 'Agenda', 'Cours', 'Habitudes']);
    expect(within(bar()).getByRole('link', { name: 'Cours' })).toHaveAttribute('aria-current', 'page');
  });

  it('opens the whole menu under « Plus », keeps the keyboard inside and gives the focus back', async () => {
    renderAt('/');
    fireEvent.click(plus());
    expect(within(sheet()).getAllByRole('heading', { level: 2 }).map((title) => title.textContent)).toEqual(['Cours', 'Corps et santé', 'Ma vie']);
    expect(within(sheet()).getAllByRole('link')).toHaveLength(14);
    const close = within(sheet()).getByRole('button', { name: 'Fermer' });
    expect(close).toHaveFocus();
    fireEvent.keyDown(close, { key: 'Tab', shiftKey: true });
    expect(within(sheet()).getByRole('link', { name: 'Paramètres' })).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    expect(close).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Plus' })).toBeNull());
    expect(plus()).toHaveFocus();
  });

  it('closes once an entry is chosen', async () => {
    renderAt('/');
    fireEvent.click(plus());
    fireEvent.click(within(sheet()).getByRole('link', { name: /Argent/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Argent' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Plus' })).toBeNull());
  });

  it('shows the course tabs on the first screens of the area only', () => {
    const tabs = () => screen.queryByRole('navigation', { name: 'Cours' });
    const planning = renderAt('/planning');
    expect(within(tabs()!).getAllByRole('link').map((link) => link.textContent)).toEqual(['Tableau de bord', 'Agenda', 'Planning', 'Échéances', 'Matières']);
    expect(within(tabs()!).getByRole('link', { name: 'Planning' })).toHaveAttribute('aria-current', 'page');
    planning.unmount();
    for (const path of ['/', '/agenda', '/fiches/x', '/cartes']) {
      const view = renderAt(path);
      expect(tabs(), path).toBeNull();
      view.unmount();
    }
  });

  it('adds « Cycle et suivi » to the tabs once turned on', () => {
    useAppStore.getState().updateSettings({ cycleTracking: true });
    renderAt('/planning');
    expect(within(screen.getByRole('navigation', { name: 'Cours' })).getByRole('link', { name: 'Cycle et suivi' })).toBeInTheDocument();
  });
});
