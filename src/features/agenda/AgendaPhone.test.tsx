import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { todayLocal } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import { resetStore } from '../../test/store';

// jsdom has no PointerEvent: a minimal one carries `pointerType`, which the touch gestures read.
class TestPointerEvent extends MouseEvent {
  pointerType: string;
  constructor(type: string, init: MouseEventInit & { pointerType?: string } = {}) {
    super(type, init);
    this.pointerType = init.pointerType ?? 'mouse';
  }
}

function renderAgenda(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

const touch = (x: number, y: number) => ({ pointerType: 'touch', clientX: x, clientY: y, bubbles: true });

describe('agenda on a phone', () => {
  beforeEach(() => {
    vi.stubGlobal('PointerEvent', TestPointerEvent);
    window.matchMedia = ((query: string) => ({
      matches: query.includes('max-width'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    const today = todayLocal();
    resetStore({
      events: [
        { id: 'cine', title: 'Ciné', date: today, start: '20:00', end: '22:00', category: 'sortie', blocksRevision: false },
        { id: 'maths', title: 'Exercices p. 84', date: today, category: 'devoir', blocksRevision: false },
      ],
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    // @ts-expect-error restore the jsdom default (no matchMedia)
    delete window.matchMedia;
  });

  it('shows the week as one section per day, without a time grid', () => {
    renderAgenda('/agenda?vue=semaine');
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    expect(screen.getAllByRole('region').filter((r) => r.hasAttribute('data-date'))).toHaveLength(7);
    expect(screen.getByRole('button', { name: '20:00–22:00 Ciné, 20:00–22:00 · Sortie' })).toBeInTheDocument();
  });

  it('opens the editor on a tap', () => {
    renderAgenda('/agenda?vue=semaine');
    fireEvent.click(screen.getByRole('button', { name: /Ciné/ }));
    expect(screen.getByRole('dialog', { name: 'Ciné' })).toBeInTheDocument();
  });

  it('opens the menu on a long press, not the editor, and ticks the homework', () => {
    vi.useFakeTimers();
    renderAgenda('/agenda?vue=semaine');
    const row = screen.getByRole('button', { name: /Exercices p. 84/ });
    fireEvent.pointerDown(row, touch(40, 300));
    act(() => {
      vi.advanceTimersByTime(600);
    });
    fireEvent.pointerUp(row, touch(40, 300));
    fireEvent.click(row); // the click that follows the long press
    expect(screen.queryByRole('dialog', { name: 'Exercices p. 84' })).not.toBeInTheDocument();
    const menu = screen.getByRole('menu', { name: 'Exercices p. 84' });
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Marquer fait' }));
    expect(useAppStore.getState().events.find((e) => e.id === 'maths')?.done).toBe(true);
  });

  it('does not open the menu when the finger moves (scrolling)', () => {
    vi.useFakeTimers();
    renderAgenda('/agenda?vue=semaine');
    const row = screen.getByRole('button', { name: /Ciné/ });
    fireEvent.pointerDown(row, touch(40, 300));
    fireEvent.pointerMove(row, touch(40, 340));
    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('changes week with a horizontal swipe, but not with a vertical scroll', () => {
    renderAgenda('/agenda?vue=semaine&date=2026-12-02');
    const area = screen.getByText(/Balaye vers la gauche/).parentElement!;
    // Vertical scroll: nothing changes.
    fireEvent.pointerDown(area, { ...touch(200, 600), timeStamp: 0 });
    fireEvent.pointerUp(area, { ...touch(190, 300), timeStamp: 200 });
    expect(screen.getByText(/30 novembre au 6 décembre/)).toBeInTheDocument();
    // Swipe left: next week.
    fireEvent.pointerDown(area, touch(300, 400));
    fireEvent.pointerUp(area, touch(100, 410));
    expect(screen.getByText(/7 au 13 décembre/)).toBeInTheDocument();
    // Swipe right: back.
    fireEvent.pointerDown(area, touch(100, 400));
    fireEvent.pointerUp(area, touch(300, 395));
    expect(screen.getByText(/30 novembre au 6 décembre/)).toBeInTheDocument();
  });

  it('shows the month as day buttons with the list of the touched day underneath', () => {
    renderAgenda('/agenda?vue=mois');
    const today = todayLocal();
    const section = screen.getAllByRole('region').find((r) => /Aujourd|\d{4}/.test(r.getAttribute('aria-label') ?? '') && r.tagName === 'SECTION');
    expect(section).toBeDefined();
    expect(screen.getByRole('button', { name: /Ciné/ })).toBeInTheDocument();
    const cell = document.querySelector(`[data-date="${today}"] button`)!;
    expect(cell).toHaveAttribute('aria-pressed', 'true');
  });

  it('keeps the export and the evening review in the « Plus d’actions » menu', () => {
    renderAgenda('/agenda?vue=semaine');
    fireEvent.click(screen.getByRole('button', { name: 'Plus d’actions' }));
    const menu = screen.getByRole('menu', { name: 'Plus d’actions' });
    expect(within(menu).getByRole('menuitem', { name: 'Exporter .ics' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Bilan du soir' })).toBeInTheDocument();
  });
});
