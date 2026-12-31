// « Cycle et suivi » turned on per account (P2-M10, acceptance criterion 4): off by default and then nowhere in
// the interface (menu, phone bar and « Plus », home screen, address); turned on in the settings, it appears.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyData } from '../../store/data';
import { useAppStore } from '../../store/useAppStore';
import { makeGrade, makeSleepLog, makeSubject } from '../../test/fixtures';
import { AppRoutes } from '../../app/AppRoutes';
import { useMenuStore } from '../../app/menuState';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('« Cycle et suivi » module', () => {
  beforeEach(() => {
    localStorage.clear();
    useMenuStore.getState().setOpen(true);
    // Data exists, but the module is off (the default): nothing of it may show.
    useAppStore.setState({ ...createEmptyData(), subjects: [makeSubject()], grades: [makeGrade()], sleepLogs: [makeSleepLog()], past: [] });
  });

  it('is off by default and leaves no trace: no menu entry, nothing under « Plus », nothing on the home screen', () => {
    expect(useAppStore.getState().settings.cycleTracking).toBeUndefined();
    const { container } = renderAt('/');
    expect(within(screen.getByRole('navigation', { name: 'Navigation principale' })).queryByText(/Cycle et suivi/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Plus' }));
    expect(within(screen.getByRole('dialog', { name: 'Plus' })).queryByText(/Cycle et suivi/)).toBeNull();
    expect(container).not.toHaveTextContent(/Cycle et suivi|temps d’écran/i);
    // Aujourd'hui keeps the place of its two cards (V4), without any value nor way in.
    expect(screen.getByRole('region', { name: 'Sommeil' })).toHaveTextContent('Sommeil—Bientôt');
    expect(screen.queryByRole('button', { name: /Sommeil|Écran/ })).toBeNull();
  });

  it('has no address when off: « /suivi » goes back to the home screen', () => {
    renderAt('/suivi');
    expect(document.title).toMatch(/^Aujourd’hui/);
  });

  it('appears in the menu and at its address once turned on in the settings, and hides again when turned off', async () => {
    renderAt('/parametres');
    const toggle = screen.getByRole('switch', { name: /Afficher l’onglet « Cycle et suivi »/ });
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);
    expect(useAppStore.getState().settings.cycleTracking).toBe(true);
    const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
    fireEvent.click(within(nav).getByRole('link', { name: 'Cycle et suivi' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Cycle et suivi' })).toBeInTheDocument();

    useAppStore.getState().updateSettings({ cycleTracking: false });
    await waitFor(() => expect(document.title).toMatch(/^Aujourd’hui/));
    expect(within(screen.getByRole('navigation', { name: 'Navigation principale' })).queryByText(/Cycle et suivi/)).toBeNull();
    // Turned off, the data is kept.
    expect(useAppStore.getState().grades).toHaveLength(1);
  });
});
