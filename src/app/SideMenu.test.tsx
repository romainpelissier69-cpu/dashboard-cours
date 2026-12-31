// Side menu of a computer (V4): open with the names and the groups, folded into five icons.
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '../store/useAppStore';
import { resetStore } from '../test/store';
import { AppRoutes } from './AppRoutes';
import { defaultMenuState, MENU_KEY, readMenuState, useMenuStore } from './menuState';

const sync = vi.hoisted(() => ({ phase: 'off' }));
vi.mock('../features/account/autoSync', async (load) => {
  const real = await load<typeof import('../features/account/autoSync')>();
  return { ...real, useSyncView: () => ({ phase: sync.phase, conflicts: [], late: false }) };
});

const nav = () => screen.getByRole('navigation', { name: 'Navigation principale' });
const names = () => within(nav()).getAllByRole('link').map((link) => link.getAttribute('aria-label') ?? link.firstChild!.parentElement!.textContent);
const press = (key: string, target: Element | Window = window, init: KeyboardEventInit = {}) => fireEvent.keyDown(target, { key, ...init });

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

/** Screen of a tablet: the open menu lies over the page. */
function onTablet() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: /max-width/.test(query),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  }));
}

describe('side menu', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    sync.phase = 'off';
    localStorage.removeItem(MENU_KEY);
    useMenuStore.setState({ ...defaultMenuState(1280), revealed: [] });
    resetStore();
  });

  it('open, shows the sixteen entries once the groups are unfolded, and « Cycle et suivi » when it is on', () => {
    renderAt('/');
    expect(names()).toEqual(['Dashboard', 'Aujourd’hui', 'Agenda', 'Tableau de bord', 'Agenda des cours', 'Planning', 'Échéances', 'Matières', 'Paramètres']);
    for (const name of ['Corps et santé', 'Ma vie']) {
      const button = within(nav()).getByRole('button', { name });
      expect(button).toHaveAttribute('aria-expanded', 'false');
      fireEvent.click(button);
      expect(button).toHaveAttribute('aria-expanded', 'true');
      expect(document.getElementById(button.getAttribute('aria-controls')!)).toBeInTheDocument();
    }
    expect(names().slice(1)).toEqual([
      'Aujourd’hui',
      'Agenda',
      'Tableau de bord',
      'Agenda des cours',
      'Planning',
      'Échéances',
      'Matières',
      'SportBientôt',
      'SantéBientôt',
      'Soin de soiBientôt',
      'HabitudesBientôt',
      'ObjectifsBientôt',
      'JournalBientôt',
      'ArgentBientôt',
      'MaisonBientôt',
      'Paramètres',
    ]);
    fireEvent.click(within(nav()).getByRole('button', { name: 'Cours' }));
    expect(names()).not.toContain('Planning');
  });

  it('folded, shows five icons with a name for screen readers, and nothing else', () => {
    useMenuStore.getState().setOpen(false);
    renderAt('/planning');
    expect(names()).toEqual(['Aujourd’hui', 'Agenda', 'Cours', 'Paramètres']);
    expect(within(nav()).getAllByRole('button')).toHaveLength(1);
    expect(nav()).toHaveTextContent('');
    expect(within(nav()).getByRole('link', { name: 'Cours' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav()).getByRole('link', { name: 'Cours' })).toHaveAttribute('href', '/cours');
  });

  it('has no active icon for a page whose group is not among the icons', async () => {
    useMenuStore.getState().setOpen(false);
    renderAt('/argent');
    await screen.findByRole('heading', { level: 1, name: 'Argent' });
    expect(nav().querySelector('[aria-current]')).toBeNull();
  });

  it('folds and unfolds with its button, which keeps the focus, and remembers it on this device only', () => {
    renderAt('/');
    const button = within(nav()).getByRole('button', { name: 'Réduire le menu' });
    button.focus();
    fireEvent.click(button);
    expect(within(nav()).getByRole('button', { name: 'Ouvrir le menu' })).toHaveFocus();
    expect(readMenuState(1280).open).toBe(false);
    expect(JSON.stringify(useAppStore.getState())).not.toContain(MENU_KEY);
    fireEvent.click(document.activeElement!);
    expect(readMenuState(1280).open).toBe(true);
    expect(within(nav()).getByRole('button', { name: 'Réduire le menu' })).toHaveFocus();
  });

  it('answers to Ctrl+B, but not while typing', async () => {
    renderAt('/matieres');
    press('b', window, { ctrlKey: true });
    expect(useMenuStore.getState().open).toBe(false);
    press('b', window, { ctrlKey: true });
    expect(useMenuStore.getState().open).toBe(true);
    const field = document.createElement('input');
    document.body.append(field);
    press('b', field, { ctrlKey: true });
    expect(useMenuStore.getState().open).toBe(true);
    field.remove();
  });

  it('unfolds the group of the page without saving it, and marks a folded group that holds the page', async () => {
    renderAt('/sante');
    await screen.findByRole('heading', { level: 1, name: 'Santé' });
    const group = within(nav()).getByRole('button', { name: 'Corps et santé' });
    expect(group).toHaveAttribute('aria-expanded', 'true');
    expect(within(nav()).getByRole('link', { name: /Santé/ })).toHaveAttribute('aria-current', 'page');
    expect(localStorage.getItem(MENU_KEY)).toBeNull();
    fireEvent.click(group);
    expect(group).toHaveAttribute('aria-expanded', 'false');
    expect(group).toHaveAccessibleName(/page actuelle/);
  });

  it('tells on the folded menu that the synchronisation needs attention', () => {
    sync.phase = 'signed-out';
    useMenuStore.getState().setOpen(false);
    renderAt('/');
    expect(within(nav()).getByRole('link', { name: 'Paramètres, synchronisation à vérifier' })).toBeInTheDocument();
  });

  it('on a tablet, opens over the page and closes with Escape, the veil or a choice, without saving anything', async () => {
    onTablet();
    renderAt('/');
    const open = () => fireEvent.click(within(nav()).getByRole('button', { name: 'Ouvrir le menu' }));
    open();
    expect(screen.getByRole('main', { hidden: true })).toHaveProperty('inert', true);
    press('Escape');
    expect(within(nav()).getByRole('button', { name: 'Ouvrir le menu' })).toBeInTheDocument();
    open();
    fireEvent.click(screen.getByTestId('menu-veil'));
    expect(screen.queryByTestId('menu-veil')).toBeNull();
    open();
    fireEvent.click(within(nav()).getByRole('link', { name: 'Planning' }));
    expect(screen.queryByTestId('menu-veil')).toBeNull();
    expect(await screen.findByRole('heading', { level: 1, name: 'Planning' })).toBeInTheDocument();
    expect(localStorage.getItem(MENU_KEY)).toBeNull();
  });
});
