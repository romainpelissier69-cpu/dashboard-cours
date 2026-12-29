import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { useAppStore } from '../../store/useAppStore';
import { makeFiche, makeSubject } from '../../test/fixtures';
import { resetStore } from '../../test/store';

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('chapters screens', () => {
  beforeEach(() => resetStore({ subjects: [makeSubject({ id: 'maths', name: 'Maths', kind: 'scientifique' })] }));

  it('creates a chapter, writes its course and sets its level, without any status', async () => {
    renderAt('/matieres/maths');
    fireEvent.click(screen.getByRole('button', { name: /Nouveau chapitre/ }));
    expect(screen.getByLabelText('N°')).toHaveValue(1);
    fireEvent.change(screen.getByLabelText('Titre du chapitre'), { target: { value: 'Dérivation' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer et rédiger le cours' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Modifier le chapitre' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Cours complet (Markdown)'), { target: { value: '## Définition\n\n$f\'(a) = \\lim_{h \\to 0} \\frac{f(a+h)-f(a)}{h}$' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Ch1 – Dérivation' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Définition' })).toBeInTheDocument();
    await screen.findByText((_, element) => element?.tagName.toLowerCase() === 'mfrac');

    expect(screen.queryByRole('group', { name: 'Statut du chapitre' })).not.toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('group', { name: 'Niveau de maîtrise du chapitre' })).getByRole('button', { name: /^Niveau 3/ }));
    // The status stays in the data (the schema asks for it), as it was at the creation.
    expect(useAppStore.getState().chapters[0]).toMatchObject({ title: 'Dérivation', number: 1, status: 'a_revoir', level: 3 });
  });

  it('adds a fiche inside a chapter and keeps the fiches when the chapter is deleted', () => {
    resetStore({
      subjects: [makeSubject({ id: 'maths', name: 'Maths' })],
      chapters: [{ id: 'ch4', subjectId: 'maths', number: 4, title: 'Dérivation', contentMd: '', status: 'a_revoir' }],
      fiches: [makeFiche({ id: 'f1', subjectId: 'maths', title: 'Tangente', chapterId: 'ch4' })],
    });
    renderAt('/chapitres/ch4');
    expect(screen.getByText('Le cours n’est pas encore rédigé.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Tangente/ })).toHaveAttribute('href', '/fiches/f1');

    fireEvent.click(screen.getByRole('button', { name: 'Nouvelle fiche dans ce chapitre' }));
    fireEvent.change(screen.getByLabelText('Titre de la fiche'), { target: { value: 'Convexité' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer et rédiger' }));
    expect(useAppStore.getState().fiches.find((f) => f.title === 'Convexité')?.chapterId).toBe('ch4');
  });

  it('deletes a chapter after confirmation, its fiches stay in the subject', () => {
    resetStore({
      subjects: [makeSubject({ id: 'maths', name: 'Maths' })],
      chapters: [{ id: 'ch4', subjectId: 'maths', number: 4, title: 'Dérivation', contentMd: '# Cours', status: 'a_revoir' }],
      fiches: [makeFiche({ id: 'f1', subjectId: 'maths', title: 'Tangente', chapterId: 'ch4' })],
    });
    renderAt('/chapitres/ch4');
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Supprimer' }));
    expect(useAppStore.getState().chapters).toEqual([]);
    expect(useAppStore.getState().fiches).toEqual([makeFiche({ id: 'f1', subjectId: 'maths', title: 'Tangente' })]);
    expect(screen.getByRole('heading', { level: 1, name: 'Maths' })).toBeInTheDocument();
  });

  it('hides the scroll buttons for the fiches list when there are few fiches', () => {
    resetStore({
      subjects: [makeSubject({ id: 'maths', name: 'Maths' })],
      chapters: [{ id: 'ch4', subjectId: 'maths', number: 4, title: 'Dérivation', contentMd: '', status: 'a_revoir' }],
      fiches: [makeFiche({ id: 'f1', subjectId: 'maths', title: 'Tangente', chapterId: 'ch4' })],
    });
    renderAt('/chapitres/ch4');
    expect(screen.queryByRole('button', { name: 'Faire défiler les fiches vers le bas' })).not.toBeInTheDocument();
  });

  it('shows the scroll buttons for the fiches list past 5 fiches in a chapter', () => {
    resetStore({
      subjects: [makeSubject({ id: 'maths', name: 'Maths' })],
      chapters: [{ id: 'ch4', subjectId: 'maths', number: 4, title: 'Dérivation', contentMd: '', status: 'a_revoir' }],
      fiches: Array.from({ length: 6 }, (_, i) => makeFiche({ id: `f${i + 1}`, subjectId: 'maths', title: `Fiche ${i + 1}`, chapterId: 'ch4' })),
    });
    renderAt('/chapitres/ch4');
    fireEvent.click(screen.getByRole('button', { name: 'Faire défiler les fiches vers le bas' }));
    fireEvent.click(screen.getByRole('button', { name: 'Faire défiler les fiches vers le haut' }));
  });

  it('lists the chapters of a subject and the chapter of each fiche', () => {
    resetStore({
      subjects: [makeSubject({ id: 'maths', name: 'Maths' })],
      chapters: [{ id: 'ch4', subjectId: 'maths', number: 4, title: 'Dérivation', contentMd: '', status: 'moyen' }],
      fiches: [makeFiche({ id: 'f1', subjectId: 'maths', title: 'Tangente', chapterId: 'ch4' })],
    });
    renderAt('/matieres/maths');
    const chapters = screen.getByRole('region', { name: 'Chapitres' });
    expect(within(chapters).getByRole('link', { name: /Ch4 – Dérivation/ })).toHaveAttribute('href', '/chapitres/ch4');
    expect(within(chapters).getByText(/Cours à rédiger · 1 fiche/)).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Fiches' })).getByText('Ch4 – Dérivation')).toBeInTheDocument();
  });
});
