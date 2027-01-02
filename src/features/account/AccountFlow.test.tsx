// Account card, end to end on the real server rules (PGlite): one browser sends, a new browser gets
// the same data back, another account sees nothing (P2-M14 acceptance criteria 1 to 3).
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router';
import type { PGlite } from '@electric-sql/pglite';
import frozen from '../../test/fixtures/v1-backup.json';
import { makeData, makeFiche, makeSubject } from '../../test/fixtures';
import { addUser, createPgliteBackend, createSupabaseLikeDb } from '../../test/pgliteSupabase';
import { resetStore } from '../../test/store';
import { todayLocal } from '../../lib/dates';
import { createEmptyData, type AppData } from '../../store/data';
import { SCHEMA_VERSION, STORAGE_KEY, type PersistedState } from '../../store/migrations';
import { pickData, useAppStore } from '../../store/useAppStore';
import { AccountSection } from './AccountSection';
import { cloudError, setCloudBackendLoader, type CloudBackend, type CloudUser } from './cloudBackend';
import { readSyncBackup, readSyncLink, SYNC_LINK_KEY } from './cloudSync';
import { resetSyncEngineForTests } from './autoSync';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
let db: PGlite;
let userA: CloudUser;
let userB: CloudUser;

const romain = makeData({
  subjects: [makeSubject()],
  fiches: [makeFiche(), makeFiche({ id: 'fiche-2', title: 'Chine', status: 'maitrise' })],
  settings: { ...createEmptyData().settings, lastExportAt: todayLocal() },
});

/** Opens the card in "a browser" signed in as `user` (or signed out). */
function openAs(user: CloudUser | null, backend: CloudBackend = createPgliteBackend(db, user)) {
  setCloudBackendLoader(async () => backend);
  render(
    <MemoryRouter>
      <AccountSection />
    </MemoryRouter>,
  );
}

/** A new browser: nothing stored, not linked to any account. */
function newBrowser(data: Partial<AppData> = {}) {
  cleanup();
  resetStore(data);
}

async function status(): Promise<HTMLElement> {
  return screen.findByText((_, element) => element?.tagName === 'P' && element.classList.contains('font-bold'));
}

