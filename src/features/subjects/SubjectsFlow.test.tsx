import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { createEmptyData } from '../../store/data';
import { useAppStore } from '../../store/useAppStore';
import { makeFiche, makeSubject } from '../../test/fixtures';

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('subjects and fiches screens', () => {
  beforeEach(() => {
    localStorage.clear();
    useAppStore.setState(createEmptyData());
  });

  it('shows an empty state, then creates a subject', () => {
    renderAt('/matieres');
    expect(screen.getByText("Aucune matière pour l’instant")).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Nouvelle matière/ })[0]);
    fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Philosophie' } });
    fireEvent.change(screen.getByLabelText('Coefficient'), { target: { value: '8' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter la matière' }));

    expect(screen.getByRole('link', { name: /Philosophie/ })).toBeInTheDocument();
    expect(useAppStore.getState().subjects).toMatchObject([{ name: 'Philosophie', coef: 8 }]);
  });

  it('refuses a subject without a name', () => {
    renderAt('/matieres');
    fireEvent.click(screen.getAllByRole('button', { name: /Nouvelle matière/ })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter la matière' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Champ obligatoire');
    expect(useAppStore.getState().subjects).toEqual([]);
  });

  it('creates a fiche from the subject page and opens the editor', () => {
    useAppStore.getState().upsertSubject(makeSubject());
    renderAt('/matieres/histoire');

    fireEvent.click(screen.getByRole('button', { name: /Nouvelle fiche/ }));
    fireEvent.change(screen.getByLabelText('Titre de la fiche'), { target: { value: 'La Chine' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer et rédiger' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Modifier la fiche' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Contenu (Markdown)'), { target: { value: '## Repères\n\n- **1949** : RPC' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(screen.getByRole('heading', { level: 1, name: 'La Chine' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Repères' })).toBeInTheDocument();
    expect(screen.getByText('1949').tagName).toBe('STRONG');
  });

  it('offers to write an empty fiche', () => {
    useAppStore.setState({ subjects: [makeSubject()], fiches: [makeFiche({ contentMd: '' })] });
    renderAt('/fiches/fiche-1');
    fireEvent.click(screen.getByRole('button', { name: /Rédiger la fiche/ }));
    expect(screen.getByRole('heading', { level: 1, name: 'Modifier la fiche' })).toBeInTheDocument();
  });

  it('updates the status and the last review date of a fiche', () => {
    useAppStore.setState({ subjects: [makeSubject()], fiches: [makeFiche()] });
    renderAt('/fiches/fiche-1');

    fireEvent.click(screen.getByRole('button', { name: 'Maîtrisée' }));
    fireEvent.click(screen.getByRole('button', { name: /Révisée aujourd’hui/ }));

    const fiche = useAppStore.getState().fiches[0];
    expect(fiche.status).toBe('maitrise');
    expect(fiche.lastReviewedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(screen.getByRole('button', { name: 'Maîtrisée' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('saves a teacher profile', () => {
    useAppStore.getState().upsertSubject(makeSubject());
    renderAt('/matieres/histoire');

    fireEvent.click(screen.getByRole('button', { name: 'Créer le profil' }));
    fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Mme Durand' } });
    fireEvent.change(screen.getByLabelText("Ce qu’il valorise"), { target: { value: 'Plan clair\nExemples précis' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(screen.getByText('Mme Durand')).toBeInTheDocument();
    expect(screen.getByText('Exemples précis')).toBeInTheDocument();
    expect(useAppStore.getState().subjects[0].teacherId).toBe(useAppStore.getState().teachers[0].id);
  });
});
