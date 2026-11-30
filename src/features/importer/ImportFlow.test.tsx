import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { useAppStore } from '../../store/useAppStore';
import { makeFiche, makeSubject } from '../../test/fixtures';
import { resetStore } from '../../test/store';

function renderImport(path = '/import') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

const block = {
  format: 'dashboard-import',
  version: 1,
  subjects: [makeSubject()],
  fiches: [makeFiche({ title: 'La Chine', contentMd: '# La Chine\n\n- **1949** : RPC' })],
};

const chatAnswer = `Voici les fiches du jour :\n\n\`\`\`json\n${JSON.stringify(block, null, 2)}\n\`\`\`\n\nBonnes révisions !`;

const paste = (text: string) => fireEvent.change(screen.getByLabelText('Bloc à importer'), { target: { value: text } });

describe('import screen', () => {
  const writeText = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    resetStore();
    writeText.mockClear();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'clipboard');
  });

  it('imports a block pasted from the chat after a preview', () => {
    renderImport();
    paste(chatAnswer);

    const preview = screen.getByRole('region', { name: 'Aperçu avant import' });
    expect(within(preview).getByText('Matières : 1 ajout')).toBeInTheDocument();
    expect(within(preview).getByText('Fiches : 1 ajout')).toBeInTheDocument();
    expect(within(preview).getByRole('heading', { name: 'La Chine', level: 1 })).toBeInTheDocument(); // markdown preview

    fireEvent.click(within(preview).getByRole('button', { name: "Appliquer l’import" }));

    expect(useAppStore.getState().fiches).toMatchObject([{ id: 'fiche-1', title: 'La Chine' }]);
    expect(screen.getByRole('heading', { name: /Import terminé/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Bloc à importer')).toHaveValue('');

    // No plan to generate any more (P2-M17): the import only offers to look at what was imported.
    expect(screen.queryByRole('button', { name: /Régénérer le planning/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir les matières' })).toBeInTheDocument();
  });

  it('shows clear errors and copies them for Claude', async () => {
    renderImport();
    paste(JSON.stringify({ ...block, version: 2 }));

    expect(screen.getByRole('alert')).toHaveTextContent('Champ « version » : Version 1 attendue');
    expect(screen.queryByRole('region', { name: 'Aperçu avant import' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Copier les erreurs pour Claude/ }));
    expect(await screen.findByText('Erreurs copiées')).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('- Champ « version » : Version 1 attendue'));
  });

  it('keeps my revision status by default when a fiche is sent again', () => {
    resetStore({ subjects: [makeSubject()], fiches: [makeFiche({ status: 'maitrise', lastReviewedAt: '2026-11-15' })] });
    renderImport();
    paste(JSON.stringify(block));

    const keep = screen.getByRole('checkbox', { name: /Garder mes statuts de révision actuels/ });
    expect(keep).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: "Appliquer l’import" }));

    expect(useAppStore.getState().fiches[0]).toMatchObject({ title: 'La Chine', status: 'maitrise', lastReviewedAt: '2026-11-15' });
  });

  it('does nothing when the block is already imported', () => {
    resetStore({ subjects: [makeSubject()], fiches: [block.fiches[0]] });
    renderImport();
    paste(JSON.stringify(block));

    expect(screen.getByText(/Rien à changer/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: "Appliquer l’import" })).toBeDisabled();
  });

  it('copies the context for Claude with the existing ids', async () => {
    resetStore({ subjects: [makeSubject()] });
    renderImport();

    const card = screen.getByRole('region', { name: 'Contexte pour Claude' });
    expect(within(card).getByText(/- histoire : Histoire/)).toBeInTheDocument();
    fireEvent.click(within(card).getByRole('button', { name: /Copier le contexte/ }));
    expect(await within(card).findByText('Copié !')).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('- histoire : Histoire (coef. 3)'));
  });

  it('is reachable from the settings', () => {
    renderImport('/parametres');
    expect(screen.getByRole('link', { name: /Restaurer ou importer/ })).toHaveAttribute('href', '/import');
  });
});