describe('account card', () => {
  beforeAll(async () => {
    db = await createSupabaseLikeDb();
  }, 30_000);

  beforeEach(async () => {
    await db.exec('truncate public.app_document_history, public.app_documents; delete from auth.users;');
    userA = await addUser(db, A, 'romain@example.test');
    userB = await addUser(db, B, 'ami@example.test');
    resetStore();
  });

  afterEach(() => {
    setCloudBackendLoader();
    resetSyncEngineForTests();
  });

  /** Once linked, the automatic synchronisation takes over; these tests check the explicit exchanges. */
  async function turnAutoOff() {
    fireEvent.click(await screen.findByRole('switch', { name: /Synchronisation automatique/ }));
    await screen.findByRole('button', { name: 'Actualiser l’état du compte' });
  }

  it('explains that online storage is off when the site has no service configured', async () => {
    setCloudBackendLoader();
    render(
      <MemoryRouter>
        <AccountSection />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/pas encore activé sur cette version du site/)).toBeInTheDocument();
  });

  it('offers to try again when the connection module cannot be loaded (offline)', async () => {
    let attempts = 0;
    setCloudBackendLoader(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('offline');
      return createPgliteBackend(db, null);
    });
    render(
      <MemoryRouter>
        <AccountSection />
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByLabelText('Adresse e-mail')).toBeInTheDocument();
  });

  it('signs in with the code of the e-mail', async () => {
    let signedIn: CloudUser | null = null;
    const sent: string[] = [];
    const base = createPgliteBackend(db, userA);
    openAs(null, {
      ...base,
      getUser: async () => signedIn,
      sendCode: async (email) => {
        sent.push(email);
        return { ok: true, value: undefined };
      },
      verifyCode: async (_email, code) => {
        if (code !== '123456') return { ok: false, error: cloudError('bad-code') };
        signedIn = userA;
        return { ok: true, value: userA };
      },
    });
    fireEvent.click(await screen.findByRole('button', { name: /Recevoir un code/ }));
    expect(await screen.findByText('Saisis une adresse e-mail complète.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Adresse e-mail'), { target: { value: 'romain@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: /Recevoir un code/ }));
    const code = await screen.findByLabelText('Code reçu par e-mail');
    expect(sent).toEqual(['romain@example.test']);
    fireEvent.change(code, { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect(await screen.findByText(/Code incorrect ou expiré/)).toBeInTheDocument();
    fireEvent.change(code, { target: { value: '123 456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect(await screen.findByText(/Connecté avec/)).toHaveTextContent('Connecté avec romain@example.test');
  });

  it('comes back from the e-mail link signed in, and cleans the address', async () => {
    window.history.replaceState(null, '', '/?code=abc#/parametres');
    const base = createPgliteBackend(db, userA);
    let urlSeenByClient = '';
    openAs(userA, {
      ...base,
      getUser: async () => {
        urlSeenByClient = window.location.search; // The real client reads the code here.
        return userA;
      },
    });
    expect(await screen.findByText(/Connecté avec/)).toBeInTheDocument();
    expect(urlSeenByClient).toBe('?code=abc');
    expect(window.location.search).toBe('');
    expect(window.location.hash).toBe('#/parametres');
  });

  it('explains a link opened in another browser', async () => {
    window.history.replaceState(null, '', '/?code=abc#/parametres');
    openAs(null);
    expect(await screen.findByText(/doit être ouvert dans le navigateur où tu as demandé le code/)).toBeInTheDocument();
    expect(window.location.search).toBe('');
    window.history.replaceState(null, '', '/?error=access_denied&error_description=Email+link+is+invalid+or+has+expired#/parametres');
    cleanup();
    openAs(null);
    expect(await screen.findByText(/Email link is invalid or has expired/)).toBeInTheDocument();
    window.history.replaceState(null, '', '/');
  });

  it('sends the data to an empty account, then a new browser gets exactly the same data back', async () => {
    resetStore(romain);
    openAs(userA);
    expect(await status()).toHaveTextContent('Ton compte est vide');
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer mes données vers mon compte' }));
    expect(await screen.findByText(/Données envoyées et vérifiées/)).toBeInTheDocument();
    // Linked: the automatic synchronisation takes over.
    expect(await screen.findByText(/Ce navigateur et ton compte sont à jour/)).toBeInTheDocument();
    // The local data was not touched by the send.
    expect(pickData(useAppStore.getState())).toEqual(romain);

    newBrowser();
    openAs(userA);
    expect(await status()).toHaveTextContent('Ton compte contient des données');
    fireEvent.click(screen.getByRole('button', { name: 'Récupérer depuis mon compte' }));
    expect(await screen.findByText(/Données du compte récupérées/)).toBeInTheDocument();
    expect(pickData(useAppStore.getState())).toEqual(romain);
    expect(await screen.findByText(/Ce navigateur et ton compte sont à jour/)).toBeInTheDocument();
  });

  it('shows a second account nothing of the first one', async () => {
    resetStore(romain);
    openAs(userA);
    fireEvent.click(await screen.findByRole('button', { name: 'Envoyer mes données vers mon compte' }));
    await screen.findByText(/Données envoyées et vérifiées/);

    newBrowser();
    openAs(userB);
    expect(await status()).toHaveTextContent('Rien à envoyer');
    expect(screen.getByText('Ton compte').nextElementSibling).toHaveTextContent('vide');
    expect(screen.queryByRole('button', { name: /Récupérer/ })).not.toBeInTheDocument();
  });

  it('proposes a backup before the first send', async () => {
    resetStore({ ...romain, settings: { ...romain.settings, lastExportAt: '2026-01-01' } });
    openAs(userA);
    fireEvent.click(await screen.findByRole('button', { name: 'Envoyer mes données vers mon compte' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Sauvegarder d’abord ?')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Télécharger la sauvegarde puis envoyer' })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Envoyer sans sauvegarde' }));
    expect(await screen.findByText(/Données envoyées et vérifiées/)).toBeInTheDocument();
  });

  it('never overwrites silently when both sides changed, and keeps a copy of what it replaces', async () => {
    // Browser 1 sends, then keeps working offline.
    resetStore(romain);
    openAs(userA);
    fireEvent.click(await screen.findByRole('button', { name: 'Envoyer mes données vers mon compte' }));
    await screen.findByText(/Données envoyées et vérifiées/);
    await turnAutoOff();
    act(() => useAppStore.getState().upsertFiche(makeFiche({ id: 'fiche-ici', title: 'Faite ici' })));
    expect(await status()).toHaveTextContent('Changements pas encore envoyés');
    const before = localStorage.getItem(STORAGE_KEY);

    // Meanwhile browser 2 sends something else.
    const other = createPgliteBackend(db, userA);
    const current = await other.fetchDocument();
    if (!current.ok || !current.value) throw new Error('no document');
    const remoteData = makeData({ ...romain, fiches: [...romain.fiches, makeFiche({ id: 'fiche-ailleurs', title: 'Faite ailleurs' })] });
    await other.saveDocument({ expectedRevision: current.value.revision, schemaVersion: SCHEMA_VERSION, data: remoteData });

    fireEvent.click(screen.getByRole('button', { name: 'Actualiser l’état du compte' }));
    expect(await screen.findByText('Données différentes ici et sur ton compte')).toBeInTheDocument();
    expect(screen.getByText(/Fiches : 3 ici, 3 sur le compte \(1 seulement ici, 1 seulement sur le compte\)/)).toBeInTheDocument();
    // Nothing changed on either side yet.
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before);

    fireEvent.click(screen.getByRole('button', { name: 'Prendre les données du compte' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remplacer sans sauvegarde' }));
    expect(await screen.findByText(/Données du compte récupérées/)).toBeInTheDocument();
    expect(pickData(useAppStore.getState())).toEqual(remoteData);
    expect(readSyncBackup(localStorage)?.raw).toBe(before);
  });

  it('refuses a stale send: the account changed after the card was read', async () => {
    resetStore(romain);
    openAs(userA);
    fireEvent.click(await screen.findByRole('button', { name: 'Envoyer mes données vers mon compte' }));
    await screen.findByText(/Données envoyées et vérifiées/);
    await turnAutoOff();
    act(() => useAppStore.getState().upsertFiche(makeFiche({ id: 'fiche-ici' })));
    await screen.findByText('Changements pas encore envoyés');

    const other = createPgliteBackend(db, userA);
    const current = await other.fetchDocument();
    if (!current.ok || !current.value) throw new Error('no document');
    await other.saveDocument({ expectedRevision: current.value.revision, schemaVersion: SCHEMA_VERSION, data: makeData({ subjects: [makeSubject()] }) });

    fireEvent.click(screen.getByRole('button', { name: 'Envoyer mes changements' }));
    expect(await screen.findByText(/Rien n’a été écrasé/)).toBeInTheDocument();
    expect(await screen.findByText('Données différentes ici et sur ton compte')).toBeInTheDocument();
    const stored = await other.fetchDocument();
    expect(stored.ok && (stored.value?.data as AppData).fiches).toEqual([]);
  });

  it('blocks sending this browser’s data to another account', async () => {
    resetStore(romain);
    openAs(userA);
    fireEvent.click(await screen.findByRole('button', { name: 'Envoyer mes données vers mon compte' }));
    await screen.findByText(/Données envoyées et vérifiées/);
    expect(readSyncLink(localStorage)?.userId).toBe(A);

    cleanup();
    openAs(userB);
    expect(await status()).toHaveTextContent('Données d’un autre compte');
    expect(screen.getByText(/reliées à un autre compte \(romain@example.test\)/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Envoyer|Garder/ })).not.toBeInTheDocument();
  });

  it('says when the server cannot be reached, without touching the local data', async () => {
    resetStore(romain);
    const offline = { ...createPgliteBackend(db, userA), fetchDocument: async () => ({ ok: false as const, error: cloudError('offline') }) };
    openAs(userA, offline);
    expect(await screen.findByText(/Pas de connexion au serveur/)).toBeInTheDocument();
    expect(pickData(useAppStore.getState())).toEqual(romain);
  });

  it('signs out and keeps the data in this browser', async () => {
    resetStore(romain);
    openAs(userA);
    fireEvent.click(await screen.findByRole('button', { name: /Se déconnecter/ }));
    expect(await screen.findByText(/Déconnecté\. Les données restent dans ce navigateur/)).toBeInTheDocument();
    expect(screen.getByLabelText('Adresse e-mail')).toBeInTheDocument();
    expect(pickData(useAppStore.getState())).toEqual(romain);
  });

  it('forgets the sign-out message once signed in again', async () => {
    let signedIn: CloudUser | null = userA;
    const base = createPgliteBackend(db, userA);
    openAs(userA, {
      ...base,
      getUser: async () => signedIn,
      signOut: async () => {
        signedIn = null;
      },
      verifyCode: async () => {
        signedIn = userA;
        return { ok: true, value: userA };
      },
    });
    fireEvent.click(await screen.findByRole('button', { name: /Se déconnecter/ }));
    await screen.findByText(/Déconnecté\./);
    fireEvent.change(screen.getByLabelText('Adresse e-mail'), { target: { value: 'romain@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: /Recevoir un code/ }));
    fireEvent.change(await screen.findByLabelText('Code reçu par e-mail'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    await screen.findByText(/Connecté avec/);
    expect(screen.queryByText(/Déconnecté\./)).not.toBeInTheDocument();
  });

  it('carries the frozen V1 backup through the account without losing anything', async () => {
    const state = frozen.state as unknown as PersistedState;
    const { planMeta: _planMeta, ...v1 } = state;
    void _planMeta;
    const v1Now = { ...v1, chapters: [], cards: [], studySessions: [], studentProfiles: [], copies: [], grades: [], sleepLogs: [], screenTimeLogs: [], habits: [], habitDays: [], trainingLogs: [], moodLogs: [] } as AppData;
    newBrowser(v1Now);
    openAs(userA);
    fireEvent.click(await screen.findByRole('button', { name: 'Envoyer mes données vers mon compte' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Envoyer sans sauvegarde' }));
    await screen.findByText(/Données envoyées et vérifiées/);

    newBrowser();
    localStorage.removeItem(SYNC_LINK_KEY);
    openAs(userA);
    fireEvent.click(await screen.findByRole('button', { name: 'Récupérer depuis mon compte' }));
    await screen.findByText(/Données du compte récupérées/);
    expect(pickData(useAppStore.getState())).toEqual(v1Now);
  });
});
