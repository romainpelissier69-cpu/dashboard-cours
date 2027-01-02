import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Cookie, Heart } from 'lucide-react';
import { MemoryRouter } from 'react-router';
import { expect, it, vi } from 'vitest';
import { FillBar } from './FillBar';
import type { TodayItem } from './today';

const snack: TodayItem = { id: 'gouter', label: 'Goûter', icon: Cookie, done: false, action: { kind: 'check', habitId: 'habitude-gouter' } };
const mood: TodayItem = { id: 'ressenti', label: 'Ressenti', icon: Heart, done: false, action: { kind: 'dialog', dialog: 'mood' } };

it('keeps what has just been done for a moment with its tick, then lets it go', async () => {
  const onAction = vi.fn();
  const bar = (items: TodayItem[]) => (
    <MemoryRouter>
      <FillBar items={items} onAction={onAction} />
    </MemoryRouter>
  );
  const { rerender } = render(bar([snack, mood]));
  fireEvent.click(screen.getByRole('button', { name: 'Goûter' }));
  expect(onAction).toHaveBeenCalledWith(snack.action, snack);
  rerender(bar([{ ...snack, done: true }, mood]));
  expect(screen.getByText('Goûter')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Goûter' })).toBeNull();
  expect(screen.getByText('Il reste une chose')).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByText('Goûter')).toBeNull(), { timeout: 3000 });
});

it('does not show again what was already done on arrival', () => {
  render(
    <MemoryRouter>
      <FillBar items={[{ ...snack, done: true }, mood]} onAction={vi.fn()} />
    </MemoryRouter>,
  );
  expect(screen.queryByText('Goûter')).toBeNull();
});
