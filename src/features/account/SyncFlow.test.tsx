// Automatic synchronisation seen from the screens (P2-M15): indicator, conflicts with both versions,
// « Fusionner les deux », changes sent by themselves. On the real server rules (PGlite).
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router';
import type { PGlite } from '@electric-sql/pglite';
import { makeData, makeFiche, makeSubject } from '../../test/fixtures';
import { addUser, createPgliteBackend, createSupabaseLikeDb } from '../../test/pgliteSupabase';
import { resetStore } from '../../test/store';
import { todayLocal } from '../../lib/dates';
import { createEmptyData, type AppData } from '../../store/data';
import { SCHEMA_VERSION } from '../../store/migrations';
import { pickData, useAppStore } from '../../store/useAppStore';
import { AccountSection } from './AccountSection';
import { getSyncEngine, resetSyncEngineForTests, startAutoSync } from './autoSync';
import { setCloudBackendLoader, type CloudBackend, type CloudUser } from './cloudBackend';
import { dataFingerprint, readSyncBackup, writeSyncLink } from './cloudSync';
import { SyncIndicator } from './SyncIndicator';
import { SyncPage } from './SyncPage';

const A = '00000000-0000-4000-8000-00000000000a';
let db: PGlite;
let user: CloudUser;
let backend: CloudBackend;

const romain = makeData({
  subjects: [makeSubject()],
  fiches: [makeFiche({ id: 'f1', title: 'Asie', contentMd: 'Asie v1' }), makeFiche({ id: 'f2', title: 'Chine', contentMd: 'Chine v1' })],
  settings: { ...createEmptyData().settings, lastExportAt: todayLocal() },
});

/** This browser holds `data`, already linked to the account, which holds the same. */
async function linkedBrowser(data: AppData = romain) {
  resetStore(data);
  const saved = await backend.saveDocument({ expectedRevision: null, schemaVersion: SCHEMA_VERSION, data });
  if (!saved.ok) throw new Error('not saved');
  writeSyncLink(localStorage, { userId: user.id, email: user.email, revision: saved.value.revision, fingerprint: dataFingerprint(data), syncedAt: '2026-11-29 17:00' });
}

/** Another device saves `change` of the account's data. */
async function otherDeviceSaves(change: (data: AppData) => AppData) {
  const current = await backend.fetchDocument();
  if (!current.ok || !current.value) throw new Error('no document');
  const saved = await backend.saveDocument({ expectedRevision: current.value.revision, schemaVersion: SCHEMA_VERSION, data: change(current.value.data as AppData) });
  if (!saved.ok) throw new Error('not saved');
}

function editHere(ficheId: string, contentMd: string) {
  const fiche = useAppStore.getState().fiches.find((f) => f.id === ficheId)!;
  act(() => useAppStore.getState().upsertFiche({ ...fiche, contentMd }));
}

function renderIn(element: React.ReactElement) {
  render(<MemoryRouter>{element}</MemoryRouter>);
}

