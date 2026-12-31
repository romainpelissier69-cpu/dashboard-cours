import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { courseHomeShown } from '../../test/courseHome';
import { makeSubject } from '../../test/fixtures';
import { resetStore } from '../../test/store';

describe('ask Claude for advice', () => {
  const writeText = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    resetStore({ subjects: [makeSubject({ id: 'maths', name: 'Maths' })] });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  });
  afterEach(() => {
    writeText.mockClear();
    Reflect.deleteProperty(navigator, 'clipboard');
  });

  it('copies the context, the activity and the question from the home screen', async () => {
    render(
      <MemoryRouter initialEntries={['/cours']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    await courseHomeShown();
    // One line until it is opened (P2-M27).
    expect(screen.queryByRole('button', { name: 'Bilan de la semaine' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Demander conseil à Claude' }));
    fireEvent.click(screen.getByRole('button', { name: 'Bilan de la semaine' }));
    expect(await screen.findByText(/Copié\. Colle-le/)).toBeInTheDocument();
    const text = writeText.mock.calls[0][0] as string;
    expect(text).toContain('- maths : Maths');
    expect(text).toContain('Mes révisions des 14 derniers jours :');
    expect(text).toContain('Fais le bilan de ma semaine de révision');
    expect(screen.getByRole('link', { name: /Ouvrir Claude/ })).toHaveAttribute('href', 'https://claude.ai');
  });

  it('is not shown before the first subject exists', async () => {
    resetStore();
    render(
      <MemoryRouter initialEntries={['/cours']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    await courseHomeShown();
    expect(screen.queryByRole('region', { name: 'Demander conseil à Claude' })).not.toBeInTheDocument();
  });
});
