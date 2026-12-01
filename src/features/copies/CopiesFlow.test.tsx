// Screens of « Mon profil » and of the copies (P2-M23), with a fake file storage in memory (never the real
// account): the limits are explained before sending, a file too big is refused before anything is sent, the
// files are sent and shown, a reference copy asks for the hidden name, and a deletion queues the files.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '../../app/AppRoutes';
import { createEmptyData } from '../../store/data';
import { useAppStore } from '../../store/useAppStore';
import { makeCopy, makeDeadline, makeSubject } from '../../test/fixtures';
import { cloudError, setCloudBackendLoader, type CloudBackend, type FileStore } from '../account/cloudBackend';
import { clearSignedUrlCache } from './fileAccess';
import { readQueue } from './fileCleanup';
import { startFileCleanup } from './fileCleanupRuntime';

const MB = 1024 * 1024;
const user = { id: '00000000-0000-4000-8000-00000000000a', email: 'eleve@example.test' };

function memoryFiles() {
  const objects = new Map<string, { size: number; type: string }>();
  const store: FileStore = {
    upload: async (path, body, type) => (objects.set(path, { size: body.size, type }), { ok: true, value: undefined }),
    signedUrls: async (paths) => ({ ok: true, value: Object.fromEntries(paths.filter((p) => objects.has(p)).map((p) => [p, `https://files.test/${p}?t=1`])) }),
    remove: async (paths) => (paths.forEach((p) => objects.delete(p)), { ok: true, value: undefined }),
    list: async () => ({ ok: true, value: [...objects.keys()].map((path) => ({ path, createdAt: new Date().toISOString() })) }),
  };
  return { objects, store };
}

function backendWith(files: FileStore | undefined, signedIn = true): CloudBackend {
  const offline = async () => ({ ok: false as const, error: cloudError('offline') });
  return {
    ...(files ? { files } : {}),
    getUser: async () => (signedIn ? user : null),
    onUserChange: () => () => undefined,
    sendCode: offline,
    verifyCode: offline,
    signOut: async () => undefined,
    fetchDocument: offline,
    fetchRevision: offline,
    fetchVersion: offline,
    saveDocument: offline,
  };
}

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