describe('synchronisation screens', () => {
  beforeAll(async () => {
    db = await createSupabaseLikeDb();
  }, 30_000);

  beforeEach(async () => {
    await db.exec('truncate public.app_document_history, public.app_documents; delete from auth.users;');
    user = await addUser(db, A, 'romain@example.test');
    backend = createPgliteBackend(db, user);
    setCloudBackendLoader(async () => backend);
  });

  afterEach(() => {
    cleanup();
    setCloudBackendLoader();
    resetSyncEngineForTests();
  });

  it('shows the state outside Paramètres, and nothing while the browser is not linked', async () => {
    resetStore(romain);
    renderIn(<SyncIndicator />);
    await act(() => getSyncEngine().syncNow('open'));
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    cleanup();

    await linkedBrowser();
    renderIn(<SyncIndicator />);
    await act(() => getSyncEngine().syncNow('open'));
    expect(screen.getByRole('link', { name: 'Synchronisation : À jour' })).toHaveAttribute('href', '/synchro');
  });

  it('sends a change by itself, a few seconds after it is made', async () => {
    await linkedBrowser();
    const stop = startAutoSync();
    try {
      renderIn(<SyncIndicator />);
      await waitFor(() => expect(screen.getByRole('link')).toHaveTextContent('À jour'));
      editHere('f2', 'Chine (envoyée toute seule)');
      expect(screen.getByRole('link')).toHaveTextContent('Synchro…');
      await waitFor(
        async () => {
          const stored = await backend.fetchDocument();
          expect(stored.ok && (stored.value?.data as AppData).fiches[1]!.contentMd).toBe('Chine (envoyée toute seule)');
        },
        { timeout: 6000 },
      );
      await waitFor(() => expect(screen.getByRole('link')).toHaveTextContent('À jour'));
    } finally {
      stop();
    }
  }, 10_000);

  it('presents the same fiche changed on both sides with both versions, and takes the chosen one', async () => {
    await linkedBrowser();
    editHere('f1', 'Asie : version du PC');
    await otherDeviceSaves((data) => ({ ...data, fiches: data.fiches.map((f) => (f.id === 'f1' ? { ...f, contentMd: 'Asie : version du téléphone' } : f)) }));
    await act(() => getSyncEngine().syncNow('change'));

    renderIn(<SyncPage />);
    expect(screen.getByRole('status')).toHaveTextContent('1 élément a été modifié des deux côtés');
    const card = screen.getByRole('region', { name: 'Fiche « Asie »' });
    expect(within(card).getByText('Contenu modifié des deux côtés, différemment.')).toBeInTheDocument();
    expect(within(card).getByText('Asie : version du PC')).toBeInTheDocument();
    expect(within(card).getByText('Asie : version du téléphone')).toBeInTheDocument();
    const before = localStorage.getItem('dashboard-cours:v1');

    // Second button: the version of the other device.
    fireEvent.click(within(card).getAllByRole('button', { name: 'Garder cette version' })[1]!);
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Fiche « Asie »' })).not.toBeInTheDocument());
    expect(useAppStore.getState().fiches[0]!.contentMd).toBe('Asie : version du téléphone');
    expect(readSyncBackup(localStorage)?.raw).toBe(before);
    expect(await screen.findByText(/sont à jour/)).toBeInTheDocument();
  });

  it('keeps both versions of a fiche as a copy', async () => {
    await linkedBrowser();
    editHere('f1', 'Asie : version du PC');
    await otherDeviceSaves((data) => ({ ...data, fiches: data.fiches.map((f) => (f.id === 'f1' ? { ...f, contentMd: 'Asie : version du téléphone' } : f)) }));
    await act(() => getSyncEngine().syncNow('change'));
    renderIn(<SyncPage />);
    fireEvent.click(screen.getByRole('button', { name: /Garder les deux/ }));
    await waitFor(() => expect(useAppStore.getState().fiches).toHaveLength(3));
    expect(useAppStore.getState().fiches.map((f) => f.title)).toEqual(['Asie', 'Chine', 'Asie (autre appareil)']);
    await waitFor(async () => {
      const stored = await backend.fetchDocument();
      expect(stored.ok && (stored.value?.data as AppData).fiches).toHaveLength(3);
    });
  });

  it('asks before many deletions and sends nothing until confirmed', async () => {
    const many = makeData({
      subjects: [makeSubject(), makeSubject({ id: 'maths', name: 'Maths' })],
      fiches: Array.from({ length: 12 }, (_, i) => makeFiche({ id: `m${i}`, title: `Fiche ${i}` })),
    });
    await linkedBrowser(many);
    await act(() => getSyncEngine().syncNow('open'));
    act(() => useAppStore.getState().deleteSubject('histoire'));
    await act(() => getSyncEngine().syncNow('change'));
    renderIn(<SyncPage />);
    expect(screen.getByText(/suppriment 13 éléments de ton compte/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Confirmer et synchroniser/ }));
    await waitFor(async () => {
      const stored = await backend.fetchDocument();
      expect(stored.ok && (stored.value?.data as AppData).fiches).toHaveLength(0);
    });
  });

  it('merges two copies that were never linked, without deleting anything', async () => {
    // The account holds f1 and f2; this browser holds f1 (changed) and f3, never linked.
    await backend.saveDocument({ expectedRevision: null, schemaVersion: SCHEMA_VERSION, data: romain });
    resetStore({
      ...romain,
      fiches: [{ ...romain.fiches[0]!, contentMd: 'Asie (ici)' }, makeFiche({ id: 'f3', title: 'Japon' })],
    });
    renderIn(<AccountSection />);
    fireEvent.click(await screen.findByRole('button', { name: /Fusionner les deux/ }));
    await waitFor(() => expect(useAppStore.getState().fiches.map((f) => f.id)).toEqual(['f1', 'f3', 'f2']));
    expect(await screen.findByText(/1 élément a été modifié des deux côtés/)).toBeInTheDocument();
    expect(pickData(useAppStore.getState()).fiches[0]!.contentMd).toBe('Asie (ici)');
    const stored = await backend.fetchDocument();
    expect(stored.ok && (stored.value?.data as AppData).fiches.map((f) => f.id)).toEqual(['f1', 'f3', 'f2']);
  });

  it('lets the user turn the automatic synchronisation off and on', async () => {
    await linkedBrowser();
    renderIn(<AccountSection />);
    const toggle = await screen.findByRole('switch', { name: /Synchronisation automatique/ });
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    await waitFor(() => expect(screen.getByRole('switch', { name: /Synchronisation automatique/ })).not.toBeChecked());
    editHere('f1', 'Asie (pause)');
    await act(() => getSyncEngine().syncNow('change'));
    let stored = await backend.fetchDocument();
    expect(stored.ok && (stored.value?.data as AppData).fiches[0]!.contentMd).toBe('Asie v1');
    fireEvent.click(screen.getByRole('switch', { name: /Synchronisation automatique/ }));
    await waitFor(async () => {
      stored = await backend.fetchDocument();
      expect(stored.ok && (stored.value?.data as AppData).fiches[0]!.contentMd).toBe('Asie (pause)');
    });
  });
});
