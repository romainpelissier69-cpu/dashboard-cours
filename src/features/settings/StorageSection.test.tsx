import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_QUOTA } from '../../lib/storage';
import { resetStore } from '../../test/store';
import { StorageSection } from './StorageSection';

describe('StorageSection', () => {
  beforeEach(() => {
    resetStore();
    localStorage.clear();
  });

  it('shows the space used', () => {
    localStorage.setItem('k', 'x'.repeat(2047));
    render(<StorageSection />);
    expect(screen.getByText(/Espace utilisé/)).toHaveTextContent('Espace utilisé : 2 ko (0 %)');
    expect(screen.queryByText(/bientôt plein/)).not.toBeInTheDocument();
  });

  it('warns when the storage is nearly full', () => {
    localStorage.setItem('k', 'x'.repeat(Math.ceil(STORAGE_QUOTA * 0.75)));
    render(<StorageSection />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '75');
    expect(screen.getByText(/bientôt plein/)).toBeInTheDocument();
  });
});