function pdf(name: string, size: number) {
  const file = new File(['%PDF-1.4'], name, { type: 'application/pdf' });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

async function chooseFiles(files: File[]) {
  const input = screen.getByLabelText('Choisir des fichiers');
  await waitFor(() => expect(input).not.toBeDisabled());
  fireEvent.change(input, { target: { files } });
}

describe('« Mon profil » and copies (P2-M23)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    clearSignedUrlCache();
    useAppStore.setState({ ...createEmptyData(), subjects: [makeSubject()], deadlines: [makeDeadline({ title: 'DS n°3', date: '2026-11-30' })], past: [] });
  });

  afterEach(() => setCloudBackendLoader());

  it('fills « Mon profil » next to the teacher’s profile, in its own tab', () => {
    setCloudBackendLoader(async () => null);
    renderAt('/matieres/histoire');
    expect(screen.getByRole('tab', { name: 'Prof' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('tab', { name: 'Mon profil' }));
    const panel = screen.getByRole('tabpanel', { name: 'Mon profil' });
    fireEvent.click(within(panel).getByRole('button', { name: 'Remplir mon profil' }));
    fireEvent.change(screen.getByLabelText('Mes points forts'), { target: { value: 'Introduction\nDates' } });
    fireEvent.change(screen.getByLabelText('Mes points faibles'), { target: { value: 'Croquis' } });
    fireEvent.click(within(panel).getByRole('button', { name: 'Enregistrer' }));
    expect(useAppStore.getState().studentProfiles).toMatchObject([
      { id: 'profil-histoire', subjectId: 'histoire', strengths: ['Introduction', 'Dates'], weaknesses: ['Croquis'] },
    ]);
    expect(within(panel).getByText('Croquis')).toBeInTheDocument();
    expect(sessionStorage.getItem('dashboard-cours:profile-tab')).toBe('moi');
  });

  it('keeps the text usable without an account, and says why files need one', async () => {
    setCloudBackendLoader(async () => backendWith(memoryFiles().store, false));
    renderAt('/matieres/histoire');
    expect(screen.getByText('Aucune copie pour l’instant')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('link', { name: /Ajouter/ })[1]);
    expect(await screen.findByRole('heading', { level: 1, name: 'Nouvelle copie' })).toBeInTheDocument();
    expect(screen.getByText(/PDF : 10 Mo au plus/)).toBeInTheDocument();
    expect(await screen.findByText(/connecte-toi dans Paramètres → Compte en ligne/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Choisir des fichiers')).not.toBeInTheDocument();

    // Choosing the DS fills the title and the date.
    fireEvent.change(screen.getByLabelText('Échéance (facultatif)'), { target: { value: 'ds-1' } });
    expect(screen.getByLabelText('Titre')).toHaveValue('DS n°3');
    fireEvent.change(screen.getByLabelText('Note obtenue'), { target: { value: '14,5' } });
    fireEvent.change(screen.getByLabelText('Coefficient de la note'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'DS n°3' })).toBeInTheDocument();
    expect(screen.getByText('14,5/20')).toBeInTheDocument();
    expect(useAppStore.getState().copies).toMatchObject([
      { subjectId: 'histoire', kind: 'copie', title: 'DS n°3', date: '2026-11-30', grade: { value: 14.5, outOf: 20 }, coef: 2, deadlineId: 'ds-1' },
    ]);
  });

  it('refuses a grade above its scale', async () => {
    setCloudBackendLoader(async () => null);
    renderAt('/matieres/histoire/copies/nouvelle');
    fireEvent.change(await screen.findByLabelText('Titre'), { target: { value: 'DS' } });
    fireEvent.change(screen.getByLabelText('Note obtenue'), { target: { value: '21' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(screen.getByRole('alert')).toHaveTextContent('La note dépasse le barème.');
    expect(useAppStore.getState().copies).toEqual([]);
  });

  it('refuses a file too big before sending anything, sends the others, and shows them', async () => {
    const files = memoryFiles();
    setCloudBackendLoader(async () => backendWith(files.store));
    renderAt('/matieres/histoire/copies/nouvelle?type=entrainement');
    expect(await screen.findByRole('heading', { level: 1, name: 'Nouveau sujet d’entraînement' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Titre'), { target: { value: 'Sujet bac 2024' } });
    await chooseFiles([pdf('sujet.pdf', 2 * MB), pdf('enorme.pdf', 12 * MB)]);
    expect(screen.getByRole('alert')).toHaveTextContent('« enorme.pdf » fait 12 Mo : un PDF peut faire 10 Mo au plus.');
    expect(within(screen.getByRole('list', { name: 'Fichiers à envoyer' })).getAllByRole('listitem')).toHaveLength(1);
    expect(files.objects.size).toBe(0);

    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer et envoyer' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Sujet bac 2024' })).toBeInTheDocument();
    const [copy] = useAppStore.getState().copies;
    expect(copy).toMatchObject({ kind: 'entrainement', files: [{ name: 'sujet.pdf', type: 'application/pdf', size: 2 * MB }] });
    expect([...files.objects.keys()]).toEqual([copy.files![0].path]);
    expect(copy.files![0].path).toMatch(/^c-[0-9a-f-]{36}\/[0-9a-f-]{12}\.pdf$/);
    expect(screen.getByText(/sujet\.pdf · 2 Mo/)).toBeInTheDocument();

    // Full screen: the PDF opens in the phone's viewer through a short-lived address.
    fireEvent.click(screen.getByRole('button', { name: 'Plein écran' }));
    const open = await screen.findByRole('link', { name: 'Ouvrir le PDF' });
    expect(open).toHaveAttribute('href', `https://files.test/${copy.files![0].path}?t=1`);
    expect(open).toHaveAttribute('target', '_blank');
  });

  it('explains a photo this browser cannot read (here, no canvas), without sending it', async () => {
    const files = memoryFiles();
    setCloudBackendLoader(async () => backendWith(files.store));
    renderAt('/matieres/histoire/copies/nouvelle');
    fireEvent.change(await screen.findByLabelText('Titre'), { target: { value: 'DS' } });
    await chooseFiles([new File(['x'], 'IMG_0001.HEIC', { type: 'image/heic' })]);
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer et envoyer' }));
    expect(await screen.findByText(/Copie enregistrée, fichier non envoyé : ce navigateur ne sait pas lire cette photo/)).toBeInTheDocument();
    expect(files.objects.size).toBe(0);
    expect(useAppStore.getState().copies).toHaveLength(1);
  });

  it('asks to confirm the name is hidden before sending a reference copy', async () => {
    const files = memoryFiles();
    setCloudBackendLoader(async () => backendWith(files.store));
    renderAt('/matieres/histoire');
    fireEvent.click(screen.getByRole('link', { name: 'Ajouter une copie de référence' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Nouvelle copie de référence' })).toBeInTheDocument();
    expect(screen.getByText(/cache son nom avant la photo/)).toBeInTheDocument();
    expect(screen.getByLabelText('Ce qu’elle réussit, ce dont m’inspirer')).toHaveValue('## Ce qu’elle réussit\n- \n\n## Ce dont m’inspirer\n- ');
    fireEvent.change(screen.getByLabelText('Titre'), { target: { value: 'Croquis à 19' } });
    await chooseFiles([pdf('croquis.pdf', MB)]);
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer et envoyer' }));
    expect(screen.getByText('Coche cette case une fois le nom masqué sur chaque fichier.')).toBeInTheDocument();
    expect(files.objects.size).toBe(0);

    fireEvent.click(screen.getByLabelText('J’ai masqué le nom de l’élève sur chaque fichier.'));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer et envoyer' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Croquis à 19' })).toBeInTheDocument();
    expect(useAppStore.getState().copies).toMatchObject([{ kind: 'reference', anonymized: true, files: [{ name: 'croquis.pdf' }] }]);
    expect(files.objects.size).toBe(1);
  });

  it('deletes a copy after a confirmation, and queues its files for deletion (« Annuler » brings it back)', async () => {
    setCloudBackendLoader(async () => backendWith(memoryFiles().store));
    const stop = startFileCleanup();
    try {
      act(() =>
        useAppStore.setState({
          copies: [makeCopy({ files: [{ path: 'c-1/p1.jpg', name: 'IMG.jpg', type: 'image/jpeg', size: 1000, thumb: true }] })],
        }),
      );
      renderAt('/copies/copie-1');
      fireEvent.click(await screen.findByRole('button', { name: 'Supprimer la copie' }));
      expect(screen.getByText(/ses 1 fichier seront supprimés/i)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
      expect(useAppStore.getState().copies).toEqual([]);
      expect(await screen.findByRole('heading', { level: 1, name: 'Histoire' })).toBeInTheDocument();
      expect(readQueue(localStorage).map((entry) => entry.path)).toEqual(['c-1/p1.jpg', 'c-1/p1.thumb.jpg']);
      fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
      expect(useAppStore.getState().copies).toHaveLength(1);
    } finally {
      stop();
    }
  });
});
