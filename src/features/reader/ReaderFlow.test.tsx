import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { createEmptyData } from '../../store/data';
import { useAppStore } from '../../store/useAppStore';
import { makeChapter, makeFiche, makeSubject, makeTeacher } from '../../test/fixtures';
import { READER_RETURN_KEY } from '../../ui/readerReturn';

const COURSE = [
  '## Introduction',
  'Le Japon devient une puissance régionale après $1868$, avec une croissance très forte.',
  '| Année | PIB |',
  '|---|---|',
  '| 1960 | 44 |',
  'Suite du cours avec la *haute croissance* et le rôle du MITI dans l’industrialisation du pays.',
].join('\n');

function renderAt(path: string, state?: unknown) {
  render(
    <MemoryRouter initialEntries={[state ? { pathname: path, state } : path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

function setScrollY(value: number) {
  Object.defineProperty(window, 'scrollY', { value, configurable: true, writable: true });
}

describe('preview and full-screen reading (P2-M21)', () => {
  let scrollTo: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    setScrollY(0);
    // jsdom does not scroll; kept for the whole file, as a restore runs once more on the next frame.
    scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    useAppStore.setState({
      ...createEmptyData(),
      subjects: [makeSubject()],
      chapters: [makeChapter({ id: 'ch-1', title: 'Le Japon', contentMd: COURSE }), makeChapter({ id: 'ch-2', number: 2, title: 'La Chine', contentMd: '' })],
      fiches: [makeFiche({ id: 'fiche-1', title: 'Dates clés', chapterId: 'ch-1', contentMd: '- 1868 : ère Meiji\n- 1945 : défaite' })],
    });
  });

  it('shows the first lines of each chapter and fiche, without the table, and a button when there is a course', () => {
    renderAt('/matieres/histoire');
    expect(screen.getByText(/devient une puissance régionale/)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByText('Introduction')).not.toBeInTheDocument();
    expect(screen.getByText('1868 : ère Meiji')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ouvrir en plein écran : Ch1/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ouvrir en plein écran : Ch2/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ouvrir en plein écran : Dates clés' })).toBeInTheDocument();
  });

  it('opens a chapter in full screen, then comes back to the same place of the subject page', () => {
    renderAt('/matieres/histoire');
    setScrollY(640);
    fireEvent.click(screen.getByRole('button', { name: /Ouvrir en plein écran : Ch1/ }));

    // The whole course, table included, without the app's navigation.
    expect(screen.getByRole('heading', { level: 1, name: /Le Japon/ })).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText('Introduction')).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(JSON.parse(sessionStorage.getItem(READER_RETURN_KEY)!)).toEqual({
      path: '/matieres/histoire',
      scrollY: 640,
      focusId: 'open-chapter-ch-1',
    });

    scrollTo.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Retour' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Histoire' })).toBeInTheDocument();
    expect(scrollTo).toHaveBeenCalledWith(0, 640);
    expect(screen.getByRole('button', { name: /Ouvrir en plein écran : Ch1/ })).toHaveFocus();
    expect(sessionStorage.getItem(READER_RETURN_KEY)).toBeNull();
  });

  it('goes back with Échap too, and from a fiche page to the fiche page', () => {
    renderAt('/fiches/fiche-1');
    fireEvent.click(screen.getByRole('button', { name: 'Plein écran' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Dates clés' })).toBeInTheDocument();
    expect(screen.getByText(/Histoire · Ch1 – Le Japon · cours du/)).toBeInTheDocument();

    act(() => {
      fireEvent.keyDown(window, { key: 'Escape' });
    });
    expect(screen.getByRole('button', { name: 'Plein écran' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Modifier' })).toBeInTheDocument();
  });

  it('opened directly (link or reload), « Retour » leads to the subject page', () => {
    renderAt('/chapitres/ch-1/plein-ecran');
    fireEvent.click(screen.getByRole('button', { name: 'Retour' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Histoire' })).toBeInTheDocument();
  });

  it('says so when the course is empty or the chapter does not exist', () => {
    renderAt('/chapitres/ch-2/plein-ecran');
    expect(screen.getByText('Le cours de ce chapitre n’est pas encore rédigé.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Rédiger le cours' })).toBeInTheDocument();
  });

  it('says so when the fiche does not exist', () => {
    renderAt('/fiches/inconnue/plein-ecran');
    expect(screen.getByText('Cette fiche n’existe pas ou a été supprimée.')).toBeInTheDocument();
  });
});

describe('teacher profile: summary and full profile (P2-M22)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    useAppStore.setState({ ...createEmptyData(), subjects: [makeSubject({ teacherId: 'prof-histoire' })] });
  });

  const teacher = makeTeacher({
    expectations: ['Plan clair', 'Exemples datés', 'Croquis soigné', 'Problématique', 'Transitions'],
    pitfalls: ['Hors sujet'],
    methodNotes: ['## Dissertation', 'Toujours **annoncer le plan** et conclure par une ouverture.'].join('\n'),
  });

  it('shows three points of each list in the card, and everything in the full profile', () => {
    useAppStore.setState({ teachers: [teacher] });
    renderAt('/matieres/histoire');
    // P2-M23: the teacher's profile is the « Prof » tab of the profiles card.
    const card = screen.getByRole('tabpanel', { name: 'Prof' });
    expect(within(card).getByText('Croquis soigné')).toBeInTheDocument();
    expect(within(card).queryByText('Problématique')).not.toBeInTheDocument();
    expect(within(card).getByText('+ 2 autres')).toBeInTheDocument();
    expect(within(card).getByText('Notes de méthode : à lire dans le profil complet.')).toBeInTheDocument();
    expect(within(card).queryByText('annoncer le plan')).not.toBeInTheDocument();

    fireEvent.click(within(card).getByRole('button', { name: 'Ouvrir le profil complet en plein écran' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Profil de M. Martin' })).toBeInTheDocument();
    expect(screen.getByText('Transitions')).toBeInTheDocument();
    expect(screen.getByText('annoncer le plan')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Dissertation' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retour' }));
    expect(screen.getByRole('button', { name: 'Ouvrir le profil complet en plein écran' })).toHaveFocus();
  });

  it('says when there are no method notes yet, and opens from « Voir le profil complet »', () => {
    useAppStore.setState({ teachers: [{ ...teacher, methodNotes: '' }] });
    renderAt('/matieres/histoire');
    expect(screen.getByText('Pas encore de notes de méthode.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Voir le profil complet/ }));
    expect(screen.getByText(/Pas encore de notes de méthode\. Ajoute-les/)).toBeInTheDocument();
  });

  it('has no full-profile button without a profile, and the page says so', () => {
    renderAt('/matieres/histoire');
    expect(screen.getByRole('button', { name: 'Créer le profil' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /profil complet/ })).not.toBeInTheDocument();
  });

  it('the full-profile page of a subject without a profile leads back to the subject', () => {
    renderAt('/matieres/histoire/profil');
    expect(screen.getByText('Aucun profil de prof pour Histoire.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: /Créer le profil depuis la page Histoire/ }));
    expect(screen.getByRole('heading', { level: 1, name: 'Histoire' })).toBeInTheDocument();
  });
});
