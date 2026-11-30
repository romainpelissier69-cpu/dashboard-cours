import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_QUOTA } from '../../lib/storage';
import { backupBeforeMigration, SCHEMA_VERSION, STORAGE_KEY } from '../../store/migrations';
import { resetStore } from '../../test/store';
import { backupBeforeSync } from '../account/cloudSync';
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

  it('says when there is no copy yet', () => {
    render(<StorageSection />);
    expect(screen.getByText(/Aucune pour l’instant/)).toBeInTheDocument();
  });

  it('shows the copy taken before the last migration', () => {
    localStorage.setItem(STORAGE_KEY, '{"state":{},"version":4}');
    backupBeforeMigration(localStorage, 4, '2026-11-23');
    render(<StorageSection />);
    expect(screen.getByText(/Faite le lundi 23 novembre/)).toHaveTextContent(`version 4 vers ${SCHEMA_VERSION}`);
    expect(screen.getByRole('button', { name: 'Télécharger la copie' })).toBeInTheDocument();
  });

  it('shows the copy taken before the account’s data replaced this browser’s', () => {
    localStorage.setItem(STORAGE_KEY, '{"state":{},"version":8}');
    backupBeforeSync(localStorage, 'Avant de récupérer les données du compte romain@example.test', '2026-11-29');
    render(<StorageSection />);
    expect(screen.getByText(/avant de récupérer les données du compte romain@example.test/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Télécharger la copie d’avant synchronisation' })).toBeInTheDocument();
  });
});
