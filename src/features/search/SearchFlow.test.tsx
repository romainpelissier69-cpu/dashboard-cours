import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { useMenuStore } from '../../app/menuState';
import { addDays, todayLocal } from '../../lib/dates';
import { makeChapter, makeDeadline, makeFiche, makeSubject } from '../../test/fixtures';
import { resetStore } from '../../test/store';
import { readRecent, rememberOpened } from './recent';

const today = todayLocal();

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

const field = () => screen.getByRole('combobox', { name: 'Rechercher' });
/** The magnifying glass of the phone header (the sidebar shows a field with the same name). */
const glass = () => screen.getAllByRole('button', { name: 'Rechercher' }).find((b) => b.title === 'Rechercher')!;

async function type(text: string) {
  fireEvent.change(field(), { target: { value: text } });
  return screen.findByRole('listbox', { name: 'Résultats' });
}

describe('general search (P2-M27)', () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
    useMenuStore.getState().setOpen(false);
    resetStore({
      subjects: [makeSubject({ id: 'maths', name: 'Maths' }), makeSubject({ id: 'histoire', name: 'Histoire' })],
      chapters: [makeChapter({ id: 'ch6', subjectId: 'maths', number: 6, title: 'Limites', contentMd: 'Le théorème des **gendarmes** encadre une suite.' })],
      fiches: [
        makeFiche({ id: 'rec', subjectId: 'maths', title: 'Raisonnement par récurrence', contentMd: 'Initialisation puis hérédité.' }),
        ...Array.from({ length: 7 }, (_, i) => makeFiche({ id: `asie-${i}`, subjectId: 'histoire', title: `Asie ${i}` })),
      ],
      deadlines: [makeDeadline({ id: 'ds', subjectId: 'maths', title: 'DS gendarmes', date: addDays(today, 5) })],
    });
  });

  it('focuses the field inside the tap itself, before anything is loaded', () => {
    renderAt('/');
    fireEvent.click(glass());
    // No waiting: an iPhone opens its keyboard only if the focus is given during the tap.
    expect(field()).toHaveFocus();
    expect(screen.getByRole('dialog', { name: 'Rechercher' })).toBeInTheDocument();
  });

  it('opens from the glass of the open side menu, below its entries', () => {
    useMenuStore.getState().setOpen(true);
    renderAt('/');
    const button = screen.getAllByRole('button', { name: 'Rechercher' }).find((b) => b.closest('aside'))!;
    const last = within(screen.getByRole('navigation', { name: 'Navigation principale' })).getByRole('button', { name: 'Ma vie' });
    expect(last.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(button);
    expect(field()).toHaveFocus();
  });

  it('finds a title without its accent, and a word of the content with its excerpt', async () => {
    renderAt('/');
    fireEvent.click(glass());
    let list = await type('recurrence');
    const option = within(list).getByRole('option', { name: /Raisonnement par récurrence/ });
    expect(within(option).getByText('récurrence').tagName).toBe('MARK');

    list = await type('gendarmes');
    expect(within(list).getByRole('group', { name: 'Chapitres (1)' })).toHaveTextContent('Le théorème des gendarmes encadre une suite.');
    expect(within(list).getByRole('group', { name: 'Échéances (1)' })).toHaveTextContent('DS gendarmes');
    expect(within(screen.getByRole('dialog')).getByRole('status')).toHaveTextContent('2 résultats');

    fireEvent.click(screen.getByRole('button', { name: 'Dates' }));
    expect(within(list).queryByRole('group', { name: /Chapitres/ })).not.toBeInTheDocument();
    fireEvent.click(within(list).getByRole('option', { name: /DS gendarmes/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Échéances' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('article', { name: /DS gendarmes/ })).toHaveFocus());
  });

  it('shows five results per group, then the others, with the arrows and Enter', async () => {
    renderAt('/');
    fireEvent.click(glass());
    const list = await type('asie');
    expect(within(list).getAllByRole('option')).toHaveLength(6);
    fireEvent.keyDown(field(), { key: 'ArrowUp' });
    expect(within(list).getByRole('option', { name: 'Voir les 2 autres' })).toHaveAttribute('aria-selected', 'true');
    expect(field()).toHaveAttribute('aria-activedescendant', 'search-line-5');
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(within(list).getAllByRole('option')).toHaveLength(7);
    fireEvent.keyDown(field(), { key: 'ArrowDown' });
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Asie 6' })).toBeInTheDocument();
  });

  it('says when nothing is found, and offers to look everywhere', async () => {
    renderAt('/matieres');
    fireEvent.click(screen.getByRole('button', { name: 'Chercher dans mes cours' }));
    expect(screen.getByRole('button', { name: 'Cours' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.change(field(), { target: { value: 'DS gendarmes' } });
    expect(await screen.findByText('Rien pour « DS gendarmes »')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Chercher dans tout' }));
    expect(screen.getByRole('option', { name: /DS gendarmes/ })).toBeInTheDocument();
  });

  it('shows the last fiches and chapters opened on this device while the field is empty', async () => {
    rememberOpened({ kind: 'fiche', id: 'supprimee' });
    renderAt('/fiches/rec');
    expect(readRecent()[0]).toEqual({ kind: 'fiche', id: 'rec' });
    fireEvent.click(glass());
    const list = await screen.findByRole('listbox', { name: 'Ouverts récemment' });
    expect(within(list).getAllByRole('option')).toHaveLength(1);
    expect(within(list).getByRole('option', { name: /Raisonnement par récurrence/ })).toBeInTheDocument();
  });

  it('opens with Ctrl+K; Escape, « Fermer » and « Retour » close it and give the focus back', async () => {
    const router = createMemoryRouter([{ path: '*', element: <AppRoutes /> }], { initialEntries: ['/matieres', '/planning'], initialIndex: 1 });
    render(<RouterProvider router={router} />);
    const button = glass();
    button.focus();
    fireEvent.keyDown(button, { key: 'k' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    for (const close of [
      () => fireEvent.keyDown(field(), { key: 'Escape' }),
      () => fireEvent.click(screen.getByRole('button', { name: 'Fermer' })),
      () => act(() => router.navigate(-1)),
    ]) {
      fireEvent.keyDown(button, { key: 'k', ctrlKey: true });
      expect(field()).toHaveFocus();
      await waitFor(() => expect(router.state.location.state).toMatchObject({ search: true }));
      await close();
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(button).toHaveFocus();
      // Back on the same screen, with no step left behind.
      await waitFor(() => expect(router.state.location.state).toBeNull());
      expect(router.state.location.pathname).toBe('/planning');
    }

    fireEvent.click(button);
    const list = await type('recurrence');
    fireEvent.click(within(list).getByRole('option', { name: /récurrence/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/fiches/rec'));
    // « Retour » after a result: the screen the search was opened from, not the search.
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe('/planning');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
